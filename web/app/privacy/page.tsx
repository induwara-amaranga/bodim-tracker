import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <ProsePage
      title="Privacy"
      intro="Draft for the MVP. Check it against Sri Lanka's Personal Data Protection Act No. 9 of 2022 before launch."
      sections={[
        { heading: "What we collect", items: [
          "Account: your email, name and (optionally) phone number.",
          "Owners: contact details, the boarding's location, and photos. Phone numbers are shown only when a student taps WhatsApp or Call, and each tap is counted.",
          "Students: enquiries you send and reviews you write.",
        ] },
        { heading: "Why", items: [
          "To show listings, put students in touch with owners, keep availability fresh and prevent abuse.",
        ] },
        { heading: "Your choices", items: [
          "Owners can show an approximate location instead of the exact pin.",
          "Students can post reviews anonymously.",
          "Ask us to delete your account and data at any time.",
        ] },
      ]}
    />
  );
}
