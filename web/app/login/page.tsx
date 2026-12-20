import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requestMagicLink, signInAs } from "@/lib/actions/session";
import { currentUser, homeFor } from "@/lib/session";
import { ActionForm, Field, SubmitButton } from "@/components/forms";
import { Icon } from "@/components/icons";
import { Button, Card, Input } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const user = await currentUser();
  if (user) redirect(next?.startsWith("/") ? next : homeFor(user.role));

  const demo = [
    { role: "student" as const, title: "Student", who: "Nimal Perera", text: "Search, enquire, review" },
    { role: "owner" as const, title: "Boarding owner", who: "Kumari Silva", text: "Manage listings and vacancies" },
    { role: "admin" as const, title: "Admin", who: "Site admin", text: "Verify listings, moderate reviews" },
  ];

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h1>
      <p className="mt-1 text-sm text-slate-500">Students sign in to send enquiries and write reviews. Owners sign in to manage their boardings.</p>

      <Card className="mt-6 space-y-4 p-5">
        <ActionForm action={requestMagicLink} className="space-y-3">
          <Field name="email" label="Email">
            <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" />
          </Field>
          <SubmitButton icon="mail" className="w-full">Email me a sign-in link</SubmitButton>
        </ActionForm>
        <div className="flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />or<span className="h-px flex-1 bg-slate-200" /></div>
        <Button variant="secondary" className="w-full" disabled title="Available once Supabase Auth is connected">
          <span className="font-bold text-[#4285f4]">G</span> Continue with Google
        </Button>
      </Card>

      <div className="mt-8">
        <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-amber-800">
          <Icon name="info" className="size-4" /> Demo: continue as a sample account
        </p>
        <div className="grid gap-2">
          {demo.map((d) => (
            <form key={d.role} action={signInAs.bind(null, d.role, next)}>
              <button className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left shadow-xs hover:border-brand-300">
                <span>
                  <span className="block font-medium text-slate-900">{d.title} <span className="font-normal text-slate-500">· {d.who}</span></span>
                  <span className="text-sm text-slate-500">{d.text}</span>
                </span>
                <Icon name="arrowRight" className="size-4 text-slate-400" />
              </button>
            </form>
          ))}
        </div>
      </div>
    </div>
  );
}
