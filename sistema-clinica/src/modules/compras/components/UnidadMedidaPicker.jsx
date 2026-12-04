import { useMemo, useState } from "react";

export default function UnidadMedidaPicker({
  units = [],
  value,
  onChange,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected =
    units.find((unit) => String(unit.id) === String(value)) || null;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();

    return units.filter((unit) => {
      if (!q) return true;
      return [unit.nombre, unit.simbolo, unit.codigo_mh]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [units, query]);

  return (
    <div className="relative min-w-[110px]">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex h-9 w-full items-center justify-between gap-2 border-b border-slate-200 bg-transparent px-0 text-left text-xs font-medium text-slate-700 hover:border-slate-400 disabled:text-slate-400"
      >
        <span className="truncate">
          {selected
            ? `${selected.nombre}${selected.simbolo ? ` (${selected.simbolo})` : ""}`
            : "Unidad"}
        </span>
        <span className="text-[9px] text-slate-400">▾</span>
      </button>

      {open && !disabled && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-30"
            onClick={() => setOpen(false)}
            aria-label="Cerrar unidades"
          />

          <div className="absolute left-0 top-full z-40 mt-1 w-64 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar unidad..."
              className="w-full border-0 border-b border-slate-100 px-3 py-2 text-xs outline-none"
            />

            <div className="max-h-48 overflow-y-auto py-1">
              {matches.map((unit) => (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => {
                    onChange?.(unit);
                    setOpen(false);
                    setQuery("");
                  }}
                  className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-slate-50"
                >
                  <span className="text-xs font-medium text-slate-700">
                    {unit.nombre}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {unit.simbolo || unit.codigo_mh || ""}
                  </span>
                </button>
              ))}

              {!matches.length && (
                <p className="px-3 py-4 text-center text-xs text-slate-400">
                  No hay unidades.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
