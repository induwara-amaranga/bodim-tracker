"use client";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { revealContact, reportListing, sendEnquiry, submitReview, deleteReview } from "@/lib/actions/student";
import { REPORT_REASON_LABEL } from "@/lib/constants";
import { cn, displayPhone } from "@/lib/format";
import type { Review } from "@/lib/types";
import { ActionForm, Field, FieldError, Spinner, SubmitButton } from "./forms";
import { Icon } from "./icons";
import { Button, Input, Select, Textarea } from "./ui";

// ---------- WhatsApp / call (SQL: get_contact logs the tap) ----------
export function ContactButtons({ id, title }: { id: string; title: string }) {
  const [pending, start] = useTransition();
  const [shown, setShown] = useState<{ name: string; phone: string } | null>(null);
  const [error, setError] = useState("");

  function open(kind: "whatsapp" | "call") {
    start(async () => {
      const c = await revealContact(id, kind);
      if (!c) return setError("This listing is no longer available.");
      setShown({ name: c.name, phone: c.phone });
      const msg = encodeURIComponent(`Hi ${c.name}, I saw "${title}" on Bodim Tracker. Is a bed still available?`);
      window.location.href = kind === "whatsapp" ? `https://wa.me/${c.whatsapp.replace("+", "")}?text=${msg}` : `tel:${c.phone}`;
    });
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="whatsapp" onClick={() => open("whatsapp")} disabled={pending}>
          {pending ? <Spinner /> : <Icon name="whatsapp" className="size-4" />} WhatsApp
        </Button>
        <Button variant="secondary" onClick={() => open("call")} disabled={pending}>
          <Icon name="phone" className="size-4" /> Call
        </Button>
      </div>
      {shown && <p className="mt-2 text-center text-xs text-slate-500">{shown.name} · {displayPhone(shown.phone)}</p>}
      {error && <p className="mt-2 text-center text-xs text-red-600">{error}</p>}
    </div>
  );
}

// ---------- Enquiry ----------
export function EnquiryForm({ id, signedIn, isStudent }: { id: string; signedIn: boolean; isStudent: boolean }) {
  if (!signedIn) {
    return (
      <p className="text-sm text-slate-600">
        <Link href={`/login?next=/listing/${id}`} className="font-medium text-brand-700 hover:underline">Sign in</Link> to send the owner a message.
      </p>
    );
  }
  if (!isStudent) return <p className="text-sm text-slate-500">Enquiries are sent from student accounts.</p>;
  return (
    <ActionForm action={sendEnquiry.bind(null, id)} resetOnSuccess className="space-y-3">
      <Field name="message" label="Message to the owner">
        <Textarea id="message" name="message" rows={3} placeholder="Hi, is a bed free from next month? I'm a 2nd-year student…" />
      </Field>
      <Field name="student_phone" label="Your phone" optional hint="So the owner can call you back">
        <Input id="student_phone" name="student_phone" inputMode="tel" placeholder="07X XXX XXXX" />
      </Field>
      <SubmitButton icon="mail" className="w-full">Send enquiry</SubmitButton>
    </ActionForm>
  );
}

// ---------- Report ----------
export function ReportButton({ id }: { id: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button onClick={() => ref.current?.showModal()} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-red-600">
        <Icon name="flag" className="size-4" /> Report this listing
      </button>
      <dialog ref={ref} className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl p-0 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="font-semibold">Report this listing</h2>
          <button onClick={() => ref.current?.close()} aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100"><Icon name="x" /></button>
        </div>
        <ActionForm action={reportListing.bind(null, id)} resetOnSuccess className="space-y-3 p-5">
          <Field name="reason" label="What's wrong?">
            <Select id="reason" name="reason" defaultValue="">
              <option value="" disabled>Choose a reason</option>
              {Object.entries(REPORT_REASON_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field name="details" label="Details" optional>
            <Textarea id="details" name="details" rows={3} />
          </Field>
          <SubmitButton variant="danger" className="w-full">Send report</SubmitButton>
        </ActionForm>
      </dialog>
    </>
  );
}

// ---------- Review form ----------
function StarInput({ name, label, required, defaultValue }: { name: string; label: string; required?: boolean; defaultValue?: number }) {
  const [value, setValue] = useState(defaultValue ?? 0);
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <span className={cn("text-sm", required ? "font-medium text-slate-800" : "text-slate-600")}>{label}</span>
        <div className="flex items-center" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label={label}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={value === i}
              aria-label={`${i} star${i > 1 ? "s" : ""}`}
              onMouseEnter={() => setHover(i)}
              onClick={() => setValue(value === i && !required ? 0 : i)}
              className="p-0.5"
            >
              <Icon name="star" className={cn(required ? "size-7" : "size-5", i <= shown ? "text-amber-500" : "text-slate-300")} fill="currentColor" stroke="none" />
            </button>
          ))}
        </div>
      </div>
      <input type="hidden" name={name} value={value || ""} />
      <FieldError name={name} />
    </div>
  );
}

/** Pick a bodim unit (or the whole boarding), then rate it and comment. */
export function ReviewSection({ id, units, mine, initialUnit = "" }: { id: string; units: { id: string; label: string }[]; mine: Review[]; initialUnit?: string }) {
  const [unit, setUnit] = useState(initialUnit);
  const existing = mine.find((r) => (unit ? r.room_id === unit : !r.room_id && !r.unit_label));
  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">What are you reviewing?</span>
        <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="">The whole boarding</option>
          {units.map((u) => <option key={u.id} value={u.id}>{u.label}{mine.some((r) => r.room_id === u.id) ? " (reviewed)" : ""}</option>)}
        </Select>
      </label>
      <ReviewForm key={unit} id={id} roomId={unit || null} existing={existing} />
    </div>
  );
}

function ReviewForm({ id, roomId, existing }: { id: string; roomId: string | null; existing?: Review }) {
  const [editing, setEditing] = useState(!existing);
  const [pending, start] = useTransition();

  if (existing && !editing) {
    const label = { pending: "Waiting for a quick check", approved: "Published", rejected: "Not published" }[existing.status];
    return (
      <div className="rounded-lg bg-slate-50 p-4 text-sm">
        <p className="font-medium text-slate-800">Your review · <span className="font-normal text-slate-600">{label}</span></p>
        {existing.status === "rejected" && existing.rejection_reason && <p className="mt-1 text-red-700">Reason: {existing.rejection_reason}</p>}
        <p className="mt-2 text-slate-600">&ldquo;{existing.body}&rdquo;</p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEditing(true)}><Icon name="edit" className="size-4" /> Edit</Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => confirm("Delete your review?") && start(() => deleteReview(existing.id))}>
            <Icon name="trash" className="size-4" /> Delete
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ActionForm action={submitReview.bind(null, id, roomId)} onSuccess={() => setEditing(false)} className="space-y-4">
      <StarInput name="rating" label="Overall" required defaultValue={existing?.rating} />
      <div className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-2 sm:gap-x-6">
        <StarInput name="cleanliness" label="Cleanliness" defaultValue={existing?.cleanliness} />
        <StarInput name="value_for_money" label="Value for money" defaultValue={existing?.value_for_money} />
        <StarInput name="landlord" label="Landlord" defaultValue={existing?.landlord} />
        <StarInput name="safety" label="Safety" defaultValue={existing?.safety} />
      </div>
      <Field name="body" label="Your review" hint="What should other students know? Water, noise, the walk, the owner… No names or phone numbers of individuals.">
        <Textarea id="body" name="body" rows={4} defaultValue={existing?.body} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="stay_period" label="When did you stay?">
          <Input id="stay_period" name="stay_period" placeholder="e.g. 2024–2025 or Currently staying" defaultValue={existing?.stay_period} />
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
          <input type="checkbox" name="anonymous" className="size-4 accent-brand-600" defaultChecked={existing?.display_name === "Peradeniya student"} />
          Post anonymously
        </label>
      </div>
      <div className="flex gap-2">
        <SubmitButton icon="check">{existing ? "Update review" : "Post review"}</SubmitButton>
        {existing && <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>}
      </div>
      <p className="text-xs text-slate-500">Reviews are checked before they&apos;re published. Editing a review sends it for checking again.</p>
    </ActionForm>
  );
}
