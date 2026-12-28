import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { CONFIRM_DAYS } from "@/lib/constants";
import { sendFreshnessReminder, sendOutdatedNotice } from "@/lib/email";

// Daily at 02:30 UTC (08:00 in Sri Lanka), from vercel.json. It also keeps the free Supabase project awake.
export const dynamic = "force-dynamic";

type OwnerRow = { id: string; title: string; owner: { email: string | null; full_name: string | null } | { email: string | null; full_name: string | null }[] | null };
const ownerOf = (p: OwnerRow) => (Array.isArray(p.owner) ? p.owner[0] : p.owner) ?? null;

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const db = supabaseAdmin();
  const now = Date.now();
  const day = 86_400_000;
  const iso = (ms: number) => new Date(ms).toISOString();

  // 1) 7–60 days since the last confirmation, not reminded this week, owner-managed → reminder email.
  const { data: due, error } = await db
    .from("properties")
    .select("id, title, owner:profiles!properties_owner_id_fkey(email, full_name)")
    .eq("status", "approved")
    .eq("managed_by_admin", false)
    .lt("last_confirmed_at", iso(now - 7 * day))
    .gt("last_confirmed_at", iso(now - CONFIRM_DAYS * day))
    .or(`reminder_sent_at.is.null,reminder_sent_at.lt.${iso(now - 7 * day)}`)
    .limit(90); // stay under Resend's 100 emails/day free limit
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let reminded = 0;
  for (const p of (due ?? []) as OwnerRow[]) {
    const owner = ownerOf(p);
    if (!owner?.email) continue;
    await sendFreshnessReminder(owner.email, owner.full_name?.split(" ")[0] ?? "there", p.title, p.id);
    await db.from("properties").update({ reminder_sent_at: new Date().toISOString() }).eq("id", p.id);
    reminded++;
  }

  // 2) Crossed 60 days in the last day → tell the owner it's now marked as not updated.
  const { data: expired } = await db
    .from("properties")
    .select("id, title, owner:profiles!properties_owner_id_fkey(email, full_name)")
    .eq("status", "approved")
    .eq("managed_by_admin", false)
    .lt("last_confirmed_at", iso(now - CONFIRM_DAYS * day))
    .gt("last_confirmed_at", iso(now - (CONFIRM_DAYS + 1) * day));
  for (const p of (expired ?? []) as OwnerRow[]) {
    const owner = ownerOf(p);
    if (owner?.email) await sendOutdatedNotice(owner.email, p.title);
  }

  // 3) Old sign-in attempt counters are no use after a day.
  await db.from("auth_attempts").delete().lt("at", iso(now - day));

  return NextResponse.json({ reminded, expired: expired?.length ?? 0 });
}
