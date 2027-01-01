import type { Property } from "./types";

/** What students would still want to know. Only the map pin is needed to go live. */
export function missingDetails(p: Property) {
  const units = (test: (r: Property["rooms"][number]) => boolean) => p.rooms.some(test);
  return ([
    ["rooms", "price", units((r) => r.rent_min == null)],
    ["rooms", "room size", units((r) => r.floor_area_sqft == null)],
    ["rooms", "bathroom", units((r) => !r.sanitary)],
    ["contact", "advance and bills", p.advance_amount == null || !p.electricity || !p.water],
    ["location", "map pin", !p.pin_set],
    ["facilities", "facilities", !p.facilities.length],
    ["photos", "photos", !p.photos.length],
  ] as [Step, string, boolean][]).filter(([, , missing]) => missing).map(([step, label]) => ({ step, label }));
}

export const STEPS = ["details", "contact", "location", "facilities", "rooms", "photos", "submit"] as const;
export type Step = (typeof STEPS)[number];

export const STEP_LABEL: Record<Step, string> = {
  details: "Details",
  contact: "Contact & costs",
  location: "Location",
  facilities: "Facilities & rules",
  rooms: "Bodim units & prices",
  photos: "Photos",
  submit: "Check & submit",
};

export const isStep = (s: string): s is Step => (STEPS as readonly string[]).includes(s);
