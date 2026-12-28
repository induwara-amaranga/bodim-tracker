import { CONTACT, SITE_NAME, UNIVERSITY } from "@/lib/constants";
import { AREA_PAGES, absolute } from "@/lib/seo";

export const dynamic = "force-static";

/** A short plain-text summary for AI assistants (llmstxt.org). */
export function GET() {
  const body = `# ${SITE_NAME}

> A free directory of student boarding places (also called "bodim") near the ${UNIVERSITY.name}, Kandy, Sri Lanka. Each listing shows how many beds are free, rent per person per month, room sizes, facilities, distance from campus and reviews from students.

- Areas covered: ${AREA_PAGES.join(", ")}.
- We ask owners to confirm availability every week. Listings not confirmed for 60 days stay listed, marked "Not updated since" with the date.
- "Verified" means our team spoke to the owner by phone and checked the location.
- Students contact owners directly. No payments go through the site, and there is no commission.
- ${SITE_NAME} is not affiliated with the ${UNIVERSITY.name}.
- Contact: ${CONTACT.email}, ${CONTACT.phone}.

## Pages

- [Find a boarding](${absolute("/search")}): current boardings with free beds
- [List your boarding](${absolute("/owners")}): how owners add a listing for free
- [Safety tips](${absolute("/safety")}): what to check before paying an advance
- [Terms and review guidelines](${absolute("/terms")}): how listings and reviews are checked
- [Sitemap](${absolute("/sitemap.xml")}): every current listing
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
