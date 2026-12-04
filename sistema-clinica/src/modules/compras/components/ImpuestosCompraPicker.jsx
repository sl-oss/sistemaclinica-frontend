import {esRetencionRenta} from '../utils/retencionesCompra';
import { useMemo, useState } from "react";

function rateOf(tax) {
  return Number(tax?.importe ?? 0);
}

function modeOf(tax) {
  if (tax?.incluido_precio_modo) {
    return String(tax.incluido_precio_modo).toLowerCase();
  }

  if (typeof tax?.incluido_precio === "boolean") {
    return tax.incluido_precio ? "incluido" : "no_incluido";
  }

  return String(tax?.incluido_precio || "predeterminado").toLowerCase();
}

function isIncluded(tax) {
  const mode = modeOf(tax);
  return mode === "incluido" || mode === "predeterminado";
}

function modeLabel(tax) {
  if(esRetencionRenta(tax))return 'Retención de renta · resta del total';
  const mode = modeOf(tax);

  if (mode === "incluido") return "Incluido en precio";
  if (mode === "predeterminado") return "Predeterminado · incluido";
  return "Se suma al precio";
}

export default function ImpuestosCompraPicker({
  taxes = [],
  selectedIds = [],
  onChange,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const ids = Array.isArray(selectedIds) ? selectedIds : [];

  const selected = taxes.filter((tax) => ids.includes(tax.id));

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();

    return taxes.filter((tax) => {
      if (!q) return true;

      return [
        tax.nombre,
        tax.tipo_impuesto,
        tax.ambito,
        tax.calculo,
        rateOf(tax),
      ]
        .filter((value) => value !== null && value !== undefined)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [taxes, query]);

  const emit = (nextIds) => {
    const snapshots = taxes
      .filter((tax) => nextIds.includes(tax.id))
      .map((tax) => ({
        id: tax.id,
        es_retencion_renta:esRetencionRenta(tax),
        nombre: tax.nombre,
        calculo: tax.calculo || "porcentaje",
        importe: rateOf(tax),
        tipo_impuesto: tax.tipo_impuesto,
        ambito: tax.ambito,
        incluido_precio: isIncluded(tax),
        incluido_precio_modo: modeOf(tax),
      }));

    onChange?.({
      impuesto_ids: nextIds,
      impuestos_snapshot: snapshots,
    });
  };

  const toggle = (tax) => {
    const nextIds = ids.includes(tax.id)
      ? ids.filter((id) => id !== tax.id)
      : [...ids, tax.id];

    emit(nextIds);
  };

  return (
    <div className="relative min-w-[155px]">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-9 w-full items-center justify-between gap-2 border-b border-slate-200 bg-transparent px-0 py-1 text-left hover:border-slate-400 disabled:text-slate-400"
      >
        <span className="min-w-0">
          {selected.length ? (
            <span className="block truncate text-[11px] font-medium text-slate-700">
              {selected
                .map((tax) => `${tax.nombre} ${rateOf(tax)}%`)
                .join(", ")}
            </span>
          ) : (
            <span className="text-xs text-slate-400">Sin impuesto</span>
          )}
        </span>

        <span className="shrink-0 text-[9px] text-slate-400">▾</span>
      </button>

      {open && !disabled && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-30"
            onClick={() => setOpen(false)}
            aria-label="Cerrar impuestos"
          />

          <div className="absolute right-0 top-full z-40 mt-1 w-80 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar impuesto..."
              className="w-full border-0 border-b border-slate-100 px-3 py-2 text-xs outline-none"
            />

            <div className="max-h-56 overflow-y-auto py-1">
              <button
                type="button"
                onClick={() => emit([])}
                className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-slate-50"
              >
                <span className="text-xs font-medium text-slate-700">
                  Sin impuesto
                </span>
                {!ids.length && <span className="text-cyan-600">✓</span>}
              </button>

              {matches.map((tax) => {
                const active = ids.includes(tax.id);

                return (
                  <button
                    key={tax.id}
                    type="button"
                    onClick={() => toggle(tax)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-slate-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium text-slate-700">
                        {tax.nombre} ({rateOf(tax)}
                        {tax.calculo === "porcentaje" ? "%" : ""})
                      </span>

                      <span className="block text-[10px] text-slate-400">
                        {modeLabel(tax)}
                      </span>
                    </span>

                    <span
                      className={active ? "text-cyan-600" : "text-slate-300"}
                    >
                      {active ? "✓" : "○"}
                    </span>
                  </button>
                );
              })}

              {!matches.length && (
                <p className="px-3 py-4 text-center text-xs text-slate-400">
                  No hay impuestos de compra configurados.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
