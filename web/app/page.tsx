import type { Metadata } from "next";
import Link from "next/link";
import { featuredListings, siteStats } from "@/lib/data";
import { AREAS } from "@/lib/constants";
import { AREA_PAGES, GENDER_PAGES, HOME_LANGUAGES, areaPath, pageMeta, siteJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/json-ld";
import { Icon, type IconName } from "@/components/icons";
import { ListingCard } from "@/components/listing";
import { ButtonLink, Card, Select } from "@/components/ui";

export const metadata: Metadata = pageMeta({
  title: "Boarding Places & Rooms for Rent near Peradeniya University",
  absoluteTitle: true,
  languages: HOME_LANGUAGES,
  description: "Student boarding places (bodim) and rooms for rent near the University of Peradeniya, Kandy. See free beds, monthly rent, room sizes, photos and student reviews.",
  path: "/",
});

const FAQ = [
  { q: "What is a bodim?", a: "Bodim (බෝඩිම) is the everyday Sri Lankan word for a boarding place: a room, or a bed in a shared room, that students rent by the month close to their university." },
  { q: "How do I find a boarding place near Peradeniya University?", a: "Search by rent, room type, area and distance from campus. Every result shows how many beds are free. When you find one you like, contact the owner by WhatsApp or phone and arrange a visit." },
  { q: "Which areas around Kandy are covered?", a: `Boardings within reach of the University of Peradeniya, including ${AREA_PAGES.join(", ")}.` },
  { q: "Are there separate boardings for girls and boys?", a: "Yes. Every listing says whether it takes girls, boys or both, and you can filter the search the same way." },
  { q: "How up to date are the free beds?", a: "We ask owners to confirm their free beds every week, and each listing shows when it was last updated. Listings not confirmed for 60 days stay visible but are marked with the date they were last updated." },
  { q: "Does it cost anything to use Bodim Tracker?", a: "No. Searching and contacting owners is free, listing a boarding is free, and there is no commission. No payments go through the site." },
  { q: "Should I pay an advance before visiting?", a: "No. Visit the boarding first, meet the owner there, and get a written receipt for any advance you pay." },
];

export default async function HomePage() {
  const [stats, featured] = await Promise.all([siteStats(), featuredListings(3)]);
  const areas = AREA_PAGES.filter((a) => stats.areas.includes(a));
  return (
    <>
      <JsonLd data={siteJsonLd()} />
      <section className="bg-gradient-to-b from-brand-50 to-slate-50">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:pt-20">
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-200">
            <Icon name="clock" className="size-3.5" /> Vacancies confirmed by owners every week
          </p>
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Boarding places near Peradeniya University, Kandy, that <span className="text-brand-700">actually have free beds</span>
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-slate-600">
            Find rooms for rent and shared rooms for students. Compare price ranges, room sizes, distance from campus and reviews from students who stayed there, then contact the owner on WhatsApp.
          </p>

          <Card className="mt-8 max-w-4xl p-4 shadow-md">
            <form action="/search" className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] sm:items-end">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Who&apos;s staying</span>
                <Select name="gender" defaultValue="">
                  <option value="">Anyone</option>
                  <option value="male">Boys</option>
                  <option value="female">Girls</option>
                  <option value="mixed">Mixed</option>
                </Select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Max rent / month</span>
                <Select name="max_rent" defaultValue="">
                  <option value="">Any price</option>
                  {[8000, 10000, 12000, 15000, 20000].map((n) => <option key={n} value={n}>Rs. {n.toLocaleString()}</option>)}
                </Select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Room</span>
                <Select name="room_type" defaultValue="">
                  <option value="">Single or shared</option>
                  <option value="single">Single</option>
                  <option value="shared">Shared</option>
                </Select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Area</span>
                <Select name="areas" defaultValue="">
                  <option value="">Anywhere</option>
                  {AREAS.filter((a) => a !== "Other").map((a) => <option key={a}>{a}</option>)}
                </Select>
              </label>
              <button className="inline-flex h-[38px] items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-medium text-white shadow-sm hover:bg-brand-700">
                <Icon name="search" className="size-4" /> Search
              </button>
            </form>
            <p className="mt-3 text-xs text-slate-500">
              More filters on the next page: price range, floor area, beds per room, total people, distance from your faculty and more.
            </p>
          </Card>

          {stats.listings > 0 && (
            <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-3 text-sm">
              <Stat value={stats.listings} label="boardings with up-to-date availability" />
              <Stat value={stats.freeBeds} label="free beds right now" />
              {stats.reviews > 0 && <Stat value={stats.reviews} label="student reviews" />}
            </dl>
          )}
        </div>
      </section>

      {featured.length > 0 && <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Recently updated</h2>
            <p className="text-sm text-slate-500">Owners confirmed these vacancies in the last few days.</p>
          </div>
          <Link href="/search?sort=fresh" className="text-sm font-medium text-brand-700 hover:underline">See all →</Link>
        </div>
        <div className="grid gap-4">
          {featured.map((row) => <ListingCard key={row.id} row={row} />)}
        </div>
      </section>}

      {areas.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-6">
          <h2 className="text-xl font-semibold text-slate-900">Browse boarding places</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {GENDER_PAGES.map((g) => (
              <li key={g.slug}>
                <Link href={`/boardings/${g.slug}`} className="inline-block rounded-full bg-white px-3 py-1.5 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:ring-brand-300">{g.label}&apos; boardings</Link>
              </li>
            ))}
            {areas.map((a) => (
              <li key={a}>
                <Link href={areaPath(a)} className="inline-block rounded-full bg-white px-3 py-1.5 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:ring-brand-300">{a}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-6 md:grid-cols-3">
        <Feature icon="bed" title="Real vacant beds">
          Not just &quot;boarding available&quot;: see exactly how many beds are free in each room, and when they&apos;re free from.
        </Feature>
        <Feature icon="clock" title="Never stale">
          Owners confirm availability every week. Listings not confirmed for 60 days are marked &quot;Not updated since&quot;.
        </Feature>
        <Feature icon="star" title="Reviews from students">
          Students who stayed rate cleanliness, value, the landlord and safety. Every review is checked before it goes up.
        </Feature>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <Card className="flex flex-col items-start gap-4 bg-slate-900! p-8 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Have a boarding near the university?</h2>
            <p className="mt-1 text-slate-300">List it for free. Students contact you directly on WhatsApp, with no commission.</p>
          </div>
          <ButtonLink href="/owners" variant="secondary" size="lg">List your boarding</ButtonLink>
        </Card>
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-6">
        <h2 className="text-xl font-semibold text-slate-900">Common questions about boardings near Peradeniya</h2>
        <div className="mt-4 divide-y divide-slate-200">
          {FAQ.map((f) => (
            <div key={f.q} className="py-4">
              <h3 className="font-medium text-slate-900">{f.q}</h3>
              <p className="mt-1 text-slate-600">{f.a}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <dt className="sr-only">{label}</dt>
      <dd><span className="text-2xl font-bold text-slate-900">{value}</span> <span className="text-slate-600">{label}</span></dd>
    </div>
  );
}

function Feature({ icon, title, children }: { icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <span className="grid size-10 place-items-center rounded-lg bg-brand-50 text-brand-700"><Icon name={icon} /></span>
      <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">{children}</p>
    </Card>
  );
}
