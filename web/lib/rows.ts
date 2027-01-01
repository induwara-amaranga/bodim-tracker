import "server-only";
// Database rows → the app's domain types (lib/types.ts). Supabase returns null for empty
// columns where the UI expects undefined, and numerics can arrive as strings.
import type { Enquiry, ListingReport, Photo, Profile, Property, Review, Room } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
const opt = <T,>(v: T | null | undefined) => (v == null ? undefined : v);
const num = (v: unknown) => (v == null ? null : Number(v));

const BUCKET = "property-photos";
export const photoUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;

/** Stable placeholder colour per photo, used while an image loads or when it's missing. */
const hueOf = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);

export function toProfile(r: Row): Profile {
  return {
    id: r.id,
    role: r.role,
    email: r.email ?? "",
    username: opt(r.username),
    // New accounts have no name until they set one.
    full_name: r.full_name || r.username || (r.email ? String(r.email).split("@")[0] : "Student"),
    phone: opt(r.phone),
    whatsapp: opt(r.whatsapp),
    created_at: r.created_at,
  };
}

export function toPhoto(r: Row): Photo {
  return { id: r.id, caption: r.caption ?? "Photo", src: photoUrl(r.storage_path), hue: hueOf(r.id), path: r.storage_path };
}

export function toRoom(r: Row): Room {
  return {
    id: r.id, label: r.label, room_type: r.room_type, total_beds: r.total_beds, vacant_beds: r.vacant_beds,
    floor_area_sqft: r.floor_area_sqft, rent_min: r.rent_min, rent_max: r.rent_max, rent_note: opt(r.rent_note),
    attached_bath: r.attached_bath, available_from: r.available_from, status: r.status,
    unit_type: r.unit_type ?? "room", rent_basis: r.rent_basis ?? "person", sanitary: opt(r.sanitary), sanitary_note: opt(r.sanitary_note),
    food_included: opt(r.food_included), water_included: opt(r.water_included), electricity_included: opt(r.electricity_included),
    special_notice: opt(r.special_notice), confirmed_at: opt(r.confirmed_at),
  };
}

/** Columns to select for a full Property. `property_private` is returned only to the owner and admin (RLS). */
export const PROPERTY_SELECT =
  "*, lat, lng, rooms(*), property_photos(*), property_private(*, exact_lat, exact_lng), owner:profiles!properties_owner_id_fkey(full_name, username, email)";
/** Same, for the public: never ask for private columns. */
export const PUBLIC_PROPERTY_SELECT = "*, lat, lng, rooms(*), property_photos(*)";

export function toProperty(r: Row): Property {
  // A one-to-one embed comes back as an object (or an array on older PostgREST versions).
  const priv: Row | null = Array.isArray(r.property_private) ? r.property_private[0] ?? null : r.property_private ?? null;
  const owner: Row | null = Array.isArray(r.owner) ? r.owner[0] ?? null : r.owner ?? null;
  const lat = priv?.exact_lat ?? r.lat;
  const lng = priv?.exact_lng ?? r.lng;
  return {
    id: r.id,
    owner_id: r.owner_id,
    owner_name: owner ? owner.full_name || owner.username || owner.email : undefined,
    owner_username: opt(owner?.username),
    owner_email: opt(owner?.email),
    managed_by_admin: r.managed_by_admin,
    claim_code: opt(priv?.claim_code),
    title: r.title,
    description: r.description ?? "",
    area: r.area,
    address_hint: opt(r.address_hint),
    lat: lat ?? 0,
    lng: lng ?? 0,
    pin_set: priv ? !!priv.pin_set : r.lat != null,
    show_exact_location: r.show_exact_location,
    gender_policy: r.gender_policy,
    facilities: r.facilities ?? [],
    house_rules: opt(r.house_rules),
    advance_amount: r.advance_amount ?? null,
    advance_months: num(r.advance_months) ?? undefined,
    electricity: r.electricity,
    electricity_note: opt(r.electricity_note),
    water: r.water,
    water_note: opt(r.water_note),
    other_charges: opt(r.other_charges),
    contact: priv ? { name: priv.contact_name, phone: priv.phone, whatsapp: opt(priv.whatsapp) } : null,
    status: r.status,
    rejection_reason: opt(r.rejection_reason),
    verified_at: opt(r.verified_at),
    verified_note: opt(r.verified_note),
    last_confirmed_at: r.last_confirmed_at,
    rating_avg: num(r.rating_avg),
    rating_count: r.rating_count ?? 0,
    rooms: ((r.rooms ?? []) as Row[]).map(toRoom).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
    photos: ((r.property_photos ?? []) as Row[]).sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at)).map(toPhoto),
    created_at: r.created_at,
  };
}

export function toReview(r: Row): Review {
  return {
    id: r.id, property_id: r.property_id, student_id: r.student_id, room_id: opt(r.room_id), unit_label: opt(r.unit_label),
    display_name: r.display_name, rating: r.rating,
    cleanliness: opt(r.cleanliness), value_for_money: opt(r.value_for_money), landlord: opt(r.landlord), safety: opt(r.safety),
    body: r.body, stay_period: r.stay_period, status: r.status, rejection_reason: opt(r.rejection_reason),
    owner_reply: opt(r.owner_reply), owner_replied_at: opt(r.owner_replied_at),
    flagged_at: opt(r.flagged_at), flag_reason: opt(r.flag_reason),
    created_at: r.created_at,
    property_title: opt(r.properties?.title),
  };
}

export function toEnquiry(r: Row): Enquiry {
  return {
    id: r.id, property_id: r.property_id, student_id: r.student_id, student_name: r.student_name ?? "Student",
    student_phone: opt(r.student_phone), message: r.message, status: r.status, created_at: r.created_at,
    property_title: opt(r.properties?.title),
  };
}

export function toReport(r: Row): ListingReport {
  return {
    id: r.id, property_id: r.property_id, reporter_id: opt(r.reporter_id), reason: r.reason, details: opt(r.details),
    resolved_at: opt(r.resolved_at), created_at: r.created_at, property_title: opt(r.properties?.title),
  };
}
