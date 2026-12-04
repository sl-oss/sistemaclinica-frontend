import { ESTADOS_PEDIDO } from "../utils/comprasConstants";

const STYLES = {
  borrador: "border-slate-200 bg-slate-50 text-slate-700",
  autorizacion_pendiente: "border-amber-200 bg-amber-50 text-amber-700",
  autorizado: "border-emerald-200 bg-emerald-50 text-emerald-700",
  presupuesto_enviado: "border-cyan-200 bg-cyan-50 text-cyan-700",
  confirmado: "border-violet-200 bg-violet-50 text-violet-700",
  recepcion_parcial: "border-amber-200 bg-amber-50 text-amber-700",
  recibido: "border-emerald-200 bg-emerald-50 text-emerald-700",
  cancelado: "border-rose-200 bg-rose-50 text-rose-700",
};

export default function EstadoPedidoBadge({ estado = "borrador", label }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${
        STYLES[estado] || STYLES.borrador
      }`}
    >
      {label || ESTADOS_PEDIDO[estado] || estado}
    </span>
  );
}
