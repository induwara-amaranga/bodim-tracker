"use client";
import { moderateReview, reviewListing } from "@/lib/actions/admin";
import type { ListingStatus } from "@/lib/types";
import { ActionForm, Field, SubmitButton } from "./forms";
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
      <div className="border-t border-slate-100 pt-4">
        <Field name="reason" label="Reason (sent to the owner)" hint="Needed to reject or suspend">
          <Textarea id="reason" name="reason" rows={2} placeholder="e.g. Photos are from a different property" className="min-h-16" />
        </Field>
        <div className="mt-2 flex flex-wrap gap-2">
          {status !== "rejected" && status !== "approved" && <SubmitButton name="decision" value="reject" variant="danger">Reject</SubmitButton>}
          {status === "approved" && <SubmitButton name="decision" value="suspend" variant="danger">Suspend</SubmitButton>}
        </div>
      </div>
    </ActionForm>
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
