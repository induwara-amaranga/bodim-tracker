import { z } from "zod";

/** Supabase Auth needs an email on every account; ".invalid" never receives mail. Keep in step with the username_login migration. */
const PLACEHOLDER_DOMAIN = "username.bodimtracker.invalid";
export const placeholderEmail = (username: string) => `${username}@${PLACEHOLDER_DOMAIN}`;
export const realEmail = (email?: string | null) => (email && !email.endsWith(`@${PLACEHOLDER_DOMAIN}`) ? email : null);

export const usernameSchema = z.string().trim().toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, "Use 3 to 20 letters, numbers or underscores");
/** bcrypt ignores everything after 72 bytes, so longer passwords are refused rather than cut short. */
export const passwordSchema = z.string().min(8, "Use at least 8 characters")
  .refine((s) => new TextEncoder().encode(s).length <= 72, "That password is too long");
