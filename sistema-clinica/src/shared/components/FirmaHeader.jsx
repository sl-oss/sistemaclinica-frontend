export default function FirmaHeader({ currentView, onNavigate }) {
  const items = [
    ["documentos", "Documentos"],
    ["configuracion", "Firma de documento"],
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <div className="flex flex-wrap items-center gap-1">
        {items.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => onNavigate(key)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              currentView === key
                ? "bg-cyan-50 text-cyan-700"
                : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
