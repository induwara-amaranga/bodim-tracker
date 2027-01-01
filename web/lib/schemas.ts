import { z } from "zod";
import { AREAS, FACILITY_KEYS, maxRent, RENT_BASES, SANITARY_TYPES, UNIT_TYPES, unitLimits } from "./constants";
import { normalisePhone } from "./format";

const PHONE_MSG = "Enter a Sri Lankan mobile number, e.g. 0771234567";
export const phoneLK = z.string().trim().transform(normalisePhone).pipe(z.string().regex(/^\+94\d{9}$/, PHONE_MSG));
const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);
/** An empty box means "not known yet". */
const optNumber = (min: number, max: number, tooLow: string, tooHigh: string) =>
  z.preprocess((v) => (v == null || (typeof v === "string" && !v.trim()) ? null : v),
    z.coerce.number({ message: "Enter a number" }).int("Enter a whole number").min(min, tooLow).max(max, tooHigh).nullable());
const optArea = optNumber(30, 20_000, "Enter the size in sq ft", "That size is too big");
const optPrice = optNumber(1000, 2_000_000, "At least Rs. 1,000", "That price is too high");
const people = z.coerce.number({ message: "How many people can stay?" }).int().min(1, "How many people can stay?");
/** One price typed = a fixed price. */
const bothPrices = <T extends { rent_min: number | null; rent_max: number | null }>(r: T) =>
  ({ ...r, rent_min: r.rent_min ?? r.rent_max, rent_max: r.rent_max ?? r.rent_min });
const yesNo = z.enum(["yes", "no", ""]).optional().transform((v) => (v ? v === "yes" : null));
const bill = z.enum(["included", "separate", "fixed", ""]).optional().transform((v) => v || null);
const optTitle = z.string().trim().max(80).refine((s) => !s || s.length >= 5, "At least 5 characters, or leave it empty").optional().transform((v) => v || undefined);
const gender = z.enum(["male", "female", "mixed"], { message: "Choose who can stay" });
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

const PIN_MSG = "Pin is outside the Peradeniya area";
const coordinate = (min: number, max: number) => // an empty field would otherwise count as 0
  z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number({ message: "Mark the bodim on the map" }).min(min, PIN_MSG).max(max, PIN_MSG));
const pin = { lat: coordinate(7.15, 7.35), lng: coordinate(80.5, 80.7) };

// ---------- Quick add ----------
/** Required: contact name, phone, map pin, capacity and who can stay. Everything else can be added later. */
export const quickListingSchema = z
  .object({
    contact_name: z.string().trim().min(2, "Enter the owner's name").max(60),
    phone: phoneLK,
    total_beds: people.max(60, "At most 60 people"),
    gender_policy: gender,
    area: z.preprocess((v) => v || undefined, z.enum(AREAS).default("Other")),
    title: optTitle,
    vacant_beds: optNumber(0, 60, "Can't be less than 0", "More than the capacity"),
    price: optPrice,
    rent_basis: z.enum(RENT_BASES).default("person"),
    description: optText(2000),
    ...pin,
  })
  .refine((r) => r.vacant_beds == null || r.vacant_beds <= r.total_beds, { path: ["vacant_beds"], message: "More than the capacity" })
  .refine((r) => r.price == null || r.price <= maxRent(r.rent_basis), { path: ["price"], message: "That price is too high" });
export type QuickListing = z.infer<typeof quickListingSchema>;

// ---------- Owner wizard ----------
export const detailsStep = z.object({
  title: optTitle,
  area: z.enum(AREAS, { message: "Choose an area" }),
  description: optText(2000),
  gender_policy: gender,
});

export const contactStep = z.object({
  contact_name: z.string().trim().min(2, "Enter a contact name").max(60),
  phone: phoneLK,
  whatsapp: z.union([z.literal(""), phoneLK]).optional().transform((v) => v || undefined),
  advance_amount: optNumber(0, 1_000_000, "0 if there's no advance", "That's too high"),
  advance_months: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().min(0).max(12).optional()),
  electricity: bill,
  electricity_note: optText(120),
  water: bill,
  water_note: optText(120),
  other_charges: optText(300),
});

export const locationStep = z.object({
  ...pin,
  address_hint: optText(120),
  show_exact_location: checkbox,
});

export const facilitiesStep = z.object({
  facilities: z.array(z.enum(FACILITY_KEYS)).default([]),
  house_rules: optText(1500),
});

export const roomSchema = z
  .object({
    label: optText(40),
    unit_type: z.enum(UNIT_TYPES, { message: "What kind of unit is it?" }),
    room_type: z.enum(["single", "shared"], { message: "Single or shared?" }),
    total_beds: people,
    vacant_beds: z.coerce.number().int().min(0),
    floor_area_sqft: optArea,
    rent_basis: z.enum(RENT_BASES, { message: "Per person or whole unit?" }),
    rent_min: optPrice,
    rent_max: optPrice,
    rent_note: optText(120),
    sanitary: z.union([z.literal(""), z.enum(SANITARY_TYPES)]).optional().transform((v) => v || null),
    sanitary_note: optText(120),
    food_included: yesNo,
    water_included: yesNo,
    electricity_included: yesNo,
    special_notice: optText(500),
    available_from: z.union([z.literal(""), z.string().date("Pick a date")]).optional().transform((v) => v || new Date().toISOString().slice(0, 10)),
  })
  .transform(bothPrices)
  .superRefine((r, ctx) => {
    const max = unitLimits(r.unit_type);
    if (r.total_beds > max.beds) ctx.addIssue({ code: "custom", path: ["total_beds"], message: `At most ${max.beds} beds` });
    if ((r.floor_area_sqft ?? 0) > max.area) ctx.addIssue({ code: "custom", path: ["floor_area_sqft"], message: `At most ${max.area} sq ft` });
  })
  .refine((r) => (r.rent_max ?? 0) <= maxRent(r.rent_basis), { path: ["rent_max"], message: "That price is too high" })
  .refine((r) => r.vacant_beds <= r.total_beds, { path: ["vacant_beds"], message: "More than the capacity" })
  .refine((r) => r.room_type === "shared" || r.total_beds === 1, { path: ["total_beds"], message: "A single room has 1 bed" })
  .refine((r) => (r.rent_max ?? 0) >= (r.rent_min ?? 0), { path: ["rent_max"], message: "Maximum must be at least the minimum" });

/** The quick editor on the dashboards. The limits depend on the unit being edited. */
export const unitBasicsSchema = (limits: { beds: number; area: number }, maxPrice: number) => z
  .object({
    total_beds: people.max(limits.beds, `At most ${limits.beds} people`),
    vacant_beds: z.coerce.number().int().min(0),
    floor_area_sqft: optNumber(30, limits.area, "Enter the size in sq ft", `At most ${limits.area} sq ft`),
    rent_min: optNumber(1000, maxPrice, "At least Rs. 1,000", "That price is too high"),
    rent_max: optNumber(1000, maxPrice, "At least Rs. 1,000", "That price is too high"),
    rent_note: optText(120),
  })
  .transform(bothPrices)
  .refine((v) => (v.rent_max ?? 0) >= (v.rent_min ?? 0), { path: ["rent_max"], message: "Max must be at least min" })
  .refine((v) => v.vacant_beds <= v.total_beds, { path: ["vacant_beds"], message: "More than the capacity" });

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
