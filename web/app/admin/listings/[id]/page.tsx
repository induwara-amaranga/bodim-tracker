import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { capacityOf, contactStats, getProperty } from "@/lib/data";
import { removeVerification } from "@/lib/actions/admin";
import { billLabel, GENDER_LABEL, unitLabel } from "@/lib/constants";
import { displayPhone, lkr, shortDate, timeAgo } from "@/lib/format";
import { missingDetails } from "@/lib/wizard";
import { DeleteListingForm, ListingDecisionForm, VisibilityForm } from "@/components/admin-forms";
import { FacilityList, FreshnessBadge, PhotoTile, StatusBadge, UnitFeatures, UnitFreshness } from "@/components/listing";
import { MarkUpdatedButton, NoChangesButton, RoomStatusPicker, UnitQuickEditor, VacancyStepper } from "@/components/owner-controls";
import { ListingMap } from "@/components/map/lazy";
import { Icon } from "@/components/icons";
import { Badge, ButtonLink, Card, CardHeader, Notice, PageHeader, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Review listing" };

export default async function AdminListing({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const p = await getProperty((await params).id);
  if (!p) notFound();
  const { created } = await searchParams;
  const missing = missingDetails(p);
  const account = p.owner_username ?? p.owner_email;
  const stats = await contactStats(p.id);

  return (
    <>
      <PageHeader
        title={p.title}
        back={{ href: "/admin", label: "All listings" }}
        description={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={p.status} />{p.verified_at && <Badge tone="brand" icon="shield">Verified {shortDate(p.verified_at)}</Badge>}{p.status === "approved" && <FreshnessBadge at={p.last_confirmed_at} long />}</span>}
        action={
          <>
            {p.status === "approved" && <MarkUpdatedButton id={p.id} title={p.title} />}
            <ButtonLink href={`/owner/listings/${p.id}/edit/details`} variant="secondary" size="sm"><Icon name="edit" className="size-4" /> Edit</ButtonLink>
            <ButtonLink href={`/listing/${p.id}`} variant="secondary" size="sm">Public page</ButtonLink>
          </>
        }
      />
      {created && (
        <Notice tone="green" className="mb-4">
          Saved and live. {p.owner_username && <>The owner signs in as <strong>{p.owner_username}</strong>. If they forget the password, change it on the <Link href={`/admin/users?q=${p.owner_username}`} className="font-medium underline">Users page</Link>.</>}
          {p.claim_code && <>To manage it themselves later, the owner needs the claim code <strong className="font-mono">{p.claim_code}</strong>.</>}
        </Notice>
      )}
      {missing.length > 0 && (
        <Notice tone="blue" className="mb-4">
          Not filled in yet:{" "}
          {missing.map((m, i) => <span key={m.label}>{i > 0 && ", "}<Link href={`/owner/listings/${p.id}/edit/${m.step}`} className="font-medium underline">{m.label}</Link></span>)}
        </Notice>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-5">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {p.photos.length ? p.photos.map((ph) => <PhotoTile key={ph.id} photo={ph} className="h-28 w-full rounded-lg" />) : <p className="text-sm text-slate-500">No photos yet. Students see &quot;Photos uploading soon&quot;.</p>}
            </div>
            <p className="mt-4 whitespace-pre-line text-sm text-slate-700">{p.description || "No description."}</p>
            <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">Area</dt><dd>{p.area}{p.address_hint && ` · ${p.address_hint}`}</dd></div>
              <div><dt className="text-slate-500">Who</dt><dd>{GENDER_LABEL[p.gender_policy]} · holds {capacityOf(p)} people</dd></div>
              <div><dt className="text-slate-500">Advance</dt><dd>{p.advance_amount == null ? "Not given yet" : p.advance_amount ? lkr(p.advance_amount) : "None"}</dd></div>
              <div><dt className="text-slate-500">Bills</dt><dd>Electricity: {billLabel(p.electricity)} · Water: {billLabel(p.water)}</dd></div>
            </dl>
          </Card>

          <Card>
            <CardHeader title="Bodim units" action={<ButtonLink href={`/owner/listings/${p.id}/edit/rooms`} variant="secondary" size="sm"><Icon name="edit" className="size-4" /> Edit units</ButtonLink>} />
            <ul className="divide-y divide-slate-100 text-sm">
              {p.rooms.length === 0 && <li className="px-5 py-3 text-slate-500">No bodim units.</li>}
              {p.rooms.map((r) => (
                <li key={r.id} className="space-y-2 px-5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span><strong className="font-medium">{r.label}</strong> · {unitLabel(r)} · {r.total_beds} bed{r.total_beds === 1 ? "" : "s"}</span>
                    <div className="flex flex-wrap items-center gap-3"><RoomStatusPicker room={r} /><VacancyStepper room={r} /></div>
                  </div>
                  <UnitQuickEditor room={r} />
                  <UnitFeatures unit={r} />
                  <div className="flex flex-wrap items-center gap-2"><UnitFreshness at={r.confirmed_at} /><NoChangesButton room={r} /></div>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold">Exact location (private)</h2>
            {p.pin_set && <ListingMap point={[p.lat, p.lng]} approximate={false} />}
            <p className="mt-2 text-xs text-slate-500">
              {p.pin_set ? `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)} · Public map shows ${p.show_exact_location ? "the exact pin" : "an approximate area"}.` : "Pin not set yet. Students see no map for this listing."}
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold">Facilities</h2>
            <FacilityList keys={p.facilities} />
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-3 font-semibold">Contact (private)</h2>
            {p.contact ? (
              <>
                <p className="font-medium">{p.contact.name}</p>
                <p className="text-sm text-slate-600">{displayPhone(p.contact.phone)}</p>
                <div className="mt-3 flex gap-2">
                  <a href={`tel:${p.contact.phone}`} className={buttonClass("primary", "sm")}><Icon name="phone" className="size-4" /> Call owner</a>
                  <a href={`https://wa.me/${(p.contact.whatsapp ?? p.contact.phone).replace("+", "")}`} target="_blank" rel="noreferrer" className={buttonClass("whatsapp", "sm")}><Icon name="whatsapp" className="size-4" /> WhatsApp</a>
                </div>
              </>
            ) : <p className="text-sm text-slate-500">No contact details yet.</p>}
            <dl className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Account</dt><dd>{p.managed_by_admin ? "Admin-managed" : account ? <Link href={`/admin/users?q=${encodeURIComponent(account)}`} className="font-medium text-brand-700 hover:underline">{p.owner_name}</Link> : "–"}</dd></div>
              {p.claim_code && <div className="flex justify-between"><dt className="text-slate-500">Claim code</dt><dd className="font-mono font-semibold">{p.claim_code}</dd></div>}
              <div className="flex justify-between"><dt className="text-slate-500">Created</dt><dd>{timeAgo(p.created_at)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Contact taps (30d)</dt><dd>{stats.whatsapp + stats.call}</dd></div>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold">Decision</h2>
            {p.status === "suspended" ? (
              <Notice tone="amber">Hidden: only you and the owner can see it. The owner can&apos;t bring it back; only an admin can.</Notice>
            ) : p.status === "draft" ? (
              <Notice tone="blue">The owner hasn&apos;t submitted this listing yet.</Notice>
            ) : (
              <ListingDecisionForm id={p.id} status={p.status} verified={!!p.verified_at} />
            )}
            {(p.status === "approved" || p.status === "suspended") && <div className="mt-4 border-t border-slate-100 pt-4"><VisibilityForm key={p.status} id={p.id} status={p.status} /></div>}
            {p.verified_at && (
              <div className="mt-4 border-t border-slate-100 pt-3 text-sm">
                <p className="text-slate-600"><Icon name="shield" className="mr-1 inline size-4 text-brand-600" />{p.verified_note}</p>
                <form action={removeVerification.bind(null, p.id)} className="mt-2">
                  <button className="text-xs text-slate-500 underline hover:text-red-600">Remove verified badge</button>
                </form>
              </div>
            )}
            {p.rejection_reason && <p className="mt-3 text-sm text-red-700">Last reason: {p.rejection_reason}</p>}
            <div className="mt-4 border-t border-slate-100 pt-4"><DeleteListingForm id={p.id} title={p.title} /></div>
          </Card>
          <p className="px-1 text-xs text-slate-500">
            <Link href="/terms" className="underline">What Verified means</Link>: you spoke to the owner by phone and checked the location in person or with a live GPS pin.
          </p>
        </aside>
      </div>
    </>
  );
}
