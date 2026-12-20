import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requestMagicLink, signInWithGoogle } from "@/lib/actions/session";
import { currentUser, homeFor } from "@/lib/session";
import { ActionForm, Field, SubmitButton } from "@/components/forms";
import { Card, Input, Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  link: "That sign-in link has expired or was already used. Ask for a new one below.",
  google: "Google sign-in didn't work. Try again, or use the email link.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const user = await currentUser();
  if (user) redirect(next?.startsWith("/") && !next.startsWith("//") ? next : homeFor(user.role));

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h1>
      <p className="mt-1 text-sm text-slate-500">Students sign in to send enquiries and write reviews. Owners sign in to manage their boardings.</p>

      {error && ERRORS[error] && <Notice tone="red" className="mt-4">{ERRORS[error]}</Notice>}

      <Card className="mt-6 space-y-4 p-5">
        <ActionForm action={requestMagicLink} className="space-y-3">
          {next && <input type="hidden" name="next" value={next} />}
          <Field name="email" label="Email">
            <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
          </Field>
          <SubmitButton icon="mail" className="w-full">Email me a sign-in link</SubmitButton>
        </ActionForm>
        <div className="flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />or<span className="h-px flex-1 bg-slate-200" /></div>
        <form action={signInWithGoogle.bind(null, next)}>
          <button className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50">
            <span className="font-bold text-[#4285f4]">G</span> Continue with Google
          </button>
        </form>
      </Card>
      <p className="mt-4 text-xs text-slate-500">No password needed. New here? Signing in creates your account.</p>
    </div>
  );
}
