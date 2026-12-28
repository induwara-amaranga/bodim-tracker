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
