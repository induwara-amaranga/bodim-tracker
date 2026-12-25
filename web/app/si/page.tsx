import type { Metadata } from "next";
import Link from "next/link";
import { featuredListings } from "@/lib/data";
import { CONTACT, SITE_NAME } from "@/lib/constants";
import { HOME_LANGUAGES, breadcrumbJsonLd, pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/json-ld";
import { ListingCard } from "@/components/listing";
import { ButtonLink, Card } from "@/components/ui";

export const metadata: Metadata = pageMeta({
  title: `පේරාදෙණිය බෝඩිම් සහ කුලියට කාමර | ${SITE_NAME}`,
  absoluteTitle: true,
  description: "පේරාදෙණිය විශ්වවිද්‍යාලය අවට බෝඩිම් සහ කුලියට දෙන කාමර. හිස් ඇඳන් ගණන, මාසික කුලිය, කාමරයේ ප්‍රමාණය, ඡායාරූප සහ සිසුන්ගේ අදහස් බලන්න.",
  path: "/si",
  languages: HOME_LANGUAGES,
  locale: "si_LK",
});

const STEPS = [
  { title: "සොයන්න", text: "මාසික කුලිය, කාමර වර්ගය, ප්‍රදේශය සහ විශ්වවිද්‍යාලයට ඇති දුර අනුව බෝඩිම් සොයන්න." },
  { title: "සසඳන්න", text: "එක් එක් කාමරයේ හිස් ඇඳන් ගණන, මිල, පහසුකම් සහ එහි නැවතී සිටි සිසුන්ගේ අදහස් බලන්න." },
  { title: "අමතන්න", text: "WhatsApp හෝ දුරකථනයෙන් අයිතිකරු සමඟ කෙළින්ම කතා කර, ගොස් බලන්න වේලාවක් යොදාගන්න." },
];

const FAQ = [
  { q: "පේරාදෙණිය විශ්වවිද්‍යාලය ළඟ බෝඩිමක් සොයාගන්නේ කොහොමද?", a: "මෙම පිටුවේ ඇති “බෝඩිම් සොයන්න” බොත්තම ඔබා, ඔබේ අයවැය සහ ප්‍රදේශය තෝරන්න. හිස් ඇඳන් ඇති බෝඩිම් පමණක් පෙන්වයි." },
  { q: "ආවරණය වන ප්‍රදේශ මොනවාද?", a: "පේරාදෙණිය නගරය, මහනුවර පාර, හිඳගල, ගන්නෝරුව, මුරුතලාව, පිළිමතලාව සහ ගැටඹේ ඇතුළු විශ්වවිද්‍යාලය අවට ප්‍රදේශ." },
  { q: "ගැහැනු ළමයින්ට සහ පිරිමි ළමයින්ට වෙන වෙනම බෝඩිම් තිබේද?", a: "ඔව්. සෑම දැන්වීමකම එය ගැහැනු ළමයින්ට ද, පිරිමි ළමයින්ට ද, නැතහොත් දෙගොල්ලන්ටම ද යන්න සඳහන් වේ." },
  { q: "මේ සඳහා මුදල් අය කරනවාද?", a: "නැහැ. බෝඩිම් සෙවීමත්, දැන්වීමක් පළ කිරීමත් නොමිලේ. කොමිස් මුදලක් අය කරන්නේ නැහැ." },
  { q: "ගොස් බලන්න කලින් අත්තිකාරම් ගෙවිය යුතුද?", a: "එපා. මුලින්ම බෝඩිමට ගොස් අයිතිකරු හමුවන්න. අත්තිකාරම් ගෙවනවා නම් ලිඛිත රිසිට්පතක් ලබාගන්න." },
];

/** Sinhala version of the home page. Listings themselves are shown as their owners wrote them. */
export default async function SinhalaHome() {
  const featured = await featuredListings(3);
  return (
    <div lang="si" className="mx-auto max-w-4xl px-4 py-12">
      <JsonLd data={breadcrumbJsonLd([{ name: SITE_NAME, path: "/" }, { name: "සිංහල", path: "/si" }])} />
      <p className="text-sm"><Link href="/" lang="en" hrefLang="en" className="font-medium text-brand-700 hover:underline">English</Link></p>
      <h1 className="mt-3 text-3xl font-bold leading-snug text-slate-900 sm:text-4xl sm:leading-snug">පේරාදෙණිය විශ්වවිද්‍යාලය අවට බෝඩිම් සහ කුලියට කාමර</h1>
      <p className="mt-4 text-lg text-slate-600">
        හිස් ඇඳන් ඇත්තටම තිබෙන බෝඩිම් සොයාගන්න. මිල, කාමරයේ ප්‍රමාණය, විශ්වවිද්‍යාලයට ඇති දුර සහ සිසුන්ගේ අදහස් එකම තැනකින් බලන්න.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink href="/search" size="lg">බෝඩිම් සොයන්න</ButtonLink>
        <ButtonLink href="/owners" variant="secondary" size="lg">ඔබේ බෝඩිම නොමිලේ පළ කරන්න</ButtonLink>
      </div>

      {featured.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold text-slate-900">අලුතින් යාවත්කාලීන කළ බෝඩිම්</h2>
          <div lang="en" className="mt-4 grid gap-4">{featured.map((row) => <ListingCard key={row.id} row={row} />)}</div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-slate-900">භාවිතා කරන ආකාරය</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <Card key={s.title} className="p-5">
              <h3 className="font-semibold text-slate-900">{i + 1}. {s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-slate-900">නිතර අසන ප්‍රශ්න</h2>
        <div className="mt-2 divide-y divide-slate-200">
          {FAQ.map((f) => (
            <div key={f.q} className="py-4">
              <h3 className="font-medium text-slate-900">{f.q}</h3>
              <p className="mt-1 leading-relaxed text-slate-600">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-6 text-slate-600">
        උදව් අවශ්‍යද? අමතන්න: <a href={`tel:${CONTACT.phoneIntl}`} className="font-medium text-brand-700 hover:underline">{CONTACT.phone}</a>
      </p>
    </div>
  );
}
