import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProperty } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { submitForReview } from "@/lib/actions/owner";
import { cn } from "@/lib/format";
import { isStep, STEP_LABEL, STEPS, type Step } from "@/lib/wizard";
import type { Property } from "@/lib/types";
import { ContactForm, DetailsForm, FacilitiesForm, LocationForm, PhotosStep, RoomsEditor, SaveAsDraftForm } from "@/components/wizard";
import { WizardShell, stepDone } from "@/components/wizard-shell";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Icon } from "@/components/icons";
import { Notice } from "@/components/ui";
import { StatusBadge } from "@/components/listing";

type Props = { params: Promise<{ id: string; step: string }> };

export const metadata: Metadata = { title: "Edit housing unit" };

const TITLES: Record<Step, string> = {
  details: "Tell students about your housing unit",
  contact: "Contact details and costs",
  location: "Where is it?",
  facilities: "Facilities and house rules",
  rooms: "Bodim units: beds, sizes, prices and facilities",
  photos: "Photos",
  submit: "Check and submit",
};

export default async function EditStepPage({ params }: Props) {
  const { id, step } = await params;
  const user = await requireRole(["owner", "admin"], `/owner/listings/${id}/edit/${step}`);
  const p = await getProperty(id);
  if (!p || !isStep(step) || (user.role !== "admin" && p.owner_id !== user.id)) notFound();
  const next = `/owner/listings/${id}/edit/${STEPS[STEPS.indexOf(step) + 1] ?? "submit"}`;

  return (
    <WizardShell p={p} step={step} title={TITLES[step]} isAdmin={user.role === "admin"}>
      {p.status === "approved" && step !== "submit" && (
        <Notice tone="blue" className="mb-5">This listing is live. Changes show on the site straight away.</Notice>
      )}
      {step === "details" && <DetailsForm p={p} />}
      {step === "contact" && <ContactForm p={p} />}
      {step === "location" && <LocationForm p={p} />}
      {step === "facilities" && <FacilitiesForm p={p} />}
      {step === "rooms" && <RoomsEditor p={p} next={next} />}
      {step === "photos" && <PhotosStep p={p} />}
      {step === "submit" && <SubmitStep p={p} isAdmin={user.role === "admin"} />}
    </WizardShell>
  );
}

function SubmitStep({ p, isAdmin }: { p: Property; isAdmin: boolean }) {
  const checks = (["contact", "location", "rooms", "photos"] as const).map((s) => ({ s, ok: stepDone(p, s), optional: s === "photos" }));
  const ready = checks.every((c) => c.ok || c.optional);
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-sm text-slate-600">Status: <StatusBadge status={p.status} /></div>
      {p.status === "rejected" && p.rejection_reason && <Notice tone="red">Not approved last time: {p.rejection_reason}</Notice>}
      <ul className="space-y-2">
        {checks.map(({ s, ok, optional }) => (
          <li key={s} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm">
            <span className="flex items-center gap-2">
              <Icon name={ok ? "check" : optional ? "info" : "alert"} className={cn("size-4", ok ? "text-green-600" : optional ? "text-slate-400" : "text-amber-500")} />
              {STEP_LABEL[s]}
              {s === "photos" && <span className="text-slate-500">({p.photos.length ? `${p.photos.length} added` : "optional, add them any time"})</span>}
              {s === "rooms" && <span className="text-slate-500">({p.rooms.length} added)</span>}
            </span>
            {!ok && <Link href={`/owner/listings/${p.id}/edit/${s}`} className="font-medium text-brand-700 hover:underline">{optional ? "Add" : "Fix"}</Link>}
          </li>
        ))}
      </ul>

      {p.status === "approved" ? (
        <Notice tone="green">Your listing is live. <Link href={`/listing/${p.id}`} className="font-medium underline">View it</Link></Notice>
      ) : p.status === "suspended" && !isAdmin ? (
        <Notice tone="red">The admin has hidden this listing, so students can&apos;t see it.{p.rejection_reason && ` Reason: ${p.rejection_reason}`} You can still edit it, but only the admin can show it again.</Notice>
      ) : p.status === "pending" ? (
        <Notice tone="amber">Submitted. We&apos;ll call you to check the details before it goes live.</Notice>
      ) : (
        <ActionForm action={submitForReview.bind(null, p.id)}>
          <p className="mb-3 text-sm text-slate-600">
            {isAdmin
              ? "As the admin, submitting publishes this listing straight away."
              : "We'll call you and check the location before your listing goes live, usually within two days."}
          </p>
          <SubmitButton icon="check" size="lg" className={ready ? "" : "opacity-60"}>{isAdmin ? "Publish listing" : "Submit for review"}</SubmitButton>
        </ActionForm>
      )}
      <SaveAsDraftForm p={p} />
      <p className="text-sm text-slate-500">
        <Link href={`/listing/${p.id}`} className="inline-flex items-center gap-1 hover:text-slate-800"><Icon name="external" className="size-4" /> Preview how students will see it</Link>
      </p>
    </div>
  );
}
