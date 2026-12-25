import type { Metadata } from "next";
import { AREAS, CAMPUS, CONTACT, SITE_NAME, UNIVERSITY, GENDER_LABEL, FACILITIES, areaSlug, type Area } from "./constants";
import { distanceLabel, freshness, haversine, lkr, priceRange, publicPoint } from "./format";
import { siteUrlSync } from "./site";
import type { Property } from "./types";

export const absolute = (path: string) => `${siteUrlSync()}${path === "/" ? "" : path}`;

/** Title, description, canonical URL and share preview for a public page. */
export function pageMeta({ title, description, path, image, index = true, absoluteTitle = false, languages, locale = "en_LK" }: {
  title: string; description: string; path: string; image?: string; index?: boolean; absoluteTitle?: boolean;
  languages?: Record<string, string>; locale?: string;
}): Metadata {
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    ...(index ? { alternates: { canonical: path, languages } } : { robots: { index: false, follow: true } }),
    // A page's openGraph replaces the layout's, so the default image is repeated here.
    openGraph: { type: "website", siteName: SITE_NAME, locale, title, description, url: path, images: [image ?? "/opengraph-image"] },
    twitter: { card: "summary_large_image", title, description, images: [image ?? "/opengraph-image"] },
  };
}

/** The home page exists in English and Sinhala; each version points to the other. */
export const HOME_LANGUAGES = { "en-LK": "/", "si-LK": "/si", "x-default": "/" };

/** Pages for the two searches students make most besides an area. */
export const GENDER_PAGES = [
  { slug: "girls", gender: "female", label: "Girls" },
  { slug: "boys", gender: "male", label: "Boys" },
] as const;

/** Areas that get their own page. "Other" isn't a place. */
export const AREA_PAGES = AREAS.filter((a) => a !== "Other");
export const areaPath = (a: Area) => `/boardings/${areaSlug(a)}`;

export const freeBeds = (p: Property) => p.rooms.reduce((n, r) => n + (r.status === "available" ? r.vacant_beds : 0), 0);
/** Same rule as search: approved, and confirmed by the owner in the last 30 days. */
export const isLive = (p: Property) => p.status === "approved" && freshness(p.last_confirmed_at) !== "expired";
const place = (p: Property) => (p.area === "Other" ? "Peradeniya" : p.area);
const rentOf = (p: Property) => (p.rooms.length ? { min: Math.min(...p.rooms.map((r) => r.rent_min)), max: Math.max(...p.rooms.map((r) => r.rent_max)) } : null);

export function listingTitle(p: Property) {
  const who = p.gender_policy === "mixed" ? "Boarding" : `${GENDER_LABEL[p.gender_policy]}' boarding`;
  return `${p.title} · ${who} in ${place(p)}`;
}

/** The key facts first, because search results cut descriptions at about 160 characters. */
export function listingDescription(p: Property) {
  const rent = rentOf(p), free = freeBeds(p);
  const distance = haversine(publicPoint(p.lat, p.lng, p.show_exact_location), CAMPUS);
  const facts = [
    `${free} free bed${free === 1 ? "" : "s"}`,
    rent && `${priceRange(rent.min, rent.max)} a month per person`,
    `${distanceLabel(distance)} from the ${UNIVERSITY.name}`,
  ].filter(Boolean).join(", ");
  const text = `${facts}. ${p.description.replace(/\s+/g, " ").trim()}`.trim();
  return text.length <= 160 ? text : `${text.slice(0, 157).replace(/\s+\S*$/, "")}…`;
}

// ---------- JSON-LD (schema.org) ----------
const CONTEXT = "https://schema.org";

export function siteJsonLd() {
  const id = `${siteUrlSync()}/#organization`;
  return {
    "@context": CONTEXT,
    "@graph": [
      {
        "@type": "Organization", "@id": id, name: SITE_NAME, url: siteUrlSync(), logo: absolute("/icon.svg"),
        email: CONTACT.email, telephone: CONTACT.phoneIntl,
        description: `A free directory of student boardings near the ${UNIVERSITY.name}, with live bed availability.`,
        areaServed: { "@type": "City", name: "Kandy", containedInPlace: { "@type": "Country", name: "Sri Lanka" } },
      },
      { "@type": "WebSite", "@id": `${siteUrlSync()}/#website`, name: SITE_NAME, url: siteUrlSync(), inLanguage: ["en-LK", "si-LK"], publisher: { "@id": id } },
    ],
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": CONTEXT, "@type": "BreadcrumbList",
    itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, item: absolute(x.path) })),
  };
}

/** Only says what the public page shows: in particular, never the exact pin when the owner hides it. */
export function listingJsonLd(p: Property) {
  const rent = rentOf(p);
  const [latitude, longitude] = publicPoint(p.lat, p.lng, p.show_exact_location);
  const photos = p.photos.flatMap((x) => (x.src ? [x.src] : []));
  return {
    "@context": CONTEXT, "@type": "LodgingBusiness", "@id": absolute(`/listing/${p.id}`),
    name: p.title, url: absolute(`/listing/${p.id}`),
    ...(p.description && { description: p.description }),
    ...(photos.length && { image: photos }),
    address: { "@type": "PostalAddress", addressLocality: place(p), addressRegion: "Central Province", addressCountry: "LK" },
    geo: { "@type": "GeoCoordinates", latitude, longitude },
    ...(rent && { priceRange: `${lkr(rent.min)} - ${lkr(rent.max)} per person per month` }),
    amenityFeature: p.facilities.map((f) => ({ "@type": "LocationFeatureSpecification", name: FACILITIES[f], value: true })),
    ...(p.rating_count > 0 && p.rating_avg != null && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: Number(p.rating_avg.toFixed(1)), reviewCount: p.rating_count, bestRating: 5, worstRating: 1 },
    }),
  };
}
