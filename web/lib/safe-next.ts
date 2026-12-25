/** Only ever redirect within this site. Browsers read "/\evil.com" as "//evil.com", so both are refused. */
export const isSafeNext = (next?: string | null): next is string => !!next && /^\/(?![/\\])/.test(next);
export const safeNext = (next?: string | null, fallback = "/welcome") => (isSafeNext(next) ? next : fallback);
