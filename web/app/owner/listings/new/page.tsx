import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/session";
import { displayPhone } from "@/lib/format";
import { QuickListingForm } from "@/components/quick-listing-form";
import { Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Add a housing unit" };

export default async function NewListingPage() {
  const user = await requireRole(["owner", "admin"], "/owner/listings/new");
  if (user.role === "admin") redirect("/admin/quick-add");
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Add a housing unit"
        description="It takes about 2 minutes. Prices, rooms and photos can be added now or later."
        back={{ href: "/owner", label: "My housing units" }}
      />
      <Card className="p-5 sm:p-6">
        {/* An account without a name shows its username instead, which isn't what students should see. */}
        <QuickListingForm name={user.full_name === user.username ? undefined : user.full_name} phone={user.phone && displayPhone(user.phone)} />
      </Card>
    </div>
  );
}
