import "server-only";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "./supabase/admin";
import { supabaseServer } from "./supabase/server";

/** Counts this attempt and says whether there have been too many. Counting first means parallel guesses can't slip through. */
export async function tooManyAttempts(key: string, max: number, minutes: number) {
  const db = supabaseAdmin();
  const { error } = await db.from("auth_attempts").insert({ key });
  if (error) throw new Error(error.message);
  const since = new Date(Date.now() - minutes * 60_000).toISOString();
  const { count } = await db.from("auth_attempts").select("id", { count: "exact", head: true }).eq("key", key).gt("at", since);
  return (count ?? 0) > max;
}
export const clearAttempts = (key: string) => supabaseAdmin().from("auth_attempts").delete().eq("key", key);

/** The email Supabase Auth knows this username by: the placeholder, or the real one once added. */
export async function emailForUsername(username: string) {
  const db = supabaseAdmin();
  const { data, error } = await db.from("profiles").select("id").eq("username", username).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return (await db.auth.admin.getUserById(data.id)).data.user?.email ?? null;
}

/** Checks a password without touching the current session's cookies. */
export async function passwordIsRight(email: string, password: string) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) await supabase.auth.signOut({ scope: "local" });
  return !error;
}

/** Signed in by email link or Google? Then they've proved who they are and may replace a forgotten password. */
export async function signedInWithoutPassword() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  const methods = ((data?.claims.amr ?? []) as (string | { method: string })[]).map((m) => (typeof m === "string" ? m : m.method));
  return methods.length > 0 && !methods.includes("password");
}

/** Google buttons appear by themselves once Google is switched on in Supabase. */
export const googleEnabled = cache(async (): Promise<boolean> => {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! }, next: { revalidate: 300 }, signal: AbortSignal.timeout(3000),
    });
    return res.ok && !!(await res.json()).external?.google;
  } catch {
    return false;
  }
});
