import type { Metadata } from "next";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { readConfirmToken } from "@/lib/token";
import { confirmByToken } from "@/lib/actions/admin";
import { Icon } from "@/components/icons";
import { Card, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Confirm your listing", robots: { index: false } };

/**
 * One-tap "still accurate" link from the weekly reminder email (guide 10.12).
 * It confirms on a button POST, never on GET, because email scanners open links automatically.
 * The token is HMAC-signed (lib/token.ts); the owner doesn't need to be signed in.
 */
export default async function ConfirmPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ done?: string }> }) {
  const { token } = await params;
  const { done } = await searchParams;
  const id = readConfirmToken(token);
  // Service role: the owner may be signed out. Only the title and free beds are shown.
  const { data } = id
    ? await supabaseAdmin().from("properties").select("id, title, status, rooms(vacant_beds, status)").eq("id", id).maybeSingle()
    : { data: null };
  const p = data as { id: string; title: string; status: string; rooms: { vacant_beds: number; status: string }[] } | null;

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <Card className="p-6 text-center">
        {!p || p.status !== "approved" ? (
          <>
            <h1 className="text-lg font-semibold">This link has expired</h1>
            <p className="mt-2 text-sm text-slate-600">Sign in to update your listing.</p>
            <Link href="/owner" className={buttonClass("primary", "md", "mt-4 w-full")}>Go to my boardings</Link>
          </>
        ) : done ? (
          <>
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-green-100 text-green-700"><Icon name="check" className="size-6" /></span>
            <h1 className="mt-3 text-lg font-semibold">Thank you!</h1>
            <p className="mt-1 text-sm text-slate-600">Students will see &quot;{p.title}&quot; as updated today.</p>
          </>
        ) : (
          <form action={confirmByToken.bind(null, token)}>
            <h1 className="text-lg font-semibold">Is &quot;{p.title}&quot; still accurate?</h1>
            <p className="mt-1 text-sm text-slate-600">
              {p.rooms.reduce((a, r) => a + (r.status === "available" ? r.vacant_beds : 0), 0)} free beds are listed right now.
            </p>
            <button className={buttonClass("primary", "lg", "mt-5 w-full")}><Icon name="check" className="size-5" /> Yes, nothing changed</button>
            <Link href="/owner" className="mt-3 block text-sm font-medium text-brand-700 hover:underline">No, update my free beds</Link>
          </form>
        )}
      </Card>
    </div>
  );
}
