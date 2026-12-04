import { useMemo, useState } from "react";

export default function TerminoPagoPicker({
  options = [],
  value,
  onChange,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = options.find((option) => option.value === value) || null;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options.filter((option) => !q || option.label.toLowerCase().includes(q));
  }, [options, query]);

  return (
    <div className="relative">
      <label className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
        Términos de pago
      </label>

      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setOpen((current) => !current);
          setQuery("");
        }}
        className="flex h-9 w-full items-center justify-between border-0 bg-transparent px-0 text-left text-sm font-semibold text-slate-800 outline-none shadow-none transition focus:ring-0 disabled:text-slate-400"
        style={{ border: "none", borderRadius: 0, boxShadow: "none" }}
      >
        <span className={selected ? "text-slate-800" : "text-slate-400"}>
          {selected?.label || "Seleccionar condición"}
        </span>
        <span className={`text-[10px] text-slate-400 transition ${open ? "rotate-180" : ""}`}>⌄</span>
      </button>

      {open && !disabled && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-30 cursor-default"
            onClick={() => setOpen(false)}
            aria-label="Cerrar condiciones de pago"
          />
          <div className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="border-b border-slate-100 p-2">
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar condición..."
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100"
              />
            </div>

            <div className="max-h-56 overflow-y-auto p-1.5">
              {visible.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange?.(option.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-bold transition ${
                    option.value === value
                      ? "bg-cyan-50 text-cyan-700"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {option.label}
                  {option.value === value && <span>✓</span>}
                </button>
              ))}
              {!visible.length && (
                <p className="px-3 py-6 text-center text-xs font-bold text-slate-400">
                  No hay coincidencias.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
