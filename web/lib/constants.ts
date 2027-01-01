import type { LatLng } from "./types";

export const SITE_NAME = "Bodim Tracker";
/** Owners confirm each bodim unit at least this often; after that it's marked "Not updated since" (SQL: freshness). */
export const CONFIRM_DAYS = 60;
/** Public contact details: footer, privacy, terms, structured data and llms.txt. */
export const CONTACT = { email: "info@bodimtracker.southsft.com", phone: "076 053 7926", phoneIntl: "+94760537926" } as const;
export const UNIVERSITY = { name: "University of Peradeniya", short: "UoP" } as const;
/** Reference point for distances. Check it in OpenStreetMap before launch. */
export const CAMPUS: LatLng = [7.2549, 80.5966];

export const AREAS = [
  "Peradeniya town",
  "Kandy Road",
  "Hindagala",
  "Gannoruwa",
  "Murutalawa",
  "Pilimathalawa",
  "Getambe",
  "Penideniya",
  "Angunawala",
  "Kuruduwatta",
  "Meewathura",
  "Other",
] as const;
export type Area = (typeof AREAS)[number];
export const areaSlug = (a: Area) => a.toLowerCase().replace(/ /g, "-");

export const FACILITIES = {
  wifi: "Wi-Fi",
  attached_bath: "Attached bathroom",
  meals: "Meals provided",
  kitchen: "Kitchen access",
  parking: "Bike/vehicle parking",
  laundry: "Washing machine",
  study_table: "Study table",
  fan: "Fan",
  water_24h: "24h water",
  cctv: "CCTV / security",
} as const;
export type FacilityKey = keyof typeof FACILITIES;
export const FACILITY_KEYS = Object.keys(FACILITIES) as [FacilityKey, ...FacilityKey[]];

export const GENDER_LABEL = { male: "Boys", female: "Girls", mixed: "Mixed" } as const;
/** Used when nobody typed a name. */
export const defaultTitle = (g: keyof typeof GENDER_LABEL, area: Area) =>
  `${g === "mixed" ? "Bodim" : `${GENDER_LABEL[g]}' bodim`} ${area === "Other" ? "near Peradeniya" : `in ${area}`}`;
export const ROOM_TYPE_LABEL = { single: "Single", shared: "Shared" } as const;
/** Kinds of bodim unit. Limits match the checks on public.rooms. */
export const UNIT_TYPE_LABEL = { house: "Whole house", floor: "Floor", annex: "Annex", room: "Room", other: "Other" } as const;
export type UnitType = keyof typeof UNIT_TYPE_LABEL;
export const UNIT_TYPES = Object.keys(UNIT_TYPE_LABEL) as [UnitType, ...UnitType[]];
export const unitLimits = (t: UnitType) => (t === "room" ? { beds: 12, area: 1000 } : { beds: 60, area: 20_000 });
export const unitLabel = (r: { unit_type: UnitType; room_type: "single" | "shared" }) =>
  r.unit_type === "room" ? `${ROOM_TYPE_LABEL[r.room_type]} room` : r.unit_type === "other" ? "Other unit" : UNIT_TYPE_LABEL[r.unit_type];
export const RENT_BASIS_LABEL = { person: "per person", unit: "for the whole unit" } as const;
export type RentBasis = keyof typeof RENT_BASIS_LABEL;
export const RENT_BASES = Object.keys(RENT_BASIS_LABEL) as [RentBasis, ...RentBasis[]];
/** Highest monthly price the database accepts. */
export const maxRent = (b: RentBasis) => (b === "unit" ? 2_000_000 : 200_000);
export const SANITARY_LABEL = {
  attached: "Attached bathroom",
  separate: "Private bathroom, not attached",
  shared: "Shared bathroom",
} as const;
export type SanitaryType = keyof typeof SANITARY_LABEL;
export const SANITARY_TYPES = Object.keys(SANITARY_LABEL) as [SanitaryType, ...SanitaryType[]];
export const BILL_LABEL = { included: "Included", separate: "Paid separately", fixed: "Fixed monthly charge" } as const;
export const billLabel = (b: keyof typeof BILL_LABEL | null) => (b ? BILL_LABEL[b] : "Not given yet");
export const REPORT_REASON_LABEL = {
  not_available: "No longer available",
  wrong_price: "Wrong price",
  fake_photos: "Photos don't match",
  wrong_location: "Wrong location",
  scam: "Looks like a scam",
  other: "Something else",
} as const;

/** Search radius in metres, for the sliders. */
export const MIN_RADIUS = 200, MAX_RADIUS = 10_000, DEFAULT_RADIUS = 1000;
export const DISTANCE_OPTIONS = [
  { value: 500, label: "500 m" },
  { value: 1000, label: "1 km" },
  { value: 2000, label: "2 km" },
  { value: 5000, label: "5 km" },
] as const;
