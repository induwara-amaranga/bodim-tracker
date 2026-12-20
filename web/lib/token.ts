import "server-only";
// HMAC-signed "still accurate" links for the reminder email (guide 10.12).
import { createHmac, timingSafeEqual } from "node:crypto";

const secret = () => {
  const s = process.env.CONFIRM_SECRET;
  if (!s || s.length < 32) throw new Error("CONFIRM_SECRET must be set (32+ characters)");
  return s;
};
const sign = (s: string) => createHmac("sha256", secret()).update(s).digest("base64url");

export function makeConfirmToken(propertyId: string, days = 14) {
  const payload = `${propertyId}.${Math.floor(Date.now() / 1000) + days * 86400}`;
  return `${payload}.${sign(payload)}`;
}

/** The property id, or null if the token is forged or expired. */
export function readConfirmToken(token: string): string | null {
  const [id, exp, sig] = decodeURIComponent(token).split(".");
  if (!id || !exp || !sig) return null;
  const expected = Buffer.from(sign(`${id}.${exp}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  return id;
}
