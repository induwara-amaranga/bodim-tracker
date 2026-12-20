import type { Metadata } from "next";
import { claimProperty } from "@/lib/actions/owner";
import { requireUser } from "@/lib/session";
import { ActionForm, Field, SubmitButton } from "@/components/forms";
import { Card, Input, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Claim your listing" };

export default async function ClaimPage() {
  await requireUser("/owner/claim");
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Claim your listing" description="Our team added your boarding for you. Enter the code from the card we gave you to manage it yourself." back={{ href: "/owner", label: "My boardings" }} />
      <Card className="p-5">
        <ActionForm action={claimProperty} className="space-y-3">
          <Field name="code" label="Claim code" hint="Looks like PDN-7K3Q. (Demo: try PDN-7K3Q or PDN-M4XA.)">
            <Input id="code" name="code" autoCapitalize="characters" placeholder="PDN-XXXX" className="font-mono uppercase" />
          </Field>
          <SubmitButton icon="key" className="w-full">Claim listing</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
