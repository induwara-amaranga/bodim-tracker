import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { DetailsForm } from "@/components/wizard";
import { WizardShell } from "@/components/wizard-shell";
import { Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Add a housing unit" };

export default async function NewListingPage() {
  const user = await requireRole(["owner", "admin"], "/owner/listings/new");
  return (
    <WizardShell step="details" title="Tell students about your housing unit">
      {user.role === "admin" && (
        <Notice tone="blue" className="mb-5">
          You&apos;re adding this housing unit on an owner&apos;s behalf. It will be admin-managed and get a claim code the owner can use later.
        </Notice>
      )}
      <DetailsForm />
    </WizardShell>
  );
}
