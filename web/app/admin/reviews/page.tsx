import type { Metadata } from "next";
import Link from "next/link";
import { getProperty, reviewQueue, reviewSignals } from "@/lib/data";
import { ReviewModerationForm } from "@/components/admin-forms";
import { Stars } from "@/components/listing";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { timeAgo } from "@/lib/format";

export const metadata: Metadata = { title: "Moderate reviews" };

const RULES = [
  "Reject personal attacks, names or phone numbers of individuals, hate speech, or text that isn't about the stay.",
  "Never reject a review only because it's negative.",
  "Signals help you spot fakes. None of them blocks a review on its own.",
];

export default function AdminReviews() {
  const queue = reviewQueue();
  return (
    <>
      <PageHeader title="Reviews to check" description="New and edited reviews, plus reviews owners asked you to look at again." />
      <ul className="mb-4 list-disc space-y-1 pl-5 text-sm text-slate-600">{RULES.map((r) => <li key={r}>{r}</li>)}</ul>
      {queue.length === 0 ? (
        <Card><EmptyState icon="check" title="No reviews waiting" /></Card>
      ) : (
        <div className="space-y-4">
          {queue.map((r) => {
            const s = reviewSignals(r);
            const p = getProperty(r.property_id);
            return (
              <Card key={r.id} className="p-5">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {r.flagged_at ? <Badge tone="red" icon="flag">Flagged by owner</Badge> : <Badge tone="amber">New</Badge>}
                  <Stars value={r.rating} />
                  <span className="font-medium">{r.display_name}</span>
                  <span className="text-slate-500">on <Link href={`/listing/${r.property_id}`} className="text-brand-700 hover:underline">{p?.title}</Link> · {timeAgo(r.created_at)} · stayed {r.stay_period}</span>
                </div>
                <p className="mt-2 whitespace-pre-line text-slate-800">{r.body}</p>
                {r.flag_reason && <p className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-800"><strong>Owner says:</strong> {r.flag_reason}</p>}
                <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  <Badge tone={s.accountAgeDays != null && s.accountAgeDays < 7 ? "amber" : "slate"}>Account {s.accountAgeDays ?? "?"} days old</Badge>
                  <Badge tone={s.contacted ? "green" : "slate"}>{s.contacted ? "Enquired about this boarding" : "No enquiry on record"}</Badge>
                  <Badge>{s.otherReviews} other review{s.otherReviews === 1 ? "" : "s"}</Badge>
                  {s.sameDay > 0 && <Badge tone="amber">{s.sameDay} other review{s.sameDay === 1 ? "" : "s"} of this boarding the same day</Badge>}
                </div>
                {r.flagged_at && r.status === "approved" && <p className="mt-3 text-xs text-slate-500">This review is live. Publish keeps it and clears the flag; Reject removes it.</p>}
                <ReviewModerationForm id={r.id} />
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
