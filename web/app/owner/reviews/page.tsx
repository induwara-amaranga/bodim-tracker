import type { Metadata } from "next";
import Link from "next/link";
import { getProperty, ownerProperties, reviewsFor } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { FlagForm, ReplyForm } from "@/components/owner-controls";
import { ReviewItem } from "@/components/reviews";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Reviews" };

export default async function OwnerReviews() {
  const user = await requireRole(["owner", "admin"], "/owner/reviews");
  const list = reviewsFor(ownerProperties(user.id).map((p) => p.id));
  return (
    <>
      <PageHeader
        title="Reviews of your boardings"
        description="You can post one public reply to each review. You can't delete reviews, but you can ask the admin to check one."
        back={{ href: "/owner", label: "My boardings" }}
      />
      <Card className="px-5">
        {list.length === 0 ? (
          <EmptyState icon="star" title="No reviews yet">When students review your boardings, they appear here.</EmptyState>
        ) : (
          <div className="divide-y divide-slate-100">
            {list.map((r) => (
              <ReviewItem key={r.id} r={r}>
                <p className="mt-1 text-xs text-slate-500">
                  On <Link href={`/listing/${r.property_id}#reviews`} className="text-brand-700 hover:underline">{getProperty(r.property_id)?.title}</Link>
                </p>
                <ReplyForm reviewId={r.id} current={r.owner_reply} />
                <FlagForm reviewId={r.id} flagged={!!r.flagged_at} />
              </ReviewItem>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
