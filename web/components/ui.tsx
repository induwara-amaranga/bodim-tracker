import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/format";
import { Icon, type IconName } from "./icons";

// ---------- Buttons ----------
type Variant = "primary" | "secondary" | "ghost" | "danger" | "whatsapp";
const variants: Record<Variant, string> = {
  primary: "bg-brand-600 text-white hover:bg-brand-700 shadow-sm",
  secondary: "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 shadow-sm",
  ghost: "text-slate-600 hover:bg-slate-100",
  danger: "bg-red-600 text-white hover:bg-red-700",
  whatsapp: "bg-[#1fa855] text-white hover:bg-[#178a45] shadow-sm",
};
const sizes = { sm: "px-2.5 py-1.5 text-xs", md: "px-3.5 py-2 text-sm", lg: "px-5 py-3 text-base" };
export const buttonClass = (variant: Variant = "primary", size: keyof typeof sizes = "md", className?: string) =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-50 disabled:pointer-events-none",
    sizes[size], variants[variant], className,
  );

type BtnProps = { variant?: Variant; size?: keyof typeof sizes };
export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & BtnProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}
export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & BtnProps) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

// ---------- Layout ----------
export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-xl border border-slate-200 bg-white shadow-xs", className)} {...props} />;
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, action, back }: { title: ReactNode; description?: ReactNode; action?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6">
      {back && (
        <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <Icon name="arrowLeft" className="size-4" /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        </div>
        {action && <div className="flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}

// ---------- Badges ----------
export type Tone = "slate" | "green" | "amber" | "red" | "blue" | "brand" | "violet";
const tones: Record<Tone, string> = {
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  green: "bg-green-50 text-green-800 ring-green-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  blue: "bg-blue-50 text-blue-800 ring-blue-200",
  brand: "bg-brand-50 text-brand-800 ring-brand-200",
  violet: "bg-violet-50 text-violet-800 ring-violet-200",
};
export function Badge({ tone = "slate", children, className, icon }: { tone?: Tone; children: ReactNode; className?: string; icon?: IconName }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", tones[tone], className)}>
      {icon && <Icon name={icon} className="size-3.5" />}
      {children}
    </span>
  );
}

// ---------- Form fields ----------
const field =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 aria-invalid:border-red-400";
const width = (className?: string) => (className && /(^|\s)w-/.test(className) ? "" : "w-full");

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(field, width(className), className)} {...props} />;
}
export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(field, width(className), "pr-8", className)} {...props} />;
}
export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(field, width(className), "min-h-24", className)} {...props} />;
}
export function Label({ children, hint, className }: { children: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <span className={cn("mb-1.5 block text-sm font-medium text-slate-700", className)}>
      {children}
      {hint && <span className="ml-1 font-normal text-slate-400">{hint}</span>}
    </span>
  );
}

// ---------- Stat tile ----------
export function StatTile({ label, value, sub, icon, tone = "slate", href }: { label: string; value: ReactNode; sub?: ReactNode; icon: IconName; tone?: "slate" | "red" | "amber" | "brand"; href?: string }) {
  const iconTone = { slate: "bg-slate-100 text-slate-600", red: "bg-red-50 text-red-600", amber: "bg-amber-50 text-amber-600", brand: "bg-brand-50 text-brand-700" }[tone];
  const body = (
    <Card className={cn("p-5", href && "transition hover:border-brand-300 hover:shadow-sm")}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={cn("rounded-lg p-2", iconTone)}><Icon name={icon} className="size-4" /></span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

// ---------- Notices ----------
export function Notice({ tone = "amber", icon, children, className }: { tone?: "amber" | "blue" | "red" | "green"; icon?: IconName; children: ReactNode; className?: string }) {
  const t = {
    amber: "bg-amber-50 text-amber-900 border-amber-200",
    blue: "bg-blue-50 text-blue-900 border-blue-200",
    red: "bg-red-50 text-red-900 border-red-200",
    green: "bg-green-50 text-green-900 border-green-200",
  }[tone];
  const i = icon ?? ({ amber: "alert", blue: "info", red: "alert", green: "check" } as const)[tone];
  return (
    <div className={cn("flex gap-2.5 rounded-lg border px-3.5 py-3 text-sm", t, className)}>
      <Icon name={i} className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="rounded-full bg-slate-100 p-3 text-slate-500"><Icon name={icon} /></span>
      <p className="mt-3 font-medium text-slate-800">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-slate-500">{children}</div>}
    </div>
  );
}
