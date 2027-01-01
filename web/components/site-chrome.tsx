import Link from "next/link";
import { currentUser } from "@/lib/session";
import { CONTACT, SITE_NAME } from "@/lib/constants";
import type { Role } from "@/lib/types";
import { Icon } from "./icons";
import { ButtonLink } from "./ui";
import { QuickPanel, type NavLink } from "./quick-panel";

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-slate-900">
      <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white"><Icon name="bed" className="size-5" /></span>
      <span>{SITE_NAME}</span>
    </Link>
  );
}

export function navFor(role?: Role): NavLink[] {
  const links: NavLink[] = [{ href: "/search", label: "Find a boarding", icon: "search" }];
  if (role === "student") links.push({ href: "/me/enquiries", label: "My enquiries", icon: "chat" }, { href: "/me/reviews", label: "My reviews", icon: "star" });
  if (role === "owner") links.push(
    { href: "/owner", label: "My housing units", icon: "dashboard" },
    { href: "/owner/listings/new", label: "Add a housing unit", icon: "plus" },
    { href: "/owner/enquiries", label: "Enquiries", icon: "inbox" },
    { href: "/owner/reviews", label: "Reviews", icon: "star" },
  );
  if (role === "admin") links.push(
    { href: "/admin", label: "Admin", icon: "dashboard" },
    { href: "/admin/quick-add", label: "Quick add", icon: "plus" },
    { href: "/admin/users", label: "Users", icon: "users" },
    { href: "/admin/reviews", label: "Reviews", icon: "star" },
    { href: "/admin/stale", label: "Call list", icon: "phone" },
    { href: "/admin/reports", label: "Reports", icon: "flag" },
  );
  if (!role) links.push({ href: "/owners", label: "List your boarding", icon: "home" });
  return links;
}

/** Shorter list for the desktop header bar; the quick access panel shows them all. */
const HEADER_HIDDEN = new Set(["/owner/listings/new", "/admin/reports", "/admin/users"]);

export async function SiteHeader() {
  const user = await currentUser();
  const links = navFor(user?.role);
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex">
          {links.filter((l) => !HEADER_HIDDEN.has(l.href)).map((l) => (
            <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          {user ? (
            <Link href="/account" className="hidden items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100 md:flex" title="Account settings">
              <span className="grid size-7 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white">{user.full_name.charAt(0).toUpperCase()}</span>
              <span className="max-w-40 truncate">{user.full_name}</span>
              <span className="rounded bg-slate-100 px-1.5 text-xs capitalize text-slate-500">{user.role}</span>
            </Link>
          ) : (
            <ButtonLink href="/login" variant="secondary" size="sm" className="hidden md:inline-flex">Sign in</ButtonLink>
          )}
          <QuickPanel links={links} user={user ? { name: user.full_name, email: user.email || `@${user.username}`, role: user.role } : null} />
        </div>
      </div>
    </header>
  );
}

export async function SiteFooter() {
  return (
    <footer className="mt-16">
      <div className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm text-slate-500 sm:grid-cols-3">
          <div>
            <Logo />
            <p className="mt-2">Live availability for student boardings near the University of Peradeniya.</p>
            <p className="mt-3 flex flex-col items-start gap-1.5">
              <a href={`tel:${CONTACT.phoneIntl}`} className="inline-flex items-center gap-1.5 hover:text-slate-800"><Icon name="phone" className="size-4" /> {CONTACT.phone}</a>
              <a href={`mailto:${CONTACT.email}`} className="inline-flex items-center gap-1.5 break-all hover:text-slate-800"><Icon name="mail" className="size-4" /> {CONTACT.email}</a>
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Link href="/search" className="hover:text-slate-800">Find a boarding</Link>
            <Link href="/owners" className="hover:text-slate-800">List your boarding</Link>
            <Link href="/safety" className="hover:text-slate-800">Safety tips for students</Link>
            <Link href="/si" lang="si" hrefLang="si" className="hover:text-slate-800">සිංහල</Link>
          </div>
          <div className="flex flex-col gap-1.5">
            <Link href="/terms" className="hover:text-slate-800">Terms &amp; review guidelines</Link>
            <Link href="/privacy" className="hover:text-slate-800">Privacy</Link>
            <p className="text-xs">{SITE_NAME} is a listing directory, not a party to any rental agreement. Not affiliated with the University of Peradeniya.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
