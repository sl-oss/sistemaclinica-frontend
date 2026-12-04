export default function ERPLoader({ text = "Cargando..." }) {
  return (
    <div className="grid min-h-48 place-items-center rounded-3xl border border-slate-200 bg-white p-8">
      <div className="flex items-center gap-3 text-sm font-bold text-slate-500">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-cyan-500" />
        {text}
      </div>
    </div>
  );
}
