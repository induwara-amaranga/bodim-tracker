"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentUser } from "../session";
import { db, newId, nowIso } from "../store";
import { STEPS, type Step } from "../wizard";
import {
  contactStep, detailsStep, facilitiesStep, fieldErrors, formToObject, locationStep, roomSchema, type FormState,
} from "../schemas";
import { CAMPUS } from "../constants";
import type { Profile, Property, RoomStatus } from "../types";

// ---------- helpers ----------
async function manager() {
  const user = await currentUser();
  if (!user || (user.role !== "owner" && user.role !== "admin")) redirect("/login?next=/owner");
  return user;
}
/** SQL: can_manage(property). Owners manage their own listings, the admin manages all. */
function managed(user: Profile, propertyId: string): Property {
  const p = db().properties.find((x) => x.id === propertyId);
  if (!p || (user.role !== "admin" && p.owner_id !== user.id)) throw new Error("Not allowed");
  return p;
}
function roomOf(user: Profile, roomId: string) {
  for (const p of db().properties) {
    const r = p.rooms.find((x) => x.id === roomId);
    if (r) return { p: managed(user, p.id), r };
  }
  throw new Error("Room not found");
}
const touch = (p: Property) => { p.last_confirmed_at = nowIso(); }; // SQL: bump_confirmed trigger
const done = () => revalidatePath("/", "layout");
const nextStep = (id: string, step: Step) => redirect(`/owner/listings/${id}/edit/${STEPS[STEPS.indexOf(step) + 1]}`);

function claimCode() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
  return "PDN-" + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => abc[b % abc.length]).join("");
}

// ---------- wizard ----------
export async function createListing(_: FormState, fd: FormData): Promise<FormState> {
  const user = await manager();
  const parsed = detailsStep.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const isAdmin = user.role === "admin";
  const p: Property = {
    id: newId("p"), owner_id: isAdmin ? null : user.id, managed_by_admin: isAdmin, claim_code: isAdmin ? claimCode() : undefined,
    ...parsed.data, description: parsed.data.description ?? "",
    lat: CAMPUS[0], lng: CAMPUS[1], pin_set: false, show_exact_location: true,
    facilities: [], advance_amount: 0, electricity: "separate", water: "included", contact: null,
    status: "draft", last_confirmed_at: nowIso(), rating_avg: null, rating_count: 0, rooms: [], photos: [], created_at: nowIso(),
  };
  db().properties.push(p);
  done();
  nextStep(p.id, "details");
  return {};
}

export async function saveDetails(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const p = managed(await manager(), id);
  const parsed = detailsStep.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  Object.assign(p, parsed.data, { description: parsed.data.description ?? "" });
  done();
  nextStep(id, "details");
  return {};
}

export async function saveContact(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const p = managed(await manager(), id);
  const parsed = contactStep.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { contact_name, phone, whatsapp, ...costs } = parsed.data;
  Object.assign(p, costs, { contact: { name: contact_name, phone, whatsapp } });
  done();
  nextStep(id, "contact");
  return {};
}

export async function saveLocation(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const p = managed(await manager(), id);
  if (!fd.get("lat") || !fd.get("lng")) {
    return { errors: { lat: ["Tap the map or drag the pin to your boarding's gate first."] }, message: "Please place the pin." };
  }
  const parsed = locationStep.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  Object.assign(p, parsed.data, { pin_set: true });
  done();
  nextStep(id, "location");
  return {};
}

export async function saveFacilities(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const p = managed(await manager(), id);
  const parsed = facilitiesStep.safeParse(formToObject(fd, ["facilities"]));
  if (!parsed.success) return fieldErrors(parsed.error);
  Object.assign(p, parsed.data);
  done();
  nextStep(id, "facilities");
  return {};
}

/** Add (roomId = null) or edit a room. */
export async function saveRoom(id: string, roomId: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const p = managed(await manager(), id);
  const parsed = roomSchema.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const data = parsed.data;
  const status: RoomStatus = data.vacant_beds === 0 ? "occupied" : "available";
  if (roomId) {
    const r = p.rooms.find((x) => x.id === roomId);
    if (!r) return { message: "Room not found" };
    Object.assign(r, { rent_note: undefined }, data, { status: r.status === "reserved" && data.vacant_beds > 0 ? "reserved" : status });
  } else {
    p.rooms.push({ id: newId("r"), ...data, status });
  }
  touch(p);
  done();
  return { ok: true, message: roomId ? "Room updated." : "Room added." };
}

export async function deleteRoom(id: string, roomId: string) {
  const p = managed(await manager(), id);
  p.rooms = p.rooms.filter((r) => r.id !== roomId);
  touch(p);
  done();
}

const MAX_PHOTOS = 8;
/** One compressed photo per call (the guide uploads straight to Storage, one file at a time). */
export async function addPhoto(id: string, dataUrl: string, caption: string): Promise<FormState> {
  const p = managed(await manager(), id);
  if (p.photos.length >= MAX_PHOTOS) return { message: `Up to ${MAX_PHOTOS} photos.` };
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl) || dataUrl.length > 1_400_000) return { message: "That image is too large or not a photo." };
  p.photos.push({ id: newId("ph"), src: dataUrl, caption: caption.trim().slice(0, 60) || "Photo", hue: 200 });
  done();
  return { ok: true };
}

export async function deletePhoto(id: string, photoId: string) {
  const p = managed(await manager(), id);
  p.photos = p.photos.filter((x) => x.id !== photoId);
  done();
}

export async function movePhoto(id: string, photoId: string, dir: -1 | 1) {
  const p = managed(await manager(), id);
  const i = p.photos.findIndex((x) => x.id === photoId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= p.photos.length) return;
  [p.photos[i], p.photos[j]] = [p.photos[j], p.photos[i]];
  done();
}

export async function continueFromPhotos(id: string) {
  managed(await manager(), id);
  nextStep(id, "photos");
}

export async function submitForReview(id: string): Promise<FormState> {
  const user = await manager();
  const p = managed(user, id);
  const missing = [
    !p.contact && "contact details and costs",
    !p.pin_set && "the map pin",
    !p.rooms.length && "at least one room with a price range and size",
    p.photos.length < 3 && "at least 3 photos",
  ].filter(Boolean);
  if (missing.length) return { message: `Please add ${missing.join(", ")}.` };
  // The admin's own listings go live straight away; owners' listings wait for review.
  p.status = user.role === "admin" ? "approved" : "pending";
  p.rejection_reason = undefined;
  touch(p);
  done();
  redirect(user.role === "admin" ? `/admin/listings/${id}` : "/owner?submitted=1");
}

export async function unpublish(id: string) {
  const p = managed(await manager(), id);
  if (p.status === "approved" || p.status === "pending") p.status = "draft";
  done();
}

// ---------- dashboard quick updates ----------
export async function changeVacancy(roomId: string, delta: 1 | -1) {
  const { p, r } = roomOf(await manager(), roomId);
  r.vacant_beds = Math.min(r.total_beds, Math.max(0, r.vacant_beds + delta));
  r.status = r.vacant_beds === 0 ? "occupied" : r.status === "occupied" ? "available" : r.status;
  touch(p);
  done();
}

export async function setRoomStatus(roomId: string, status: RoomStatus) {
  const { p, r } = roomOf(await manager(), roomId);
  r.status = status;
  if (status === "occupied") r.vacant_beds = 0;
  if (status !== "occupied" && r.vacant_beds === 0) r.vacant_beds = 1;
  touch(p);
  done();
}

export async function updateRoomPrice(roomId: string, _: FormState, fd: FormData): Promise<FormState> {
  const { p, r } = roomOf(await manager(), roomId);
  const parsed = z.object({
    rent_min: z.coerce.number().int().min(1000, "Enter a price").max(200_000),
    rent_max: z.coerce.number().int().min(1000, "Enter a price").max(200_000),
    rent_note: z.string().trim().max(120).optional(),
  }).refine((v) => v.rent_max >= v.rent_min, { path: ["rent_max"], message: "Max must be at least min" }).safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  Object.assign(r, parsed.data, { rent_note: parsed.data.rent_note || undefined });
  touch(p);
  done();
  return { ok: true, message: "Price updated." };
}

export async function confirmStillAccurate(id: string) {
  const p = managed(await manager(), id);
  touch(p);
  done();
}

export async function setEnquiryStatus(enquiryId: string, status: "new" | "replied" | "closed") {
  const user = await manager();
  const e = db().enquiries.find((x) => x.id === enquiryId);
  if (!e) return;
  managed(user, e.property_id);
  e.status = status;
  done();
}

// ---------- reviews (SQL: reply_to_review, flag_review) ----------
export async function replyToReview(reviewId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await manager();
  const r = db().reviews.find((x) => x.id === reviewId && x.status === "approved");
  if (!r) return { message: "Review not found." };
  managed(user, r.property_id);
  const reply = String(fd.get("reply") ?? "").trim();
  if (reply.length > 800) return { errors: { reply: ["Keep it under 800 characters"] } };
  r.owner_reply = reply || undefined;
  r.owner_replied_at = reply ? nowIso() : undefined;
  done();
  return { ok: true, message: reply ? "Reply posted." : "Reply removed." };
}

export async function flagReview(reviewId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await manager();
  const r = db().reviews.find((x) => x.id === reviewId);
  if (!r) return { message: "Review not found." };
  managed(user, r.property_id);
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 10) return { errors: { reason: ["Tell the admin what's wrong (10+ characters)"] } };
  r.flagged_at = nowIso();
  r.flag_reason = reason.slice(0, 500);
  done();
  return { ok: true, message: "Sent to the admin. The review stays visible until they decide." };
}

// ---------- claim an admin-managed listing (SQL: claim_property) ----------
export async function claimProperty(_: FormState, fd: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect("/login?next=/owner/claim");
  const code = String(fd.get("code") ?? "").trim().toUpperCase();
  const p = db().properties.find((x) => x.claim_code && x.claim_code === code);
  if (!p) return { errors: { code: ["That code doesn't match any listing"] } };
  const profile = db().profiles.find((x) => x.id === user.id)!;
  if (profile.role === "student") profile.role = "owner";
  Object.assign(p, { owner_id: user.id, managed_by_admin: false, claim_code: undefined });
  done();
  redirect("/owner?claimed=1");
}
