import type { Metadata } from "next";
import Link from "next/link";
import { adminOverview, allProperties } from "@/lib/data";
import { daysSince, timeAgo } from "@/lib/format";
import { FreshnessBadge, StatusBadge } from "@/components/listing";
import { VisibilityForm } from "@/components/admin-forms";
import { MarkUpdatedButton } from "@/components/owner-controls";
import { Badge, ButtonLink, Card, CardHeader, EmptyState, Notice, PageHeader, StatTile } from "@/components/ui";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  const [o, all] = await Promise.all([adminOverview(), allProperties()]);
  return (
    <>
      <PageHeader title="Admin" description="Nothing goes public without your approval." action={<ButtonLink href="/admin/quick-add">Quick add</ButtonLink>} />
      {deleted && <Notice tone="green" className="mb-4">Listing deleted.</Notice>}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="Waiting for review" value={o.pending.length} icon="inbox" tone={o.pending.length ? "amber" : "slate"} />
        <StatTile label="Live listings" value={o.approved} icon="home" tone="brand" />
        <StatTile label="Not confirmed 14+ days" value={o.stale} icon="clock" tone={o.stale ? "amber" : "slate"} href="/admin/stale" />
        <StatTile label="Reviews to check" value={o.pendingReviews} icon="star" tone={o.pendingReviews ? "amber" : "slate"} href="/admin/reviews" />
        <StatTile label="Open reports" value={o.openReports} icon="flag" tone={o.openReports ? "red" : "slate"} href="/admin/reports" sub={`${o.contacts30} contact taps in 30 days`} />
      </div>

      <Card className="mb-6">
        <CardHeader title="Waiting for review" description="Call the owner, check the photos and the pin, then approve or reject." />
        {o.pending.length === 0 ? (
          <EmptyState icon="check" title="All caught up" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {o.pending.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div>
                  <p className="font-medium text-slate-900">{p.title}</p>
                  <p className="text-sm text-slate-500">{p.area} · submitted {timeAgo(p.created_at)} by {p.owner_id ? p.owner_name : "admin"}</p>
                </div>
                <ButtonLink href={`/admin/listings/${p.id}`} size="sm">Review</ButtonLink>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title="All listings" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-2.5 font-medium">Boarding</th>
                <th className="px-3 py-2.5 font-medium">Owner</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Freshness</th>
                <th className="px-3 py-2.5 font-medium">Rating</th>
                <th className="px-5 py-2.5 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {all.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <Link href={`/admin/listings/${p.id}`} className="font-medium text-slate-900 hover:text-brand-700">{p.title}</Link>
                    <p className="text-xs text-slate-500">{p.area}</p>
                  </td>
                  <td className="px-3 py-3">
                    {p.managed_by_admin ? <Badge tone="violet">Admin-managed</Badge> : p.owner_name}
                  </td>
                  <td className="px-3 py-3"><div className="flex flex-wrap gap-1"><StatusBadge status={p.status} />{p.verified_at && <Badge tone="brand" icon="shield">Verified</Badge>}</div></td>
                  <td className="px-3 py-3">{p.status === "approved" ? <FreshnessBadge at={p.last_confirmed_at} /> : <span className="text-slate-400">{daysSince(p.created_at)}d old</span>}</td>
                  <td className="px-3 py-3 tabular-nums">{p.rating_count ? `${p.rating_avg?.toFixed(1)} (${p.rating_count})` : "–"}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-start justify-end gap-2">
                      <ButtonLink href={`/owner/listings/${p.id}/edit/details`} variant="secondary" size="sm" aria-label={`Edit ${p.title}`}>Edit</ButtonLink>
                      {p.status === "approved" && <MarkUpdatedButton id={p.id} title={p.title} compact />}
                      <VisibilityForm key={p.status} id={p.id} status={p.status} compact />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
