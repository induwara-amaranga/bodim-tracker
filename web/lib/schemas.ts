import { z } from "zod";
import { AREAS, FACILITY_KEYS, maxRent, RENT_BASES, SANITARY_TYPES, UNIT_TYPES, unitLimits } from "./constants";
import { normalisePhone } from "./format";

const PHONE_MSG = "Enter a Sri Lankan mobile number, e.g. 0771234567";
export const phoneLK = z.string().trim().transform(normalisePhone).pipe(z.string().regex(/^\+94\d{9}$/, PHONE_MSG));
const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

// ---------- Owner wizard ----------
export const detailsStep = z.object({
  title: z.string().trim().min(5, "At least 5 characters").max(80),
  area: z.enum(AREAS, { message: "Choose an area" }),
  description: optText(2000),
  gender_policy: z.enum(["male", "female", "mixed"], { message: "Choose who can stay" }),
});

export const contactStep = z.object({
  contact_name: z.string().trim().min(2, "Enter a contact name").max(60),
  phone: phoneLK,
  whatsapp: z.union([z.literal(""), phoneLK]).optional().transform((v) => v || undefined),
  advance_amount: z.coerce.number({ message: "Enter the advance (0 if none)" }).int().min(0).max(1_000_000),
  advance_months: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().min(0).max(12).optional()),
  electricity: z.enum(["included", "separate", "fixed"]),
  electricity_note: optText(120),
  water: z.enum(["included", "separate", "fixed"]),
  water_note: optText(120),
  other_charges: optText(300),
});

export const locationStep = z.object({
  lat: z.coerce.number().min(7.15, "Pin is outside the Peradeniya area").max(7.35, "Pin is outside the Peradeniya area"),
  lng: z.coerce.number().min(80.5, "Pin is outside the Peradeniya area").max(80.7, "Pin is outside the Peradeniya area"),
  address_hint: optText(120),
  show_exact_location: checkbox,
});

export const facilitiesStep = z.object({
  facilities: z.array(z.enum(FACILITY_KEYS)).default([]),
  house_rules: optText(1500),
});

export const roomSchema = z
  .object({
    label: z.string().trim().min(1, "Name the unit, e.g. Room A or Upstairs floor").max(40),
    unit_type: z.enum(UNIT_TYPES, { message: "What kind of unit is it?" }),
    room_type: z.enum(["single", "shared"], { message: "Single or shared?" }),
    total_beds: z.coerce.number().int().min(1),
    vacant_beds: z.coerce.number().int().min(0),
    floor_area_sqft: z.coerce.number({ message: "Enter the size" }).int().min(30, "Enter the size in sq ft"),
    rent_basis: z.enum(RENT_BASES, { message: "Per person or whole unit?" }),
    rent_min: z.coerce.number({ message: "Enter the monthly price" }).int().min(1000, "Enter the monthly price"),
    rent_max: z.coerce.number({ message: "Enter the maximum price" }).int().min(1000, "Enter the maximum price"),
    rent_note: optText(120),
    sanitary: z.enum(SANITARY_TYPES, { message: "Choose the sanitary facilities" }),
    sanitary_note: optText(120),
    food_included: checkbox,
    water_included: checkbox,
    electricity_included: checkbox,
    special_notice: optText(500),
    available_from: z.string().date("Pick a date"),
  })
  .superRefine((r, ctx) => {
    const max = unitLimits(r.unit_type);
    if (r.total_beds > max.beds) ctx.addIssue({ code: "custom", path: ["total_beds"], message: `At most ${max.beds} beds` });
    if (r.floor_area_sqft > max.area) ctx.addIssue({ code: "custom", path: ["floor_area_sqft"], message: `At most ${max.area} sq ft` });
  })
  .refine((r) => r.rent_max <= maxRent(r.rent_basis), { path: ["rent_max"], message: "That price is too high" })
  .refine((r) => r.vacant_beds <= r.total_beds, { path: ["vacant_beds"], message: "More than the capacity" })
  .refine((r) => r.room_type === "shared" || r.total_beds === 1, { path: ["total_beds"], message: "A single room has 1 bed" })
  .refine((r) => r.rent_max >= r.rent_min, { path: ["rent_max"], message: "Maximum must be at least the minimum" });

// ---------- Students ----------
export const enquirySchema = z.object({
  message: z.string().trim().min(5, "Write a short message").max(1000),
  student_phone: z.union([z.literal(""), phoneLK]).optional().transform((v) => v || undefined),
});

const stars = z.coerce.number().int().min(1).max(5);
const optStars = z.preprocess((v) => (v === "" || v == null ? undefined : v), stars.optional());
export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Choose an overall rating").max(5), // "" → 0 → error
  cleanliness: optStars,
  value_for_money: optStars,
  landlord: optStars,
  safety: optStars,
  body: z.string().trim().min(20, "Tell other students a little more (20+ characters)").max(1500),
  stay_period: z.string().trim().min(4, "e.g. 2025–2026 or Currently staying").max(40),
  anonymous: checkbox,
});

export const reportSchema = z.object({
  reason: z.enum(["not_available", "wrong_price", "fake_photos", "wrong_location", "scam", "other"], { message: "Choose a reason" }),
  details: optText(1000),
});

export type FieldErrors = Record<string, string[] | undefined>;
export type FormState = { ok?: boolean; message?: string; errors?: FieldErrors };

/** FormData → plain object, keeping repeated keys (checkbox groups) as arrays. */
export function formToObject(fd: FormData, arrays: string[] = []) {
  const out: Record<string, unknown> = {};
  for (const key of new Set(fd.keys())) {
    out[key] = arrays.includes(key) ? fd.getAll(key) : fd.get(key);
  }
  for (const key of arrays) out[key] ??= [];
  return out;
}

export function fieldErrors(error: z.ZodError): FormState {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    (errors[key] ??= []).push(issue.message);
  }
  return { errors, message: "Please fix the highlighted fields." };
}
