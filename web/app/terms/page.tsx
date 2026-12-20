import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = { title: "Terms and review guidelines" };

export default function TermsPage() {
  return (
    <ProsePage
      title="Terms and review guidelines"
      intro="Draft for the MVP. Have it reviewed before launch."
      sections={[
        { heading: "What this site is", items: [
          "Bodim Tracker is a listing directory. We are not a party to any rental agreement between students and owners.",
          "No payments go through the site. Students contact owners directly.",
          "We are not affiliated with the University of Peradeniya.",
        ] },
        { heading: "Owners", items: [
          "You are responsible for keeping prices, room details and free beds accurate.",
          "Listings not confirmed for 30 days are hidden from search.",
          "We may remove or suspend a listing that is misleading or reported with good reason.",
        ] },
        { heading: "What \"Verified\" means", items: [
          "Our team spoke to the owner by phone and checked the location in person or with a live GPS pin, on the date shown.",
          "It doesn't guarantee the condition of the rooms. Always visit before paying.",
        ] },
        { heading: "Review guidelines", items: [
          "Only student accounts can review. One review per student per boarding.",
          "Every review is checked before it's published. Editing a review sends it for checking again.",
          "We reject personal attacks, names or phone numbers of individuals, hate speech and content that isn't about the stay. We don't reject a review for being negative.",
          "Owners can't edit or delete reviews. They can post one public reply and ask us to look at a review again.",
        ] },
      ]}
    />
  );
}
