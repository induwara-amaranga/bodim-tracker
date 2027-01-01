// Domain types. They mirror the Supabase schema (supabase/migrations); lib/rows.ts maps rows to them.
import type { Area } from "./constants";
import type { FacilityKey, RentBasis, SanitaryType, UnitType } from "./constants";

export type Role = "student" | "owner" | "admin";
export type Gender = "male" | "female" | "mixed";
export type RoomType = "single" | "shared";
export type RoomStatus = "available" | "reserved" | "occupied";
export type ListingStatus = "draft" | "pending" | "approved" | "rejected" | "suspended";
export type BillPolicy = "included" | "separate" | "fixed";
export type ReviewStatus = "pending" | "approved" | "rejected";
export type EnquiryStatus = "new" | "replied" | "closed";
export type ContactKind = "whatsapp" | "call";
export type ReportReason = "not_available" | "wrong_price" | "fake_photos" | "wrong_location" | "scam" | "other";
export type LatLng = [number, number];

export type Profile = {
  id: string;
  role: Role;
  full_name: string;
  username?: string;
  /** Empty until the user adds one. */
  email: string;
  phone?: string;
  whatsapp?: string;
  created_at: string;
};

/** One bodim unit of a housing unit (Property): a whole house, a floor, a room… Stored in the `rooms` table. */
export type Room = {
  id: string;
  label: string;
  unit_type: UnitType;
  /** For anything bigger than a room this only says whether it has one bed or more. */
  room_type: RoomType;
  total_beds: number;
  vacant_beds: number;
  /** null = not given yet. Same for the prices: both are set or neither is. */
  floor_area_sqft: number | null;
  /** What rent_min and rent_max cover: one person, or the whole unit. */
  rent_basis: RentBasis;
  rent_min: number | null;
  rent_max: number | null;
  rent_note?: string;
  attached_bath: boolean;
  // undefined = the owner hasn't said yet
  sanitary?: SanitaryType;
  sanitary_note?: string;
  food_included?: boolean;
  water_included?: boolean;
  electricity_included?: boolean;
  special_notice?: string;
  /** Last change, or "No changes" tap, by the owner. */
  confirmed_at?: string;
  available_from: string; // yyyy-mm-dd
  status: RoomStatus;
};

/** An uploaded photo (public Storage URL). `hue` colours the placeholder tile while it loads. */
export type Photo = { id: string; caption: string; src?: string; hue: number; path?: string };

export type Contact = { name: string; phone: string; whatsapp?: string };

export type Property = {
  id: string;
  owner_id: string | null;
  /** Owner's name, for the admin pages. */
  owner_name?: string;
  owner_username?: string;
  owner_email?: string;
  managed_by_admin: boolean;
  claim_code?: string;
  title: string;
  description: string;
  area: Area;
  address_hint?: string;
  /** Exact pin (private). The public point is derived from it, see publicPoint(). Meaningless until pin_set. */
  lat: number;
  lng: number;
  pin_set: boolean;
  show_exact_location: boolean;
  gender_policy: Gender;
  facilities: FacilityKey[];
  house_rules?: string;
  // null = the owner hasn't said yet
  advance_amount: number | null;
  advance_months?: number;
  electricity: BillPolicy | null;
  electricity_note?: string;
  water: BillPolicy | null;
  water_note?: string;
  other_charges?: string;
  contact: Contact | null;
  status: ListingStatus;
  rejection_reason?: string;
  verified_at?: string;
  verified_note?: string;
  last_confirmed_at: string;
  rating_avg: number | null;
  rating_count: number;
  rooms: Room[];
  photos: Photo[];
  created_at: string;
};

export type Review = {
  id: string;
  property_id: string;
  student_id: string;
  /** The bodim unit reviewed. No room_id and no unit_label = the whole housing unit. */
  room_id?: string;
  /** Kept after the owner deletes the unit. */
  unit_label?: string;
  display_name: string;
  rating: number;
  cleanliness?: number;
  value_for_money?: number;
  landlord?: number;
  safety?: number;
  body: string;
  stay_period: string;
  status: ReviewStatus;
  rejection_reason?: string;
  owner_reply?: string;
  owner_replied_at?: string;
  flagged_at?: string;
  flag_reason?: string;
  created_at: string;
  property_title?: string;
};

export type Enquiry = {
  id: string;
  property_id: string;
  student_id: string;
  student_name: string;
  student_phone?: string;
  message: string;
  status: EnquiryStatus;
  created_at: string;
  property_title?: string;
};

export type ContactEvent = { id: string; property_id: string; kind: ContactKind; user_id?: string; created_at: string };

export type ListingReport = {
  id: string;
  property_id: string;
  reporter_id?: string;
  reason: ReportReason;
  details?: string;
  resolved_at?: string;
  created_at: string;
  property_title?: string;
};

/** One row of search results (same shape as the search_listings RPC). */
export type SearchRow = {
  id: string;
  title: string;
  area: Area;
  gender_policy: Gender;
  facilities: FacilityKey[];
  // null = the owner hasn't given it yet
  min_rent: number | null;
  max_rent: number | null;
  vacant_beds: number;
  room_types: RoomType[];
  /** "Whole house", "Shared room"… of the units with free beds. */
  unit_labels?: string[];
  min_area_sqft: number | null;
  max_area_sqft: number | null;
  capacity: number;
  distance_m: number;
  lat: number;
  lng: number;
  rating_avg: number | null;
  rating_count: number;
  last_confirmed_at: string;
  verified: boolean;
  cover: Photo | null;
};
