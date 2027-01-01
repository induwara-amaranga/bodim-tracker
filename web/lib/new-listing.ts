import "server-only";
import { defaultTitle } from "./constants";
import { universityId } from "./data";
import type { QuickListing } from "./schemas";
import type { supabaseServer } from "./supabase/server";

export const point = (lat: number, lng: number) => `SRID=4326;POINT(${lng} ${lat})`;

export function claimCode() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
  return "PDN-" + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => abc[b % abc.length]).join("");
}

/** A housing unit with its contact and one bodim unit. RLS applies. All or nothing: a failure removes the housing unit again. */
export async function insertListing(
  supabase: Awaited<ReturnType<typeof supabaseServer>>, v: QuickListing,
  { ownerId, status }: { ownerId: string | null; status: "draft" | "pending" | "approved" },
): Promise<{ id: string; title: string } | { error: string }> {
  const title = v.title ?? defaultTitle(v.gender_policy, v.area);
  const { data: p, error } = await supabase.from("properties").insert({
    title, area: v.area, gender_policy: v.gender_policy, description: v.description ?? null,
    university_id: await universityId(), owner_id: ownerId, managed_by_admin: !ownerId, status,
  }).select("id").single();
  if (error) return { error: error.message };

  const contact = await supabase.from("property_private").insert({
    property_id: p.id, contact_name: v.contact_name, phone: v.phone, whatsapp: null,
    exact_location: point(v.lat, v.lng), pin_set: true,
    claim_code: ownerId ? null : claimCode(),
  });
  const vacant = v.vacant_beds ?? v.total_beds;
  const unit = contact.error ? contact : await supabase.from("rooms").insert({
    property_id: p.id, label: "Whole bodim", unit_type: "house",
    room_type: v.total_beds === 1 ? "single" : "shared",
    total_beds: v.total_beds, vacant_beds: vacant, status: vacant === 0 ? "occupied" : "available",
    rent_basis: v.rent_basis, rent_min: v.price, rent_max: v.price,
  });
  if (unit.error) {
    await supabase.from("properties").delete().eq("id", p.id);
    return { error: unit.error.message };
  }
  return { id: p.id, title };
}
