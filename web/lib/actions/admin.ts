"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentUser } from "../session";
import { supabaseServer } from "../supabase/server";
import { supabaseAdmin } from "../supabase/admin";
import { readConfirmToken } from "../token";
import { notifyOwnerDecision, notifyOwnerNewReview, notifyOwnerVisibility, prepareDeletedNotice } from "../email";
import type { FormState } from "../schemas";

async function admin() {
  const user = await currentUser();
  if (user?.role !== "admin") redirect("/login?next=/admin");
  return supabaseServer();
}
const done = () => revalidatePath("/", "layout");
const nowIso = () => new Date().toISOString();

/** Approve / approve + verify / reject a listing (guide 10.7). Hiding a live one is setListingHidden(). */
export async function reviewListing(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const supabase = await admin();
  const decision = String(fd.get("decision"));
  const reason = String(fd.get("reason") ?? "").trim();
  const note = String(fd.get("verified_note") ?? "").trim();

  let patch: Record<string, unknown>;
  if (decision === "reject") {
    if (reason.length < 5) return { errors: { reason: ["Give the owner a reason"] } };
    patch = { status: "rejected", rejection_reason: reason };
  } else if (decision === "approve" || decision === "verify") {
    if (decision === "verify" && note.length < 5) return { errors: { verified_note: ["Say what you checked, e.g. 'Called owner, visited'"] } };
    patch = { status: "approved", rejection_reason: null, last_confirmed_at: nowIso(), reminder_sent_at: null };
    if (decision === "verify") Object.assign(patch, { verified_at: nowIso(), verified_note: note });
  } else {
    return { message: "Choose an action." };
  }
  const { data, error } = await supabase.from("properties").update(patch).eq("id", id).select("status").maybeSingle();
  if (error) return { message: error.message };
  if (!data) return { message: "Listing not found." };
  await notifyOwnerDecision(id, decision, reason).catch(() => {});
  done();
  return { ok: true, message: `Listing ${data.status}. The owner has been emailed.` };
}

/**
 * Hide a live listing, or show a hidden one again. Hidden = status "suspended": only the owner and admins see it,
 * and the owner can't bring it back (SQL: guard_property). Showing it doesn't count as the owner confirming it.
 */
export async function setListingHidden(id: string, hidden: boolean, _: FormState, fd: FormData): Promise<FormState> {
  const supabase = await admin();
  const reason = String(fd.get("hide_reason") ?? "").trim().slice(0, 500);
  const { data, error } = await supabase.from("properties")
    .update({ status: hidden ? "suspended" : "approved", rejection_reason: hidden ? reason || null : null })
    .eq("id", id).eq("status", hidden ? "approved" : "suspended").select("id").maybeSingle();
  if (error) return { message: error.message };
  if (!data) return { message: hidden ? "Only live listings can be hidden. Refresh the page." : "This listing isn't hidden. Refresh the page." };
  await notifyOwnerVisibility(id, hidden, reason).catch(() => {});
  done();
  return { ok: true };
}

/** Permanent. Units, photos, reviews, enquiries and reports go with the listing ("on delete cascade"). */
export async function deleteListing(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const supabase = await admin();
  const { data: p } = await supabase.from("properties").select("title, property_photos(storage_path)").eq("id", id).maybeSingle();
  if (!p) return { message: "Listing not found. It may already be deleted." };
  const same = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  if (same(String(fd.get("confirm_title") ?? "")) !== same(p.title)) return { errors: { confirm_title: ["That doesn't match the listing's name"] } };

  const notify = await prepareDeletedNotice(id).catch(() => null); // the owner's address is gone after the delete
  const { data: gone, error } = await supabase.from("properties").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { message: error.message };
  if (!gone) return { message: "The listing wasn't deleted. Please try again." };
  const paths = p.property_photos.map((x) => x.storage_path);
  if (paths.length) {
    const { error: files } = await supabaseAdmin().storage.from("property-photos").remove(paths);
    if (files) console.error("[delete listing] photo files left behind", id, files.message);
  }
  await notify?.().catch(() => {});
  done();
  redirect("/admin?deleted=1");
}

export async function removeVerification(id: string) {
  const supabase = await admin();
  await supabase.from("properties").update({ verified_at: null, verified_note: null }).eq("id", id);
  done();
}

export async function moderateReview(reviewId: string, _: FormState, fd: FormData): Promise<FormState> {
  const supabase = await admin();
  const decision = String(fd.get("decision"));
  if (decision !== "approve" && decision !== "reject") return { message: "Choose an action." };
  const reason = String(fd.get("reason") ?? "").trim();
  const { data, error } = await supabase
    .from("reviews")
    .update(
      decision === "approve"
        ? { status: "approved", rejection_reason: null, flagged_at: null, flag_reason: null }
        : { status: "rejected", rejection_reason: reason || "Doesn't follow the review guidelines", flagged_at: null },
    )
    .eq("id", reviewId)
    .select("property_id")
    .maybeSingle();
  if (error) return { message: error.message };
  if (!data) return { message: "Review not found." };
  if (decision === "approve") await notifyOwnerNewReview(data.property_id).catch(() => {});
  done();
  return { ok: true, message: decision === "approve" ? "Published." : "Rejected." };
}

/** For admin-managed listings: you phoned the owner and the details are still right. */
export async function confirmByPhone(id: string) {
  const supabase = await admin();
  await supabase.from("rooms").update({ confirmed_at: nowIso() }).eq("property_id", id); // every unit
  await supabase.from("properties").update({ last_confirmed_at: nowIso(), reminder_sent_at: null }).eq("id", id);
  done();
}

export async function resolveReport(id: string) {
  const supabase = await admin();
  await supabase.from("listing_reports").update({ resolved_at: nowIso() }).eq("id", id);
  done();
}

/**
 * One-tap "still accurate" from the reminder email (guide 10.12). Runs on a button POST, never on GET.
 * The owner may not be signed in, so the signed token is the authorisation and the service role writes.
 */
export async function confirmByToken(token: string) {
  const id = readConfirmToken(token);
  if (!id) redirect(`/confirm/${token}`);
  const db = supabaseAdmin();
  const { data } = await db
    .from("properties")
    .update({ last_confirmed_at: nowIso(), reminder_sent_at: null })
    .eq("id", id)
    .eq("status", "approved")
    .select("id")
    .maybeSingle();
  if (data) await db.from("rooms").update({ confirmed_at: nowIso() }).eq("property_id", id); // every unit
  done();
  redirect(`/confirm/${token}?done=1`);
}
