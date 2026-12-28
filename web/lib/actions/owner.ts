"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentUser } from "../session";
import { supabaseServer } from "../supabase/server";
import { supabaseAdmin } from "../supabase/admin";
import { getProperty, universityId } from "../data";
import { notifyAdminNewListing } from "../email";
import { STEPS, type Step } from "../wizard";
import {
  contactStep, detailsStep, facilitiesStep, fieldErrors, formToObject, locationStep, roomSchema, type FormState,
} from "../schemas";
import { CAMPUS, maxRent, unitLimits } from "../constants";
import type { ListingStatus, RoomStatus } from "../types";

// ---------- helpers ----------
async function manager() {
  const user = await currentUser();
  if (!user || (user.role !== "owner" && user.role !== "admin")) redirect("/login?next=/owner");
  return { user, supabase: await supabaseServer() };
}
/** SQL: can_manage(property). RLS returns the row only to its owner or the admin. */
async function managed(propertyId: string) {
  const ctx = await manager();
  const p = await getProperty(propertyId);
  if (!p || (ctx.user.role !== "admin" && p.owner_id !== ctx.user.id)) throw new Error("Not allowed");
  return { ...ctx, p };
}
/** The room and its property, if the user manages it (RLS hides other people's drafts). */
async function roomOf(roomId: string) {
  const ctx = await manager();
  const { data: r } = await ctx.supabase.from("rooms").select("*").eq("id", roomId).maybeSingle();
  if (!r) throw new Error("Room not found");
  return { ...ctx, r };
}
const fail = (error: { message: string } | null): FormState | null => (error ? { message: error.message } : null);
const done = () => revalidatePath("/", "layout");
const nextStep = (id: string, step: Step) => redirect(`/owner/listings/${id}/edit/${STEPS[STEPS.indexOf(step) + 1]}`);
/** The "Save as draft" button was used instead of "Save and continue". */
const wantsDraft = (fd: FormData) => fd.get("intent") === "draft";

/**
 * After a "Save as draft": live and submitted listings go back to draft, then the user returns to their list.
 * Rejected and suspended ones aren't public and keep their status (SQL: guard_property).
 */
async function leaveAsDraft({ user, supabase }: Awaited<ReturnType<typeof manager>>, id: string, status: ListingStatus): Promise<FormState> {
  if (status === "approved" || status === "pending") {
    const { error } = await supabase.from("properties").update({ status: "draft" }).eq("id", id);
    if (error) return { message: `Your changes are saved, but the listing is still ${status === "approved" ? "live" : "submitted"}: ${error.message}` };
  }
  done();
  redirect(user.role === "admin" ? `/admin/listings/${id}` : "/owner?draft=1");
}
const point = (lat: number, lng: number) => `SRID=4326;POINT(${lng} ${lat})`;
const nowIso = () => new Date().toISOString();

function claimCode() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
  return "PDN-" + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => abc[b % abc.length]).join("");
}

// ---------- wizard ----------
export async function createListing(_: FormState, fd: FormData): Promise<FormState> {
  const { user, supabase } = await manager();
  const parsed = detailsStep.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const isAdmin = user.role === "admin";
  const { data, error } = await supabase
    .from("properties")
    .insert({
      ...parsed.data,
      description: parsed.data.description ?? null,
      university_id: await universityId(),
      owner_id: isAdmin ? null : user.id,
      managed_by_admin: isAdmin,
      status: "draft",
    })
    .select("id")
    .single();
  if (error) return { message: error.message };
  if (wantsDraft(fd)) return leaveAsDraft({ user, supabase }, data.id, "draft");
  done();
  nextStep(data.id, "details");
  return {};
}

export async function saveDetails(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const { user, supabase, p } = await managed(id);
  const parsed = detailsStep.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { error } = await supabase.from("properties").update({ ...parsed.data, description: parsed.data.description ?? null }).eq("id", id);
  if (error) return { message: error.message };
  if (wantsDraft(fd)) return leaveAsDraft({ user, supabase }, id, p.status);
  done();
  nextStep(id, "details");
  return {};
}

type Costs = Omit<z.infer<typeof contactStep>, "contact_name" | "phone" | "whatsapp">;
async function saveCosts(supabase: Awaited<ReturnType<typeof supabaseServer>>, id: string, costs: Costs) {
  const { error } = await supabase.from("properties").update({
    advance_amount: costs.advance_amount,
    advance_months: costs.advance_months ?? null,
    electricity: costs.electricity,
    electricity_note: costs.electricity_note ?? null,
    water: costs.water,
    water_note: costs.water_note ?? null,
    other_charges: costs.other_charges ?? null,
  }).eq("id", id);
  return error;
}

export async function saveContact(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const { user, supabase, p } = await managed(id);
  // A draft may leave the contact for later; the costs are still saved.
  const skipContact = wantsDraft(fd) && !p.contact && ["contact_name", "phone", "whatsapp"].every((k) => !String(fd.get(k) ?? "").trim());
  if (skipContact) {
    const costs = contactStep.omit({ contact_name: true, phone: true, whatsapp: true }).safeParse(formToObject(fd));
    if (!costs.success) return fieldErrors(costs.error);
    const bad = fail(await saveCosts(supabase, id, costs.data));
    return bad ?? leaveAsDraft({ user, supabase }, id, p.status);
  }
  const parsed = contactStep.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { contact_name, phone, whatsapp, ...costs } = parsed.data;
  const contact = { contact_name, phone, whatsapp: whatsapp ?? null };

  // property_private is created here, with a placeholder pin until the location step.
  const res = p.contact
    ? await supabase.from("property_private").update(contact).eq("property_id", id)
    : await supabase.from("property_private").insert({
        property_id: id, ...contact, exact_location: point(...CAMPUS), pin_set: false,
        claim_code: p.managed_by_admin ? claimCode() : null,
      });
  const bad = fail(res.error);
  if (bad) return bad;
  const badCosts = fail(await saveCosts(supabase, id, costs));
  if (badCosts) return badCosts;
  if (wantsDraft(fd)) return leaveAsDraft({ user, supabase }, id, p.status);
  done();
  nextStep(id, "contact");
  return {};
}

export async function saveLocation(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const { user, supabase, p } = await managed(id);
  if (!fd.get("lat") || !fd.get("lng")) {
    if (wantsDraft(fd)) { // the pin can wait
      const rest = locationStep.pick({ address_hint: true, show_exact_location: true }).safeParse(formToObject(fd));
      if (!rest.success) return fieldErrors(rest.error);
      const { error } = await supabase.from("properties")
        .update({ address_hint: rest.data.address_hint ?? null, show_exact_location: rest.data.show_exact_location }).eq("id", id);
      return fail(error) ?? leaveAsDraft({ user, supabase }, id, p.status);
    }
    return { errors: { lat: ["Tap the map or drag the pin to your boarding's gate first."] }, message: "Please place the pin." };
  }
  if (!p.contact) return { message: "Add the contact details first (previous step)." };
  const parsed = locationStep.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { lat, lng, address_hint, show_exact_location } = parsed.data;
  // Order matters: the privacy trigger recomputes the public point from the stored exact one.
  const a = await supabase.from("property_private").update({ exact_location: point(lat, lng), pin_set: true }).eq("property_id", id);
  if (a.error) return { message: a.error.message };
  const b = await supabase.from("properties").update({ address_hint: address_hint ?? null, show_exact_location }).eq("id", id);
  if (b.error) return { message: b.error.message };
  if (wantsDraft(fd)) return leaveAsDraft({ user, supabase }, id, p.status);
  done();
  nextStep(id, "location");
  return {};
}

export async function saveFacilities(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const { user, supabase, p } = await managed(id);
  const parsed = facilitiesStep.safeParse(formToObject(fd, ["facilities"]));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { error } = await supabase.from("properties").update({ facilities: parsed.data.facilities, house_rules: parsed.data.house_rules ?? null }).eq("id", id);
  if (error) return { message: error.message };
  if (wantsDraft(fd)) return leaveAsDraft({ user, supabase }, id, p.status);
  done();
  nextStep(id, "facilities");
  return {};
}

/** Add (roomId = null) or edit a bodim unit. Any unit change bumps last_confirmed_at (SQL trigger). */
export async function saveRoom(id: string, roomId: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const { user, supabase, p } = await managed(id);
  const parsed = roomSchema.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const data = {
    ...parsed.data,
    rent_note: parsed.data.rent_note ?? null,
    sanitary_note: parsed.data.sanitary_note ?? null,
    special_notice: parsed.data.special_notice ?? null,
    attached_bath: parsed.data.sanitary === "attached", // older column, kept in step
  };
  let status: RoomStatus = data.vacant_beds === 0 ? "occupied" : "available";
  if (roomId) {
    const old = p.rooms.find((x) => x.id === roomId);
    if (!old) return { message: "Bodim unit not found" };
    if (old.status === "reserved" && data.vacant_beds > 0) status = "reserved";
    const { error } = await supabase.from("rooms").update({ ...data, status }).eq("id", roomId);
    if (error) return { message: error.message };
  } else {
    const { error } = await supabase.from("rooms").insert({ ...data, status, property_id: id });
    if (error) return { message: error.message };
  }
  if (wantsDraft(fd)) return leaveAsDraft({ user, supabase }, id, p.status);
  done();
  return { ok: true, message: roomId ? "Bodim unit updated." : "Bodim unit added." };
}

export async function deleteRoom(id: string, roomId: string) {
  const { supabase } = await managed(id);
  await supabase.from("rooms").delete().eq("id", roomId).eq("property_id", id);
  done();
}

const MAX_PHOTOS = 8;
/**
 * Called after the browser has uploaded one compressed photo straight to Storage (guide 10.6).
 * The path must be in the uploader's own folder: {user id}/{property id}/{uuid}.jpg
 */
export async function addPhotoRow(id: string, path: string, caption: string): Promise<FormState> {
  const { supabase, user, p } = await managed(id);
  if (!new RegExp(`^${user.id}/${id}/[0-9a-f-]{36}\\.(jpg|webp)$`).test(path)) return { message: "Upload path not allowed." };
  if (p.photos.length >= MAX_PHOTOS) {
    await supabase.storage.from("property-photos").remove([path]);
    return { message: `Up to ${MAX_PHOTOS} photos.` };
  }
  const { error } = await supabase.from("property_photos").insert({
    property_id: id, storage_path: path, caption: caption.trim().slice(0, 60) || "Photo",
    sort_order: p.photos.length,
  });
  if (error) return { message: error.message };
  done();
  return { ok: true };
}

/** Deletes the row (RLS proves the user manages it), then the file. */
export async function deletePhoto(id: string, photoId: string) {
  const { supabase } = await managed(id);
  const { data } = await supabase.from("property_photos").delete().eq("id", photoId).eq("property_id", id).select("storage_path").maybeSingle();
  // Service role: an owner who claimed an admin-made listing doesn't own the admin's Storage folder.
  if (data) await supabaseAdmin().storage.from("property-photos").remove([data.storage_path]);
  done();
}

export async function movePhoto(id: string, photoId: string, dir: -1 | 1) {
  const { supabase, p } = await managed(id);
  const order = p.photos.map((x) => x.id);
  const i = order.indexOf(photoId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= order.length) return;
  [order[i], order[j]] = [order[j], order[i]];
  await Promise.all(order.map((pid, k) => supabase.from("property_photos").update({ sort_order: k }).eq("id", pid)));
  done();
}

export async function continueFromPhotos(id: string) {
  await managed(id);
  nextStep(id, "photos");
}

/** "Save as draft" on the steps where everything is already saved (units, photos, check). */
export async function saveAsDraft(id: string): Promise<FormState> {
  const { user, supabase, p } = await managed(id);
  return leaveAsDraft({ user, supabase }, id, p.status);
}

export async function submitForReview(id: string): Promise<FormState> {
  const { user, supabase, p } = await managed(id);
  const missing = [
    !p.contact && "contact details and costs",
    !p.pin_set && "the map pin",
    !p.rooms.length && "at least one bodim unit with a price range and size",
  ].filter(Boolean);
  if (missing.length) return { message: `Please add ${missing.join(", ")}.` };
  const isAdmin = user.role === "admin";
  // The admin's own listings go live straight away; owners' listings wait for review.
  const patch = isAdmin
    ? { status: "approved", rejection_reason: null, last_confirmed_at: nowIso() }
    : { status: "pending", last_confirmed_at: nowIso() };
  if (p.status !== patch.status) {
    const { error } = await supabase.from("properties").update(patch).eq("id", id);
    if (error) return { message: error.message };
    if (!isAdmin) await notifyAdminNewListing(id, p.title).catch(() => {});
  }
  done();
  redirect(isAdmin ? `/admin/listings/${id}` : "/owner?submitted=1");
}

export async function unpublish(id: string) {
  const { supabase, p } = await managed(id);
  if (p.status === "approved" || p.status === "pending") await supabase.from("properties").update({ status: "draft" }).eq("id", id);
  done();
}

// ---------- dashboard quick updates (guide 10.11) ----------
export async function changeVacancy(roomId: string, delta: 1 | -1) {
  const { supabase, r } = await roomOf(roomId);
  const vacant = Math.min(r.total_beds, Math.max(0, r.vacant_beds + delta));
  const status = vacant === 0 ? "occupied" : r.status === "occupied" ? "available" : r.status;
  await supabase.from("rooms").update({ vacant_beds: vacant, status }).eq("id", roomId);
  done();
}

export async function setRoomStatus(roomId: string, status: RoomStatus) {
  const { supabase, r } = await roomOf(roomId);
  const vacant = status === "occupied" ? 0 : r.vacant_beds === 0 ? 1 : r.vacant_beds;
  await supabase.from("rooms").update({ status, vacant_beds: vacant }).eq("id", roomId);
  done();
}

/** Capacity, available places, floor area and price of one bodim unit. */
export async function updateUnitBasics(roomId: string, _: FormState, fd: FormData): Promise<FormState> {
  const { supabase, r } = await roomOf(roomId);
  const maxPrice = maxRent(r.rent_basis ?? "person");
  const limits = unitLimits(r.unit_type ?? "room");
  const price = z.coerce.number().int().min(1000, "Enter a price").max(maxPrice, "That price is too high");
  const parsed = z.object({
    total_beds: z.coerce.number().int().min(1, "At least 1 person").max(limits.beds, `At most ${limits.beds} people`),
    vacant_beds: z.coerce.number().int().min(0),
    floor_area_sqft: z.coerce.number().int().min(30, "Enter the size in sq ft").max(limits.area, `At most ${limits.area} sq ft`),
    rent_min: price,
    rent_max: price,
    rent_note: z.string().trim().max(120).optional(),
  })
    .refine((v) => v.rent_max >= v.rent_min, { path: ["rent_max"], message: "Max must be at least min" })
    .refine((v) => v.vacant_beds <= v.total_beds, { path: ["vacant_beds"], message: "More than the capacity" })
    .safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const v = parsed.data;
  const status: RoomStatus = v.vacant_beds === 0 ? "occupied" : r.status === "reserved" ? "reserved" : "available";
  // A single room that now holds more people is a shared one.
  const room_type = v.total_beds > 1 ? "shared" : r.room_type;
  const { error } = await supabase.from("rooms").update({ ...v, rent_note: v.rent_note || null, status, room_type }).eq("id", roomId);
  if (error) return { message: error.message };
  done();
  return { ok: true, message: "Bodim unit updated." };
}

export async function confirmStillAccurate(id: string) {
  const { supabase } = await managed(id);
  await supabase.from("rooms").update({ confirmed_at: nowIso() }).eq("property_id", id); // every unit
  await supabase.from("properties").update({ last_confirmed_at: nowIso(), reminder_sent_at: null }).eq("id", id);
  done();
}

/** "No changes" on one bodim unit. SQL sets the time and refreshes the listing's own date too. */
export async function confirmUnit(roomId: string): Promise<FormState> {
  const { supabase } = await roomOf(roomId);
  const { data, error } = await supabase.from("rooms").update({ confirmed_at: nowIso() }).eq("id", roomId).select("id");
  if (error || !data?.length) return { message: "Couldn't save. Please try again." };
  done();
  return { ok: true };
}

export async function setEnquiryStatus(enquiryId: string, status: "new" | "replied" | "closed") {
  const { supabase } = await manager();
  await supabase.from("enquiries").update({ status }).eq("id", enquiryId); // RLS: can_manage(property)
  done();
}

// ---------- reviews (SQL: reply_to_review, flag_review) ----------
export async function replyToReview(reviewId: string, _: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await manager();
  const reply = String(fd.get("reply") ?? "").trim();
  if (reply.length > 800) return { errors: { reply: ["Keep it under 800 characters"] } };
  const { error } = await supabase.rpc("reply_to_review", { p_review: reviewId, p_reply: reply });
  if (error) return { message: error.message === "Not allowed" ? "Review not found." : error.message };
  done();
  return { ok: true, message: reply ? "Reply posted." : "Reply removed." };
}

export async function flagReview(reviewId: string, _: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await manager();
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 10) return { errors: { reason: ["Tell the admin what's wrong (10+ characters)"] } };
  const { error } = await supabase.rpc("flag_review", { p_review: reviewId, p_reason: reason });
  if (error) return { message: error.message === "Not allowed" ? "Review not found." : error.message };
  done();
  return { ok: true, message: "Sent to the admin. The review stays visible until they decide." };
}

// ---------- claim an admin-managed listing (SQL: claim_property) ----------
export async function claimProperty(_: FormState, fd: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect("/login?next=/owner/claim");
  const code = String(fd.get("code") ?? "").trim().toUpperCase();
  if (!code) return { errors: { code: ["Enter the code from our team"] } };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("claim_property", { p_code: code });
  if (error) return { errors: { code: [error.message === "Invalid code" ? "That code doesn't match any listing" : error.message] } };
  done();
  redirect("/owner?claimed=1");
}
