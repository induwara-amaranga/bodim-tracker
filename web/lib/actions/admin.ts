"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentUser } from "../session";
import { supabaseServer } from "../supabase/server";
import { supabaseAdmin } from "../supabase/admin";
import { readConfirmToken } from "../token";
import { notifyOwnerDecision, notifyOwnerNewReview } from "../email";
import type { FormState } from "../schemas";

async function admin() {
  const user = await currentUser();
  if (user?.role !== "admin") redirect("/login?next=/admin");
  return supabaseServer();
}
const done = () => revalidatePath("/", "layout");
const nowIso = () => new Date().toISOString();

/** Approve / approve + verify / reject / suspend a listing (guide 10.7). */
export async function reviewListing(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const supabase = await admin();
  const decision = String(fd.get("decision"));
  const reason = String(fd.get("reason") ?? "").trim();
  const note = String(fd.get("verified_note") ?? "").trim();

  let patch: Record<string, unknown>;
  if (decision === "reject" || decision === "suspend") {
    if (reason.length < 5) return { errors: { reason: ["Give the owner a reason"] } };
    patch = { status: decision === "reject" ? "rejected" : "suspended", rejection_reason: reason };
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
