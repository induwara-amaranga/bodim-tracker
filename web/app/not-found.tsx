import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="text-sm font-semibold text-brand-700">404</p>
      <h1 className="mt-2 text-2xl font-semibold text-slate-900">We couldn&apos;t find that page</h1>
      <p className="mt-2 text-slate-600">The boarding may have been removed, or it isn&apos;t live yet.</p>
      <ButtonLink href="/search" className="mt-6">Find a boarding</ButtonLink>
    </div>
  );
}
