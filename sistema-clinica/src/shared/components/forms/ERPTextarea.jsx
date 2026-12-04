export default function ERPTextarea({
  label = "",
  error = "",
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

      <textarea
        {...props}
        className={`min-h-28 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100 ${className}`}
      />

      {error && (
        <span className="mt-1 block text-xs font-bold text-rose-600">
          {error}
        </span>
      )}
    </label>
  );
}
