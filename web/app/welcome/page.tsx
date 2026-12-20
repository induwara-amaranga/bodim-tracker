import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { becomeOwner } from "@/lib/actions/session";
import { requireUser } from "@/lib/session";
import { Icon } from "@/components/icons";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "Welcome" };

/** First sign-in: student or owner? (guide 10.2) */
export default async function WelcomePage() {
  const user = await requireUser("/welcome");
  if (user.role === "owner") redirect("/owner");
  if (user.role === "admin") redirect("/admin");

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Welcome, {user.full_name.split(" ")[0]}</h1>
      <p className="mt-1 text-slate-500">What brings you here?</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link href="/search">
          <Card className="h-full p-6 transition hover:border-brand-300 hover:shadow-md">
            <Icon name="search" className="size-8 text-brand-600" />
            <h2 className="mt-3 font-semibold text-slate-900">I&apos;m looking for a boarding</h2>
            <p className="mt-1 text-sm text-slate-500">Search by price, room size, beds, distance and reviews.</p>
          </Card>
        </Link>
        <form action={becomeOwner}>
          <button className="h-full w-full text-left">
            <Card className="h-full p-6 transition hover:border-brand-300 hover:shadow-md">
              <Icon name="home" className="size-8 text-brand-600" />
              <h2 className="mt-3 font-semibold text-slate-900">I have a boarding to list</h2>
              <p className="mt-1 text-sm text-slate-500">Add your rooms, prices and photos. It&apos;s free.</p>
            </Card>
          </button>
        </form>
      </div>
      <p className="mt-6 text-sm text-slate-500">
        Have a claim code from our team? <Link href="/owner/claim" className="font-medium text-brand-700 hover:underline">Claim your listing</Link>
      </p>
    </div>
  );
}
