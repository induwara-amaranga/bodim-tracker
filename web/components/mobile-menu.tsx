"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/lib/actions/session";
import { Icon } from "./icons";

export function MobileMenu({ links, signedIn, name }: { links: { href: string; label: string }[]; signedIn: boolean; name?: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [openedAt, setOpenedAt] = useState(pathname);
  // Close the menu after navigating.
  if (open && openedAt !== pathname) {
    setOpen(false);
    setOpenedAt(pathname);
  }
  return (
    <div className="md:hidden">
      <button
        onClick={() => { setOpen(!open); setOpenedAt(pathname); }}
        className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
      >
        <Icon name={open ? "x" : "menu"} />
      </button>
      {open && (
        <div className="absolute inset-x-0 top-16 border-b border-slate-200 bg-white px-4 py-3 shadow-lg">
          <nav className="flex flex-col">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2.5 font-medium text-slate-700 hover:bg-slate-100">{l.label}</Link>
            ))}
            {signedIn ? (
              <form action={signOut}>
                <button className="w-full rounded-lg px-3 py-2.5 text-left font-medium text-slate-700 hover:bg-slate-100">Sign out {name && `(${name})`}</button>
              </form>
            ) : (
              <Link href="/login" className="rounded-lg px-3 py-2.5 font-medium text-brand-700 hover:bg-slate-100">Sign in</Link>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
