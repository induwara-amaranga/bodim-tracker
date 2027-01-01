import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Icon } from "@/components/icons";
import { ButtonLink, Card } from "@/components/ui";

export const metadata: Metadata = pageMeta({
  title: "List your boarding for free",
  description: "Own a boarding near the University of Peradeniya? List your rooms and free beds at no cost. Students contact you directly by WhatsApp or phone, with no commission.",
  path: "/owners",
});

const steps = [
  { icon: "edit", title: "Add your boarding", text: "Start with your name, phone number, map location, how many people can stay, and boys or girls. Add prices, rooms and photos whenever you like." },
  { icon: "shield", title: "We check it", text: "We call you and check the location before your listing goes live, and add a Verified badge." },
  { icon: "whatsapp", title: "Students contact you", text: "Students message or call you directly. There's no commission and no booking fee." },
  { icon: "refresh", title: "Keep it up to date", text: "Once a week, tap \"still accurate\" or change the free beds. It takes a few seconds." },
] as const;

export default function OwnersPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">List your boarding for free</h1>
      <p className="mt-3 max-w-2xl text-lg text-slate-600">
        Students near the University of Peradeniya search here for boardings with free beds. Show them yours.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink href="/login?next=/welcome%3Fowner%3D1" size="lg">Get started</ButtonLink>
        <ButtonLink href="/owner/claim" variant="secondary" size="lg"><Icon name="key" className="size-4" /> I have a claim code</ButtonLink>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {steps.map((s, i) => (
          <Card key={s.title} className="p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white">{i + 1}</span>
              <h2 className="font-semibold text-slate-900">{s.title}</h2>
              <Icon name={s.icon} className="ml-auto size-5 text-brand-600" />
            </div>
            <p className="mt-2 text-sm text-slate-600">{s.text}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-8 p-5 text-sm text-slate-600">
        <h2 className="font-semibold text-slate-900">Prefer not to use a website?</h2>
        <p className="mt-1">
          We can add your boarding for you during a visit and confirm vacancies with you by phone. If you later want to manage it
          yourself, use the claim code we give you.
        </p>
      </Card>
    </div>
  );
}
