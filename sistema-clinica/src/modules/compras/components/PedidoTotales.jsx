import { money } from "../utils/calculosCompra";

export default function PedidoTotales({ totals }) {
  return (
    <aside className="ac091-totals ml-auto w-full max-w-sm rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="font-semibold text-slate-500">Subtotal</span>
          <span className="font-black text-slate-800">{money(totals.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-semibold text-slate-500">Descuentos</span>
          <span className="font-black text-rose-600">− {money(totals.descuento)}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-semibold text-slate-500">Impuestos</span>
          <span className="font-black text-slate-800">{money(totals.impuestos)}</span>
        </div>
        <div className="border-t border-slate-200 pt-3">
          <div className="flex justify-between">
            <span className="text-base font-black text-slate-950">Total</span>
            <span className="text-xl font-black text-slate-950">{money(totals.total)}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
