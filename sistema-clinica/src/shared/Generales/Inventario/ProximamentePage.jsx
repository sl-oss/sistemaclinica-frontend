const ICONS = {
  recepciones: "↘",
  traslados: "⇄",
  salidas: "↗",
  kardex: "≡",
};
export default function ProximamentePage({ title, type, description }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-4 py-3">
        <p className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-700">Inventario</p>
        <h1 className="text-2xl font-black text-slate-950">{title}</h1>
      </div>
      <div className="flex min-h-[300px] flex-col items-center justify-center px-6 py-12 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-3xl font-black text-emerald-700">{ICONS[type] || "•"}</div>
        <h2 className="text-xl font-black text-slate-900">Módulo preparado</h2>
        <p className="mt-2 max-w-xl text-sm font-semibold leading-6 text-slate-500">{description}</p>
        <span className="mt-5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-black text-slate-500">Se desarrollará en la siguiente etapa</span>
      </div>
    </section>
  );
}
