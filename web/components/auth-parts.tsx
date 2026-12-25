import type { ReactNode } from "react";

export function GoogleButton({ action, children }: { action: () => Promise<void>; children: ReactNode }) {
  return (
    <form action={action}>
      <button className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50">
        <span className="font-bold text-[#4285f4]">G</span> {children}
      </button>
    </form>
  );
}
