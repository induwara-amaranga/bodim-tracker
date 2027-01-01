"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { AREAS, CAMPUS, DEFAULT_RADIUS, DISTANCE_OPTIONS, FACILITIES, FACILITY_KEYS } from "@/lib/constants";
import { cn } from "@/lib/format";
import { EMPTY_QUERY, nearString, toSearchString, type SearchQuery } from "@/lib/search-params";
import type { LatLng } from "@/lib/types";
import { Icon } from "../icons";
import { Button, Input } from "../ui";
import { Spinner } from "../forms";
import { PinPicker } from "../map/lazy";
import { RadiusSlider } from "./area-search";

type Opt<T> = { value: T; label: string };

function Segmented<T extends string | number | undefined>({ value, options, onChange, label }: { value: T; options: Opt<T>[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset transition",
            value === o.value ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Group({ title, children, hint }: { title: string; children: ReactNode; hint?: string }) {
  return (
    <fieldset className="border-b border-slate-100 py-4 first:pt-0 last:border-0">
      <legend className="mb-2 text-sm font-semibold text-slate-900">{title}</legend>
      {hint && <p className="-mt-1 mb-2 text-xs text-slate-500">{hint}</p>}
      {children}
    </fieldset>
  );
}

const num = (s: string) => (s.trim() === "" ? undefined : Math.max(0, Math.round(Number(s)))) || undefined;

export function FilterPanel({ initial, activeCount }: { initial: SearchQuery; activeCount: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState<SearchQuery>(initial);
  const [fromPin, setFromPin] = useState(!!initial.near);
  const set = <K extends keyof SearchQuery>(key: K, value: SearchQuery[K]) => setQ((prev) => ({ ...prev, [key]: value }));
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  const pin: LatLng = q.near ? (q.near.split(",").map(Number) as LatLng) : CAMPUS;

  function apply(next: SearchQuery = q) {
    const query = { ...next, near: fromPin ? next.near : undefined, page: 1 };
    startTransition(() => router.push(`/search${toSearchString(query)}`, { scroll: false }));
    setOpen(false);
  }
  function clear() {
    const empty = { ...EMPTY_QUERY, sort: q.sort, view: q.view };
    setQ(empty);
    setFromPin(false);
    startTransition(() => router.push(`/search${toSearchString(empty)}`, { scroll: false }));
    setOpen(false);
  }

  return (
    <>
      <Button variant="secondary" className="w-full lg:hidden" onClick={() => setOpen(true)}>
        <Icon name="sliders" className="size-4" /> Filters {activeCount > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-xs text-white">{activeCount}</span>}
      </Button>

      <div
        className={cn(
          open ? "fixed inset-0 z-50 flex flex-col bg-white" : "hidden",
          "lg:sticky lg:top-20 lg:z-auto lg:flex lg:max-h-[calc(100vh-6rem)] lg:flex-col lg:rounded-xl lg:border lg:border-slate-200 lg:bg-white lg:shadow-xs",
        )}
        role={open ? "dialog" : undefined}
        aria-modal={open || undefined}
        aria-label="Search filters"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="font-semibold text-slate-900">Filters</h2>
          <div className="flex items-center gap-1">
            <button type="button" onClick={clear} className="rounded-lg px-2 py-1 text-sm font-medium text-slate-500 hover:bg-slate-100">Clear all</button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Close filters">
              <Icon name="x" />
            </button>
          </div>
        </div>

        <form
          className="flex-1 overflow-y-auto px-4 py-4"
          onSubmit={(e) => { e.preventDefault(); apply(); }}
        >
          <Group title="Price per person / month" hint="Whole-unit prices are divided by the number of beds">
            <div className="flex items-center gap-2">
              <Input type="number" inputMode="numeric" min={0} step={500} placeholder="Min Rs." aria-label="Minimum rent"
                defaultValue={q.min_rent ?? ""} onChange={(e) => set("min_rent", num(e.target.value))} />
              <span className="text-slate-400">–</span>
              <Input type="number" inputMode="numeric" min={0} step={500} placeholder="Max Rs." aria-label="Maximum rent"
                defaultValue={q.max_rent ?? ""} onChange={(e) => set("max_rent", num(e.target.value))} />
            </div>
          </Group>

          <Group title="Room type">
            <Segmented label="Room type" value={q.room_type} onChange={(v) => set("room_type", v)}
              options={[{ value: undefined, label: "Any" }, { value: "single", label: "Single" }, { value: "shared", label: "Shared" }]} />
          </Group>

          <Group title="Free beds you need" hint="Coming with friends? Pick how many beds you need together.">
            <Segmented label="Free beds needed" value={q.beds} onChange={(v) => set("beds", v)}
              options={[1, 2, 3, 4].map((n) => ({ value: n, label: n === 4 ? "4+" : String(n) }))} />
          </Group>

          <Group title="Max people sharing a room">
            <Segmented label="Max people per room" value={q.room_beds} onChange={(v) => set("room_beds", v)}
              options={[{ value: undefined, label: "Any" }, ...[1, 2, 3, 4].map((n) => ({ value: n, label: n === 1 ? "Just me" : `≤ ${n}` }))]} />
          </Group>

          <Group title="Room size (floor area)">
            <Segmented label="Minimum floor area" value={q.size_min} onChange={(v) => set("size_min", v)}
              options={[{ value: undefined, label: "Any" }, ...[100, 150, 200].map((n) => ({ value: n, label: `${n}+ sq ft` }))]} />
          </Group>

          <Group title="Total people in the boarding" hint="Prefer a small, quiet place? Set a maximum.">
            <div className="flex items-center gap-2">
              <Input type="number" inputMode="numeric" min={1} placeholder="Min" aria-label="Minimum people in the boarding"
                defaultValue={q.people_min ?? ""} onChange={(e) => set("people_min", num(e.target.value))} />
              <span className="text-slate-400">–</span>
              <Input type="number" inputMode="numeric" min={1} placeholder="Max" aria-label="Maximum people in the boarding"
                defaultValue={q.people_max ?? ""} onChange={(e) => set("people_max", num(e.target.value))} />
            </div>
          </Group>

          <Group title="Who can stay">
            <Segmented label="Gender" value={q.gender} onChange={(v) => set("gender", v)}
              options={[{ value: undefined, label: "Any" }, { value: "male", label: "Boys" }, { value: "female", label: "Girls" }, { value: "mixed", label: "Mixed" }]} />
          </Group>

          <Group title="Location">
            <p className="mb-2 text-xs font-medium text-slate-600">Areas</p>
            <div className="grid grid-cols-2 gap-1.5">
              {AREAS.filter((a) => a !== "Other").map((a) => (
                <label key={a} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="size-4 accent-brand-600" checked={q.areas.includes(a)} onChange={() => set("areas", toggle(q.areas, a))} />
                  {a}
                </label>
              ))}
            </div>
            <p className="mb-2 mt-4 text-xs font-medium text-slate-600">Max distance</p>
            <Segmented label="Max distance" value={q.dist} onChange={(v) => set("dist", v)}
              options={[{ value: undefined, label: "Any" }, ...DISTANCE_OPTIONS.map((d) => ({ value: d.value as number, label: d.label }))]} />
            {q.dist && <div className="mt-3"><RadiusSlider value={q.dist} onChange={(v) => set("dist", v)} /></div>}
            <p className="mb-2 mt-4 text-xs font-medium text-slate-600">Measure distance from</p>
            <Segmented label="Measure distance from" value={fromPin ? "pin" : "campus"}
              onChange={(v) => {
                setFromPin(v === "pin");
                if (v === "pin") setQ((prev) => ({ ...prev, near: prev.near ?? nearString(CAMPUS), dist: prev.dist ?? DEFAULT_RADIUS }));
              }}
              options={[{ value: "campus", label: "Campus" }, { value: "pin", label: "A place I pick" }]} />
            {fromPin && (
              <div className="mt-3">
                <p className="mb-1.5 text-xs text-slate-500">Tap the map or drag the red pin to your faculty, tuition class or workplace.</p>
                <PinPicker value={pin} radius={q.dist} onChange={(p) => set("near", nearString(p))} className="h-56" />
              </div>
            )}
          </Group>

          <Group title="Facilities">
            <div className="grid grid-cols-2 gap-1.5">
              {FACILITY_KEYS.map((k) => (
                <label key={k} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="size-4 accent-brand-600" checked={q.f.includes(k)} onChange={() => set("f", toggle(q.f, k))} />
                  {FACILITIES[k]}
                </label>
              ))}
            </div>
          </Group>

          <Group title="Available by">
            <Input type="date" defaultValue={q.by ?? ""} onChange={(e) => set("by", e.target.value || undefined)} aria-label="Available by date" />
          </Group>

          <Group title="Student rating">
            <Segmented label="Minimum rating" value={q.rating} onChange={(v) => set("rating", v)}
              options={[{ value: undefined, label: "Any" }, { value: 3, label: "3★ +" }, { value: 4, label: "4★ +" }]} />
          </Group>
        </form>

        <div className="border-t border-slate-100 p-3">
          <Button className="w-full" onClick={() => apply()} disabled={pending}>
            {pending ? <Spinner /> : <Icon name="search" className="size-4" />} Show results
          </Button>
        </div>
      </div>
    </>
  );
}

export function SortSelect({ query }: { query: SearchQuery }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      Sort
      <select
        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
        value={query.sort}
        onChange={(e) => router.push(`/search${toSearchString(query, { sort: e.target.value as SearchQuery["sort"], page: 1 })}`, { scroll: false })}
      >
        <option value="distance">Nearest</option>
        <option value="price">Cheapest</option>
        <option value="rating">Best rated</option>
        <option value="fresh">Recently updated</option>
      </select>
    </label>
  );
}
