"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { clearAttempts, emailForUsername, tooManyAttempts } from "../auth";
import { safeNext } from "../safe-next";
import { currentUser } from "../session";
import { supabaseAdmin } from "../supabase/admin";
import { supabaseServer } from "../supabase/server";
import { fieldErrors, formToObject, type FormState } from "../schemas";
import { siteUrl } from "../site";
import { passwordSchema, placeholderEmail, usernameSchema } from "../username";

const signUpSchema = z
  .object({ username: usernameSchema, password: passwordSchema, password2: z.string() })
  .refine((v) => v.password === v.password2, { path: ["password2"], message: "The passwords don't match" });

/** New account from a username and password only. */
export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { username, password } = parsed.data;
  const taken: FormState = { errors: { username: ["That username is taken"] } };

  // A generous limit, because a whole hostel or campus can share one address.
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (await tooManyAttempts(`signup:${ip}`, 60, 60)) return { message: "Too many new accounts from this network. Please try again in an hour." };

  const admin = supabaseAdmin();
  const { data: existing, error: lookupError } = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
  if (lookupError) throw new Error(lookupError.message);
  if (existing) return taken;
  const email = placeholderEmail(username);
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) {
    if (error.code === "email_exists") return taken;
    if (error.code === "weak_password") return { errors: { password: ["Choose a stronger password"] } };
    console.error("[sign-up]", error.message);
    return { message: "We couldn't create your account. Please try again." };
  }
  const supabase = await supabaseServer();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) redirect("/login");
  revalidatePath("/", "layout");
  redirect(safeNext(fd.get("next") as string | null));
}

/** Username and password. An email works in the same box for accounts that have added one. */
export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const name = String(fd.get("username") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!name || !password) return { message: "Enter your username and password." };
  // The same message whether the name or the password is wrong, so it doesn't reveal who has an account.
  const wrong: FormState = { message: "Wrong username or password." };
  if (name.length > 254) return wrong;

  const email = name.includes("@") ? name : await emailForUsername(name);
  // Counted per account, so switching between username and email doesn't give extra guesses.
  const key = `login:${email ?? name}`;
  if (await tooManyAttempts(key, 10, 15)) return { message: "Too many attempts. Please wait 15 minutes and try again." };
  if (!email) return wrong;

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return error.status === 429 ? { message: "Too many attempts. Please wait a few minutes and try again." } : wrong;
  await clearAttempts(key);
  revalidatePath("/", "layout");
  redirect(safeNext(fd.get("next") as string | null));
}

const callback = async (next?: string | null) => `${await siteUrl()}/auth/callback?next=${encodeURIComponent(safeNext(next))}`;

/** Optional: a sign-in link, for accounts that have an email. It never creates an account. */
export async function requestMagicLink(_: FormState, fd: FormData): Promise<FormState> {
  const email = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!email.success) return { errors: { email: ["Enter a valid email address"] } };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { shouldCreateUser: false, emailRedirectTo: await callback(fd.get("next") as string | null) },
  });
  if (error?.status === 429) return { message: "Too many sign-in emails. Please wait a few minutes and try again." };
  // Unknown addresses get the same answer, so this can't be used to look people up.
  if (error && error.code !== "otp_disabled") {
    console.error("[sign-in link]", error.message);
    return { message: "We couldn't send the email. Please try again." };
  }
  return { ok: true, message: `If an account uses ${email.data}, a sign-in link is on its way. Open it on this device.` };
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
