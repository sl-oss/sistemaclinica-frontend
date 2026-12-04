export default function StatCard({
  label,
  value,
  helper = "",
  icon = null,
  tone = "cyan",
}) {
  const tones = {
    cyan: "from-cyan-500 to-blue-500",
    violet: "from-violet-500 to-fuchsia-500",
    emerald: "from-emerald-500 to-teal-500",
    amber: "from-amber-500 to-orange-500",
    rose: "from-rose-500 to-pink-500",
  };

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
            {label}
          </p>
          <strong className="mt-2 block text-3xl font-black text-slate-900">
            {value}
          </strong>
          {helper && (
            <p className="mt-1 text-sm font-semibold text-slate-500">
              {helper}
            </p>
          )}
        </div>

        {icon && (
          <div
            className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${
              tones[tone] || tones.cyan
            } text-white shadow-sm`}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
