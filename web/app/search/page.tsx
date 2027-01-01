import type { Metadata } from "next";
import Link from "next/link";
import { loosenSuggestion, searchAll, searchListings } from "@/lib/data";
import { activeFilters, nearPoint, parseSearch, toSearchString } from "@/lib/search-params";
import { cn } from "@/lib/format";
import { pageMeta } from "@/lib/seo";
import { FilterPanel, SortSelect } from "@/components/search/filter-panel";
import { ListingCard } from "@/components/listing";
import { AreaSearch } from "@/components/search/area-search";
import { Icon } from "@/components/icons";
import { ButtonLink, Card, EmptyState, Notice } from "@/components/ui";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return pageMeta({
    title: "Find a boarding near Peradeniya University",
    description: "Search student boardings near the University of Peradeniya by rent, room type, area, facilities and distance from campus. Only places with free beds are shown.",
    path: "/search",
    index: toSearchString(parseSearch(await searchParams)) === "", // filters make endless near-copies of this page
  });
}

export default async function SearchPage({ searchParams }: Props) {
  const q = parseSearch(await searchParams);
  const { rows, total } = await searchListings(q);
  const chips = activeFilters(q);
  const near = nearPoint(q);
  const suggestion = total === 0 && chips.length ? await loosenSuggestion(q, chips) : null;
  const mapRows = q.view === "map" ? await searchAll(q) : [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside>
          {/* key: reset the panel's local state whenever the URL changes (chips, sort, back button) */}
          <FilterPanel key={toSearchString(q)} initial={q} activeCount={chips.length} />
        </aside>

        <section className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-lg font-semibold text-slate-900">
              {total} boarding{total === 1 ? "" : "s"} with free beds
              <span className="block text-sm font-normal text-slate-500">near the University of Peradeniya</span>
            </h1>
            <div className="flex items-center gap-2">
              <SortSelect query={q} />
              <div className="flex rounded-lg border border-slate-300 bg-white p-0.5">
                {(["list", "map"] as const).map((v) => (
                  <Link
                    key={v}
                    href={`/search${toSearchString(q, { view: v })}`}
                    scroll={false}
                    className={cn("flex items-center gap-1 rounded-md px-2.5 py-1 text-sm font-medium capitalize", q.view === v ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100")}
                  >
                    <Icon name={v} className="size-4" /> {v}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <Link
                  key={c.key}
                  href={`/search${toSearchString(q, { ...c.remove, page: 1 })}`}
                  scroll={false}
                  className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800 ring-1 ring-brand-200 hover:bg-brand-100"
                  aria-label={`Remove filter: ${c.label}`}
                >
                  {c.label} <Icon name="x" className="size-3.5" />
                </Link>
              ))}
              <Link href={`/search${toSearchString({ sort: q.sort, view: q.view })}`} className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-800">
                Clear all
              </Link>
            </div>
          )}

          {q.view === "map" && (
            <>
              {total === 0 && (
                <Notice tone="blue" icon="info" className="mb-3">
                  {chips.length ? "No boardings match all of these filters. " : "No boardings with free beds are listed yet. "}
                  {suggestion && (
                    <Link href={`/search${toSearchString(q, { ...suggestion.remove, page: 1 })}`} className="font-medium underline">
                      Remove &quot;{suggestion.label}&quot; to see {suggestion.count}.
                    </Link>
                  )}
                </Notice>
              )}
              <AreaSearch key={toSearchString(q)} q={q} rows={mapRows} />
            </>
          )}
          {q.view === "list" && total === 0 && (
            <Card>
              <EmptyState icon="search" title={chips.length ? "No boardings match all of these filters" : "No boardings listed yet"}>
                {suggestion ? (
                  <>
                    Remove <strong>&quot;{suggestion.label}&quot;</strong> to see {suggestion.count} more.
                    <div className="mt-3">
                      <ButtonLink href={`/search${toSearchString(q, { ...suggestion.remove, page: 1 })}`} variant="secondary" size="sm">
                        Remove &quot;{suggestion.label}&quot;
                      </ButtonLink>
                    </div>
                  </>
                ) : chips.length ? (
                  "Try a wider distance or a higher maximum rent."
                ) : (
                  <>
                    We&apos;re adding boardings near the University of Peradeniya. Check back soon.
                    <div className="mt-3"><ButtonLink href="/owners" variant="secondary" size="sm">Own a boarding? List it free</ButtonLink></div>
                  </>
                )}
              </EmptyState>
            </Card>
          )}
          {q.view === "list" && total > 0 && (
            <div className="grid gap-3">
              {rows.map((row) => <ListingCard key={row.id} row={row} nearPin={!!near} />)}
              {rows.length < total && (
                <div className="pt-2 text-center">
                  <ButtonLink href={`/search${toSearchString(q, { page: q.page + 1 })}`} scroll={false} variant="secondary">
                    Load more ({total - rows.length} left)
                  </ButtonLink>
                </div>
              )}
            </div>
          )}

          <p className="mt-6 text-xs text-slate-500">
            Distances are straight-line from {near ? "your pin" : "campus"}. Walking times are estimates. Listings not confirmed by the owner for 60 days are marked &quot;Not updated since&quot;.
          </p>
        </section>
      </div>
    </div>
  );
}
