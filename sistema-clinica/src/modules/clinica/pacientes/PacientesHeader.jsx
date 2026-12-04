import { useEffect, useRef, useState } from "react";

const MENU_PACIENTES = [
  {
    id: "lista",
    label: "Pacientes",
    description: "Listado y expedientes de pacientes",
  },
  {
    id: "clasificaciones",
    label: "Clasificación de pacientes",
    description: "Categorías y etiquetas para pacientes",
  },
  {
    id: "familias",
    label: "Familias",
    description: "Grupos familiares y responsables",
  },
];

const MENU_CONFIGURACION = [
  {
    id: "configuracion",
    label: "Catálogos",
    description: "Sexo, estado civil, idiomas y más",
  },
];

function Chevron({ open = false }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
      viewBox="0 0 20 20"
      fill="currentColor"
    >
      <path
        fillRule="evenodd"
        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function HeaderMenu({
  label,
  active,
  open,
  onToggle,
  options,
  vistaActiva,
  onChangeView,
}) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`flex h-9 items-center gap-2 rounded-xl px-4 text-sm font-black transition ${
          active
            ? "bg-cyan-50 text-cyan-700"
            : "text-slate-700 hover:bg-slate-50 hover:text-slate-950"
        }`}
      >
        {label}
        <Chevron open={open} />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-40 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
          {options.map((option) => {
            const selected = vistaActiva === option.id;

            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onChangeView(option.id)}
                className={`block w-full rounded-xl px-3 py-3 text-left transition ${
                  selected
                    ? "bg-cyan-50 text-cyan-800"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span className="block text-sm font-black">
                  {option.label}
                </span>
                <span
                  className={`mt-0.5 block text-xs font-semibold ${
                    selected ? "text-cyan-600" : "text-slate-400"
                  }`}
                >
                  {option.description}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function PacientesHeader({
  vistaActiva,
  onChangeView,
}) {
  const [menuAbierto, setMenuAbierto] = useState(null);
  const headerRef = useRef(null);

  const pacientesActivo = ["lista", "clasificaciones","familias"].includes(vistaActiva);
  const configuracionActiva = vistaActiva === "configuracion";

  useEffect(() => {
    const cerrarAlHacerClickAfuera = (event) => {
      if (!headerRef.current?.contains(event.target)) {
        setMenuAbierto(null);
      }
    };

    document.addEventListener("mousedown", cerrarAlHacerClickAfuera);
    return () => {
      document.removeEventListener("mousedown", cerrarAlHacerClickAfuera);
    };
  }, []);

  const cambiarVista = (vista) => {
    onChangeView?.(vista);
    setMenuAbierto(null);
  };

  return (
    <section
      ref={headerRef}
      className="rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-1">
        <HeaderMenu
          label="Pacientes"
          active={pacientesActivo}
          open={menuAbierto === "pacientes"}
          onToggle={() =>
            setMenuAbierto((current) =>
              current === "pacientes" ? null : "pacientes"
            )
          }
          options={MENU_PACIENTES}
          vistaActiva={vistaActiva}
          onChangeView={cambiarVista}
        />

        <HeaderMenu
          label="Configuración"
          active={configuracionActiva}
          open={menuAbierto === "configuracion"}
          onToggle={() =>
            setMenuAbierto((current) =>
              current === "configuracion" ? null : "configuracion"
            )
          }
          options={MENU_CONFIGURACION}
          vistaActiva={vistaActiva}
          onChangeView={cambiarVista}
        />
      </div>
    </section>
  );
}
