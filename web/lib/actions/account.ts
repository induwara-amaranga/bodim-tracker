"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentUser } from "../session";
import { supabaseServer } from "../supabase/server";
import { supabaseAdmin } from "../supabase/admin";
import { fieldErrors, formToObject, phoneLK, type FormState } from "../schemas";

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

/** Supabase emails a confirmation link to the new address; the change applies once it's opened. */
export async function changeEmail(_: FormState, fd: FormData): Promise<FormState> {
  const user = await me();
  const email = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!email.success) return { errors: { email: ["Enter a valid email address"] } };
  if (email.data === user.email.toLowerCase()) return { errors: { email: ["That's already your email"] } };
  const h = await headers();
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ email: email.data }, { emailRedirectTo: `${site}/auth/callback?next=/account` });
  if (error) return { message: error.status === 429 ? "Too many emails. Please wait a few minutes." : error.message };
  return { ok: true, message: `We sent a confirmation link to ${email.data}. Your email changes when you open it.` };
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
