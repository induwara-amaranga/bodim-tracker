"use client";
import { useTransition, type ReactNode } from "react";
import { changeVacancy, confirmStillAccurate, flagReview, replyToReview, setRoomStatus, unpublish, updateRoomPrice } from "@/lib/actions/owner";
import { cn, priceRange } from "@/lib/format";
import type { Room, RoomStatus } from "@/lib/types";
import { ActionForm, Field, Spinner, SubmitButton } from "./forms";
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

export function PriceEditor({ room }: { room: Room }) {
  return (
    <details className="group">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        {room.floor_area_sqft} sq ft · <span className="font-medium text-slate-900">{priceRange(room.rent_min, room.rent_max)}</span> / month
        <Icon name="edit" className="size-3.5 text-slate-400" />
      </summary>
      <ActionForm action={updateRoomPrice.bind(null, room.id)} className="mt-2 grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end">
        <Field name="rent_min" label={<span className="text-xs">Min Rs.</span>}>
          <Input id="rent_min" name="rent_min" type="number" step={500} defaultValue={room.rent_min} />
        </Field>
        <Field name="rent_max" label={<span className="text-xs">Max Rs.</span>}>
          <Input id="rent_max" name="rent_max" type="number" step={500} defaultValue={room.rent_max} />
        </Field>
        <Field name="rent_note" label={<span className="text-xs">Note</span>} optional>
          <Input id="rent_note" name="rent_note" defaultValue={room.rent_note} placeholder="e.g. higher price with meals" />
        </Field>
        <SubmitButton size="sm">Save</SubmitButton>
      </ActionForm>
    </details>
  );
}

export function StillAccurateButton({ id, urgent }: { id: string; urgent: boolean }) {
  const { pending, run } = useAction();
  return (
    <Button variant={urgent ? "primary" : "secondary"} onClick={() => run(() => confirmStillAccurate(id))} disabled={pending} className="w-full sm:w-auto">
      {pending ? <Spinner /> : <Icon name="check" className="size-4" />} Everything is still accurate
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
