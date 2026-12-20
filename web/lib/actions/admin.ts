"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentUser } from "../session";
import { db, nowIso, refreshRating } from "../store";
import type { FormState } from "../schemas";

async function admin() {
  const user = await currentUser();
  if (user?.role !== "admin") redirect("/login?next=/admin");
  return user;
}
const done = () => revalidatePath("/", "layout");

/** Approve / approve + verify / reject / suspend a listing. */
export async function reviewListing(id: string, _: FormState, fd: FormData): Promise<FormState> {
  await admin();
  const p = db().properties.find((x) => x.id === id);
  if (!p) return { message: "Listing not found." };
  const decision = String(fd.get("decision"));
  const reason = String(fd.get("reason") ?? "").trim();
  const note = String(fd.get("verified_note") ?? "").trim();

  if (decision === "reject" || decision === "suspend") {
    if (reason.length < 5) return { errors: { reason: ["Give the owner a reason"] } };
    p.status = decision === "reject" ? "rejected" : "suspended";
    p.rejection_reason = reason;
  } else if (decision === "approve" || decision === "verify") {
    if (decision === "verify" && note.length < 5) return { errors: { verified_note: ["Say what you checked, e.g. 'Called owner, visited'"] } };
    p.status = "approved";
    p.rejection_reason = undefined;
    p.last_confirmed_at = nowIso();
    if (decision === "verify") Object.assign(p, { verified_at: nowIso(), verified_note: note });
  } else {
    return { message: "Choose an action." };
  }
  done();
  return { ok: true, message: `Listing ${p.status}. The owner has been emailed.` };
}

export async function removeVerification(id: string) {
  await admin();
  const p = db().properties.find((x) => x.id === id);
  if (p) Object.assign(p, { verified_at: undefined, verified_note: undefined });
  done();
}

export async function moderateReview(reviewId: string, _: FormState, fd: FormData): Promise<FormState> {
  await admin();
  const r = db().reviews.find((x) => x.id === reviewId);
  if (!r) return { message: "Review not found." };
  const decision = String(fd.get("decision"));
  if (decision === "approve") {
    Object.assign(r, { status: "approved", rejection_reason: undefined, flagged_at: undefined, flag_reason: undefined });
  } else if (decision === "reject") {
    const reason = String(fd.get("reason") ?? "").trim();
    r.status = "rejected";
    r.rejection_reason = reason || "Doesn't follow the review guidelines";
    r.flagged_at = undefined;
  } else return { message: "Choose an action." };
  refreshRating(r.property_id);
  done();
  return { ok: true, message: decision === "approve" ? "Published." : "Rejected." };
}

/** For admin-managed listings: you phoned the owner and the details are still right. */
export async function confirmByPhone(id: string) {
  await admin();
  const p = db().properties.find((x) => x.id === id);
  if (p) p.last_confirmed_at = nowIso();
  done();
}

export async function resolveReport(id: string) {
  await admin();
  const r = db().reports.find((x) => x.id === id);
  if (r) r.resolved_at = nowIso();
  done();
}

/** One-tap "still accurate" from the reminder email (guide 10.12). Demo token = listing id. */
export async function confirmByToken(token: string) {
  const p = db().properties.find((x) => x.id === token && x.status === "approved");
  if (p) p.last_confirmed_at = nowIso();
  done();
  redirect(`/confirm/${token}?done=1`);
}
