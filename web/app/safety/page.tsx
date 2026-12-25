import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = pageMeta({
  title: "Boarding safety tips for students",
  description: "What to check before you pay an advance for a boarding: visiting, receipts, electricity and water, gate times and the walk back to campus at night.",
  path: "/safety",
});

export default function SafetyPage() {
  return (
    <ProsePage
      title="Safety tips for students"
      intro="Most owners are honest, but a few simple habits protect you from the ones who aren't."
      sections={[
        { heading: "Before you pay anything", items: [
          "Visit the boarding in person before paying any advance, and take a friend.",
          "Never pay an advance to someone you haven't met at the property.",
          "Get a written receipt for the advance, and agree the refund conditions before you move in.",
        ] },
        { heading: "When you visit", items: [
          "Check the electricity and water arrangements, and whether the meter is shared.",
          "Check the gate times, the visitor rules and how many people share a bathroom.",
          "Walk the route to campus at the time you'd come back at night.",
        ] },
        { heading: "If something's wrong", items: [
          "Use \"Report this listing\" on the boarding's page. The admin checks every report.",
          "Write an honest review once you've stayed, to help the next batch.",
        ] },
      ]}
    />
  );
}
