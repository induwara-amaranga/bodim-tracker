import type { Metadata } from "next";
import Link from "next/link";
import { enquiriesFor, getProperty, ownerProperties } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { setEnquiryStatus } from "@/lib/actions/owner";
import { displayPhone, timeAgo } from "@/lib/format";
import { Icon } from "@/components/icons";
import { Badge, Card, EmptyState, PageHeader, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Enquiries" };

export default async function OwnerEnquiries() {
  const user = await requireRole(["owner", "admin"], "/owner/enquiries");
  const list = enquiriesFor(ownerProperties(user.id).map((p) => p.id));
  return (
    <>
      <PageHeader title="Enquiries" description="Messages from students. Reply on WhatsApp or by phone, then mark them as replied." back={{ href: "/owner", label: "My boardings" }} />
      <Card>
        {list.length === 0 ? (
          <EmptyState icon="inbox" title="No enquiries yet">Messages from students about your boardings will appear here.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {list.map((e) => {
              const p = getProperty(e.property_id);
              return (
                <li key={e.id} className="p-5">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium text-slate-900">{e.student_name}</span>
                    <span className="text-slate-400">about</span>
                    <Link href={`/listing/${e.property_id}`} className="text-brand-700 hover:underline">{p?.title}</Link>
                    <span className="text-slate-400">· {timeAgo(e.created_at)}</span>
                    <Badge tone={e.status === "new" ? "amber" : e.status === "replied" ? "green" : "slate"}>{e.status}</Badge>
                  </div>
                  <p className="mt-2 text-slate-700">{e.message}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {e.student_phone && (
                      <>
                        <a className={buttonClass("whatsapp", "sm")} href={`https://wa.me/${e.student_phone.replace("+", "")}`} target="_blank" rel="noreferrer">
                          <Icon name="whatsapp" className="size-4" /> WhatsApp {displayPhone(e.student_phone)}
                        </a>
                        <a className={buttonClass("secondary", "sm")} href={`tel:${e.student_phone}`}><Icon name="phone" className="size-4" /> Call</a>
                      </>
                    )}
                    {e.status !== "replied" && (
                      <form action={setEnquiryStatus.bind(null, e.id, "replied")}>
                        <button className={buttonClass("secondary", "sm")}><Icon name="check" className="size-4" /> Mark replied</button>
                      </form>
                    )}
                    {e.status !== "closed" && (
                      <form action={setEnquiryStatus.bind(null, e.id, "closed")}>
                        <button className={buttonClass("ghost", "sm")}>Close</button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
