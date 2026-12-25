import "server-only";
// Supabase Auth session + the profile row (guide 10.1). cache() makes it one lookup per request,
// however many components ask for it.
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";
import { supabaseAdmin } from "./supabase/admin";
import { toProfile } from "./rows";
import { realEmail } from "./username";
import type { Profile, Role } from "./types";

export const currentUser = cache(async (): Promise<Profile | undefined> => {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return undefined;
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (data) return toProfile(data);
  // Signed in but no profile row (the sign-up trigger didn't run): create it so the user isn't stuck signed out.
  const meta = user.user_metadata ?? {};
  const { data: created } = await supabaseAdmin()
    .from("profiles")
    .upsert({ id: user.id, email: realEmail(user.email), full_name: meta.full_name ?? meta.name ?? null }, { onConflict: "id", ignoreDuplicates: true })
    .select("*")
    .maybeSingle();
  return created ? toProfile(created) : undefined;
});

export async function requireUser(next = "/") {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireRole(roles: Role[], next = "/") {
  const user = await requireUser(next);
  if (!roles.includes(user.role)) redirect(homeFor(user.role));
  return user;
}

export const homeFor = (role: Role) => (role === "student" ? "/search" : role === "owner" ? "/owner" : "/admin");
