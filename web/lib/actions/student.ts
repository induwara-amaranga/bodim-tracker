"use server";
import { revalidatePath } from "next/cache";
import { currentUser } from "../session";
import { supabaseServer } from "../supabase/server";
import { notifyAdminNewReview, notifyNewEnquiry } from "../email";
import { enquirySchema, fieldErrors, formToObject, reportSchema, reviewSchema, type FormState } from "../schemas";
import type { ContactKind } from "../types";

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

/** Reveal contact details and log the tap (SQL: get_contact). Returns null if the listing isn't live. */
export async function revealContact(propertyId: string, kind: ContactKind) {
  if (kind !== "whatsapp" && kind !== "call") return null;
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc("get_contact", { p_property: propertyId, p_kind: kind });
  const c = (data as { contact_name: string; phone: string; whatsapp: string }[] | null)?.[0];
  return c ? { name: c.contact_name, phone: c.phone, whatsapp: c.whatsapp } : null;
}

export async function sendEnquiry(propertyId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { message: "Sign in to send an enquiry." };
  const parsed = enquirySchema.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const supabase = await supabaseServer();

  const { count } = await supabase.from("enquiries").select("id", { count: "exact", head: true })
    .eq("student_id", user.id).gte("created_at", hoursAgo(1));
  if ((count ?? 0) >= 5) return { message: "You've sent 5 enquiries in the last hour. Please try again later." };

  const { error } = await supabase.from("enquiries").insert({
    property_id: propertyId, student_id: user.id, student_name: user.full_name.slice(0, 80),
    student_phone: parsed.data.student_phone ?? null, message: parsed.data.message,
  });
  // RLS rejects enquiries on listings that aren't approved.
  if (error) return { message: error.code === "42501" ? "This listing is no longer available." : error.message };
  await notifyNewEnquiry(propertyId, parsed.data.message, parsed.data.student_phone).catch(() => {});
  revalidatePath("/", "layout");
  return { ok: true, message: "Enquiry sent. The owner will reply to you directly." };
}

export async function reportListing(propertyId: string, _: FormState, fd: FormData): Promise<FormState> {
  const parsed = reportSchema.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const user = await currentUser();
  const supabase = await supabaseServer();
  const { error } = await supabase.from("listing_reports").insert({
    property_id: propertyId, reporter_id: user?.id ?? null, reason: parsed.data.reason, details: parsed.data.details ?? null,
  });
  if (error) return { message: error.message };
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Thanks, the admin will check this listing." };
}

const shortName = (n?: string | null) => {
  const [first, last] = (n ?? "").trim().split(/\s+/);
  return first ? `${first}${last ? ` ${last[0]}.` : ""}` : "Student";
};

/** Create or edit (same row) a review of one bodim unit, or of the whole housing unit (roomId = null). Every save goes back to moderation (SQL: guard_review). */
export async function submitReview(propertyId: string, roomId: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { message: "Sign in as a student to review." };
  if (user.role !== "student") return { message: "Only student accounts can review boardings." };
  const parsed = reviewSchema.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const supabase = await supabaseServer();

  const own = supabase.from("reviews").select("id").eq("student_id", user.id).eq("property_id", propertyId);
  const { data: existing } = await (roomId ? own.eq("room_id", roomId) : own.is("room_id", null).is("unit_label", null)).maybeSingle();

  let recent = supabase.from("reviews").select("id", { count: "exact", head: true }).eq("student_id", user.id).gte("updated_at", hoursAgo(24));
  if (existing) recent = recent.neq("id", existing.id);
  const { count } = await recent;
  if ((count ?? 0) >= 3) return { message: "You can post up to 3 reviews a day." };

  const { anonymous, ...fields } = parsed.data;
  const row = {
    cleanliness: null, value_for_money: null, landlord: null, safety: null, // cleared sub-ratings
    ...fields,
    display_name: anonymous ? "Peradeniya student" : shortName(user.full_name),
  };
  const { error } = existing
    ? await supabase.from("reviews").update(row).eq("id", existing.id)
    : await supabase.from("reviews").insert({ ...row, property_id: propertyId, room_id: roomId, student_id: user.id });
  if (error) {
    if (error.code === "23505") return { message: "You've already reviewed this. Refresh the page to edit your review." };
    return { message: error.code === "42501" ? "You can't review this boarding (only students, only live listings, never your own)." : error.message };
  }
  await notifyAdminNewReview(propertyId).catch(() => {});
  revalidatePath("/", "layout");
  return { ok: true, message: "Thanks! Your review will appear after a quick check (usually within a day)." };
}

export async function deleteReview(reviewId: string) {
  const supabase = await supabaseServer();
  await supabase.from("reviews").delete().eq("id", reviewId); // RLS: own review, or admin
  revalidatePath("/", "layout");
}
