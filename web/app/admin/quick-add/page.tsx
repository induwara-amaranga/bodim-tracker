import type { Metadata } from "next";
import { QuickListingForm } from "@/components/quick-listing-form";
import { Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Quick add" };

export default function QuickAddPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Quick add" description="Put a bodim online with just the owner's name, phone number, map location, capacity and who can stay. You or the owner can change everything later." />
      <Card className="p-5 sm:p-6"><QuickListingForm admin /></Card>
    </div>
  );
}
