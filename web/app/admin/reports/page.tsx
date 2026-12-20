import type { Metadata } from "next";
import Link from "next/link";
import { getProperty, openReports } from "@/lib/data";
import { resolveReport } from "@/lib/actions/admin";
import { REPORT_REASON_LABEL } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import { Badge, Card, EmptyState, PageHeader, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  const list = openReports();
  return (
    <>
      <PageHeader title="Listing reports" description="Check each report with the owner. Suspend the listing from its admin page if needed." />
      <Card>
        {list.length === 0 ? (
          <EmptyState icon="check" title="No open reports" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {list.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge tone="red">{REPORT_REASON_LABEL[r.reason]}</Badge>
                    <Link href={`/admin/listings/${r.property_id}`} className="font-medium text-slate-900 hover:text-brand-700">{getProperty(r.property_id)?.title}</Link>
                    <span className="text-slate-500">· {timeAgo(r.created_at)}</span>
                  </div>
                  {r.details && <p className="mt-1 text-sm text-slate-700">{r.details}</p>}
                </div>
                <form action={resolveReport.bind(null, r.id)}>
                  <button className={buttonClass("secondary", "sm")}>Mark resolved</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
