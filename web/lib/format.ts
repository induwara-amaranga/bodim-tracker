import { CONFIRM_DAYS } from "./constants";
import type { LatLng, Room } from "./types";

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

const lkrFmt = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 });
export const lkr = (n: number) => `Rs. ${lkrFmt.format(n)}`;

export function priceRange(min: number | null, max: number | null) {
  if (min == null || max == null) return "Price not given yet";
  return min === max ? lkr(min) : `${lkr(min)} – ${lkrFmt.format(max)}`;
}

/** Per-person price, whichever way the owner set it (SQL: rooms.person_rent_min / max). */
export function rentPerPerson(r: Pick<Room, "rent_basis" | "rent_min" | "rent_max" | "total_beds">) {
  if (r.rent_min == null || r.rent_max == null) return null;
  const by = r.rent_basis === "unit" ? r.total_beds : 1;
  return { min: Math.round(r.rent_min / by), max: Math.round(r.rent_max / by) };
}

/** Lowest and highest per-person price across units, or null when no unit has a price. */
export function rentRange(rooms: Room[]) {
  const xs = rooms.flatMap((r) => rentPerPerson(r) ?? []);
  if (!xs.length) return null;
  return { min: Math.min(...xs.map((x) => x.min)), max: Math.max(...xs.map((x) => x.max)) };
}

export function sqftRange(min: number | null, max: number | null) {
  if (min == null || max == null) return null;
  return min === max ? `${min} sq ft` : `${min}–${max} sq ft`;
}

export function distanceLabel(m: number) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
}

/** Straight-line distance × 1.3 for real paths, at 80 m a minute. */
export const walkMinutes = (m: number) => Math.max(1, Math.round((m * 1.3) / 80));

export const DAY = 86_400_000;
export const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / DAY);

export function timeAgo(iso: string) {
  const d = daysSince(iso);
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.round(d / 7)} weeks ago`;
  return `${Math.round(d / 30)} months ago`;
}

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export type Freshness = "fresh" | "aging" | "stale" | "expired";
/** Same buckets as the SQL freshness() function. */
export function freshness(iso: string): Freshness {
  const d = (Date.now() - new Date(iso).getTime()) / DAY;
  return d <= 7 ? "fresh" : d <= 14 ? "aging" : d <= CONFIRM_DAYS ? "stale" : "expired";
}

export function haversine([lat1, lng1]: LatLng, [lat2, lng2]: LatLng) {
  const R = 6_371_000;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Public location: exact, or snapped to a ~200 m grid when the owner prefers (SQL: public_point). */
export function publicPoint(lat: number, lng: number, exact: boolean): LatLng {
  if (exact) return [lat, lng];
  const snap = (x: number) => Math.round(x / 0.002) * 0.002;
  return [snap(lat), snap(lng)];
}

/** 0771234567 / 94771234567 / +94 77 123 4567 → +94771234567 */
export function normalisePhone(s: string) {
  const t = s.replace(/[\s-]/g, "");
  if (t.startsWith("0")) return "+94" + t.slice(1);
  if (t.startsWith("94")) return "+" + t;
  return t;
}

export const displayPhone = (p: string) => p.replace(/^\+94(\d{2})(\d{3})(\d{4})$/, "0$1 $2 $3");
