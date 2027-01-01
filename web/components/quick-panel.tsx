"use client";
// Quick access slide-over: account, role shortcuts, one-tap searches and help links.
// It is also the navigation menu on phones.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { signOut } from "@/lib/actions/session";
import { cn } from "@/lib/format";
import type { Role } from "@/lib/types";
import { Icon, type IconName } from "./icons";

export type NavLink = { href: string; label: string; icon: IconName };
type User = { name: string; email: string; role: Role } | null;

const QUICK_SEARCHES: { href: string; label: string; icon: IconName }[] = [
  { href: "/search?gender=male", label: "Boys", icon: "users" },
  { href: "/search?gender=female", label: "Girls", icon: "users" },
  { href: "/search?max_rent=10000", label: "Under Rs. 10,000", icon: "search" },
  { href: "/search?dist=1000", label: "Within 1 km", icon: "walk" },
  { href: "/search?room_type=single", label: "Single rooms", icon: "bed" },
  { href: "/search?view=map", label: "Around a place", icon: "map" },
];

const ROLE_TONE: Record<Role, string> = {
  student: "bg-blue-50 text-blue-700",
  owner: "bg-brand-50 text-brand-700",
  admin: "bg-violet-50 text-violet-700",
};

export function QuickPanel({ links, user }: { links: NavLink[]; user: User }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [openedAt, setOpenedAt] = useState(pathname);
  // Close after navigating.
  if (open && openedAt !== pathname) {
    setOpen(false);
    setOpenedAt(pathname);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  // Render into <body>: the sticky header's backdrop-blur would otherwise trap and clip the fixed panel.
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
  const showSearches = !user || user.role === "student";

  return (
    <>
      <button
        onClick={() => { setOpen(true); setOpenedAt(pathname); }}
        className="flex items-center gap-1.5 rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        aria-label="Open quick access"
        aria-expanded={open}
        aria-controls="quick-panel"
        title="Quick access"
      >
        <Icon name="menu" />
      </button>

      {mounted && createPortal(<>
      {/* backdrop */}
      <div
        onClick={() => setOpen(false)}
        className={cn("fixed inset-0 z-50 bg-slate-900/40 transition-opacity", open ? "opacity-100" : "pointer-events-none opacity-0")}
        aria-hidden
      />
      {/* clip wrapper: keeps the closed panel from widening the page */}
      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <aside
        id="quick-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Quick access"
        inert={!open}
        className={cn(
          "pointer-events-auto absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-white shadow-2xl transition-[translate,visibility] duration-200 ease-out",
          open ? "visible translate-x-0" : "invisible translate-x-full",
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <p className="font-semibold text-slate-900">Quick access</p>
          <button onClick={() => setOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close quick access">
            <Icon name="x" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* account */}
          {user ? (
            <Link href="/account" className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 hover:border-brand-300 hover:bg-brand-50/40">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-600 text-lg font-semibold text-white">
                {user.name.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-slate-900">{user.name}</span>
                <span className="block truncate text-xs text-slate-500">{user.email}</span>
                <span className={cn("mt-1 inline-block rounded px-1.5 text-xs font-medium capitalize", ROLE_TONE[user.role])}>{user.role}</span>
              </span>
              <span className="flex items-center gap-1 text-xs font-medium text-brand-700">Settings <Icon name="arrowRight" className="size-3.5" /></span>
            </Link>
          ) : (
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm text-slate-600">Sign in to send enquiries, write reviews or list your boarding.</p>
              <Link href="/login" className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-700">
                <Icon name="user" className="size-4" /> Sign in
              </Link>
            </div>
          )}

          {/* role shortcuts */}
          <nav>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Go to</p>
            <ul className="space-y-0.5">
              {links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                      isActive(l.href) ? "bg-brand-50 text-brand-700" : "text-slate-700 hover:bg-slate-100",
                    )}
                  >
                    <Icon name={l.icon} className="size-4.5 shrink-0" /> {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {showSearches && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Quick search</p>
              <div className="flex flex-wrap gap-2">
                {QUICK_SEARCHES.map((q) => (
                  <Link key={q.href} href={q.href} className="flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700">
                    <Icon name={q.icon} className="size-3.5" /> {q.label}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Help</p>
            <ul className="space-y-0.5 text-sm">
              <li><Link href="/safety" className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-100"><Icon name="shield" className="size-4" /> Safety tips for students</Link></li>
              {user?.role !== "owner" && <li><Link href="/owners" className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-100"><Icon name="home" className="size-4" /> List your boarding</Link></li>}
              <li><Link href="/terms" className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-100"><Icon name="info" className="size-4" /> Terms &amp; review guidelines</Link></li>
            </ul>
          </div>
        </div>

        {user && (
          <form action={signOut} className="border-t border-slate-200 p-4">
            <button className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Icon name="logout" className="size-4" /> Sign out
            </button>
          </form>
        )}
      </aside>
      </div>
      </>, document.body)}
    </>
  );
}
