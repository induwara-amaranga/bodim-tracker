import Link from "next/link";
import { currentUser } from "@/lib/session";
import { signInAs, signOut } from "@/lib/actions/session";
import { SITE_NAME } from "@/lib/constants";
import { cn } from "@/lib/format";
import type { Role } from "@/lib/types";
import { Icon } from "./icons";
import { ButtonLink } from "./ui";
import { MobileMenu } from "./mobile-menu";

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-slate-900">
      <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white"><Icon name="bed" className="size-5" /></span>
      <span>{SITE_NAME}</span>
    </Link>
  );
}

export async function navFor(role?: Role) {
  const links: { href: string; label: string }[] = [{ href: "/search", label: "Find a boarding" }];
  if (role === "student") links.push({ href: "/me/enquiries", label: "My enquiries" }, { href: "/me/reviews", label: "My reviews" });
  if (role === "owner") links.push({ href: "/owner", label: "My boardings" }, { href: "/owner/enquiries", label: "Enquiries" }, { href: "/owner/reviews", label: "Reviews" });
  if (role === "admin") links.push({ href: "/admin", label: "Admin" }, { href: "/admin/reviews", label: "Reviews" }, { href: "/admin/stale", label: "Call list" });
  if (!role) links.push({ href: "/owners", label: "List your boarding" });
  return links;
}

export async function SiteHeader() {
  const user = await currentUser();
  const links = await navFor(user?.role);
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <span className="flex items-center gap-1.5 text-sm text-slate-600">
                <Icon name="user" className="size-4" /> {user.full_name}
                <span className="rounded bg-slate-100 px-1.5 text-xs capitalize text-slate-500">{user.role}</span>
              </span>
              <form action={signOut}>
                <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" title="Sign out" aria-label="Sign out">
                  <Icon name="logout" className="size-4" />
                </button>
              </form>
            </>
          ) : (
            <ButtonLink href="/login" variant="secondary" size="sm">Sign in</ButtonLink>
          )}
        </div>
        <MobileMenu links={links} signedIn={!!user} name={user?.full_name} />
      </div>
    </header>
  );
}

/** Switch between the sample accounts. Removed once Supabase Auth is wired up. */
async function DemoBar() {
  const user = await currentUser();
  const roles: { role: Role; label: string }[] = [
    { role: "student", label: "Student" },
    { role: "owner", label: "Owner" },
    { role: "admin", label: "Admin" },
  ];
  return (
    <div className="border-t border-amber-200 bg-amber-50">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2 text-xs text-amber-900">
        <span className="font-semibold">Demo mode:</span>
        <span>sample data, no real sign-in. View the site as</span>
        {roles.map(({ role, label }) => (
          <form key={role} action={signInAs.bind(null, role, undefined)}>
            <button className={cn("rounded-full px-2.5 py-1 font-medium ring-1 ring-amber-300", user?.role === role ? "bg-amber-900 text-white" : "bg-white hover:bg-amber-100")}>
              {label}
            </button>
          </form>
        ))}
        {user && (
          <form action={signOut}>
            <button className="rounded-full bg-white px-2.5 py-1 font-medium ring-1 ring-amber-300 hover:bg-amber-100">Signed out</button>
          </form>
        )}
      </div>
    </div>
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
          </div>
          <div className="flex flex-col gap-1.5">
            <Link href="/search" className="hover:text-slate-800">Find a boarding</Link>
            <Link href="/owners" className="hover:text-slate-800">List your boarding</Link>
            <Link href="/safety" className="hover:text-slate-800">Safety tips for students</Link>
          </div>
          <div className="flex flex-col gap-1.5">
            <Link href="/terms" className="hover:text-slate-800">Terms &amp; review guidelines</Link>
            <Link href="/privacy" className="hover:text-slate-800">Privacy</Link>
            <p className="text-xs">{SITE_NAME} is a listing directory, not a party to any rental agreement. Not affiliated with the University of Peradeniya.</p>
          </div>
        </div>
      </div>
      <DemoBar />
    </footer>
  );
}
