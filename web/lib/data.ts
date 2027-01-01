import "server-only";
// Read queries. They use the user-scoped Supabase client, so RLS decides what each viewer sees
// (guide section 5): the public gets approved listings only, owners also get their own.
import { cache } from "react";
import { nearPoint, type SearchQuery } from "./search-params";
import { supabaseServer } from "./supabase/server";
import { PROPERTY_SELECT, PUBLIC_PROPERTY_SELECT, photoUrl, toEnquiry, toProfile, toProperty, toReport, toReview } from "./rows";
import { daysSince } from "./format";
import { unitLabel, type Area } from "./constants";
import type { Profile, Property, Review, SearchRow } from "./types";

const PAGE = 12;
const MAX_ROWS = 50; // search_listings caps p_limit at 50
const DAY = 86_400_000;
const numOrNull = (v: unknown) => (v == null ? null : Number(v));
const isoAgo = (days: number) => new Date(Date.now() - days * DAY).toISOString();
export const capacityOf = (p: Property) => p.rooms.reduce((a, r) => a + r.total_beds, 0);

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** The university every listing belongs to (seeded row 'peradeniya', or UNIVERSITY_ID). */
export const universityId = cache(async (): Promise<string> => {
  const fromEnv = process.env.UNIVERSITY_ID?.trim();
  if (fromEnv && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fromEnv)) return fromEnv;
  const supabase = await supabaseServer();
  const { data } = await supabase.from("universities").select("id").eq("slug", "peradeniya").maybeSingle();
  if (!data) throw new Error("No university row. Run supabase/seed.sql in the Supabase SQL Editor.");
  return data.id;
});

// ---------- Search (RPC search_listings, guide 6.4) ----------
async function runSearch(q: SearchQuery, limit: number) {
  const supabase = await supabaseServer();
  const near = nearPoint(q);
  const { data, error } = await supabase.rpc("search_listings", {
    p_university: await universityId(),
    p_min_rent: q.min_rent ?? null,
    p_max_rent: q.max_rent ?? null,
    p_gender: q.gender ?? null,
    p_room_type: q.room_type ?? null,
    p_min_vacant: q.beds,
    p_max_room_beds: q.room_beds ?? null,
    p_min_area_sqft: q.size_min ?? null,
    p_min_people: q.people_min ?? null,
    p_max_people: q.people_max ?? null,
    p_areas: q.areas.length ? q.areas : null,
    p_near_lat: near?.[0] ?? null,
    p_near_lng: near?.[1] ?? null,
    p_max_distance_m: q.dist ?? null,
    p_facilities: q.f,
    p_available_by: q.by ?? null,
    p_min_rating: q.rating ?? null,
    p_sort: q.sort,
    p_limit: limit,
    p_offset: 0,
  });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Record<string, unknown>[];
  return {
    total: rows.length ? Number(rows[0].total_count) : 0,
    rows: rows.map((r): SearchRow => ({
      id: r.id as string,
      title: r.title as string,
      area: r.area as SearchRow["area"],
      gender_policy: r.gender_policy as SearchRow["gender_policy"],
      facilities: (r.facilities ?? []) as SearchRow["facilities"],
      min_rent: numOrNull(r.min_rent),
      max_rent: numOrNull(r.max_rent),
      vacant_beds: Number(r.vacant_beds),
      room_types: (r.room_types ?? []) as SearchRow["room_types"],
      min_area_sqft: numOrNull(r.min_area_sqft),
      max_area_sqft: numOrNull(r.max_area_sqft),
      capacity: Number(r.capacity),
      distance_m: Number(r.distance_m),
      lat: Number(r.lat),
      lng: Number(r.lng),
      rating_avg: r.rating_avg == null ? null : Number(r.rating_avg),
      rating_count: Number(r.rating_count ?? 0),
      last_confirmed_at: r.last_confirmed_at as string,
      verified: !!r.verified,
      cover: r.cover_path ? { id: r.cover_path as string, caption: "Cover photo", src: photoUrl(r.cover_path as string), hue: 210 } : null,
    })),
  };
}

/** Adds what kinds of unit are free, for the result cards. search_listings only knows single/shared. */
async function withUnits<T extends { rows: SearchRow[] }>(res: T, q: SearchQuery): Promise<T> {
  if (!res.rows.length) return res;
  const supabase = await supabaseServer();
  let query = supabase.from("rooms").select("property_id, unit_type, room_type")
    .in("property_id", res.rows.map((r) => r.id)).eq("status", "available").gte("vacant_beds", q.beds);
  if (q.room_type) query = query.eq("room_type", q.room_type);
  const { data } = await query; // on error the cards fall back to room_types
  const labels = new Map<string, Set<string>>();
  for (const u of data ?? []) labels.set(u.property_id, (labels.get(u.property_id) ?? new Set()).add(unitLabel(u)));
  return { ...res, rows: res.rows.map((r) => ({ ...r, unit_labels: [...(labels.get(r.id) ?? [])].sort() })) };
}

/** Every match (up to 50), for the map view. */
export const searchAll = async (q: SearchQuery) => (await withUnits(await runSearch(q, MAX_ROWS), q)).rows;

/** List view: 12 per "page", where page N shows the first N×12. */
export const searchListings = async (q: SearchQuery) => withUnits(await runSearch(q, Math.min(PAGE * q.page, MAX_ROWS)), q);

/** When nothing matches: which single filter, removed, brings back the most results? */
export async function loosenSuggestion(q: SearchQuery, candidates: { label: string; remove: Partial<SearchQuery> }[]) {
  const counts = await Promise.all(candidates.map(async (c) => ({ ...c, count: (await runSearch({ ...q, ...c.remove }, 1)).total })));
  return counts.filter((c) => c.count > 0).sort((a, b) => b.count - a.count)[0] ?? null;
}

// ---------- Single records ----------
export async function getProfile(id: string): Promise<Profile | undefined> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  return data ? toProfile(data) : undefined;
}

/** A listing as the current viewer may see it (RLS): public sees approved, owner/admin see their own incl. private details. */
export const getProperty = cache(async (id: string): Promise<Property | undefined> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("properties")
    .select(user ? PROPERTY_SELECT : PUBLIC_PROPERTY_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toProperty(data) : undefined;
});

/** Public view: approved listings for everyone; the owner and admin also see their own drafts (RLS does the check). */
export async function getListingForViewer(id: string) {
  return (await getProperty(id)) ?? null;
}

export async function approvedReviews(propertyId: string): Promise<Review[]> {
  const supabase = await supabaseServer();
  const rows = check(await supabase.from("reviews").select("*").eq("property_id", propertyId).eq("status", "approved").order("created_at", { ascending: false }));
  return (rows ?? []).map(toReview);
}

/** This student's reviews of the housing unit and its bodim units. */
export async function myReviews(propertyId: string, studentId: string) {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("reviews").select("*").eq("property_id", propertyId).eq("student_id", studentId);
  return (data ?? []).map(toReview);
}

export async function featuredListings(n = 3) {
  const q: SearchQuery = { beds: 1, areas: [], f: [], sort: "fresh", page: 1, view: "list" };
  return (await withUnits(await runSearch(q, n), q)).rows;
}

/** Every listing search engines should know about: all approved ones. */
export async function liveListingIndex() {
  const supabase = await supabaseServer();
  const rows = check(
    await supabase.from("properties").select("id, area, gender_policy, last_confirmed_at")
      .eq("status", "approved").order("last_confirmed_at", { ascending: false }),
  );
  return (rows ?? []) as { id: string; area: Area; gender_policy: Property["gender_policy"]; last_confirmed_at: string }[];
}

export async function siteStats() {
  const supabase = await supabaseServer();
  const [live, reviews] = await Promise.all([
    supabase.from("properties").select("id, area, rooms(vacant_beds, status)").eq("status", "approved"),
    supabase.from("reviews").select("id", { count: "exact", head: true }).eq("status", "approved"),
  ]);
  const props = (live.data ?? []) as { area: Area; rooms: { vacant_beds: number; status: string }[] }[];
  return {
    listings: props.length,
    areas: [...new Set(props.map((p) => p.area))],
    freeBeds: props.reduce((a, p) => a + p.rooms.reduce((b, r) => b + (r.status === "available" ? r.vacant_beds : 0), 0), 0),
    reviews: reviews.count ?? 0,
  };
}

// ---------- Owner ----------
export async function ownerProperties(ownerId: string): Promise<Property[]> {
  const supabase = await supabaseServer();
  const rows = check(await supabase.from("properties").select(PROPERTY_SELECT).eq("owner_id", ownerId).order("created_at", { ascending: false }));
  return (rows ?? []).map(toProperty);
}

export async function contactStats(propertyId: string, days = 30) {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("contact_events").select("kind").eq("property_id", propertyId).gte("created_at", isoAgo(days));
  const evts = data ?? [];
  return { whatsapp: evts.filter((e) => e.kind === "whatsapp").length, call: evts.filter((e) => e.kind === "call").length };
}

export async function enquiriesFor(propertyIds: string[]) {
  if (!propertyIds.length) return [];
  const supabase = await supabaseServer();
  const rows = check(await supabase.from("enquiries").select("*, properties(title)").in("property_id", propertyIds).order("created_at", { ascending: false }));
  return (rows ?? []).map(toEnquiry);
}

export async function enquiriesBy(studentId: string) {
  const supabase = await supabaseServer();
  const rows = check(await supabase.from("enquiries").select("*, properties(title)").eq("student_id", studentId).order("created_at", { ascending: false }));
  return (rows ?? []).map(toEnquiry);
}

export async function reviewsFor(propertyIds: string[]) {
  if (!propertyIds.length) return [];
  const supabase = await supabaseServer();
  const rows = check(await supabase.from("reviews").select("*, properties(title)").in("property_id", propertyIds).eq("status", "approved").order("created_at", { ascending: false }));
  return (rows ?? []).map(toReview);
}

export async function reviewsBy(studentId: string) {
  const supabase = await supabaseServer();
  const rows = check(await supabase.from("reviews").select("*, properties(title)").eq("student_id", studentId).order("created_at", { ascending: false }));
  return (rows ?? []).map(toReview);
}

// ---------- Admin (RLS: is_admin() sees everything) ----------
export async function adminOverview() {
  const supabase = await supabaseServer();
  const count = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0);
  const [pending, approved, stale, openReports, pendingReviews, contacts30] = await Promise.all([
    supabase.from("properties").select(PROPERTY_SELECT).eq("status", "pending").order("created_at"),
    count(supabase.from("properties").select("id", { count: "exact", head: true }).eq("status", "approved")),
    count(supabase.from("properties").select("id", { count: "exact", head: true }).eq("status", "approved").lt("last_confirmed_at", isoAgo(14))),
    count(supabase.from("listing_reports").select("id", { count: "exact", head: true }).is("resolved_at", null)),
    count(supabase.from("reviews").select("id", { count: "exact", head: true }).or("status.eq.pending,flagged_at.not.is.null")),
    count(supabase.from("contact_events").select("id", { count: "exact", head: true }).gte("created_at", isoAgo(30))),
  ]);
  return { pending: (pending.data ?? []).map(toProperty), approved, stale, openReports, pendingReviews, contacts30 };
}

export async function allProperties() {
  const supabase = await supabaseServer();
  const rows = check(await supabase.from("properties").select(PROPERTY_SELECT).order("created_at", { ascending: false }));
  return (rows ?? []).map(toProperty);
}

/** Listings whose owner gets no reminder emails (admin-managed, or no email address), oldest confirmation first. */
export async function staleCallList() {
  const supabase = await supabaseServer();
  const rows = check(
    await supabase.from("properties").select(PROPERTY_SELECT)
      .eq("status", "approved").lt("last_confirmed_at", isoAgo(7))
      .order("last_confirmed_at", { ascending: true }),
  );
  return (rows ?? []).map(toProperty).filter((p) => p.managed_by_admin || !p.owner_email);
}

export const USERS_SHOWN = 100;
/** Accounts, newest first, matched on name, username, email or phone. */
export async function adminUsers(search: string) {
  const supabase = await supabaseServer();
  let query = supabase.from("profiles").select("*, properties!properties_owner_id_fkey(id, title)", { count: "exact" })
    .order("created_at", { ascending: false }).limit(USERS_SHOWN);
  // Only characters that mean nothing in a PostgREST filter. "_" is a wildcard in LIKE, which is harmless here.
  const term = search.replace(/[^\p{L}\p{M}\p{N}@._ -]/gu, "").trim().slice(0, 60);
  if (term) {
    const digits = term.replace(/[\s-]/g, "").replace(/^(0|94)(?=\d)/, ""); // phones are stored as +94…
    const match = [`full_name.ilike."%${term}%"`, `username.ilike."%${term}%"`, `email.ilike."%${term}%"`];
    if (/^\d{3,}$/.test(digits)) match.push(`phone.ilike."%${digits}%"`);
    query = query.or(match.join(","));
  }
  const { data, error, count } = await query;
  if (error) throw new Error(error.message);
  return {
    total: count ?? 0,
    users: (data ?? []).map((r) => ({ ...toProfile(r), listings: (r.properties ?? []) as { id: string; title: string }[] })),
  };
}

export type ReviewSignals = { accountAgeDays: number | null; contacted: boolean; otherReviews: number; sameDay: number };

/** Pending and flagged reviews, oldest first, each with the signals that help spot fakes (guide 10.13). */
export async function reviewQueue(): Promise<(Review & { signals: ReviewSignals })[]> {
  const supabase = await supabaseServer();
  const rows = check(await supabase.from("reviews").select("*, properties(title)").or("status.eq.pending,flagged_at.not.is.null").order("created_at"));
  const queue = (rows ?? []).map(toReview);
  return Promise.all(queue.map(async (r) => ({ ...r, signals: await reviewSignals(r) })));
}

export async function reviewSignals(r: Review): Promise<ReviewSignals> {
  const supabase = await supabaseServer();
  const day = r.created_at.slice(0, 10);
  const [author, enq, taps, others, sameDay] = await Promise.all([
    supabase.from("profiles").select("created_at").eq("id", r.student_id).maybeSingle(),
    supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("student_id", r.student_id).eq("property_id", r.property_id),
    supabase.from("contact_events").select("id", { count: "exact", head: true }).eq("user_id", r.student_id).eq("property_id", r.property_id),
    supabase.from("reviews").select("id", { count: "exact", head: true }).eq("student_id", r.student_id).neq("id", r.id),
    supabase.from("reviews").select("id", { count: "exact", head: true }).eq("property_id", r.property_id).neq("id", r.id)
      .gte("created_at", `${day}T00:00:00Z`).lt("created_at", `${day}T23:59:59.999Z`),
  ]);
  return {
    accountAgeDays: author.data ? daysSince(author.data.created_at) : null,
    contacted: (enq.count ?? 0) + (taps.count ?? 0) > 0,
    otherReviews: others.count ?? 0,
    sameDay: sameDay.count ?? 0,
  };
}

export async function openReports() {
  const supabase = await supabaseServer();
  const rows = check(await supabase.from("listing_reports").select("*, properties(title)").is("resolved_at", null).order("created_at", { ascending: false }));
  return (rows ?? []).map(toReport);
}
