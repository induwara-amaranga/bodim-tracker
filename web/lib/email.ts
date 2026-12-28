import "server-only";
// Plain-text emails through Resend (guide 10.10). Without RESEND_API_KEY they are logged instead,
// so local development works before the Resend account exists.
import { Resend } from "resend";
import { supabaseAdmin } from "./supabase/admin";
import { makeConfirmToken } from "./token";
import { CONTACT, SITE_NAME } from "./constants";
import { siteUrlSync } from "./site";

const SITE = siteUrlSync;
const FROM = () => process.env.EMAIL_FROM ?? `${SITE_NAME} <onboarding@resend.dev>`;
const ADMIN = () => process.env.ADMIN_EMAIL;

async function send(to: string | undefined, subject: string, text: string) {
  if (!to) return;
  if (!process.env.RESEND_API_KEY) {
    console.info(`[email skipped: no RESEND_API_KEY] to=${to} subject=${subject}\n${text}`);
    return;
  }
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({ from: FROM(), to, subject, text });
  if (error) console.error("Resend error", error);
}

/** Where emails about a listing go: its owner, or the admin for admin-managed listings. */
async function ownerOf(propertyId: string) {
  const { data } = await supabaseAdmin()
    .from("properties")
    .select("title, managed_by_admin, owner:profiles!properties_owner_id_fkey(email, full_name)")
    .eq("id", propertyId)
    .single();
  const owner = (Array.isArray(data?.owner) ? data.owner[0] : data?.owner) as { email?: string; full_name?: string } | null;
  const to = data?.managed_by_admin || !owner?.email ? ADMIN() : owner.email;
  return { to, name: owner?.full_name?.split(" ")[0] ?? "there", title: data?.title ?? "your boarding" };
}

export async function notifyAdminNewListing(propertyId: string, title: string) {
  await send(ADMIN(), `New listing to review: ${title}`, `Review it here: ${SITE()}/admin/listings/${propertyId}`);
}

export async function notifyOwnerDecision(propertyId: string, decision: string, reason?: string) {
  const { to, name, title } = await ownerOf(propertyId);
  const text =
    decision === "approve" || decision === "verify"
      ? `Hi ${name},\n\n"${title}" is now live on ${SITE_NAME}.\n\nKeep your free beds up to date: ${SITE()}/owner`
      : `Hi ${name},\n\n"${title}" was not published.\nReason: ${reason}\n\nFix it and submit again: ${SITE()}/owner`;
  await send(to, decision === "approve" || decision === "verify" ? `Your boarding is live: ${title}` : `About your listing: ${title}`, text);
}

/** The admin hid a live listing, or showed it again. */
export async function notifyOwnerVisibility(propertyId: string, hidden: boolean, reason?: string) {
  const { to, name, title } = await ownerOf(propertyId);
  await send(
    to,
    hidden ? `Your listing is hidden: ${title}` : `Your listing is visible again: ${title}`,
    hidden
      ? `Hi ${name},\n\nOur admin has hidden "${title}", so students can't see it.\n${reason ? `Reason: ${reason}\n` : ""}\nTo ask about this, write to ${CONTACT.email} or call ${CONTACT.phone}.`
      : `Hi ${name},\n\nStudents can see "${title}" again.\n\nKeep it up to date: ${SITE()}/owner`,
  );
}

/** Looks the owner up now and returns a function that sends the email once the listing is deleted. */
export async function prepareDeletedNotice(propertyId: string) {
  const { to, name, title } = await ownerOf(propertyId);
  return () => send(
    to,
    `Your listing was deleted: ${title}`,
    `Hi ${name},\n\nOur admin has deleted "${title}" from ${SITE_NAME}.\n\nTo ask about this, write to ${CONTACT.email} or call ${CONTACT.phone}.`,
  );
}

export async function notifyNewEnquiry(propertyId: string, message: string, studentPhone?: string) {
  const { to, title } = await ownerOf(propertyId);
  await send(
    to,
    `New enquiry for ${title}`,
    `A student asked:\n\n"${message}"\n\n${studentPhone ? `Phone: ${studentPhone}\n` : ""}Reply and update your vacancies: ${SITE()}/owner/enquiries`,
  );
}

export async function notifyAdminNewReview(propertyId: string) {
  await send(ADMIN(), "New review to moderate", `Check it here: ${SITE()}/admin/reviews (listing ${propertyId})`);
}

export async function notifyOwnerNewReview(propertyId: string) {
  const { to, title } = await ownerOf(propertyId);
  await send(to, `New review on ${title}`, `A student reviewed "${title}". You can post one public reply: ${SITE()}/owner/reviews`);
}

export async function sendFreshnessReminder(to: string, name: string, title: string, propertyId: string) {
  await send(
    to,
    `Is "${title}" still accurate?`,
    `Hi ${name},\nIs "${title}" still accurate? Students see when your listing was last updated.\n\n` +
      `✓ Yes, nothing changed:   ${SITE()}/confirm/${makeConfirmToken(propertyId)}\n` +
      `✎ Update free beds:       ${SITE()}/owner\n\n` +
      `Listings not confirmed for 60 days are marked "Not updated since" for students.`,
  );
}

export async function sendOutdatedNotice(to: string, title: string) {
  await send(
    to,
    `"${title}" needs an update`,
    `"${title}" wasn't confirmed for 60 days, so students now see it marked "Not updated since".\n\nUpdate it, or tap No changes: ${SITE()}/owner`,
  );
}
