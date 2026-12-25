import "server-only";
import { headers } from "next/headers";

/**
 * The site's origin for links in emails and auth redirects, e.g. https://bodimtracker.vercel.app.
 * Tolerates NEXT_PUBLIC_SITE_URL without a scheme or with a trailing slash; falls back to the request's host.
 */
export async function siteUrl(): Promise<string> {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) return normalise(raw);
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

/** Same, without request headers (cron jobs, emails, canonical URLs). Vercel sets the second one by itself. */
export function siteUrlSync(): string {
  return normalise(process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.VERCEL_PROJECT_PRODUCTION_URL || "http://localhost:3000");
}

function normalise(url: string) {
  const withScheme = /^https?:\/\//i.test(url) ? url : `${/^(localhost|127\.0\.0\.1)(:|$)/.test(url) ? "http" : "https"}://${url}`;
  return withScheme.replace(/\/+$/, "");
}
