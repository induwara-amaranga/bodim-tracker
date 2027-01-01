"use client";
// Results map: tap a centre, choose a radius, then search inside that circle.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DEFAULT_RADIUS, MAX_RADIUS, MIN_RADIUS } from "@/lib/constants";
import { distanceLabel } from "@/lib/format";
import { nearPoint, nearString, toSearchString, type SearchQuery } from "@/lib/search-params";
import type { LatLng } from "@/lib/types";
import { Spinner } from "../forms";
import { Icon } from "../icons";
import type { MapListing } from "../map/leaflet-maps";
import { SearchMap } from "../map/lazy";
import { Button } from "../ui";

export function RadiusSlider({ value, onChange }: { value: number; onChange: (metres: number) => void }) {
  return (
    <label className="block text-sm text-slate-700">
      Within <strong className="font-semibold text-slate-900">{distanceLabel(value)}</strong>
      <input type="range" min={MIN_RADIUS} max={MAX_RADIUS} step={100} value={Math.min(value, MAX_RADIUS)} onChange={(e) => onChange(Number(e.target.value))}
        aria-label="Distance from the place" aria-valuetext={distanceLabel(value)} className="mt-1 block w-full accent-brand-600" />
    </label>
  );
}

/** Give it a key from the query, so it starts again from the URL after every search. */
export function AreaSearch({ q, rows }: { q: SearchQuery; rows: MapListing[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const applied = nearPoint(q);
  const [center, setCenter] = useState<LatLng | null>(applied);
  const [radius, setRadius] = useState(q.dist ?? DEFAULT_RADIUS);
  const [gpsError, setGpsError] = useState("");
  const changed = !!center && (nearString(center) !== q.near || radius !== q.dist);
  const go = (next: Partial<SearchQuery>) => start(() => router.push(`/search${toSearchString(q, { ...next, page: 1 })}`, { scroll: false }));
  const pick = (at: LatLng) => { setGpsError(""); setCenter(at); };
  const useGps = () =>
    navigator.geolocation.getCurrentPosition(
      (g) => pick([g.coords.latitude, g.coords.longitude]),
      () => setGpsError("Couldn't get your location. Tap the map instead."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );

  return (
    <>
      <div className="mb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-700">
            <strong className="font-semibold text-slate-900">Search around a place.</strong>{" "}
            {center ? "Drag the red pin or tap elsewhere to move it." : "Tap the map to choose the centre."}
          </p>
          <Button variant="ghost" size="sm" onClick={useGps}><Icon name="pin" className="size-4" /> Use my location</Button>
        </div>
        {gpsError && <p role="alert" className="mt-1 text-xs text-red-600">{gpsError}</p>}
      </div>
      {/* On the map, so choosing a place doesn't move the page. bottom-6 keeps the OpenStreetMap credit visible. */}
      <div className="relative isolate">
        <SearchMap rows={rows} near={center} radius={center ? radius : q.dist} fit={{ near: applied, radius: q.dist }} onPick={pick} />
        {center && (
          <div className="absolute inset-x-3 bottom-6 z-[1000] flex flex-col gap-2 rounded-xl bg-white p-3 shadow-lg ring-1 ring-slate-200 sm:flex-row sm:items-end sm:gap-4">
            <div className="flex-1"><RadiusSlider value={radius} onChange={setRadius} /></div>
            <div className="flex gap-2">
              <Button onClick={() => go({ near: nearString(center), dist: radius })} disabled={pending || !changed}>
                {pending ? <Spinner /> : <Icon name="search" className="size-4" />} Search this area
              </Button>
              <Button variant="secondary" disabled={pending} onClick={() => (applied ? go({ near: undefined, dist: undefined }) : setCenter(null))}>Clear</Button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
