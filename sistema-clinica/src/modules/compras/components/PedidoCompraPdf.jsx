import { forwardRef } from "react";
import { money } from "../utils/calculosCompra";

function formatDate(value) {
  if (!value) return "—";

  const [year, month, day] = String(value).split("-").map(Number);
  if (!year || !month || !day) return value;

  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function companyName(empresa) {
  return (
    empresa?.nombre_comercial ||
    empresa?.razon_social ||
    empresa?.nombre ||
    "Mi empresa"
  );
}

function companyEmail(empresa) {
  return empresa?.correo || empresa?.email || empresa?.correo_electronico || "";
}

function companyPhone(empresa) {
  return empresa?.telefono || empresa?.telefono_principal || "";
}

function companyAddress(empresa) {
  return [
    empresa?.direccion,
    empresa?.calle,
    empresa?.ciudad,
    empresa?.departamento,
    empresa?.pais_nombre,
  ]
    .filter(Boolean)
    .join(", ");
}


function orderStatusLabel(status) {
  const labels = {
    borrador: "BORRADOR",
    autorizacion_pendiente: "PENDIENTE DE AUTORIZACIÓN",
    autorizado: "AUTORIZADO",
    presupuesto_enviado: "PRESUPUESTO ENVIADO",
    confirmado: "ORDEN CONFIRMADA",
    recepcion_parcial: "RECEPCIÓN PARCIAL",
    recibido: "RECIBIDO",
    cancelado: "CANCELADO",
  };
  return labels[status] || String(status || "BORRADOR").replaceAll("_", " ").toUpperCase();
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function paymentTermLabel(value) {
  const labels = {
    contado: "Contado",
    credito_15: "Crédito a 15 días",
    credito_30: "Crédito a 30 días",
    credito_45: "Crédito a 45 días",
    credito_60: "Crédito a 60 días",
    personalizado: "Personalizado",
  };

  return labels[value] || value || "—";
}

function lineUnit(line) {
  return line.unidad_medida_nombre || "Unidad";
}

function taxMode(tax) {
  const value = String(
    tax?.incluido_precio_modo ?? tax?.incluido_precio ?? "predeterminado"
  )
    .trim()
    .toLowerCase();

  return value === "no_incluido" ? "no_incluido" : "incluido";
}

function taxAmountForLine(line, tax) {
  const subtotal = Number(line?.subtotal || 0);
  const quantity = Number(line?.cantidad || 0);
  const rate = Number(tax?.importe || 0);
  const calculation = String(tax?.calculo || "porcentaje").toLowerCase();

  if (calculation === "fijo" || calculation === "monto_fijo") {
    return quantity * rate;
  }

  if (calculation !== "porcentaje") {
    return 0;
  }

  // El subtotal de la línea ya representa la base imponible neta,
  // tanto para impuestos incluidos como no incluidos.
  return subtotal * (rate / 100);
}

function groupedTaxes(lines, expectedTotal) {
  const groups = new Map();

  lines.forEach((line) => {
    if (line?.tipo_linea !== "producto") return;

    const taxes = Array.isArray(line.impuestos_snapshot)
      ? line.impuestos_snapshot
      : [];

    taxes.forEach((tax) => {
      const key =
        tax?.id ||
        `${tax?.nombre || "Impuesto"}-${tax?.importe || 0}-${taxMode(tax)}`;

      const current = groups.get(key) || {
        nombre: tax?.nombre || "Impuesto",
        importe: Number(tax?.importe || 0),
        calculo: String(tax?.calculo || "porcentaje"),
        monto: 0,
      };

      current.monto += taxAmountForLine(line, tax);
      groups.set(key, current);
    });
  });

  const result = Array.from(groups.values()).filter(
    (tax) => Math.abs(tax.monto) > 0.00001
  );

  const calculatedTotal = result.reduce(
    (sum, tax) => sum + Number(tax.monto || 0),
    0
  );
  const target = Number(expectedTotal || 0);
  const difference = target - calculatedTotal;

  // Compensa únicamente pequeñas diferencias de redondeo.
  if (result.length && Math.abs(difference) <= 0.05) {
    result[result.length - 1].monto += difference;
  }

  return result;
}

function taxSummaryLabel(tax) {
  const suffix =
    String(tax.calculo || "porcentaje") === "porcentaje"
      ? ` ${Number(tax.importe || 0)}%`
      : "";

  return `${tax.nombre}${suffix}`;
}

const PedidoCompraPdf = forwardRef(function PedidoCompraPdf(
  {
    pedido,
    empresa,
    totals,
  },
  ref
) {
  const lines = Array.isArray(pedido?.lineas) ? pedido.lineas : [];
  const taxes = groupedTaxes(lines, totals?.impuestos);

  return (
    <article
      ref={ref}
      className="mx-auto min-h-[297mm] w-full max-w-[210mm] select-text bg-white text-slate-800"
      style={{
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        userSelect: "text",
        WebkitUserSelect: "text",
      }}
    >
      <div className="h-1.5 w-full bg-cyan-600" />
      <div className="relative flex min-h-[295mm] flex-col px-10 pb-9 pt-8">
        {pedido?.estado === "cancelado" && (
          <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center overflow-hidden">
            <div className="-rotate-12 border-8 border-rose-600 px-12 py-5 text-6xl font-black tracking-[0.18em] text-rose-600 opacity-25">
              CANCELADO
            </div>
          </div>
        )}
        <header className="grid grid-cols-[minmax(0,1fr)_12.5rem] items-start gap-5 border-b border-slate-200 pb-6">
          <div className="grid min-w-0 grid-cols-[8rem_minmax(0,1fr)] items-center gap-3">
            {empresa?.logo_url ? (
              <img
                src={empresa.logo_url}
                alt={companyName(empresa)}
                className="h-20 w-32 object-contain object-left"
                style={{ display: "block" }}
              />
            ) : (
              <div className="grid h-20 w-32 place-items-center rounded-2xl bg-slate-950 text-4xl font-black leading-none text-white">
                {companyName(empresa).slice(0, 1).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 overflow-visible">
              <h1
                className="font-black tracking-tight text-slate-950"
                style={{
                  fontSize:
                    companyName(empresa).length <= 30
                      ? "1.2rem"
                      : companyName(empresa).length <= 40
                        ? "1.05rem"
                        : "0.95rem",
                  lineHeight: 1.25,
                  paddingTop: "0.08em",
                  paddingBottom: "0.16em",
                  whiteSpace: companyName(empresa).length <= 30 ? "nowrap" : "normal",
                  overflow: "visible",
                  textOverflow: "clip",
                  wordBreak: "normal",
                }}
              >
                {companyName(empresa)}
              </h1>

              {companyAddress(empresa) && (
                <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
                  {companyAddress(empresa)}
                </p>
              )}

              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                {companyPhone(empresa) && <span>{companyPhone(empresa)}</span>}
                {companyEmail(empresa) && <span>{companyEmail(empresa)}</span>}
              </div>
            </div>
          </div>

          <div className="w-[12.5rem] shrink-0 text-right">
            <p className="text-[10px] font-black leading-[1.4] uppercase tracking-[0.22em] text-cyan-600">
              Pedido de compra
            </p>
            <p className="mt-1 text-4xl font-black leading-[1.15] tracking-tight text-slate-950">
              #{pedido?.numero || "P000001"}
            </p>
            <div
              className="mt-3 inline-flex h-7 items-center justify-center rounded-full border border-slate-300 bg-slate-100 px-3 text-[9px] font-black tracking-[0.1em] text-slate-700"
              style={{ verticalAlign: "middle" }}
            >
              <span
                className="block whitespace-nowrap"
                style={{
                  lineHeight: "1",
                  transform: "translateY(-1.5px)",
                }}
              >
                {orderStatusLabel(pedido?.estado)}
              </span>
            </div>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-8 py-7">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
              Proveedor
            </p>
            <h2 className="mt-2 text-xl font-black leading-[1.25] tracking-tight text-slate-950">
              {pedido?.proveedor_nombre || "Proveedor no seleccionado"}
            </h2>
            {pedido?.proveedor_correo && (
              <p className="mt-1 text-xs text-slate-500">
                {pedido.proveedor_correo}
              </p>
            )}
            {pedido?.referencia_proveedor && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <span className="text-[9px] font-black uppercase tracking-wide text-slate-400">
                  Referencia proveedor
                </span>
                <span className="text-xs font-black leading-[1.4] text-slate-800">
                  {pedido.referencia_proveedor}
                </span>
              </div>
            )}

            {pedido?.direccion_entrega && (
              <div className="mt-6 border-t border-slate-200 pt-4">
                <p className="text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">
                  Dirección de entrega
                </p>
                <p className="mt-2 max-w-sm text-xs font-semibold leading-5 text-slate-700">
                  {pedido.direccion_entrega}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-5 gap-y-4 rounded-2xl bg-slate-50 p-4">
            <div>
              <p className="text-[9px] font-black uppercase tracking-wide text-slate-400">
                Fecha del pedido
              </p>
              <p className="mt-1 text-xs font-bold text-slate-800">
                {formatDate(pedido?.fecha_pedido)}
              </p>
            </div>

            <div>
              <p className="text-[9px] font-black uppercase tracking-wide text-slate-400">
                Entrega esperada
              </p>
              <p className="mt-1 text-xs font-bold text-slate-800">
                {formatDate(pedido?.fecha_entrega_esperada)}
              </p>
            </div>

            <div className="col-span-2">
              <p className="text-[9px] font-black uppercase tracking-wide text-slate-400">
                Condición de pago
              </p>
              <p className="mt-1 text-xs font-bold text-slate-800">
                {paymentTermLabel(pedido?.termino_pago)}
              </p>
            </div>

            {pedido?.autorizacion_solicitada_at && (
              <div>
                <p className="text-[9px] font-black uppercase tracking-wide text-slate-400">
                  Autorización solicitada
                </p>
                <p className="mt-1 text-[10px] font-bold text-slate-800">
                  {formatDateTime(pedido.autorizacion_solicitada_at)}
                </p>
              </div>
            )}

            {pedido?.autorizado_at && (
              <div>
                <p className="text-[9px] font-black uppercase tracking-wide text-slate-400">
                  Autorizado
                </p>
                <p className="mt-1 text-[10px] font-bold text-slate-800">
                  {formatDateTime(pedido.autorizado_at)}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-950 text-white">
                <th className="px-3 py-3 text-left text-[9px] font-black uppercase tracking-wide">
                  Descripción
                </th>
                <th className="px-2 py-3 text-left text-[9px] font-black uppercase tracking-wide">
                  Unidad
                </th>
                <th className="px-2 py-3 text-right text-[9px] font-black uppercase tracking-wide">
                  Cant.
                </th>
                <th className="px-2 py-3 text-right text-[9px] font-black uppercase tracking-wide">
                  Precio
                </th>
                <th className="px-2 py-3 text-right text-[9px] font-black uppercase tracking-wide">
                  Desc.
                </th>
                <th className="px-3 py-3 text-right text-[9px] font-black uppercase tracking-wide">
                  Importe
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {lines.map((line, index) => {
                if (line.tipo_linea === "seccion") {
                  return (
                    <tr key={line.id || line.temp_id || index}>
                      <td colSpan={6} className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <span className="h-px flex-1 bg-slate-200" />
                          <span className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">
                            {line.descripcion || "Sección"}
                          </span>
                          <span className="h-px flex-1 bg-slate-200" />
                        </div>
                      </td>
                    </tr>
                  );
                }

                if (line.tipo_linea === "nota") {
                  return (
                    <tr key={line.id || line.temp_id || index}>
                      <td
                        colSpan={6}
                        className="px-3 py-2.5 text-[11px] italic leading-5 text-slate-500"
                      >
                        {line.descripcion || ""}
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={line.id || line.temp_id || index}>
                    <td className="px-3 py-4 align-top">
                      <p className="text-xs font-bold leading-[1.4] text-slate-800">
                        {line.producto_nombre || line.descripcion || "Producto"}
                      </p>

                      {line.reservado_nombre && (
                        <p className="mt-1 text-[9px] text-slate-400">
                          Reservado para: {line.reservado_nombre}
                        </p>
                      )}
                    </td>

                    <td className="px-2 py-4 align-top text-[10px] text-slate-600">
                      {lineUnit(line)}
                    </td>

                    <td className="px-2 py-4 text-right align-top text-[10px] font-semibold">
                      {Number(line.cantidad || 0).toFixed(2)}
                    </td>

                    <td className="px-2 py-4 text-right align-top text-[10px] font-semibold">
                      {money(line.precio_unitario)}
                    </td>

                    <td className="px-2 py-4 text-right align-top text-[10px] text-slate-600">
                      {Number(line.descuento_porcentaje || 0).toFixed(2)}%
                    </td>

                    <td className="px-3 py-4 text-right align-top text-[10px] font-black text-slate-900">
                      {money(line.total)}
                    </td>
                  </tr>
                );
              })}

              {!lines.length && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-xs text-slate-400"
                  >
                    No hay productos agregados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <section className="mt-6 grid grid-cols-[1fr_260px] gap-8">
          <div>
            {pedido?.terminos_condiciones && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">
                  Términos y condiciones
                </p>
                <p className="mt-3 whitespace-pre-wrap text-[10px] leading-5 text-slate-600">
                  {pedido.terminos_condiciones}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-bold text-slate-800">
                  {money(totals?.subtotal)}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Descuento</span>
                <span className="font-bold text-slate-800">
                  {money(totals?.descuento)}
                </span>
              </div>

              {taxes.map((tax) => (
                <div
                  key={`${tax.nombre}-${tax.importe}-${tax.calculo}`}
                  className="flex justify-between gap-4"
                >
                  <span className="text-slate-500">
                    {taxSummaryLabel(tax)}
                  </span>
                  <span className="font-bold text-slate-800">
                    {money(tax.monto)}
                  </span>
                </div>
              ))}

              {!taxes.length && Number(totals?.impuestos || 0) !== 0 && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Impuestos</span>
                  <span className="font-bold text-slate-800">
                    {money(totals?.impuestos)}
                  </span>
                </div>
              )}

              <div className="mt-3 flex justify-between gap-4 border-t border-slate-200 pt-3">
                <span className="text-sm font-black text-slate-950">
                  Total
                </span>
                <span className="text-3xl font-black tracking-tight text-slate-950">
                  {money(totals?.total)}
                </span>
              </div>
            </div>
          </div>
        </section>


        <footer className="mt-auto flex items-end justify-between border-t border-slate-200 pt-5 text-[9px] text-slate-400">
          <div className="max-w-[70%]">
            <p className="font-black text-slate-700">{companyName(empresa)}</p>
            {companyAddress(empresa) && (
              <p className="mt-1 leading-4">{companyAddress(empresa)}</p>
            )}
            <p className="mt-1">
              {[companyPhone(empresa), companyEmail(empresa)]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {pedido?.elaborado_por_nombre && (
              <p className="mt-2 text-[8px] text-slate-400">
                Elaborado por: {pedido.elaborado_por_nombre}
              </p>
            )}
          </div>

          <div className="text-right">
            <p className="font-bold text-slate-500">Página 1 de 1</p>
            <p className="mt-1">Documento generado por el ERP</p>
          </div>
        </footer>
      </div>
    </article>
  );
});

export default PedidoCompraPdf;
