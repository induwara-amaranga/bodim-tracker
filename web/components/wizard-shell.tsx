import Link from "next/link";
import { STEPS, STEP_LABEL, type Step } from "@/lib/wizard";
import { cn } from "@/lib/format";
import type { Property } from "@/lib/types";
import { Icon } from "./icons";
import { Card } from "./ui";

/** Which steps are complete, so owners see what's left at a glance. */
export function stepDone(p: Property, s: Step) {
  switch (s) {
    case "details": return true;
    case "contact": return !!p.contact;
    case "location": return p.pin_set;
    case "facilities": return p.facilities.length > 0 || !!p.house_rules;
    case "rooms": return p.rooms.length > 0;
    case "photos": return p.photos.length > 0;
    case "submit": return p.status !== "draft" && p.status !== "rejected";
  }
}

export function WizardShell({ p, step, title, isAdmin, children }: { p: Property; step: Step; title: string; isAdmin: boolean; children: React.ReactNode }) {
  const current = STEPS.indexOf(step);
  return (
    <div className="grid gap-6 md:grid-cols-[220px_1fr]">
      <nav aria-label="Listing steps">
        <Link href={isAdmin ? `/admin/listings/${p.id}` : "/owner"} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <Icon name="arrowLeft" className="size-4" /> {isAdmin ? "Back to the listing" : "My housing units"}
        </Link>
        <p className="mb-2 truncate text-sm font-semibold text-slate-900">{p.title}</p>
        <ol className="flex gap-1 overflow-x-auto md:flex-col">
          {STEPS.map((s, i) => {
            const done = stepDone(p, s);
            const body = (
              <span className={cn(
                "flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm",
                s === step ? "bg-brand-600 font-medium text-white" : "text-slate-700 hover:bg-slate-100",
              )}>
                <span className={cn("grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold",
                  s === step ? "bg-white text-brand-700" : done ? "bg-green-600 text-white" : "bg-slate-200 text-slate-600")}>
                  {done && s !== step ? <Icon name="check" className="size-3" /> : i + 1}
                </span>
                {STEP_LABEL[s]}
              </span>
            );
            return <li key={s}><Link href={`/owner/listings/${p.id}/edit/${s}`} aria-current={s === step ? "step" : undefined}>{body}</Link></li>;
          })}
        </ol>
      </nav>
      <Card className="p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-brand-700">Step {current + 1} of {STEPS.length}</p>
        <h1 className="mb-5 text-xl font-semibold text-slate-900">{title}</h1>
        {children}
      </Card>
    </div>
  );
}
