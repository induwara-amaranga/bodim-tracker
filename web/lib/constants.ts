import type { LatLng } from "./types";

export const SITE_NAME = "Bodim Tracker";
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
export const ROOM_TYPE_LABEL = { single: "Single", shared: "Shared" } as const;
export const BILL_LABEL = { included: "Included", separate: "Paid separately", fixed: "Fixed monthly charge" } as const;
export const REPORT_REASON_LABEL = {
  not_available: "No longer available",
  wrong_price: "Wrong price",
  fake_photos: "Photos don't match",
  wrong_location: "Wrong location",
  scam: "Looks like a scam",
  other: "Something else",
} as const;

export const DISTANCE_OPTIONS = [
  { value: 500, label: "500 m" },
  { value: 1000, label: "1 km" },
  { value: 2000, label: "2 km" },
  { value: 5000, label: "5 km" },
] as const;
