export default function ERPSelect({
  label = "",
  error = "",
  children,
  className = "",
  ...props
}) {
  return (
    <label className="block">
      {label && (
        <span className="mb-1 block text-xs font-bold uppercase tracking-widest text-slate-500">
          {label}
        </span>
      )}

      <select
        {...props}
        className={`h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100 ${className}`}
      >
        {children}
      </select>

      {error && (
        <span className="mt-1 block text-xs font-bold text-rose-600">
          {error}
        </span>
      )}
    </label>
  );
}
