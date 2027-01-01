import type { Metadata } from "next";
import Link from "next/link";
import { adminUsers, USERS_SHOWN } from "@/lib/data";
import { displayPhone, shortDate } from "@/lib/format";
import { SetPasswordForm } from "@/components/admin-forms";
import { Icon } from "@/components/icons";
import { Badge, ButtonLink, Card, EmptyState, Input, PageHeader, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const { users, total } = await adminUsers(search);
  return (
    <>
      <PageHeader
        title="Users"
        description="If someone forgets their password, give them a new one here."
        action={<ButtonLink href="/admin/quick-add"><Icon name="plus" className="size-4" /> Quick add</ButtonLink>}
      />
      <form className="mb-4 flex gap-2">
        <Input name="q" type="search" defaultValue={search} placeholder="Name, username, phone or email" aria-label="Search users" className="w-full max-w-sm" />
        <button className={buttonClass("secondary")}><Icon name="search" className="size-4" /> Search</button>
      </form>
      <Card>
        {users.length === 0 ? <EmptyState icon="users" title="No users found" /> : (
          <ul className="divide-y divide-slate-100">
            {users.map((u) => (
              <li key={u.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:justify-between">
                <div className="min-w-0 text-sm text-slate-600">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">{u.full_name}</span>
                    <Badge tone={u.role === "student" ? "blue" : u.role === "owner" ? "brand" : "violet"} className="capitalize">{u.role}</Badge>
                  </p>
                  <p className="mt-0.5 break-words">
                    {[u.username ? `Username: ${u.username}` : "No username", u.phone && displayPhone(u.phone), u.email, `since ${shortDate(u.created_at)}`].filter(Boolean).join(" · ")}
                  </p>
                  {u.listings.length > 0 && (
                    <p className="mt-1 flex flex-wrap gap-x-3">
                      {u.listings.map((l) => <Link key={l.id} href={`/admin/listings/${l.id}`} className="font-medium text-brand-700 hover:underline">{l.title}</Link>)}
                    </p>
                  )}
                </div>
                {u.role !== "admin" && (
                  <div className="shrink-0 sm:w-72"><SetPasswordForm id={u.id} /></div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      {total > users.length && <p className="mt-3 text-sm text-slate-500">Showing the newest {USERS_SHOWN} of {total}. Search to find the others.</p>}
    </>
  );
}
