export default function ListasPreciosPage() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
        CONFIGURACIÓN
      </p>
      <h2 className="mt-1 text-2xl font-black text-slate-950">Listas de precios</h2>
      <p className="mt-2 max-w-2xl text-sm font-semibold text-slate-500">
        Este apartado queda preparado para configurar precios de proveedor,
        descuentos por producto, cantidades mínimas y vigencias.
      </p>
      <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center text-sm font-black text-slate-400">
        Próximo componente: editor de listas de precios de compra.
      </div>
    </section>
  );
}
