export default function ModuleLayout({
  title,
  description,
  eyebrow,
  actions,
  stats = [],
  children,
}) {
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.06] p-6 shadow-2xl shadow-slate-950/20 backdrop-blur-xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-cyan-300">{eyebrow}</p>}
            <h2 className="text-3xl font-black tracking-tight text-white">{title}</h2>
            {description && <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
        </div>

        {!!stats.length && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-3xl border border-white/10 bg-slate-950/40 p-4">
                <p className="text-xs text-slate-400">{stat.label}</p>
                <p className="mt-2 text-2xl font-black text-white">{stat.value}</p>
                {stat.helper && <p className="mt-1 text-xs text-slate-500">{stat.helper}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      {children}
    </div>
  );
}
