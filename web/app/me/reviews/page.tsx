import type { Metadata } from "next";
import Link from "next/link";
import { getProperty, reviewsBy } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { ReviewItem } from "@/components/reviews";
import { Badge, ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "My reviews" };

const STATUS = {
  pending: { tone: "amber", label: "Waiting for a quick check" },
  approved: { tone: "green", label: "Published" },
  rejected: { tone: "red", label: "Not published" },
} as const;

export default async function MyReviews() {
  const user = await requireUser("/me/reviews");
  const list = reviewsBy(user.id);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="My reviews" description="Edit or delete a review from the boarding's page. Edits are checked again before they're published." />
      <Card className="px-5">
        {list.length === 0 ? (
          <EmptyState icon="star" title="You haven't reviewed any boardings">
            Help the next batch: review the place you stay in now.
            <div className="mt-3"><ButtonLink href="/search">Find your boarding</ButtonLink></div>
          </EmptyState>
        ) : (
          <div className="divide-y divide-slate-100">
            {list.map((r) => (
              <ReviewItem key={r.id} r={r}>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                  <Link href={`/listing/${r.property_id}#reviews`} className="text-brand-700 hover:underline">{getProperty(r.property_id)?.title} · edit</Link>
                </div>
                {r.status === "rejected" && r.rejection_reason && <p className="mt-1 text-sm text-red-700">Reason: {r.rejection_reason}</p>}
              </ReviewItem>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
