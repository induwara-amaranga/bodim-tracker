export function ProsePage({ title, intro, sections }: { title: string; intro?: string; sections: { heading: string; items: string[] }[] }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
      {intro && <p className="mt-3 text-lg text-slate-600">{intro}</p>}
      {sections.map((s) => (
        <section key={s.heading} className="mt-8">
          <h2 className="text-lg font-semibold text-slate-900">{s.heading}</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-slate-700">{s.items.map((i) => <li key={i}>{i}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
