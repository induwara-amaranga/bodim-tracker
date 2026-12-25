import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requestMagicLink, signIn, signInWithGoogle } from "@/lib/actions/session";
import { currentUser, homeFor } from "@/lib/session";
import { googleEnabled } from "@/lib/auth";
import { isSafeNext, safeNext } from "@/lib/safe-next";
import { GoogleButton } from "@/components/auth-parts";
import { ActionForm, Field, SubmitButton } from "@/components/forms";
import { Card, Input, Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

const ERRORS: Record<string, string> = {
  link: "That link has expired or was already used. Please try again.",
  google: "Google sign-in didn't work. Please try again.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next: rawNext, error } = await searchParams;
  const next = isSafeNext(rawNext) ? rawNext : undefined;
  const user = await currentUser();
  if (user) redirect(safeNext(next, homeFor(user.role)));
  const google = await googleEnabled();
  const hiddenNext = next && <input type="hidden" name="next" value={next} />;

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h1>
      <p className="mt-1 text-sm text-slate-500">Students sign in to send enquiries and write reviews. Owners sign in to manage their boardings.</p>

      {error && ERRORS[error] && <Notice tone="red" className="mt-4">{ERRORS[error]}</Notice>}

      <Card className="mt-6 p-5">
        <ActionForm action={signIn} className="space-y-3">
          {hiddenNext}
          <Field name="username" label="Username">
            <Input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
          </Field>
          <Field name="password" label="Password">
            <Input id="password" name="password" type="password" autoComplete="current-password" required />
          </Field>
          <SubmitButton className="w-full">Sign in</SubmitButton>
        </ActionForm>
      </Card>
      <p className="mt-4 text-sm text-slate-600">
        New here? <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="font-medium text-brand-700 hover:underline">Create an account</Link>
      </p>

      <details className="mt-6 text-sm text-slate-600">
        <summary className="cursor-pointer font-medium text-slate-700">Forgot your password, or prefer {google ? "Google or an email link" : "an email link"}?</summary>
        <Card className="mt-3 space-y-4 p-5">
          <p className="text-xs text-slate-500">These work if you&apos;ve added them to your account. Once signed in, you can set a new password in Account settings.</p>
          <ActionForm action={requestMagicLink} className="space-y-3">
            {hiddenNext}
            <Field name="email" label="Email">
              <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
            </Field>
            <SubmitButton icon="mail" variant="secondary" className="w-full">Email me a sign-in link</SubmitButton>
          </ActionForm>
          {google && <GoogleButton action={signInWithGoogle.bind(null, next)}>Continue with Google</GoogleButton>}
        </Card>
      </details>
    </div>
  );
}
