import "server-only";
// Supabase Auth session + the profile row (guide 10.1). cache() makes it one lookup per request,
// however many components ask for it.
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";
import { toProfile } from "./rows";
import type { Profile, Role } from "./types";

export const currentUser = cache(async (): Promise<Profile | undefined> => {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return undefined;
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return data ? toProfile(data) : undefined;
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
