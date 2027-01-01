import { z } from "zod";
import { AREAS, FACILITIES, FACILITY_KEYS, GENDER_LABEL, ROOM_TYPE_LABEL, type Area, type FacilityKey } from "./constants";
import { distanceLabel, lkr } from "./format";

type RawParams = Record<string, string | string[] | undefined>;

const many = z.union([z.string(), z.array(z.string())]).optional().transform((v) => (v ? [v].flat() : []));
const int = (min: number, max: number) =>
  z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(min).max(max).optional()).catch(undefined);

/** Every custom search filter, read from the URL. Invalid values are dropped, never fatal. */
export const searchSchema = z.object({
  min_rent: int(0, 200_000),
  max_rent: int(0, 200_000),
  room_type: z.enum(["single", "shared"]).optional().catch(undefined),
  beds: z.coerce.number().int().min(1).max(6).default(1).catch(1), // free beds needed
  room_beds: int(1, 12), // max people sharing a room
  size_min: int(30, 1000), // min floor area, sq ft
  people_min: int(1, 200), // total people the boarding holds
  people_max: int(1, 200),
  gender: z.enum(["male", "female", "mixed"]).optional().catch(undefined),
  areas: many.transform((xs) => xs.filter((x): x is Area => (AREAS as readonly string[]).includes(x))).catch([]),
  near: z.string().regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/).optional().catch(undefined), // "lat,lng"
  dist: int(100, 20_000), // metres
  f: many.transform((xs) => xs.filter((x): x is FacilityKey => (FACILITY_KEYS as string[]).includes(x))).catch([]),
  by: z.string().date().optional().catch(undefined),
  rating: z.coerce.number().min(1).max(5).optional().catch(undefined),
  sort: z.enum(["distance", "price", "rating", "fresh"]).default("distance").catch("distance"),
  page: z.coerce.number().int().min(1).max(20).default(1).catch(1),
  view: z.enum(["list", "map"]).default("list").catch("list"),
});
export type SearchQuery = z.infer<typeof searchSchema>;

export function parseSearch(raw: RawParams): SearchQuery {
  const q = searchSchema.parse(raw);
  if (q.min_rent != null && q.max_rent != null && q.min_rent > q.max_rent) [q.min_rent, q.max_rent] = [q.max_rent, q.min_rent];
  if (q.people_min != null && q.people_max != null && q.people_min > q.people_max) [q.people_min, q.people_max] = [q.people_max, q.people_min];
  return q;
}

export const nearPoint = (q: SearchQuery): [number, number] | null =>
  q.near ? (q.near.split(",").map(Number) as [number, number]) : null;

export const nearString = ([lat, lng]: readonly [number, number]) => `${lat.toFixed(5)},${lng.toFixed(5)}`;

const DEFAULTS: Partial<Record<keyof SearchQuery, unknown>> = { beds: 1, sort: "distance", page: 1, view: "list" };

/** Query → URL search string, leaving out defaults so shared links stay short. */
export function toSearchString(q: Partial<SearchQuery>, overrides: Partial<SearchQuery> = {}) {
  const merged = { ...q, ...overrides } as Partial<SearchQuery>;
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value == null || value === "" || DEFAULTS[key as keyof SearchQuery] === value) continue;
    if (Array.isArray(value)) value.forEach((v) => sp.append(key, String(v)));
    else sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export type ActiveFilter = { key: string; label: string; remove: Partial<SearchQuery> };

/** Human labels for the chips above the results. Each knows how to remove itself. */
export function activeFilters(q: SearchQuery): ActiveFilter[] {
  const out: ActiveFilter[] = [];
  if (q.min_rent != null || q.max_rent != null) {
    const label =
      q.min_rent != null && q.max_rent != null ? `${lkr(q.min_rent)} – ${lkr(q.max_rent)}`
      : q.max_rent != null ? `Up to ${lkr(q.max_rent)}` : `From ${lkr(q.min_rent!)}`;
    out.push({ key: "price", label, remove: { min_rent: undefined, max_rent: undefined } });
  }
  if (q.room_type) out.push({ key: "room_type", label: ROOM_TYPE_LABEL[q.room_type], remove: { room_type: undefined } });
  if (q.beds > 1) out.push({ key: "beds", label: `${q.beds}+ free beds`, remove: { beds: 1 } });
  if (q.room_beds) out.push({ key: "room_beds", label: q.room_beds === 1 ? "1 person per room" : `≤ ${q.room_beds} per room`, remove: { room_beds: undefined } });
  if (q.size_min) out.push({ key: "size_min", label: `≥ ${q.size_min} sq ft`, remove: { size_min: undefined } });
  if (q.people_min != null || q.people_max != null) {
    const label =
      q.people_min != null && q.people_max != null ? `${q.people_min}–${q.people_max} people`
      : q.people_max != null ? `Up to ${q.people_max} people` : `${q.people_min}+ people`;
    out.push({ key: "people", label: `Boarding: ${label}`, remove: { people_min: undefined, people_max: undefined } });
  }
  if (q.gender) out.push({ key: "gender", label: GENDER_LABEL[q.gender], remove: { gender: undefined } });
  for (const a of q.areas) out.push({ key: `area-${a}`, label: a, remove: { areas: q.areas.filter((x) => x !== a) } });
  if (q.dist) out.push({ key: "dist", label: `Within ${distanceLabel(q.dist)}${q.near ? " of your pin" : " of campus"}`, remove: { dist: undefined } });
  else if (q.near) out.push({ key: "near", label: "Distances from your pin", remove: { near: undefined } });
  for (const f of q.f) out.push({ key: `f-${f}`, label: FACILITIES[f], remove: { f: q.f.filter((x) => x !== f) } });
  if (q.by) out.push({ key: "by", label: `Available by ${q.by}`, remove: { by: undefined } });
  if (q.rating) out.push({ key: "rating", label: `${q.rating}★ and up`, remove: { rating: undefined } });
  return out;
}

export const EMPTY_QUERY: SearchQuery = searchSchema.parse({});
