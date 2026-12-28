import type { Metadata } from "next";
import { CONTACT } from "@/lib/constants";
import { pageMeta } from "@/lib/seo";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = pageMeta({
  title: "Terms and review guidelines",
  description: "How Bodim Tracker works: what a Verified boarding means, what owners are responsible for, and how student reviews are checked.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <ProsePage
      title="Terms and review guidelines"
      intro="By using Bodim Tracker you agree to these terms. Last updated 25 December 2026."
      sections={[
        { heading: "What this site is", items: [
          "Bodim Tracker is a listing directory. We are not a party to any rental agreement between students and owners.",
          "No payments go through the site. Students contact owners directly.",
          "We are not affiliated with the University of Peradeniya.",
        ] },
        { heading: "Your account", items: [
          "Keep your password private. You're responsible for what's done with your account.",
          "Give honest information, and don't pretend to be someone else.",
          "Don't use the site to send spam, harass people, collect other people's contact details or disrupt the service.",
        ] },
        { heading: "Owners", items: [
          "List only boardings you own or have permission to let.",
          "You are responsible for keeping prices, room details and free beds accurate.",
          "Use only photos you have the right to use, taken at the boarding and without people in them. You allow us to show your listing and photos on the site and in link previews.",
          "Listings not confirmed for 60 days stay visible, marked with the date they were last updated.",
          "We may remove or suspend a listing that is misleading or reported with good reason.",
        ] },
        { heading: "Students", items: [
          "Visit the boarding, meet the owner and check the details yourself before you agree to anything or pay an advance.",
          "Agree the rent, advance, refund conditions and house rules directly with the owner, preferably in writing.",
        ] },
        { heading: "What \"Verified\" means", items: [
          "Our team spoke to the owner by phone and checked the location in person or with a live GPS pin, on the date shown.",
          "It doesn't guarantee the condition of the rooms. Always visit before paying.",
        ] },
        { heading: "Review guidelines", items: [
          "Only student accounts can review. One review per student for each bodim unit (room, floor or house), and one for the boarding as a whole.",
          "Review only places you've stayed in. Don't review your own boarding, or take payment for a review.",
          "Every review is checked before it's published. Editing a review sends it for checking again.",
          "We reject personal attacks, names or phone numbers of individuals, hate speech and content that isn't about the stay. We don't reject a review for being negative.",
          "Owners can't edit or delete reviews. They can post one public reply and ask us to look at a review again.",
        ] },
        { heading: "Our responsibility", items: [
          "Owners and students provide most of the information here. We check what we can, but can't promise that every listing or review is accurate, or that the site will always be available.",
          "As far as the law allows, we aren't responsible for losses that come from agreements, payments or disputes between students and owners.",
          "Nothing here limits rights you have under Sri Lankan law, which applies to these terms.",
        ] },
        { heading: "Ending accounts and changes", items: [
          "You can delete your account in Account settings at any time. We may suspend an account that breaks these terms.",
          "If we change these terms, we'll update this page and the date at the top.",
        ] },
        { heading: "Contact us", items: [
          `Email ${CONTACT.email} or call ${CONTACT.phone}.`,
        ] },
      ]}
    />
  );
}
