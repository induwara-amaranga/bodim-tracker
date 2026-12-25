import type { Metadata } from "next";
import { CONTACT } from "@/lib/constants";
import { pageMeta } from "@/lib/seo";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = pageMeta({
  title: "Privacy",
  description: "What Bodim Tracker collects from students and boarding owners, why, and the choices you have.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <ProsePage
      title="Privacy"
      intro="What Bodim Tracker collects, why, who can see it, and how to remove it. Last updated 25 December 2026."
      sections={[
        { heading: "What we collect", items: [
          "Account: your username, and your name, email and phone numbers if you add them. Passwords are stored only in scrambled (hashed) form, so we can't read them.",
          "Google: if you connect it, Google shares your name, email address and profile picture with us.",
          "Owners: contact name and phone numbers, the boarding's location, and its details and photos.",
          "Students: the enquiries you send, the reviews you write and any problems you report.",
          "Contact taps: when someone taps WhatsApp or Call on a listing, we record it, along with their account if they're signed in.",
          "Security: to slow down password guessing and mass sign-ups, we briefly keep a record of sign-in and sign-up attempts, including the network address for sign-ups. These are normally cleared within two days.",
        ] },
        { heading: "Why we use it", items: [
          "To show listings, put students in touch with owners, and keep availability up to date.",
          "To check listings and reviews, and to prevent scams and abuse.",
          "To email you about your account, listings or enquiries, if you've added an email.",
          "We don't sell your information, and we don't use it for advertising.",
        ] },
        { heading: "Who can see it", items: [
          "Everyone: approved listings with their photos, and approved reviews. A review shows your first name and initial, or \"Peradeniya student\" if you post anonymously.",
          "Anyone who taps WhatsApp or Call: the contact name and phone numbers for that listing.",
          "The owner of a boarding: enquiries you send about it, with your name and the phone number you include.",
          "Our admins: everything needed to check listings, reviews and reports.",
        ] },
        { heading: "Services we rely on", items: [
          "Supabase stores accounts, listings and photos. Vercel and Cloudflare run and deliver the website. Resend sends our emails.",
          "Maps come from OpenStreetMap, whose servers receive your network address when a map loads.",
          "WhatsApp and Google Maps open outside this site and follow their own privacy policies.",
          "These services may store or process information outside Sri Lanka.",
        ] },
        { heading: "Cookies", items: [
          "We use cookies only to keep you signed in. There are no advertising or tracking cookies.",
        ] },
        { heading: "How long we keep it", items: [
          "We keep your information while you have an account.",
          "Deleting your account removes your profile, enquiries and reviews. For owners, it also removes your boardings and their photos.",
          "Records of contact taps and reports may stay, but are no longer linked to your account. Copies in backups can take a little longer to disappear.",
        ] },
        { heading: "Your choices", items: [
          "See and correct your details, or delete your account, in Account settings at any time.",
          "Owners can show an approximate location instead of the exact pin.",
          "Students can post reviews anonymously.",
          "If a listing or review shows your personal information without permission, use \"Report this listing\" on that page.",
        ] },
        { heading: "Contact us", items: [
          `For questions about your information, or to ask us to correct or delete it, email ${CONTACT.email} or call ${CONTACT.phone}.`,
        ] },
        { heading: "Changes", items: [
          "If we change how we use personal information, we'll update this page and the date at the top.",
        ] },
      ]}
    />
  );
}
