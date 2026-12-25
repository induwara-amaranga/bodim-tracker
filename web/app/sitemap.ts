import type { MetadataRoute } from "next";
import { liveListingIndex } from "@/lib/data";
import { AREA_PAGES, GENDER_PAGES, HOME_LANGUAGES, absolute, areaPath } from "@/lib/seo";

/** Built on each request, so new and expired listings show up straight away. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const listings = await liveListingIndex();
  const newest = (rows: typeof listings) => rows.map((r) => r.last_confirmed_at).sort().at(-1);
  const page = (path: string, lastModified?: string) => ({ url: absolute(path), ...(lastModified && { lastModified }) });
  return [
    ...["/", "/si"].map((p) => ({
      ...page(p, newest(listings)),
      alternates: { languages: Object.fromEntries(Object.entries(HOME_LANGUAGES).map(([lang, path]) => [lang, absolute(path)])) },
    })),
    page("/search", newest(listings)),
    ...GENDER_PAGES.flatMap((g) => {
      const rows = listings.filter((r) => r.gender_policy === g.gender);
      return rows.length ? [page(`/boardings/${g.slug}`, newest(rows))] : [];
    }),
    // An area page is only worth indexing once it has a boarding on it.
    ...AREA_PAGES.flatMap((a) => {
      const rows = listings.filter((r) => r.area === a);
      return rows.length ? [page(areaPath(a), newest(rows))] : [];
    }),
    ...["/owners", "/safety", "/terms", "/privacy"].map((p) => page(p)),
    ...listings.map((r) => page(`/listing/${r.id}`, r.last_confirmed_at)),
  ];
}
