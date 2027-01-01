import type { Metadata } from "next";
import Link from "next/link";
import { contactStats, enquiriesFor, ownerProperties, reviewsFor, capacityOf } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { unitLabel } from "@/lib/constants";
import { freshness } from "@/lib/format";
import { missingDetails } from "@/lib/wizard";
import type { Property, Review } from "@/lib/types";
import { FreshnessBadge, PhotoTile, RatingInline, StatusBadge, UnitFreshness, UnitRating } from "@/components/listing";
import { NoChangesButton, RoomStatusPicker, StillAccurateButton, UnitQuickEditor, UnpublishButton, VacancyStepper } from "@/components/owner-controls";
import { Icon } from "@/components/icons";
import { ButtonLink, Card, EmptyState, Notice, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "My housing units" };

export default async function OwnerDashboard({ searchParams }: { searchParams: Promise<{ submitted?: string; draft?: string; claimed?: string }> }) {
  const user = await requireRole(["owner", "admin"], "/owner");
  const sp = await searchParams;
  const props = await ownerProperties(user.id);
  const ids = props.map((p) => p.id);
  const newEnquiries = (await enquiriesFor(ids)).filter((e) => e.status === "new").length;
  const reviews = await reviewsFor(ids);
  const unanswered = reviews.filter((r) => !r.owner_reply).length;

  return (
    <>
      <PageHeader
        title="My housing units"
        description="Add as many as you own. Update each bodim unit, or tap No changes, at least every 2 months. Students see when you last did."
        action={<ButtonLink href="/owner/listings/new"><Icon name="plus" className="size-4" /> Add a housing unit</ButtonLink>}
      />
      {user.role === "admin" && <Notice tone="blue" className="mb-4">You&apos;re the admin. Listings you create on owners&apos; behalf appear in the <Link href="/admin" className="underline">admin area</Link>.</Notice>}
      {user.role === "owner" && !user.email && (
        <Notice tone="amber" className="mb-4">
          You haven&apos;t added an email, so we can&apos;t remind you to confirm your free beds. Listings not confirmed for 60 days are marked &quot;Not updated since&quot;.{" "}
          <Link href="/account#sign-in" className="font-medium underline">Add an email</Link>
        </Notice>
      )}
      {sp.submitted && <Notice tone="green" className="mb-4">Submitted! We&apos;ll call you to check the details, usually within two days. Your listing goes live once approved.</Notice>}
      {sp.draft && <Notice tone="green" className="mb-4">Saved. Students can&apos;t see it until you submit it and we approve it. Tap Edit to carry on.</Notice>}
      {sp.claimed && <Notice tone="green" className="mb-4">The listing is now yours to manage.</Notice>}

      {(newEnquiries > 0 || unanswered > 0) && (
        <div className="mb-4 flex flex-wrap gap-2">
          {newEnquiries > 0 && <ButtonLink href="/owner/enquiries" variant="secondary" size="sm"><Icon name="inbox" className="size-4" /> {newEnquiries} new enquir{newEnquiries === 1 ? "y" : "ies"}</ButtonLink>}
          {unanswered > 0 && <ButtonLink href="/owner/reviews" variant="secondary" size="sm"><Icon name="star" className="size-4" /> {unanswered} review{unanswered === 1 ? "" : "s"} without your reply</ButtonLink>}
        </div>
      )}

      {props.length === 0 ? (
        <Card>
          <EmptyState icon="home" title="No housing units yet">
            Add your first house or building, then the bodim units in it: the whole house, a floor or each room. You can start with just your phone number, the map location and how many people can stay.
            <div className="mt-3"><ButtonLink href="/owner/listings/new">Add a housing unit</ButtonLink></div>
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-4">{props.map((p) => <ListingPanel key={p.id} p={p} reviews={reviews} />)}</div>
      )}
    </>
  );
}

async function ListingPanel({ p, reviews }: { p: Property; reviews: Review[] }) {
  const stats = await contactStats(p.id);
  const f = freshness(p.last_confirmed_at);
  const missing = missingDetails(p);
  const free = p.rooms.reduce((a, r) => a + (r.status === "available" ? r.vacant_beds : 0), 0);
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 p-5 sm:flex-row">
        <PhotoTile photo={p.photos[0] ?? null} className="h-28 w-full shrink-0 rounded-lg sm:w-40" label={false} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-slate-900">{p.title}</h2>
            <StatusBadge status={p.status} />
            {p.status === "approved" && <FreshnessBadge at={p.last_confirmed_at} />}
          </div>
          <p className="mt-0.5 text-sm text-slate-500">
            {p.area} · {p.rooms.length} bodim unit{p.rooms.length === 1 ? "" : "s"} · holds {capacityOf(p)} · {free} free
          </p>
          {p.status === "rejected" && p.rejection_reason && <Notice tone="red" className="mt-2">Not approved: {p.rejection_reason} Fix it and submit again.</Notice>}
          {p.status === "suspended" && <Notice tone="red" className="mt-2">The admin has hidden this listing, so students can&apos;t see it.{p.rejection_reason && ` Reason: ${p.rejection_reason}`}</Notice>}
          {p.status === "pending" && <p className="mt-2 text-sm text-amber-700">Waiting for our check. We&apos;ll call you soon.</p>}
          {p.status === "draft" && <p className="mt-2 text-sm text-slate-600">Not submitted yet. <Link href={`/owner/listings/${p.id}/edit/submit`} className="font-medium text-brand-700 underline">Check and submit it</Link></p>}
          {missing.length > 0 && (
            <p className="mt-2 text-sm text-slate-600">
              You can still add:{" "}
              {missing.map((m, i) => <span key={m.label}>{i > 0 && ", "}<Link href={`/owner/listings/${p.id}/edit/${m.step}`} className="font-medium text-brand-700 hover:underline">{m.label}</Link></span>)}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
            {p.status === "approved" && (
              <>
                <span className="flex items-center gap-1"><Icon name="whatsapp" className="size-4" /> {stats.whatsapp} WhatsApp</span>
                <span className="flex items-center gap-1"><Icon name="phone" className="size-4" /> {stats.call} call{stats.call === 1 ? "" : "s"}</span>
                <span className="text-slate-400">last 30 days</span>
              </>
            )}
            <RatingInline avg={p.rating_avg} count={p.rating_count} />
          </div>
        </div>
        <div className="flex shrink-0 flex-row flex-wrap gap-2 sm:flex-col sm:items-end">
          <ButtonLink href={`/owner/listings/${p.id}/edit/details`} variant="secondary" size="sm"><Icon name="edit" className="size-4" /> Edit</ButtonLink>
          <ButtonLink href={`/owner/listings/${p.id}/edit/rooms`} variant="secondary" size="sm"><Icon name="bed" className="size-4" /> Bodim units</ButtonLink>
          <ButtonLink href={`/listing/${p.id}`} variant="ghost" size="sm">View</ButtonLink>
          {(p.status === "approved" || p.status === "pending") && <UnpublishButton id={p.id}>Unpublish</UnpublishButton>}
        </div>
      </div>

      {p.status === "approved" && (
        <>
          {f !== "fresh" && (
            <div className="border-t border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900">
              {f === "expired" ? "Not updated for over 2 months. Students see this marked on your listing. Update your units or tap No changes." : "Please confirm your free beds. Students see when you last updated."}
            </div>
          )}
          <div className="border-t border-slate-100 px-5 py-3">
            <StillAccurateButton id={p.id} urgent={f !== "fresh"} />
          </div>
        </>
      )}
      {p.rooms.length > 0 && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {p.rooms.map((r) => (
            <li key={r.id} className="flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{r.label} <span className="font-normal text-slate-500">· {unitLabel(r)} · {r.total_beds} bed{r.total_beds === 1 ? "" : "s"}</span></p>
                <UnitRating reviews={reviews} roomId={r.id} className="mt-0.5" />
                <UnitQuickEditor room={r} />
                <div className="mt-2 flex flex-wrap items-center gap-2"><UnitFreshness at={r.confirmed_at} /><NoChangesButton room={r} /></div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <RoomStatusPicker room={r} />
                <VacancyStepper room={r} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
