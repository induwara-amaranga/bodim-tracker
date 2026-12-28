import { shortDate, timeAgo } from "@/lib/format";
import type { Review } from "@/lib/types";
import { Stars } from "./listing";

type SubKey = "cleanliness" | "value_for_money" | "landlord" | "safety";
const SUB: { key: SubKey; label: string }[] = [
  { key: "cleanliness", label: "Cleanliness" },
  { key: "value_for_money", label: "Value" },
  { key: "landlord", label: "Landlord" },
  { key: "safety", label: "Safety" },
];

function subAverage(reviews: Review[], k: SubKey) {
  const xs = reviews.map((r) => r[k]).filter((x): x is number => x != null);
  return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null;
}

export function RatingSummary({ avg, count, reviews }: { avg: number | null; count: number; reviews: Review[] }) {
  if (!count || avg == null) return <p className="text-sm text-slate-500">No reviews yet. Stayed here? Be the first to review it.</p>;
  return (
    <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
      <div className="text-center sm:pr-6">
        <p className="text-4xl font-bold text-slate-900">{avg.toFixed(1)}</p>
        <Stars value={avg} />
        <p className="mt-1 text-sm text-slate-500">{count} review{count === 1 ? "" : "s"}</p>
      </div>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {SUB.map(({ key, label }) => {
          const v = subAverage(reviews, key);
          return (
            <div key={key} className="flex items-center gap-3 text-sm">
              <dt className="w-24 text-slate-600">{label}</dt>
              <dd className="flex flex-1 items-center gap-2">
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <span className="block h-full rounded-full bg-amber-400" style={{ width: `${((v ?? 0) / 5) * 100}%` }} />
                </span>
                <span className="w-7 text-right tabular-nums text-slate-700">{v?.toFixed(1) ?? "–"}</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

export function ReviewItem({ r, children }: { r: Review; children?: React.ReactNode }) {
  return (
    <article className="py-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <Stars value={r.rating} />
        <span className="font-medium text-slate-900">{r.display_name}</span>
        <span className="text-slate-400">·</span>
        <span className="text-slate-500">Stayed {r.stay_period}</span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{r.unit_label ?? "Whole boarding"}</span>
        <span className="text-slate-400">·</span>
        <time className="text-slate-500" dateTime={r.created_at} title={shortDate(r.created_at)}>{timeAgo(r.created_at)}</time>
      </div>
      <p className="mt-2 whitespace-pre-line text-slate-700">{r.body}</p>
      {r.owner_reply && (
        <div className="mt-3 border-l-2 border-brand-200 bg-brand-50/50 py-2 pl-3 text-sm">
          <p className="font-medium text-slate-800">Owner&apos;s reply</p>
          <p className="text-slate-700">{r.owner_reply}</p>
        </div>
      )}
      {children}
    </article>
  );
}
