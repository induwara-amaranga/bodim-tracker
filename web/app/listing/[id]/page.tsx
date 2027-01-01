import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { approvedReviews, capacityOf, getListingForViewer, getProperty, myReviews } from "@/lib/data";
import { currentUser } from "@/lib/session";
import { BILL_LABEL, billLabel, CAMPUS, RENT_BASIS_LABEL, unitLabel } from "@/lib/constants";
import { cn, distanceLabel, freshness, haversine, lkr, priceRange, publicPoint, rentRange, shortDate, walkMinutes } from "@/lib/format";
import { areaPath, breadcrumbJsonLd, freeBeds, isLive, listingDescription, listingJsonLd, listingTitle, pageMeta } from "@/lib/seo";
import type { Property, Review } from "@/lib/types";
import { ContactButtons, EnquiryForm, ReportButton, ReviewSection } from "@/components/listing-actions";
import { FacilityList, FreshnessBadge, GenderBadge, PhotoTile, RatingInline, StatusBadge, UnitFeatures, UnitFreshness, UnitRating, VerifiedBadge } from "@/components/listing";
import { RatingSummary, ReviewItem } from "@/components/reviews";
import { ListingMap } from "@/components/map/lazy";
import { JsonLd } from "@/components/json-ld";
import { Icon } from "@/components/icons";
import { Badge, Card, CardHeader, Notice } from "@/components/ui";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ unit?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProperty((await params).id);
  if (!p || p.status !== "approved") return { title: "Boarding not found", robots: { index: false } };
  return pageMeta({
    title: listingTitle(p),
    description: listingDescription(p),
    path: `/listing/${p.id}`,
    image: p.photos[0]?.src,
    index: isLive(p),
  });
}

export default async function ListingPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { unit } = await searchParams; // "Rate this unit" links here
  const user = await currentUser();
  const p = await getListingForViewer(id);
  if (!p) notFound();

  const point = publicPoint(p.lat, p.lng, p.show_exact_location);
  const distance = p.pin_set ? haversine(point, CAMPUS) : null;
  const [reviews, mine] = await Promise.all([approvedReviews(p.id), user?.role === "student" ? myReviews(p.id, user.id) : []]);
  const free = freeBeds(p);
  const isManager = user && (user.role === "admin" || p.owner_id === user.id);
  const live = isLive(p);
  const rent = rentSummary(p);
  const picked = p.rooms.find((r) => r.id === unit)?.id;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      {live && (
        <>
          <JsonLd data={listingJsonLd(p)} />
          <JsonLd data={breadcrumbJsonLd([
            { name: "Home", path: "/" },
            p.area === "Other" ? { name: "Find a boarding", path: "/search" } : { name: p.area, path: areaPath(p.area) },
            { name: p.title, path: `/listing/${p.id}` },
          ])} />
        </>
      )}
      <Link href="/search" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <Icon name="arrowLeft" className="size-4" /> Back to search
      </Link>

      {isManager && (
        <Notice tone="blue" className="mb-4">
          You manage this listing. <StatusBadge status={p.status} />{" "}
          <Link className="font-medium underline" href={user.role === "admin" ? `/admin/listings/${p.id}` : `/owner/listings/${p.id}/edit/details`}>
            {user.role === "admin" ? "Open in admin" : "Edit listing"}
          </Link>
        </Notice>
      )}
      {live && freshness(p.last_confirmed_at) === "expired" && (
        <Notice tone="amber" className="mb-4">Not updated since {shortDate(p.last_confirmed_at)}. Ask the owner whether the prices and free beds are still right.</Notice>
      )}

      <Gallery p={p} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <GenderBadge g={p.gender_policy} />
              {p.verified_at && <VerifiedBadge />}
              <FreshnessBadge at={p.last_confirmed_at} long />
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{p.title}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
              <span className="flex items-center gap-1"><Icon name="pin" className="size-4" /> {p.area}{p.address_hint && ` · ${p.address_hint}`}</span>
              {distance != null && <span className="flex items-center gap-1"><Icon name="walk" className="size-4" /> {distanceLabel(distance)} from campus, ~{walkMinutes(distance)} min walk</span>}
            </p>
            <RatingInline avg={p.rating_avg} count={p.rating_count} className="mt-2" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Fact icon="bed" label="Free beds" value={String(free)} highlight />
            <Fact icon="users" label="Boarding holds" value={`${capacityOf(p)} people`} />
            <Fact icon="building" label="Bodim units" value={String(p.rooms.length)} />
            <Fact icon="calendar" label="Advance" value={p.advance_amount == null ? "Not given yet" : p.advance_amount ? lkr(p.advance_amount) : "None"} />
          </div>

          {p.description && <p className="whitespace-pre-line text-slate-700">{p.description}</p>}

          <Card>
            <CardHeader title="Bodim units" description={`This boarding holds up to ${capacityOf(p)} people in ${p.rooms.length} unit${p.rooms.length === 1 ? "" : "s"}.`} />
            <RoomsTable p={p} reviews={reviews} canRate={p.status === "approved" && !isManager && (!user || user.role === "student")} />
          </Card>

          <Card>
            <CardHeader title="Costs" />
            <CostBreakdown p={p} />
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-slate-900">Facilities</h2>
            <FacilityList keys={p.facilities} />
            {p.house_rules && (
              <>
                <h2 className="mb-2 mt-6 font-semibold text-slate-900">House rules</h2>
                <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                  {p.house_rules.split("\n").filter(Boolean).map((r) => <li key={r}>{r}</li>)}
                </ul>
              </>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Location</h2>
              {p.pin_set && <a
                href={`https://www.google.com/maps/search/?api=1&query=${point[0]},${point[1]}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
              >
                Open in Google Maps <Icon name="external" className="size-3.5" />
              </a>}
            </div>
            {p.pin_set ? <ListingMap point={point} approximate={!p.show_exact_location} /> : <p className="text-sm text-slate-500">Not marked on the map yet. Ask the owner for directions.</p>}
            {p.pin_set && !p.show_exact_location && <p className="mt-2 text-xs text-slate-500">The owner shows an approximate area (about 250 m). Ask them for the exact address.</p>}
          </Card>

          <Card id="reviews" className="p-5">
            <h2 className="mb-4 font-semibold text-slate-900">Student reviews</h2>
            <RatingSummary avg={p.rating_avg} count={p.rating_count} reviews={reviews} />
            {reviews.length > 0 && <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">{reviews.map((r) => <ReviewItem key={r.id} r={r} />)}</div>}
            <div className="mt-4 border-t border-slate-100 pt-4">
              <h3 className="mb-3 font-medium text-slate-900">{mine.length ? "Your reviews" : "Stayed here? Rate it and write a review"}</h3>
              {!user ? (
                <p className="text-sm text-slate-600">
                  <Link href={`/login?next=${encodeURIComponent(`/listing/${p.id}${picked ? `?unit=${picked}` : ""}#reviews`)}`} className="font-medium text-brand-700 hover:underline">Sign in as a student</Link> to rate and review this boarding.
                </p>
              ) : user.role !== "student" ? (
                <p className="text-sm text-slate-500">Only student accounts can review boardings.</p>
              ) : p.status !== "approved" ? null : (
                <ReviewSection key={picked} id={p.id} units={p.rooms.map((r) => ({ id: r.id, label: r.label }))} mine={mine} initialUnit={picked} />
              )}
            </div>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card className="p-5">
            <p className="text-sm text-slate-500">{rent.label}</p>
            <p className="text-2xl font-bold text-slate-900">{rent.range ? priceRange(rent.range.min, rent.range.max) : "Ask the owner"}</p>
            <p className="text-sm text-slate-500">{rent.range && "per month · "}{free} bed{free === 1 ? "" : "s"} free</p>
            <div className="mt-4">{p.status === "approved" ? <ContactButtons id={p.id} title={p.title} /> : <p className="text-sm text-slate-500">Contact buttons appear once the listing is live.</p>}</div>
            <p className="mt-3 text-xs text-slate-500">
              Never pay an advance before visiting. <Link href="/safety" className="underline">Safety tips</Link>
            </p>
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-slate-900">Send an enquiry</h2>
            <EnquiryForm id={p.id} signedIn={!!user} isStudent={user?.role === "student"} />
          </Card>
          <div className="px-1 text-sm text-slate-500">
            {p.verified_at && <p className="mb-2 flex items-start gap-1.5"><Icon name="shield" className="mt-0.5 size-4 text-brand-600" /> Verified on {shortDate(p.verified_at)}: our team spoke to the owner and checked the location.</p>}
            <ReportButton id={p.id} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function Gallery({ p }: { p: Property }) {
  const [first, ...rest] = p.photos;
  if (!first) return <PhotoTile photo={null} className="h-56 w-full rounded-xl" />;
  return (
    <div className="grid h-64 grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-xl sm:h-80">
      <PhotoTile photo={first} eager className="col-span-4 row-span-2 h-full w-full sm:col-span-2" />
      {rest.slice(0, 4).map((ph) => <PhotoTile key={ph.id} photo={ph} className="hidden h-full w-full sm:flex" />)}
    </div>
  );
}

function Fact({ icon, label, value, highlight }: { icon: Parameters<typeof Icon>[0]["name"]; label: string; value: string; highlight?: boolean }) {
  return (
    <div className={highlight ? "rounded-xl bg-green-50 p-3 ring-1 ring-green-200" : "rounded-xl bg-white p-3 ring-1 ring-slate-200"}>
      <p className="flex items-center gap-1 text-xs text-slate-500"><Icon name={icon} className="size-3.5" /> {label}</p>
      <p className={highlight ? "mt-1 text-lg font-semibold text-green-800" : "mt-1 text-lg font-semibold text-slate-900"}>{value}</p>
    </div>
  );
}

/** Per person, unless every unit is priced as a whole. */
function rentSummary(p: Property) {
  const priced = p.rooms.flatMap((r) => (r.rent_min != null && r.rent_max != null ? [{ basis: r.rent_basis, min: r.rent_min, max: r.rent_max }] : []));
  const whole = priced.length > 0 && priced.every((r) => r.basis === "unit");
  return whole
    ? { label: p.rooms.length === 1 ? "Rent for the whole unit" : "Rent per unit", range: { min: Math.min(...priced.map((r) => r.min)), max: Math.max(...priced.map((r) => r.max)) } }
    : { label: "Rent per person", range: rentRange(p.rooms) };
}

function RoomsTable({ p, reviews, canRate }: { p: Property; reviews: Review[]; canRate: boolean }) {
  if (!p.rooms.length) return <p className="p-5 text-sm text-slate-500">No bodim units added yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-5 py-2.5 font-medium">Unit</th>
            <th className="px-3 py-2.5 font-medium">Type</th>
            <th className="px-3 py-2.5 font-medium">Beds</th>
            <th className="px-3 py-2.5 font-medium">Free</th>
            <th className="px-3 py-2.5 font-medium">Size</th>
            <th className="px-5 py-2.5 font-medium">Price / month</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {p.rooms.map((r) => (
            <Fragment key={r.id}>
            <tr className={cn("border-b-0", r.status !== "available" && "text-slate-400")}>
              <td className="px-5 py-3">
                <p className="font-medium text-slate-900">{r.label}</p>
                <UnitRating reviews={reviews} roomId={r.id} className="mt-1" />
              </td>
              <td className="px-3 py-3">{unitLabel(r)}</td>
              <td className="px-3 py-3">{r.total_beds}</td>
              <td className="px-3 py-3">
                {r.status === "available" ? (
                  <span className="font-semibold text-green-700">{r.vacant_beds}</span>
                ) : (
                  <Badge tone={r.status === "reserved" ? "amber" : "slate"}>{r.status === "reserved" ? "Reserved" : "Full"}</Badge>
                )}
                {r.status === "available" && r.available_from > new Date().toISOString().slice(0, 10) && (
                  <p className="text-xs text-slate-500">from {shortDate(r.available_from)}</p>
                )}
              </td>
              <td className="px-3 py-3 whitespace-nowrap">{r.floor_area_sqft ? `${r.floor_area_sqft} sq ft` : "–"}</td>
              <td className="px-5 py-3">
                <p className="whitespace-nowrap font-medium text-slate-900">{priceRange(r.rent_min, r.rent_max)}</p>
                {r.rent_min != null && <p className="text-xs text-slate-500">{RENT_BASIS_LABEL[r.rent_basis]}</p>}
                {r.rent_note && <p className="text-xs text-slate-500">{r.rent_note}</p>}
              </td>
            </tr>
            <tr>
              <td colSpan={6} className="px-5 pb-3">
                <div className="sticky left-5 max-w-[calc(100vw-5rem)] space-y-2">
                  <UnitFeatures unit={r} />
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <UnitFreshness at={r.confirmed_at} />
                    {canRate && <Link href={`/listing/${p.id}?unit=${r.id}#reviews`} className="text-sm font-medium text-brand-700 hover:underline">Rate this unit</Link>}
                  </p>
                </div>
              </td>
            </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CostBreakdown({ p }: { p: Property }) {
  const { label, range } = rentSummary(p);
  // Each unit says whether the bill is included; the housing unit's own policy covers the rest.
  const bill = (policy: Property["electricity"], units: (boolean | undefined)[], note?: string) => {
    const all = (v: boolean) => units.length > 0 && units.every((u) => u === v);
    const text = all(true) ? BILL_LABEL.included
      : units.includes(true) && units.includes(false) ? "Included for some units only (see each one above)"
      : all(false) && policy === "included" ? BILL_LABEL.separate
      : billLabel(policy);
    return `${text}${note ? `: ${note}` : ""}`;
  };
  const rows: [string, string][] = [
    [label, range ? `${priceRange(range.min, range.max)} / month (see each unit above)` : "Not given yet"],
    ["Advance", p.advance_amount == null ? "Not given yet" : p.advance_amount ? `${lkr(p.advance_amount)}${p.advance_months ? ` (${p.advance_months} months)` : ""}` : "None"],
    ["Electricity", bill(p.electricity, p.rooms.map((r) => r.electricity_included), p.electricity_note)],
    ["Water", bill(p.water, p.rooms.map((r) => r.water_included), p.water_note)],
    ["Other", p.other_charges ?? "None"],
  ];
  return (
    <dl className="divide-y divide-slate-100 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[140px_1fr] gap-3 px-5 py-3">
          <dt className="text-slate-500">{k}</dt>
          <dd className="text-slate-800">{v}</dd>
        </div>
      ))}
      {range && p.advance_amount != null && (
        <div className="grid grid-cols-[140px_1fr] gap-3 bg-slate-50 px-5 py-3">
          <dt className="font-semibold text-slate-900">To move in</dt>
          <dd className="font-semibold text-slate-900">
            {priceRange(range.min + p.advance_amount, range.max + p.advance_amount)} <span className="font-normal text-slate-500">(first month + advance)</span>
          </dd>
        </div>
      )}
    </dl>
  );
}

