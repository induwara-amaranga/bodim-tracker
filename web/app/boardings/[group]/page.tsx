import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { searchAll } from "@/lib/data";
import { EMPTY_QUERY, toSearchString } from "@/lib/search-params";
import { areaSlug } from "@/lib/constants";
import { AREA_PAGES, GENDER_PAGES, breadcrumbJsonLd, pageMeta } from "@/lib/seo";
import { distanceLabel, priceRange } from "@/lib/format";
import { JsonLd } from "@/components/json-ld";
import { ListingCard } from "@/components/listing";
import { ButtonLink, Card, EmptyState } from "@/components/ui";

type Props = { params: Promise<{ group: string }> };

const load = cache(async (slug: string) => {
  const path = `/boardings/${slug}`;
  const area = AREA_PAGES.find((a) => areaSlug(a) === slug);
  if (area) {
    const filter = { areas: [area] };
    return { path, filter, name: area, heading: `Boarding places in ${area}, Kandy`, where: `in ${area}`, rows: await searchAll({ ...EMPTY_QUERY, ...filter }) };
  }
  const g = GENDER_PAGES.find((x) => x.slug === slug);
  if (!g) return null;
  const filter = { gender: g.gender };
  const rows = await searchAll({ ...EMPTY_QUERY, ...filter });
  return { path, filter, name: `${g.label}' boardings`, heading: `${g.label}' boarding places near Peradeniya University`, where: `for ${g.slug}`, rows };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load((await params).group);
  if (!found) return { title: "Page not found" };
  return pageMeta({
    title: found.heading,
    description: `Boarding places and rooms for rent ${found.where}, near the University of Peradeniya. See free beds, monthly rent, room sizes and student reviews.`,
    path: found.path,
    index: found.rows.length > 0, // an empty page has nothing to offer searchers yet
  });
}

export default async function AreaPage({ params }: Props) {
  const found = await load((await params).group);
  if (!found) notFound();
  const { name, heading, where, path, filter, rows } = found;
  const prices = rows.flatMap((r) => (r.min_rent != null && r.max_rent != null ? [r.min_rent, r.max_rent] : []));
  const beds = rows.reduce((n, r) => n + r.vacant_beds, 0);
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Find a boarding", path: "/search" }, { name, path }])} />
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-slate-500">
        <Link href="/" className="hover:text-slate-800">Home</Link> / <Link href="/search" className="hover:text-slate-800">Find a boarding</Link> / {name}
      </nav>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{heading}</h1>
      {rows.length ? (
        <>
          <p className="mt-3 text-lg text-slate-600">
            {rows.length} boarding{rows.length === 1 ? " has" : "s have"} {beds} free bed{beds === 1 ? "" : "s"} {where} right now.
            {prices.length > 0 && ` Rent is ${priceRange(Math.min(...prices), Math.max(...prices))} a month per person.`}
            {` The closest is ${distanceLabel(Math.min(...rows.map((r) => r.distance_m)))} from the University of Peradeniya in a straight line.`}
          </p>
          <div className="mt-6 grid gap-4">{rows.map((row) => <ListingCard key={row.id} row={row} />)}</div>
          <ButtonLink href={`/search${toSearchString(filter)}`} variant="secondary" className="mt-6">Filter these boardings</ButtonLink>
        </>
      ) : (
        <Card className="mt-6">
          <EmptyState icon="search" title={`No free beds listed ${where} right now`}>
            <div className="mt-3"><ButtonLink href="/search" variant="secondary" size="sm">See all boardings</ButtonLink></div>
          </EmptyState>
        </Card>
      )}
    </div>
  );
}
