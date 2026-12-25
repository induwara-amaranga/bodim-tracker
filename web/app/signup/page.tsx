import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signUp } from "@/lib/actions/session";
import { currentUser, homeFor } from "@/lib/session";
import { isSafeNext, safeNext } from "@/lib/safe-next";
import { ActionForm, Field, SubmitButton } from "@/components/forms";
import { Card, Input } from "@/components/ui";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const user = await currentUser();
  if (user) redirect(safeNext(next, homeFor(user.role)));

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Create an account</h1>
      <p className="mt-1 text-sm text-slate-500">Just a username and a password. No email needed.</p>
      <Card className="mt-6 p-5">
        <ActionForm action={signUp} className="space-y-3">
          {isSafeNext(next) && <input type="hidden" name="next" value={next} />}
          <Field name="username" label="Username" hint="3 to 20 letters, numbers or underscores.">
            <Input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} required />
          </Field>
          <Field name="password" label="Password" hint="At least 8 characters.">
            <Input id="password" name="password" type="password" autoComplete="new-password" required />
          </Field>
          <Field name="password2" label="Repeat password">
            <Input id="password2" name="password2" type="password" autoComplete="new-password" required />
          </Field>
          <SubmitButton className="w-full">Create account</SubmitButton>
        </ActionForm>
      </Card>
      <p className="mt-4 text-sm text-slate-600">
        Already have an account? <Link href={isSafeNext(next) ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-medium text-brand-700 hover:underline">Sign in</Link>
      </p>
      <p className="mt-2 text-xs text-slate-500">Keep your password safe. If you forget it, you can only get back in if you&apos;ve added an email or Google in Account settings.</p>
    </div>
  );
}
