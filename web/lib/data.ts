import "server-only";
// Read queries. Each function matches a Supabase query or RPC from the guide,
// so the pages stay the same when the sample store is replaced.
import { CAMPUS } from "./constants";
import { daysSince, haversine, publicPoint } from "./format";
import { nearPoint, type SearchQuery } from "./search-params";
import { db } from "./store";
import type { Profile, Property, Review, SearchRow } from "./types";

const PAGE = 12;
const visible = (p: Property) => p.status === "approved" && daysSince(p.last_confirmed_at) <= 30;
export const capacityOf = (p: Property) => p.rooms.reduce((a, r) => a + r.total_beds, 0);

/** Same logic as the search_listings RPC (guide 6.4). Room filters must hold for one room. */
export function searchAll(q: SearchQuery): SearchRow[] {
  const ref = nearPoint(q) ?? CAMPUS;
  const rows: SearchRow[] = [];
  for (const p of db().properties) {
    if (!visible(p)) continue;
    if (q.gender && p.gender_policy !== q.gender) continue;
    if (q.areas.length && !q.areas.includes(p.area)) continue;
    if (!q.f.every((f) => p.facilities.includes(f))) continue;
    if (q.rating && (p.rating_avg ?? 0) < q.rating) continue;
    const capacity = capacityOf(p);
    if (q.people_min != null && capacity < q.people_min) continue;
    if (q.people_max != null && capacity > q.people_max) continue;
    const [lat, lng] = publicPoint(p.lat, p.lng, p.show_exact_location);
    const distance = haversine([lat, lng], ref);
    if (q.dist && distance > q.dist) continue;

    const rooms = p.rooms.filter(
      (r) =>
        r.status === "available" &&
        r.vacant_beds >= Math.max(q.beds, 1) &&
        (q.max_rent == null || r.rent_min <= q.max_rent) && // price ranges overlap
        (q.min_rent == null || r.rent_max >= q.min_rent) &&
        (!q.room_type || r.room_type === q.room_type) &&
        (!q.room_beds || r.total_beds <= q.room_beds) &&
        (!q.size_min || r.floor_area_sqft >= q.size_min) &&
        (!q.by || r.available_from <= q.by),
    );
    if (!rooms.length) continue;

    rows.push({
      id: p.id, title: p.title, area: p.area, gender_policy: p.gender_policy, facilities: p.facilities,
      min_rent: Math.min(...rooms.map((r) => r.rent_min)),
      max_rent: Math.max(...rooms.map((r) => r.rent_max)),
      vacant_beds: rooms.reduce((a, r) => a + r.vacant_beds, 0),
      room_types: [...new Set(rooms.map((r) => r.room_type))],
      min_area_sqft: Math.min(...rooms.map((r) => r.floor_area_sqft)),
      max_area_sqft: Math.max(...rooms.map((r) => r.floor_area_sqft)),
      capacity, distance_m: Math.round(distance), lat, lng,
      rating_avg: p.rating_avg, rating_count: p.rating_count,
      last_confirmed_at: p.last_confirmed_at, verified: !!p.verified_at, cover: p.photos[0] ?? null,
    });
  }
  const by = {
    distance: (a: SearchRow, b: SearchRow) => a.distance_m - b.distance_m,
    price: (a: SearchRow, b: SearchRow) => a.min_rent - b.min_rent || a.distance_m - b.distance_m,
    rating: (a: SearchRow, b: SearchRow) =>
      (b.rating_avg ?? -1) - (a.rating_avg ?? -1) || b.rating_count - a.rating_count || a.distance_m - b.distance_m,
    fresh: (a: SearchRow, b: SearchRow) => b.last_confirmed_at.localeCompare(a.last_confirmed_at),
  }[q.sort];
  return rows.sort(by);
}

export function searchListings(q: SearchQuery) {
  const all = searchAll(q);
  return { rows: all.slice(0, PAGE * q.page), total: all.length };
}

/** When nothing matches: which single filter, removed, brings back the most results? */
export function loosenSuggestion(q: SearchQuery, candidates: { label: string; remove: Partial<SearchQuery> }[]) {
  let best: { label: string; remove: Partial<SearchQuery>; count: number } | null = null;
  for (const c of candidates) {
    const count = searchAll({ ...q, ...c.remove }).length;
    if (count > 0 && (!best || count > best.count)) best = { ...c, count };
  }
  return best;
}

export const getProfile = (id: string): Profile | undefined => db().profiles.find((p) => p.id === id);
export const getProperty = (id: string) => db().properties.find((p) => p.id === id);

/** Public view: approved listings for everyone; the owner and admin also see their own drafts. */
export function getListingForViewer(id: string, viewer?: Profile) {
  const p = getProperty(id);
  if (!p) return null;
  if (p.status === "approved") return p;
  if (viewer && (viewer.role === "admin" || p.owner_id === viewer.id)) return p;
  return null;
}

export const approvedReviews = (propertyId: string): Review[] =>
  db().reviews.filter((r) => r.property_id === propertyId && r.status === "approved").sort((a, b) => b.created_at.localeCompare(a.created_at));

export const myReview = (propertyId: string, studentId: string) =>
  db().reviews.find((r) => r.property_id === propertyId && r.student_id === studentId);

export const featuredListings = (n = 3) => searchAll({ ...emptyQuery(), sort: "fresh" }).slice(0, n);

export function siteStats() {
  const live = db().properties.filter(visible);
  return {
    listings: live.length,
    freeBeds: live.reduce((a, p) => a + p.rooms.reduce((b, r) => b + (r.status === "available" ? r.vacant_beds : 0), 0), 0),
    reviews: db().reviews.filter((r) => r.status === "approved").length,
  };
}

// ---------- Owner ----------
export const ownerProperties = (ownerId: string) =>
  db().properties.filter((p) => p.owner_id === ownerId).sort((a, b) => b.created_at.localeCompare(a.created_at));

export function contactStats(propertyId: string, days = 30) {
  const since = Date.now() - days * 86_400_000;
  const evts = db().contacts.filter((c) => c.property_id === propertyId && new Date(c.created_at).getTime() >= since);
  return { whatsapp: evts.filter((e) => e.kind === "whatsapp").length, call: evts.filter((e) => e.kind === "call").length };
}

export const enquiriesFor = (propertyIds: string[]) =>
  db().enquiries.filter((e) => propertyIds.includes(e.property_id)).sort((a, b) => b.created_at.localeCompare(a.created_at));

export const enquiriesBy = (studentId: string) =>
  db().enquiries.filter((e) => e.student_id === studentId).sort((a, b) => b.created_at.localeCompare(a.created_at));

export const reviewsFor = (propertyIds: string[]) =>
  db().reviews.filter((r) => propertyIds.includes(r.property_id) && r.status === "approved").sort((a, b) => b.created_at.localeCompare(a.created_at));

export const reviewsBy = (studentId: string) =>
  db().reviews.filter((r) => r.student_id === studentId).sort((a, b) => b.created_at.localeCompare(a.created_at));

// ---------- Admin ----------
export function adminOverview() {
  const d = db();
  const approved = d.properties.filter((p) => p.status === "approved");
  return {
    pending: d.properties.filter((p) => p.status === "pending"),
    approved: approved.length,
    stale: approved.filter((p) => daysSince(p.last_confirmed_at) > 14).length,
    openReports: d.reports.filter((r) => !r.resolved_at).length,
    pendingReviews: d.reviews.filter((r) => r.status === "pending" || r.flagged_at).length,
    contacts30: d.contacts.filter((c) => daysSince(c.created_at) <= 30).length,
  };
}

export const allProperties = () => [...db().properties].sort((a, b) => b.created_at.localeCompare(a.created_at));

/** Admin-managed listings to confirm by phone, oldest confirmation first. */
export const staleCallList = () =>
  db().properties
    .filter((p) => p.status === "approved" && p.managed_by_admin && daysSince(p.last_confirmed_at) > 7)
    .sort((a, b) => a.last_confirmed_at.localeCompare(b.last_confirmed_at));

export const reviewQueue = () =>
  db().reviews.filter((r) => r.status === "pending" || r.flagged_at).sort((a, b) => a.created_at.localeCompare(b.created_at));

/** Signals that help the admin spot fake reviews (guide 10.13). */
export function reviewSignals(r: Review) {
  const d = db();
  const author = getProfile(r.student_id);
  return {
    accountAgeDays: author ? daysSince(author.created_at) : null,
    contacted: d.enquiries.some((e) => e.student_id === r.student_id && e.property_id === r.property_id) ||
      d.contacts.some((c) => c.user_id === r.student_id && c.property_id === r.property_id),
    otherReviews: d.reviews.filter((x) => x.student_id === r.student_id && x.id !== r.id).length,
    sameDay: d.reviews.filter((x) => x.property_id === r.property_id && x.id !== r.id && x.created_at.slice(0, 10) === r.created_at.slice(0, 10)).length,
  };
}

export const openReports = () => db().reports.filter((r) => !r.resolved_at).sort((a, b) => b.created_at.localeCompare(a.created_at));

function emptyQuery(): SearchQuery {
  return { beds: 1, areas: [], f: [], sort: "distance", page: 1, view: "list" };
}
