import type { Metadata } from "next";
import Link from "next/link";
import { staleCallList } from "@/lib/data";
import { confirmByPhone } from "@/lib/actions/admin";
import { displayPhone } from "@/lib/format";
import { FreshnessBadge } from "@/components/listing";
import { Icon } from "@/components/icons";
import { Card, EmptyState, PageHeader, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Call list" };

export default async function StaleCallList() {
  const list = await staleCallList();
  return (
    <>
      <PageHeader
        title="Call list"
        description="These owners get no reminder emails: you manage the boarding, or they have no email address. Call each owner, update the free beds if needed, then mark it confirmed. About 30 minutes a week."
      />
      <Card>
        {list.length === 0 ? (
          <EmptyState icon="check" title="Nothing to call about">All of these listings were confirmed in the last week.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {list.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <Link href={`/admin/listings/${p.id}`} className="font-medium text-slate-900 hover:text-brand-700">{p.title}</Link>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                    <FreshnessBadge at={p.last_confirmed_at} long />
                    {p.contact && <span>{p.contact.name} · {displayPhone(p.contact.phone)}</span>}
                  </div>
                </div>
                <div className="flex gap-2">
                  {p.contact && <a href={`tel:${p.contact.phone}`} className={buttonClass("secondary", "sm")}><Icon name="phone" className="size-4" /> Call</a>}
                  <Link href={`/owner/listings/${p.id}/edit/rooms`} className={buttonClass("secondary", "sm")}><Icon name="edit" className="size-4" /> Update beds</Link>
                  <form action={confirmByPhone.bind(null, p.id)}>
                    <button className={buttonClass("primary", "sm")}><Icon name="check" className="size-4" /> Confirmed by phone</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
