"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { clearAttempts, passwordIsRight, signedInWithoutPassword, tooManyAttempts } from "../auth";
import { currentUser } from "../session";
import { supabaseServer } from "../supabase/server";
import { supabaseAdmin } from "../supabase/admin";
import { fieldErrors, formToObject, phoneLK, type FormState } from "../schemas";
import { siteUrl } from "../site";
import { passwordSchema, usernameSchema } from "../username";

const optPhone = z.union([z.literal(""), phoneLK]).optional().transform((v) => v || null);
const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(80),
  phone: optPhone,
  whatsapp: optPhone,
});

async function me() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/account");
  return user;
}

/** Name and phone numbers (the only profile columns users may update: see the RLS migration). */
export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const user = await me();
  const parsed = profileSchema.safeParse(formToObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const supabase = await supabaseServer();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", user.id);
  if (error) return { message: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

/** Sets a new password, and a username if the account (made with an email link or Google) doesn't have one yet. */
export async function savePassword(_: FormState, fd: FormData): Promise<FormState> {
  const user = await me();
  const password = passwordSchema.safeParse(fd.get("new_password") ?? "");
  if (!password.success) return { errors: { new_password: password.error.issues.map((i) => i.message) } };
  if (password.data !== fd.get("new_password2")) return { errors: { new_password2: ["The passwords don't match"] } };
  const admin = supabaseAdmin();
  const supabase = await supabaseServer();

  if (user.username && !(await signedInWithoutPassword())) {
    const key = `password:${user.id}`;
    if (await tooManyAttempts(key, 10, 15)) return { message: "Too many attempts. Please wait 15 minutes and try again." };
    const { data: { user: auth } } = await supabase.auth.getUser();
    if (!auth?.email || !(await passwordIsRight(auth.email, String(fd.get("current_password") ?? "")))) {
      return { errors: { current_password: ["That's not your current password"] } };
    }
    await clearAttempts(key);
  }

  let added = false;
  if (!user.username) {
    const username = usernameSchema.safeParse(fd.get("username") ?? "");
    if (!username.success) return { errors: { username: username.error.issues.map((i) => i.message) } };
    const { error } = await admin.from("profiles").update({ username: username.data }).eq("id", user.id).is("username", null);
    if (error) return error.code === "23505" ? { errors: { username: ["That username is taken"] } } : { message: error.message };
    added = true;
  }
  const { error } = await admin.auth.admin.updateUserById(user.id, { password: password.data });
  if (error) {
    if (added) await admin.from("profiles").update({ username: null }).eq("id", user.id);
    return error.code === "weak_password" ? { errors: { new_password: ["Choose a stronger password"] } } : { message: error.message };
  }
  await supabase.auth.signOut({ scope: "others" }); // anyone else who was signed in with the old password
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved. Use your username and new password next time you sign in." };
}

/** Lets the user sign in to this same account with Google as well. */
export async function connectGoogle() {
  await me();
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: { redirectTo: `${await siteUrl()}/auth/callback?next=/account` },
  });
  if (error) console.error("[connect Google]", error.message);
  redirect(error || !data.url ? "/account?error=google" : data.url);
}

/** Supabase emails a confirmation link to the new address; the change applies once it's opened. */
export async function changeEmail(_: FormState, fd: FormData): Promise<FormState> {
  const user = await me();
  const email = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!email.success) return { errors: { email: ["Enter a valid email address"] } };
  if (email.data === user.email.toLowerCase()) return { errors: { email: ["That's already your email"] } };
  const site = await siteUrl();
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ email: email.data }, { emailRedirectTo: `${site}/auth/callback?next=/account` });
  if (error) return { message: error.status === 429 ? "Too many emails. Please wait a few minutes." : error.message };
  return { ok: true, message: `We sent a confirmation link to ${email.data}. Open it on this device to finish.` };
}

/** Deletes the account, the user's own listings and their photos. Reviews and enquiries go with the profile. */
export async function deleteAccount(_: FormState, fd: FormData): Promise<FormState> {
  const user = await me();
  if (String(fd.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") return { errors: { confirm: ["Type DELETE to confirm"] } };
  if (user.role === "admin") return { message: "Admin accounts can't be deleted here. Change the role in the SQL Editor first." };
  const admin = supabaseAdmin();

  const { data: props } = await admin.from("properties").select("id, property_photos(storage_path)").eq("owner_id", user.id);
  const paths = (props ?? []).flatMap((p) => (p.property_photos as { storage_path: string }[]).map((ph) => ph.storage_path));
  if (paths.length) await admin.storage.from("property-photos").remove(paths);
  if (props?.length) await admin.from("properties").delete().in("id", props.map((p) => p.id));
  // Anything else still in the user's Storage folder (e.g. an abandoned upload).
  const { data: leftovers } = await admin.storage.from("property-photos").list(user.id, { limit: 1000 });
  for (const dir of leftovers ?? []) {
    const { data: files } = await admin.storage.from("property-photos").list(`${user.id}/${dir.name}`, { limit: 1000 });
    if (files?.length) await admin.storage.from("property-photos").remove(files.map((f) => `${user.id}/${dir.name}/${f.name}`));
  }

  const { error } = await admin.auth.admin.deleteUser(user.id); // cascades to profiles → reviews, enquiries
  if (error) return { message: error.message };
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/?deleted=1");
}
