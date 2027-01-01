"use client";
import { deleteListing, moderateReview, reviewListing, setListingHidden, setUserPassword } from "@/lib/actions/admin";
import type { ListingStatus } from "@/lib/types";
import { ActionForm, Field, FieldError, SubmitButton } from "./forms";
import { Input, Textarea } from "./ui";

export function ListingDecisionForm({ id, status, verified }: { id: string; status: ListingStatus; verified: boolean }) {
  return (
    <ActionForm action={reviewListing.bind(null, id)} className="space-y-4">
      <Field name="verified_note" label="What did you check?" optional hint="Needed for 'Approve + verify'. Shown to students as the meaning of Verified.">
        <Input id="verified_note" name="verified_note" placeholder="e.g. Called owner, visited the house on 12 Jan" />
      </Field>
      <div className="flex flex-wrap gap-2">
        {status !== "approved" && <SubmitButton name="decision" value="approve" variant="secondary" icon="check">Approve</SubmitButton>}
        {!verified && <SubmitButton name="decision" value="verify" icon="shield">{status === "approved" ? "Mark verified" : "Approve + verify"}</SubmitButton>}
      </div>
      {status !== "approved" && <div className="border-t border-slate-100 pt-4">
        <Field name="reason" label="Reason (sent to the owner)" hint="Needed to reject">
          <Textarea id="reason" name="reason" rows={2} placeholder="e.g. Photos are from a different property" className="min-h-16" />
        </Field>
        <div className="mt-2 flex flex-wrap gap-2">
          {status !== "rejected" && <SubmitButton name="decision" value="reject" variant="danger">Reject</SubmitButton>}
        </div>
      </div>}
    </ActionForm>
  );
}

/** Hide a live listing or show a hidden one. `compact` is the one-tap version for the listings table. */
export function VisibilityForm({ id, status, compact = false }: { id: string; status: ListingStatus; compact?: boolean }) {
  if (status !== "approved" && status !== "suspended") return null;
  const hidden = status === "suspended";
  return (
    <ActionForm action={setListingHidden.bind(null, id, !hidden)} className="space-y-2">
      {!hidden && !compact && (
        <Field name="hide_reason" label="Reason (sent to the owner)" optional>
          <Textarea id="hide_reason" name="hide_reason" rows={2} maxLength={500} placeholder="e.g. Several students reported a wrong price" className="min-h-16" />
        </Field>
      )}
      <SubmitButton variant="secondary" size={compact ? "sm" : undefined}
        onClick={(e) => { if (!hidden && !confirm("Hide this listing from students? The owner is emailed, and you can show it again any time.")) e.preventDefault(); }}>
        {hidden ? "Show again" : compact ? "Hide" : "Hide listing"}
      </SubmitButton>
    </ActionForm>
  );
}

export function DeleteListingForm({ id, title }: { id: string; title: string }) {
  return (
    <details>
      <summary className="cursor-pointer text-sm font-medium text-red-700 hover:underline">Delete this listing…</summary>
      <ActionForm action={deleteListing.bind(null, id)} className="mt-3 space-y-3">
        <p className="text-sm text-slate-600">This permanently deletes the listing with its bodim units, photos, reviews, enquiries and reports. It can&apos;t be undone. To take it off the site for now, hide it instead.</p>
        <Field name="confirm_title" label={<>Type <strong>{title}</strong> to confirm</>}>
          <Input id="confirm_title" name="confirm_title" autoComplete="off" />
        </Field>
        <SubmitButton variant="danger" icon="trash">Delete permanently</SubmitButton>
      </ActionForm>
    </details>
  );
}

export function ReviewModerationForm({ id }: { id: string }) {
  return (
    <ActionForm action={moderateReview.bind(null, id)} className="mt-3 space-y-2">
      <Field name="reason" label={<span className="text-xs">Reason if rejecting (shown to the student)</span>} optional>
        <Input id={`reason-${id}`} name="reason" placeholder="e.g. Contains a phone number and a personal attack" />
      </Field>
      <div className="flex gap-2">
        <SubmitButton name="decision" value="approve" size="sm" icon="check">Publish</SubmitButton>
        <SubmitButton name="decision" value="reject" size="sm" variant="danger">Reject</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function SetPasswordForm({ id }: { id: string }) {
  return (
    <details>
      <summary className="cursor-pointer text-sm font-medium text-brand-700 hover:underline">Change password</summary>
      <ActionForm action={setUserPassword.bind(null, id)} resetOnSuccess className="mt-2 space-y-2">
        <Input name="password" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label="New password" placeholder="At least 6 characters" />
        <FieldError name="password" />
        <SubmitButton size="sm" icon="key">Save password</SubmitButton>
      </ActionForm>
    </details>
  );
}
