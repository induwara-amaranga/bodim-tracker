import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import { becomeOwner, signOut } from "@/lib/actions/session";
import { changeEmail, connectGoogle, deleteAccount, savePassword, updateProfile } from "@/lib/actions/account";
import { displayPhone, shortDate } from "@/lib/format";
import { googleEnabled, signedInWithoutPassword } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { GoogleButton } from "@/components/auth-parts";
import { ActionForm, Field, SubmitButton } from "@/components/forms";
import { Icon } from "@/components/icons";
import { Badge, Card, CardHeader, Input, Notice, PageHeader, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Account settings" };

const ROLE_TEXT = {
  student: "Search boardings, send enquiries and write reviews.",
  owner: "List boardings and keep their free beds up to date.",
  admin: "Review listings, moderate reviews and manage the site.",
} as const;

const ERRORS: Record<string, string> = {
  link: "That didn't work. The link may have expired, or that Google account may already belong to another Bodim Tracker account.",
  google: "We couldn't connect Google right now. Please try again later.",
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const user = await requireUser("/account");
  const supabase = await supabaseServer();
  const [{ data: { user: auth } }, google, noPasswordNeeded] = await Promise.all([supabase.auth.getUser(), googleEnabled(), signedInWithoutPassword()]);
  const googleIdentity = auth?.identities?.find((i) => i.provider === "google");
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="Account settings" description={`Signed in as ${user.username ?? user.email}`} />

      {error && ERRORS[error] && <Notice tone="red" className="mb-4">{ERRORS[error]}</Notice>}

      <div className="space-y-6">
        <Card>
          <CardHeader title="Profile" description="Your name is shown to owners when you send an enquiry. Reviews show only your first name and initial, or nothing if you post anonymously." />
          <ActionForm action={updateProfile} className="grid gap-4 p-5 sm:grid-cols-2">
            <Field name="full_name" label="Full name" className="sm:col-span-2">
              <Input id="full_name" name="full_name" autoComplete="name" defaultValue={[user.username, user.email.split("@")[0]].includes(user.full_name) ? "" : user.full_name} placeholder="e.g. Nimal Perera" />
            </Field>
            <Field name="phone" label="Mobile number" optional hint="Owners see it only on enquiries you send.">
              <Input id="phone" name="phone" inputMode="tel" autoComplete="tel" placeholder="07X XXX XXXX" defaultValue={user.phone ? displayPhone(user.phone) : ""} />
            </Field>
            <Field name="whatsapp" label="WhatsApp number" optional hint="Leave empty if it's the same as your mobile.">
              <Input id="whatsapp" name="whatsapp" inputMode="tel" placeholder="07X XXX XXXX" defaultValue={user.whatsapp ? displayPhone(user.whatsapp) : ""} />
            </Field>
            <div className="sm:col-span-2"><SubmitButton icon="check">Save profile</SubmitButton></div>
          </ActionForm>
        </Card>

        <Card>
          <CardHeader
            title={user.username ? "Password" : "Username and password"}
            description={user.username ? `Your username is ${user.username}.` : "Add these to sign in without an email link."}
          />
          <ActionForm action={savePassword} resetOnSuccess className="grid gap-4 p-5 sm:grid-cols-2">
            {!user.username && (
              <Field name="username" label="Username" hint="3 to 20 letters, numbers or underscores. You can't change it later." className="sm:col-span-2">
                <Input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} />
              </Field>
            )}
            {user.username && !noPasswordNeeded && (
              <Field name="current_password" label="Current password" className="sm:col-span-2">
                <Input id="current_password" name="current_password" type="password" autoComplete="current-password" />
              </Field>
            )}
            <Field name="new_password" label="New password" hint="At least 8 characters.">
              <Input id="new_password" name="new_password" type="password" autoComplete="new-password" />
            </Field>
            <Field name="new_password2" label="Repeat new password">
              <Input id="new_password2" name="new_password2" type="password" autoComplete="new-password" />
            </Field>
            <div className="sm:col-span-2"><SubmitButton icon="key" variant="secondary">Save password</SubmitButton></div>
          </ActionForm>
        </Card>

        <Card id="sign-in">
          <CardHeader title="Email and Google (optional)" description="Add either one to get back in if you forget your password." />
          <ActionForm action={changeEmail} className="space-y-3 p-5">
            <Field name="email" label={user.email ? "Change email address" : "Add an email address"} hint={user.email ? `Now: ${user.email}` : "You can then sign in with a link sent to it, and we can email you about enquiries."}>
              <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" />
            </Field>
            <SubmitButton icon="mail" variant="secondary">Send confirmation link</SubmitButton>
          </ActionForm>
          {googleIdentity ? (
            <p className="flex items-center gap-1.5 border-t border-slate-100 p-5 text-sm text-slate-600">
              <Icon name="check" className="size-4 text-green-700" /> Google connected: {String(googleIdentity.identity_data?.email ?? "")}
            </p>
          ) : google && (
            <div className="border-t border-slate-100 p-5"><GoogleButton action={connectGoogle}>Connect Google</GoogleButton></div>
          )}
        </Card>

        <Card>
          <CardHeader title="Account type" />
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <Badge tone={user.role === "student" ? "blue" : user.role === "owner" ? "brand" : "violet"} className="capitalize">{user.role}</Badge>
              <p className="mt-1.5 text-sm text-slate-600">{ROLE_TEXT[user.role]}</p>
              <p className="mt-1 text-xs text-slate-500">Member since {shortDate(user.created_at)}</p>
            </div>
            {user.role === "student" && (
              <div className="flex flex-col items-end gap-1">
                <form action={becomeOwner}>
                  <button className={buttonClass("secondary", "sm")}><Icon name="home" className="size-4" /> I have a boarding to list</button>
                </form>
                <Link href="/owner/claim" className="text-xs text-brand-700 hover:underline">Have a claim code?</Link>
              </div>
            )}
          </div>
          {user.role === "student" && (
            <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Owner accounts can&apos;t write reviews. Use a separate account if you also want to review boardings as a student.</p>
          )}
        </Card>

        <Card>
          <CardHeader title="Sign out" />
          <form action={signOut} className="p-5">
            <button className={buttonClass("secondary", "md")}><Icon name="logout" className="size-4" /> Sign out on this device</button>
          </form>
        </Card>

        {user.role !== "admin" && (
          <Card className="border-red-200">
            <CardHeader
              title={<span className="text-red-700">Delete account</span>}
              description={user.role === "owner" ? "This permanently deletes your account, all your boardings, their photos and enquiries. It can't be undone." : "This permanently deletes your account, your enquiries and your reviews. It can't be undone."}
            />
            <ActionForm action={deleteAccount} className="space-y-3 p-5">
              <Field name="confirm" label={<>Type <strong>DELETE</strong> to confirm</>}>
                <Input id="confirm" name="confirm" autoComplete="off" className="max-w-xs" />
              </Field>
              <SubmitButton variant="danger" icon="trash">Delete my account</SubmitButton>
            </ActionForm>
          </Card>
        )}
      </div>
    </div>
  );
}
