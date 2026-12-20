"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentUser } from "../session";
import { supabaseServer } from "../supabase/server";
import type { FormState } from "../schemas";

const safeNext = (next?: string | null) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/welcome");

/** The site's own origin, for auth redirect links. */
async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}
const callback = async (next?: string | null) => `${await siteUrl()}/auth/callback?next=${encodeURIComponent(safeNext(next))}`;

/** Magic-link form (guide 10.2). */
export async function requestMagicLink(_: FormState, fd: FormData): Promise<FormState> {
  const email = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!email.success) return { errors: { email: ["Enter a valid email address"] } };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: await callback(fd.get("next") as string | null) },
  });
  if (error) {
    return { message: error.status === 429 ? "Too many sign-in emails. Please wait a few minutes and try again." : error.message };
  }
  return { ok: true, message: `Check ${email.data} for a sign-in link. Open it on this device.` };
}

export async function signInWithGoogle(next?: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await callback(next) },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

/** Student → owner (SQL: become_owner()). */
export async function becomeOwner() {
  if (!(await currentUser())) redirect("/login?next=/welcome");
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("become_owner");
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
  redirect("/owner/listings/new");
}
