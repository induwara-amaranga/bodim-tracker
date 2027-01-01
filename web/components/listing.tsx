import Link from "next/link";
import { FACILITIES, GENDER_LABEL, ROOM_TYPE_LABEL, SANITARY_LABEL, type FacilityKey } from "@/lib/constants";
import { cn, distanceLabel, freshness, priceRange, shortDate, sqftRange, timeAgo, walkMinutes } from "@/lib/format";
import type { Gender, ListingStatus, Photo, Review, Room, SearchRow } from "@/lib/types";
import { Icon } from "./icons";
import { Badge, type Tone } from "./ui";

// ---------- Stars ----------
export function Stars({ value, className = "size-4" }: { value: number; className?: string }) {
  return (
    <span className="inline-flex text-amber-500" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="relative inline-block">
            <Icon name="star" className={cn(className, "text-slate-300")} fill="currentColor" stroke="none" />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Icon name="star" className={className} fill="currentColor" stroke="none" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

export function RatingInline({ avg, count, className }: { avg: number | null; count: number; className?: string }) {
  if (!count || avg == null) return <span className={cn("text-sm text-slate-500", className)}>No reviews yet</span>;
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm", className)}>
      <Icon name="star" className="size-4 text-amber-500" fill="currentColor" stroke="none" />
      <span className="font-semibold text-slate-900">{avg.toFixed(1)}</span>
      <span className="text-slate-500">({count} review{count === 1 ? "" : "s"})</span>
    </span>
  );
}

/** Star rating of one bodim unit, averaged from its own approved reviews (not those of the whole boarding). */
export function UnitRating({ reviews, roomId, className }: { reviews: Review[]; roomId: string; className?: string }) {
  const xs = reviews.filter((r) => r.room_id === roomId);
  const avg = xs.length ? Math.round((xs.reduce((a, r) => a + r.rating, 0) / xs.length) * 10) / 10 : 0;
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-sm", className)}>
      {xs.length ? (
        <>
          <Stars value={avg} />
          <span className="font-semibold text-slate-900">{avg.toFixed(1)}</span>
          <span className="text-slate-500">({xs.length})</span>
        </>
      ) : (
        <>
          <span aria-hidden="true" className="inline-flex"><Stars value={0} /></span>
          <span className="text-slate-500">Not rated yet</span>
        </>
      )}
    </span>
  );
}

// ---------- Badges ----------
export function FreshnessBadge({ at, long = false }: { at: string; long?: boolean }) {
  const f = freshness(at);
  const tone: Tone = { fresh: "green", aging: "slate", stale: "amber", expired: "red" }[f] as Tone;
  const label = f === "stale" ? `May be outdated · updated ${timeAgo(at)}` : f === "expired" ? `Not updated since ${shortDate(at)}` : `Updated ${timeAgo(at)}`;
  return <Badge tone={tone} icon="clock">{long || f !== "fresh" ? label : `Updated ${timeAgo(at)}`}</Badge>;
}

/** One bodim unit's own date: owners confirm each unit at least every 2 months. */
export function UnitFreshness({ at }: { at?: string }) {
  if (!at) return null;
  return freshness(at) === "expired"
    ? <Badge tone="amber" icon="alert">Not updated since {shortDate(at)}</Badge>
    : <Badge tone="green" icon="clock">Updated {timeAgo(at)}</Badge>;
}

export function VerifiedBadge() {
  return (
    <Badge tone="brand" icon="shield">
      <abbr title="Our team spoke to the owner by phone and checked the location" className="no-underline">Verified</abbr>
    </Badge>
  );
}

export function GenderBadge({ g }: { g: Gender }) {
  const tone: Tone = g === "female" ? "violet" : g === "male" ? "blue" : "slate";
  return <Badge tone={tone}>{GENDER_LABEL[g]}</Badge>;
}

const STATUS_TONE: Record<ListingStatus, Tone> = { draft: "slate", pending: "amber", approved: "green", rejected: "red", suspended: "red" };
const STATUS_LABEL: Record<ListingStatus, string> = { draft: "Draft", pending: "Waiting for review", approved: "Live", rejected: "Not approved", suspended: "Hidden by admin" };
export function StatusBadge({ status }: { status: ListingStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}

// ---------- Photos ----------
/** Uploaded photo, or a placeholder tile saying photos are on the way. */
export function PhotoTile({ photo, className, label = true, eager = false }: { photo: Photo | null; className?: string; label?: boolean; eager?: boolean }) {
  if (photo?.src) {
    // eslint-disable-next-line @next/next/no-img-element -- already compressed in the browser (guide 10.6)
    return <img src={photo.src} alt={photo.caption} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} className={cn("object-cover", className)} />;
  }
  const hue = photo?.hue ?? 210;
  return (
    <div
      role="img"
      aria-label={photo?.caption ?? "Photos uploading soon"}
      className={cn("relative flex items-end overflow-hidden", className)}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 45% 78%), hsl(${(hue + 40) % 360} 40% 62%))` }}
    >
      {photo ? (
        <Icon name="home" className="absolute left-1/2 top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 text-white/70" />
      ) : (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-2 text-center text-sm font-medium text-slate-800">
          <Icon name="camera" className="size-8" /> Photos uploading soon
        </span>
      )}
      {label && photo && <span className="m-2 rounded bg-black/35 px-1.5 py-0.5 text-[11px] font-medium text-white">{photo.caption}</span>}
    </div>
  );
}

export function FacilityList({ keys, className }: { keys: FacilityKey[]; className?: string }) {
  if (!keys.length) return <p className="text-sm text-slate-500">No facilities listed.</p>;
  return (
    <ul className={cn("grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3", className)}>
      {keys.map((k) => (
        <li key={k} className="flex items-center gap-2 text-slate-700">
          <Icon name="check" className="size-4 text-brand-600" />
          {FACILITIES[k]}
        </li>
      ))}
    </ul>
  );
}

/** Sanitary facilities, what the price includes, and the owner's notice for one bodim unit. */
export function UnitFeatures({ unit, className }: { unit: Room; className?: string }) {
  const included = ([["Food", unit.food_included], ["Water bill", unit.water_included], ["Electricity bill", unit.electricity_included]] as const)
    .filter(([, v]) => v != null);
  if (!unit.sanitary && !included.length && !unit.special_notice) return null;
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex flex-wrap gap-1.5">
        {unit.sanitary && <Badge>{SANITARY_LABEL[unit.sanitary]}</Badge>}
        {included.map(([name, yes]) => (
          <Badge key={name} tone={yes ? "green" : "slate"} icon={yes ? "check" : "x"}>{name} {yes ? "included" : "not included"}</Badge>
        ))}
      </div>
      {unit.sanitary_note && <p className="text-xs text-slate-500">Sanitary facilities: {unit.sanitary_note}</p>}
      {unit.special_notice && (
        <p className="whitespace-pre-line break-words rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900"><strong className="font-medium">Notice:</strong> {unit.special_notice}</p>
      )}
    </div>
  );
}

// ---------- Search result card ----------
export function ListingCard({ row, nearPin }: { row: SearchRow; nearPin?: boolean }) {
  const types = row.unit_labels?.length ? row.unit_labels.join(", ") : row.room_types.map((t) => ROOM_TYPE_LABEL[t]).join(" & ");
  return (
    <Link
      href={`/listing/${row.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition hover:border-brand-300 hover:shadow-md sm:flex-row"
    >
      <PhotoTile photo={row.cover && { ...row.cover, caption: `${row.title}, ${row.area}` }} className="h-44 w-full shrink-0 sm:h-auto sm:w-56" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <GenderBadge g={row.gender_policy} />
          {row.verified && <VerifiedBadge />}
          <FreshnessBadge at={row.last_confirmed_at} />
        </div>
        <div>
          <h3 className="font-semibold text-slate-900 group-hover:text-brand-700">{row.title}</h3>
          <p className="flex items-center gap-1 text-sm text-slate-500">
            <Icon name="pin" className="size-3.5" />
            {row.area} · {distanceLabel(row.distance_m)} from {nearPin ? "your pin" : "campus"} · ~{walkMinutes(row.distance_m)} min walk
          </p>
        </div>
        <p className="text-lg font-semibold text-slate-900">
          {row.min_rent == null ? <span className="text-base font-medium text-slate-600">Ask the owner for the price</span>
            : <>{priceRange(row.min_rent, row.max_rent)} <span className="text-sm font-normal text-slate-500">/ month per person</span></>}
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
          <span className="flex items-center gap-1 font-medium text-green-700">
            <Icon name="bed" className="size-4" /> {row.vacant_beds} bed{row.vacant_beds === 1 ? "" : "s"} free
          </span>
          <span className="flex items-center gap-1"><Icon name="ruler" className="size-4" /> {[types, sqftRange(row.min_area_sqft, row.max_area_sqft)].filter(Boolean).join(" · ")}</span>
          <span className="flex items-center gap-1"><Icon name="users" className="size-4" /> Up to {row.capacity} people</span>
        </div>
        <div className="mt-auto pt-1">
          <RatingInline avg={row.rating_avg} count={row.rating_count} />
        </div>
      </div>
    </Link>
  );
}
