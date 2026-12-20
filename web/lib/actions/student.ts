"use server";
import { revalidatePath } from "next/cache";
import { currentUser } from "../session";
import { db, newId, nowIso, refreshRating } from "../store";
import { enquirySchema, fieldErrors, formToObject, reportSchema, reviewSchema, type FormState } from "../schemas";
import type { ContactKind } from "../types";

const approved = (id: string) => db().properties.find((p) => p.id === id && p.status === "approved");

/** Reveal contact details and log the tap (SQL: get_contact). */
export async function revealContact(propertyId: string, kind: ContactKind) {
  const p = approved(propertyId);
  if (!p?.contact) return null;
  const user = await currentUser();
  db().contacts.push({ id: newId("c"), property_id: p.id, kind, user_id: user?.id, created_at: nowIso() });
  return { name: p.contact.name, phone: p.contact.phone, whatsapp: p.contact.whatsapp ?? p.contact.phone };
}

export async function sendEnquiry(propertyId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { message: "Sign in to send an enquiry." };
  if (!approved(propertyId)) return { message: "This listing is no longer available." };
  const parsed = enquirySchema.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const hourAgo = Date.now() - 3_600_000;
  if (db().enquiries.filter((e) => e.student_id === user.id && new Date(e.created_at).getTime() > hourAgo).length >= 5)
    return { message: "You've sent 5 enquiries in the last hour. Please try again later." };
  db().enquiries.push({
    id: newId("e"), property_id: propertyId, student_id: user.id, student_name: user.full_name,
    student_phone: parsed.data.student_phone, message: parsed.data.message, status: "new", created_at: nowIso(),
  });
  revalidatePath("/", "layout");
  return { ok: true, message: "Enquiry sent. The owner will be emailed and will reply to you directly." };
}

export async function reportListing(propertyId: string, _: FormState, fd: FormData): Promise<FormState> {
  const parsed = reportSchema.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const user = await currentUser();
  db().reports.push({ id: newId("rep"), property_id: propertyId, reporter_id: user?.id, ...parsed.data, created_at: nowIso() });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Thanks, the admin will check this listing." };
}

const shortName = (n?: string | null) => {
  const [first, last] = (n ?? "").trim().split(/\s+/);
  return first ? `${first}${last ? ` ${last[0]}.` : ""}` : "Student";
};

/** Create or edit (same row) a review. Every save goes back to moderation (SQL: guard_review). */
export async function submitReview(propertyId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { message: "Sign in as a student to review." };
  if (user.role !== "student") return { message: "Only student accounts can review boardings." };
  const p = approved(propertyId);
  if (!p) return { message: "This listing is no longer available." };
  if (p.owner_id === user.id) return { message: "You can't review your own boarding." };
  const parsed = reviewSchema.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);

  const dayAgo = Date.now() - 86_400_000;
  const recent = db().reviews.filter((r) => r.student_id === user.id && r.property_id !== propertyId && new Date(r.created_at).getTime() > dayAgo);
  if (recent.length >= 3) return { message: "You can post up to 3 reviews a day." };

  const { anonymous, ...fields } = parsed.data;
  const display_name = anonymous ? "Peradeniya student" : shortName(user.full_name);
  const existing = db().reviews.find((r) => r.property_id === propertyId && r.student_id === user.id);
  if (existing) {
    Object.assign(existing, {
      cleanliness: undefined, value_for_money: undefined, landlord: undefined, safety: undefined,
      ...fields, display_name, status: "pending", rejection_reason: undefined, created_at: nowIso(),
    });
  } else {
    db().reviews.push({ id: newId("rv"), property_id: propertyId, student_id: user.id, display_name, ...fields, status: "pending", created_at: nowIso() });
  }
  refreshRating(propertyId);
  revalidatePath("/", "layout");
  return { ok: true, message: "Thanks! Your review will appear after a quick check (usually within a day)." };
}

export async function deleteReview(reviewId: string) {
  const user = await currentUser();
  const d = db();
  const i = d.reviews.findIndex((r) => r.id === reviewId && (r.student_id === user?.id || user?.role === "admin"));
  if (i < 0) return;
  const [r] = d.reviews.splice(i, 1);
  refreshRating(r.property_id);
  revalidatePath("/", "layout");
}
