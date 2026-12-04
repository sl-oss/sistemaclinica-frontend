function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function PedidoCompraAuthorizationSection({ pedido }) {
  const visible = [
    "autorizacion_pendiente",
    "autorizado",
    "presupuesto_enviado",
    "confirmado",
    "recepcion_parcial",
    "recibido",
  ].includes(pedido?.estado);

  if (!visible) return null;

  const authorization = pedido?.autorizacion || {};
  const signed = Boolean(
    pedido?.autorizado_at || authorization?.autorizado_at || authorization?.estado === "autorizado"
  );
  const authorizedName =
    authorization?.autorizado_nombre ||
    pedido?.autorizado_nombre ||
    authorization?.autorizador_nombre ||
    "OWNER / ADMIN";
  const authorizedAt = pedido?.autorizado_at || authorization?.autorizado_at;

  return (
    <section className="mt-8 break-inside-avoid border-t border-slate-200 pt-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
            Autorización
          </p>
          <p className="mt-1 text-sm font-black text-slate-900">
            {signed ? "Orden autorizada electrónicamente" : "Pendiente de firma del autorizador"}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-[9px] font-black tracking-[0.12em] ${
            signed
              ? "bg-emerald-50 text-emerald-700"
              : "bg-amber-50 text-amber-700"
          }`}
        >
          {signed ? "AUTORIZADO" : "PENDIENTE"}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-[1.4fr_.65fr_.9fr] gap-5 rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <div>
          <p className="text-[9px] font-black uppercase tracking-wide text-slate-400">
            Firma del autorizador
          </p>
          <div className="mt-3 flex h-20 items-end border-b border-slate-300 pb-2">
            {signed ? (
              <div>
                <p className="font-serif text-2xl italic text-slate-800">
                  {authorizedName}
                </p>
                <p className="mt-1 text-[9px] font-bold text-slate-500">
                  Firmado electrónicamente
                </p>
              </div>
            ) : (
              <p className="text-[10px] font-semibold text-slate-400">
                Espacio reservado para Firma Electrónica
              </p>
            )}
          </div>
          <p className="mt-2 text-[10px] font-bold text-slate-700">{authorizedName}</p>
        </div>

        <div>
          <p className="text-[9px] font-black uppercase tracking-wide text-slate-400">
            Iniciales
          </p>
          <div className="mt-3 grid h-20 place-items-center rounded-xl border border-dashed border-slate-300 bg-white text-lg font-black text-slate-500">
            {signed
              ? authorizedName
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join("")
                  .toUpperCase()
              : "—"}
          </div>
        </div>

        <div>
          <p className="text-[9px] font-black uppercase tracking-wide text-slate-400">
            Fecha y validación
          </p>
          <p className="mt-4 text-[11px] font-bold leading-5 text-slate-700">
            {formatDateTime(authorizedAt)}
          </p>
          <p className="mt-3 break-all text-[8px] font-semibold leading-4 text-slate-400">
            Documento: {pedido?.autorizacion_firma_documento_id || "pendiente de generación"}
          </p>
        </div>
      </div>
    </section>
  );
}
