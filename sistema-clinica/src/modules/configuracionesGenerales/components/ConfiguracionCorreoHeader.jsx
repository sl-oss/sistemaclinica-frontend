import { useEffect, useRef, useState } from "react";

const OPCIONES = [
  {
    id: "correo-saliente",
    label: "Correo saliente",
    descripcion: "Cuentas y servidores de envío",
  },
  {
    id: "firma-correo",
    label: "Firma de correo",
    descripcion: "Contenido que se agregará al final de los correos",
  },
  {
    id: "firma-documento",
    label: "Firma de documento",
    descripcion: "Nombre, firma trazada o imagen para documentos",
  },
  {
    id: "correos-semiautomaticos",
    label: "Correos semiautomáticos",
    descripcion: "Plantillas personalizadas por proceso",
  },
];

export default function ConfiguracionCorreoHeader({
  pantallaActiva,
  onCambiarPantalla,
  onVolver,
}) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const cerrar = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        setAbierto(false);
      }
    };

    const cerrarConEscape = (event) => {
      if (event.key === "Escape") setAbierto(false);
    };

    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", cerrarConEscape);

    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", cerrarConEscape);
    };
  }, []);

  const opcionActiva =
    OPCIONES.find((opcion) => opcion.id === pantallaActiva) ||
    OPCIONES[0];

  return (
    <header className="relative z-30 mb-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <div ref={ref} className="relative">
          <button
            type="button"
            onClick={() => setAbierto((valor) => !valor)}
            aria-expanded={abierto}
            aria-haspopup="menu"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-cyan-50 px-4 py-2 text-sm font-semibold text-cyan-700 transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
          >
            <span>{opcionActiva.label}</span>
            <span
              aria-hidden="true"
              className={`text-[11px] transition-transform ${
                abierto ? "rotate-180" : ""
              }`}
            >
              ⌄
            </span>
          </button>

          {abierto && (
            <div
              role="menu"
              className="absolute left-0 top-full z-50 mt-2 min-w-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
            >
              {OPCIONES.map((opcion) => {
                const seleccionada = opcion.id === pantallaActiva;

                return (
                  <button
                    key={opcion.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onCambiarPantalla?.(opcion.id);
                      setAbierto(false);
                    }}
                    className={`flex w-full flex-col items-start rounded-xl px-4 py-3 text-left transition-colors ${
                      seleccionada
                        ? "bg-cyan-50 text-cyan-800"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="text-sm font-semibold">
                      {opcion.label}
                    </span>
                    <span
                      className={`mt-1 text-xs ${
                        seleccionada
                          ? "text-cyan-600"
                          : "text-slate-500"
                      }`}
                    >
                      {opcion.descripcion}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {onVolver && (
          <button
            type="button"
            onClick={onVolver}
            className="ml-auto h-10 px-4 text-sm font-semibold text-slate-600 hover:text-slate-950"
          >
            Volver
          </button>
        )}
      </div>
    </header>
  );
}
