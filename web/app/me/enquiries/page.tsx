import type { Metadata } from "next";
import Link from "next/link";
import { enquiriesBy, getProperty } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { timeAgo } from "@/lib/format";
import { Badge, ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "My enquiries" };

export default async function MyEnquiries() {
  const user = await requireUser("/me/enquiries");
  const list = enquiriesBy(user.id);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="My enquiries" description="Owners reply on WhatsApp or by phone. Their status here shows whether they've seen your message." />
      <Card>
        {list.length === 0 ? (
          <EmptyState icon="inbox" title="No enquiries yet">
            Find a boarding and send the owner a message.
            <div className="mt-3"><ButtonLink href="/search">Find a boarding</ButtonLink></div>
          </EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {list.map((e) => (
              <li key={e.id} className="p-5">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Link href={`/listing/${e.property_id}`} className="font-medium text-brand-700 hover:underline">{getProperty(e.property_id)?.title}</Link>
                  <span className="text-slate-400">· {timeAgo(e.created_at)}</span>
                  <Badge tone={e.status === "new" ? "slate" : e.status === "replied" ? "green" : "slate"}>
                    {e.status === "new" ? "Sent" : e.status === "replied" ? "Owner replied" : "Closed"}
                  </Badge>
                </div>
                <p className="mt-2 text-slate-700">{e.message}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
