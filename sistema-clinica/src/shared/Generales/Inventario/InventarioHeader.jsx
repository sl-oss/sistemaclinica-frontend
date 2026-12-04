import { useEffect, useRef, useState } from "react";

const GROUPS = [
  {
    id: "productos",
    label: "Productos",
    items: [{ id: "productos", label: "Productos" }],
  },
  {
    id: "operaciones",
    label: "Operaciones",
    items: [
      { id: "recepciones", label: "Recepciones" },
      { id: "traslados", label: "Traslados" },
      { id: "salidas", label: "Salidas" },
    ],
  },
  {
    id: "configuracion",
    label: "Configuración",
    items: [
      { id: "categorias", label: "Categorías" },
      { id: "unidades", label: "Unidades de medida" },
      { id: "ubicaciones", label: "Ubicaciones" },
    ],
  },
  {
    id: "reportes",
    label: "Reportes",
    items: [{ id: "kardex", label: "Existencias y Kárdex" }],
  },
];

function Chevron({ open }) {
  return (
    <svg className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
    </svg>
  );
}

export default function InventarioHeader({ vistaActiva, onNavigate }) {
  const [openGroup, setOpenGroup] = useState(null);
  const headerRef = useRef(null);

  useEffect(() => {
    const close = (event) => {
      if (!headerRef.current?.contains(event.target)) setOpenGroup(null);
    };
    const escape = (event) => { if (event.key === "Escape") setOpenGroup(null); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", escape); };
  }, []);

  const groupIsActive = (group) => group.items.some((item) => item.id === vistaActiva);

  return (
    <nav
      ref={headerRef}
      className="ai096-nav"
    >
      <div className="ai096-nav-inner">
        {GROUPS.map((group) => {
          const active = groupIsActive(group);
          const open = openGroup === group.id;

          return (
            <div key={group.id} className="ai096-group">
              <button
                type="button"
                aria-expanded={group.items.length > 1 ? open : undefined}
                onClick={() => {
                  if (group.items.length === 1) {
                    onNavigate(group.items[0].id);
                    setOpenGroup(null);
                    return;
                  }
                  setOpenGroup((current) => (current === group.id ? null : group.id));
                }}
                className={`ai096-trigger transition ${
                  active || open
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-slate-700 hover:bg-slate-50 hover:text-slate-950"
                }`}
              >
                {group.label}
                {group.items.length > 1 ? <Chevron open={open} /> : null}
              </button>

              {open && group.items.length > 1 ? (
                <div className="ai096-menu">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id);
                        setOpenGroup(null);
                      }}
                      className={`ai096-item transition ${
                        vistaActiva === item.id
                          ? "bg-emerald-50 font-black text-emerald-700"
                          : "font-semibold text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
