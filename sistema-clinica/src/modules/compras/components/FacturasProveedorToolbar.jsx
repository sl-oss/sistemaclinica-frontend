import { useMemo, useState } from "react";

const TONES = {
  cyan: {
    chip: "bg-cyan-100 text-cyan-700",
    chipClose: "text-cyan-500 hover:text-cyan-900",
    active: "bg-cyan-50 text-cyan-700",
  },
  emerald: {
    chip: "bg-emerald-100 text-emerald-700",
    chipClose: "text-emerald-500 hover:text-emerald-900",
    active: "bg-emerald-50 text-emerald-700",
  },
  violet: {
    chip: "bg-violet-100 text-violet-700",
    chipClose: "text-violet-500 hover:text-violet-900",
    active: "bg-violet-50 text-violet-700",
  },
  amber: {
    chip: "bg-amber-100 text-amber-700",
    chipClose: "text-amber-500 hover:text-amber-900",
    active: "bg-amber-50 text-amber-700",
  },
  rose: {
    chip: "bg-rose-100 text-rose-700",
    chipClose: "text-rose-500 hover:text-rose-900",
    active: "bg-rose-50 text-rose-700",
  },
};

function getOptionLabel(filter) {
  return filter.options?.find((option) => String(option.value) === String(filter.value))?.label || filter.value;
}

export default function FacturasProveedorToolbar({
  eyebrow,
  title,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Buscar...",
  filters = [],
  countLabel,
  primaryLabel,
  onPrimary,
  primaryDisabled = false,
  message = "",
  messageType = "error",
  children,
  headerActions,
}) {
  const [open, setOpen] = useState(false);

  const activeFilters = useMemo(
    () => filters.filter((filter) => String(filter.value) !== String(filter.defaultValue ?? "todos")),
    [filters]
  );

  const panelWidth = filters.length <= 3 ? "w-[640px]" : filters.length === 4 ? "w-[760px]" : "w-[920px]";
  const gridCols = filters.length <= 1 ? "md:grid-cols-1" : filters.length === 2 ? "md:grid-cols-2" : filters.length === 3 ? "md:grid-cols-3" : filters.length === 4 ? "md:grid-cols-4" : "md:grid-cols-5";

  const clearAll = () => {
    onSearchChange?.("");
    filters.forEach((filter) => filter.onChange?.(filter.defaultValue ?? "todos"));
    setOpen(false);
  };

  return (
    <section className="fp-list-header rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="fp-header-layout flex flex-wrap items-center gap-3">
        <div className="shrink-0">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
            {eyebrow}
          </p>
          <h1 className="text-2xl font-black text-slate-950">{title}<span className="ac091-count" role="status">{countLabel}</span></h1>
        </div>

        <div className="fp-header-search relative min-w-[300px] flex-1 max-w-2xl">
          <div className="flex min-h-10 items-center border-b-2 border-slate-200 transition focus-within:border-cyan-500">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 px-1 py-1">
              {activeFilters.map((filter) => {
                const tone = TONES[filter.tone] || TONES.cyan;
                return (
                  <span
                    key={filter.id}
                    className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-black ${tone.chip}`}
                  >
                    {getOptionLabel(filter)}
                    <button
                      type="button"
                      onClick={() => filter.onChange?.(filter.defaultValue ?? "todos")}
                      className={tone.chipClose}
                      aria-label={`Quitar filtro ${filter.label}`}
                    >
                      ×
                    </button>
                  </span>
                );
              })}

              <input
                value={searchValue || ""}
                onChange={(event) => onSearchChange?.(event.target.value)}
                
                placeholder={searchPlaceholder}
                className="min-w-[180px] flex-1 bg-transparent py-0.5 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
              />
            </div>

            <button
              type="button"
              onClick={() => setOpen((current) => !current)}
              className="px-2 text-slate-400 hover:text-slate-700"
              aria-label="Abrir opciones de búsqueda" aria-expanded={open}
            >
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`}
              >
                <path
                  fillRule="evenodd"
                  d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>

          {open && (
            <>
              <button
                type="button"
                aria-label="Cerrar opciones de búsqueda"
                onClick={() => setOpen(false)}
                className="fixed inset-0 z-30 cursor-default"
              />

              <div className={`ac091-filter-panel absolute left-0 top-full z-40 mt-1 ${panelWidth} max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl`}>
                <div className={`grid ${gridCols} md:divide-x md:divide-slate-100`}>
                  {filters.map((filter, index) => {
                    const tone = TONES[filter.tone] || TONES.cyan;
                    return (
                      <div key={filter.id} className="p-3">
                        <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                          {filter.label}
                        </p>

                        {(filter.options || []).map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => {
                              filter.onChange?.(option.value);
                              setOpen(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-black transition ${
                              String(filter.value) === String(option.value)
                                ? tone.active
                                : "text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            {option.label}
                            {String(filter.value) === String(option.value) && "✓"}
                          </button>
                        ))}

                        {index === filters.length - 1 && (
                          <button
                            type="button"
                            onClick={clearAll}
                            className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-black text-slate-600 hover:bg-slate-50"
                          >
                            Limpiar búsqueda
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="fp-header-actions ml-auto flex items-center gap-3">
          
          {headerActions}
          <button
            type="button"
            onClick={onPrimary}
            disabled={primaryDisabled}
            className="h-9 rounded-xl bg-slate-950 px-4 text-xs font-black text-white shadow-sm hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {primaryLabel}
          </button>
        </div>
      </div>

      {children}

      {message && (
        <div
          className={`mt-3 rounded-xl border px-3 py-2 text-sm font-bold ${
            messageType === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {message}
        </div>
      )}
    </section>
  );
}
