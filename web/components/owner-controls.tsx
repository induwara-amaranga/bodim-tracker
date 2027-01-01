"use client";
import { useState, useTransition, type ReactNode } from "react";
import { changeVacancy, confirmStillAccurate, confirmUnit, flagReview, replyToReview, setRoomStatus, unpublish, updateUnitBasics } from "@/lib/actions/owner";
import { maxRent, RENT_BASIS_LABEL, unitLimits } from "@/lib/constants";
import { cn, freshness, priceRange } from "@/lib/format";
import type { Room, RoomStatus } from "@/lib/types";
import { ActionForm, Field, FieldError, Spinner, SubmitButton } from "./forms";
import { Icon } from "./icons";
import { Button, Input, Textarea } from "./ui";

function useAction() {
  const [pending, start] = useTransition();
  return { pending, run: (fn: () => Promise<unknown>) => start(async () => { await fn(); }) };
}

export function VacancyStepper({ room }: { room: Room }) {
  const { pending, run } = useAction();
  return (
    <div className="flex items-center gap-1.5" aria-busy={pending}>
      <button
        onClick={() => run(() => changeVacancy(room.id, -1))}
        disabled={pending || room.vacant_beds === 0}
        className="grid size-9 place-items-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        aria-label={`One less free bed in ${room.label}`}
      >
        <Icon name="minus" className="size-4" />
      </button>
      <span className={cn("w-16 text-center text-sm font-semibold", room.vacant_beds ? "text-green-700" : "text-slate-500")}>
        {pending ? <Spinner /> : `${room.vacant_beds} free`}
      </span>
      <button
        onClick={() => run(() => changeVacancy(room.id, 1))}
        disabled={pending || room.vacant_beds >= room.total_beds}
        className="grid size-9 place-items-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        aria-label={`One more free bed in ${room.label}`}
      >
        <Icon name="plus" className="size-4" />
      </button>
    </div>
  );
}

const STATUS: { value: RoomStatus; label: string }[] = [
  { value: "available", label: "Available" },
  { value: "reserved", label: "Reserved" },
  { value: "occupied", label: "Full" },
];
export function RoomStatusPicker({ room }: { room: Room }) {
  const { pending, run } = useAction();
  return (
    <div className="flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs" aria-busy={pending}>
      {STATUS.map((s) => (
        <button
          key={s.value}
          onClick={() => run(() => setRoomStatus(room.id, s.value))}
          disabled={pending}
          className={cn("rounded-md px-2 py-1 font-medium", room.status === s.value ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

/** Quick edit for one bodim unit: capacity, available places, floor area and price. The rest is in the full form. */
export function UnitQuickEditor({ room }: { room: Room }) {
  const max = unitLimits(room.unit_type);
  const num = (name: string, label: string, value: number | null, limit: number, step = 1) => (
    <div>
      <label>
        <span className="mb-1.5 block text-xs font-medium text-slate-700">{label}</span>
        <Input key={value} name={name} type="number" min={0} max={limit} step={step} defaultValue={value ?? ""} />
      </label>
      <FieldError name={name} />
    </div>
  );
  return (
    <details className="group">
      <summary className="inline-flex cursor-pointer list-none flex-wrap items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        {room.floor_area_sqft && <>{room.floor_area_sqft} sq ft · </>}<span className="font-medium text-slate-900">{priceRange(room.rent_min, room.rent_max)}</span>
        {room.rent_min != null && <> / month {RENT_BASIS_LABEL[room.rent_basis]}</>}
        <Icon name="edit" className="size-3.5 text-slate-400" />
      </summary>
      <ActionForm action={updateUnitBasics.bind(null, room.id)} className="mt-2 space-y-3 rounded-lg bg-slate-50 p-3">
        <div className="grid gap-2 sm:grid-cols-3">
          {num("total_beds", "Capacity (people)", room.total_beds, max.beds)}
          {num("vacant_beds", "Available places", room.vacant_beds, max.beds)}
          {num("floor_area_sqft", "Floor area (sq ft)", room.floor_area_sqft, max.area)}
          {num("rent_min", "Min price (Rs.)", room.rent_min, maxRent(room.rent_basis), 500)}
          {num("rent_max", "Max price (Rs.)", room.rent_max, maxRent(room.rent_basis), 500)}
          <div>
            <label>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">Price note (optional)</span>
              <Input name="rent_note" maxLength={120} defaultValue={room.rent_note} placeholder="e.g. higher price with meals" />
            </label>
            <FieldError name="rent_note" />
          </div>
        </div>
        <SubmitButton size="sm">Save</SubmitButton>
      </ActionForm>
    </details>
  );
}

/** Marks one bodim unit as up to date without editing it. */
export function NoChangesButton({ room }: { room: Room }) {
  const { pending, run } = useAction();
  const [error, setError] = useState("");
  const due = !!room.confirmed_at && freshness(room.confirmed_at) === "expired";
  return (
    <span className="inline-flex items-center gap-2">
      <Button size="sm" variant={due ? "primary" : "secondary"} disabled={pending} aria-label={`No changes to ${room.label}`}
        onClick={() => run(async () => setError((await confirmUnit(room.id)).message ?? ""))}>
        {pending ? <Spinner /> : <Icon name="check" className="size-4" />} No changes
      </Button>
      {error && <span role="alert" className="text-xs text-red-600">{error}</span>}
    </span>
  );
}

export function StillAccurateButton({ id, urgent }: { id: string; urgent: boolean }) {
  const { pending, run } = useAction();
  return (
    <Button variant={urgent ? "primary" : "secondary"} onClick={() => run(() => confirmStillAccurate(id))} disabled={pending} className="w-full sm:w-auto">
      {pending ? <Spinner /> : <Icon name="check" className="size-4" />} No changes in any unit
    </Button>
  );
}

/** Admin: the details are still right (e.g. after a phone call). Dates the listing and all its units today. */
export function MarkUpdatedButton({ id, title, compact }: { id: string; title: string; compact?: boolean }) {
  const { pending, run } = useAction();
  return (
    <Button variant={compact ? "secondary" : "primary"} size="sm" onClick={() => run(() => confirmStillAccurate(id))} disabled={pending} aria-label={`Mark ${title} as updated`}>
      {pending ? <Spinner /> : <Icon name="check" className="size-4" />} Mark updated
    </Button>
  );
}

export function UnpublishButton({ id, children }: { id: string; children: ReactNode }) {
  const { pending, run } = useAction();
  return (
    <Button variant="ghost" size="sm" disabled={pending} onClick={() => confirm("Take this listing off the site? You can submit it again later.") && run(() => unpublish(id))}>
      {children}
    </Button>
  );
}

export function ReplyForm({ reviewId, current }: { reviewId: string; current?: string }) {
  return (
    <ActionForm action={replyToReview.bind(null, reviewId)} className="mt-3 space-y-2">
      <Field name="reply" label={<span className="text-xs">{current ? "Edit your public reply" : "Reply publicly"}</span>}>
        <Textarea id={`reply-${reviewId}`} name="reply" rows={2} defaultValue={current} placeholder="Thank the student, or explain what you've fixed. Keep it polite." className="min-h-16" />
      </Field>
      <SubmitButton size="sm" icon="chat">{current ? "Update reply" : "Post reply"}</SubmitButton>
    </ActionForm>
  );
}

export function FlagForm({ reviewId, flagged }: { reviewId: string; flagged: boolean }) {
  if (flagged) return <p className="mt-2 text-xs text-amber-700">You asked the admin to check this review.</p>;
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-800">Ask the admin to check this review</summary>
      <ActionForm action={flagReview.bind(null, reviewId)} className="mt-2 space-y-2">
        <Field name="reason" label={<span className="text-xs">What&apos;s wrong with it?</span>}>
          <Textarea id={`flag-${reviewId}`} name="reason" rows={2} className="min-h-16" placeholder="e.g. This person never stayed here" />
        </Field>
        <SubmitButton size="sm" variant="secondary" icon="flag">Send to admin</SubmitButton>
      </ActionForm>
    </details>
  );
}
