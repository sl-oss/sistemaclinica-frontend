import { useEffect, useMemo, useRef, useState } from "react";
import UserMenu from "./UserMenu";
import atlasLogo from "../assets/atlas/atlas-logo.svg";

const APP_NAMES = {
  dashboard: "Inicio",
  contactos: "Contactos",
  inventario: "Inventario",
  ventas: "Ventas",
  firma_electronica: "Firma electrónica",
  montekido_dashboard: "Montekido",
  caja: "Caja diaria",
  caja_beta: "Caja diaria Beta",
  caja_chica: "Caja chica",
  deudas: "Cuentas por cobrar",
  compras: "Compras",
  bancos: "Bancos",
  contabilidad: "Contabilidad",
  usuarios: "Usuarios",
  reportes: "Reportes",
  configuracion: "Configuración",
  citas: "Citas",
  pacientes: "Pacientes",
  atencion_clinica: "Atención clínica",
};

export default function Header({
  pantallaActiva,
  onCambiarPantalla = () => {},
  empresaActiva,
  empresas = [],
  empresasSeleccionadas = [],
  onCambiarEmpresas = () => {},
  usuario = null,
  rolActivo = "",
  onLogout = () => {},
}) {
  const [openEmpresa, setOpenEmpresa] = useState(false);
  const menuRef = useRef(null);

  const empresasValidas = useMemo(
    () => empresas.filter((empresa) => empresa?.id),
    [empresas]
  );

  const idsSeleccionados = useMemo(
    () => new Set(empresasSeleccionadas.map((empresa) => String(empresa.id))),
    [empresasSeleccionadas]
  );

  const etiquetaEmpresas = useMemo(() => {
    if (empresasSeleccionadas.length === 0) return "Seleccionar empresa";
    if (empresasSeleccionadas.length === 1) {
      return empresasSeleccionadas[0]?.nombre || "Empresa";
    }
    return `${empresasSeleccionadas.length} empresas seleccionadas`;
  }, [empresasSeleccionadas]);

  useEffect(() => {
    const cerrarAlHacerClickFuera = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpenEmpresa(false);
      }
    };

    document.addEventListener("mousedown", cerrarAlHacerClickFuera);
    return () => document.removeEventListener("mousedown", cerrarAlHacerClickFuera);
  }, []);

  const seleccionarEmpresa = (empresa) => {
    const yaSeleccionada = idsSeleccionados.has(String(empresa.id));
    let nuevas;

    if (yaSeleccionada) {
      nuevas = empresasSeleccionadas.filter(
        (item) => String(item.id) !== String(empresa.id)
      );

      // Siempre debe quedar al menos una empresa activa.
      if (nuevas.length === 0) return;
    } else {
      nuevas = [...empresasSeleccionadas, empresa];
    }

    onCambiarEmpresas(nuevas);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-200 bg-[#ECFDF5] shadow-sm">
      <div className="flex min-h-[40px] flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1 sm:h-10 sm:flex-nowrap sm:px-4 lg:px-5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button type="button" onClick={() => onCambiarPantalla("dashboard")}
            aria-label="Atlas · Volver al inicio" title="Volver al inicio"
            className="shrink-0 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700">
            <img src={atlasLogo} alt="Atlas" className="block h-6 w-auto" />
          </button>
          <span aria-hidden="true" className="h-5 w-px shrink-0 bg-emerald-900/20" />
          <span className="truncate text-sm font-semibold text-[#052E2B] sm:text-sm">
            {APP_NAMES[pantallaActiva] || (pantallaActiva?.startsWith("contabilidad_") ? "Contabilidad" : pantallaActiva?.startsWith("montekido_") ? "Montekido" : "Centro de control")}
          </span>
        </div>

        <div className="min-w-0 flex-1" />

        <div ref={menuRef} className="relative order-last w-full sm:order-none sm:w-auto sm:min-w-0">
          <button
            type="button"
            onClick={() => setOpenEmpresa((prev) => !prev)}
            aria-expanded={openEmpresa}
            className="flex h-7 w-full sm:w-auto sm:max-w-[300px] items-center justify-between gap-2 rounded-lg px-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-white/70"
          >
            <span className="min-w-0 truncate">{etiquetaEmpresas}</span>
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-white/55 text-[11px] font-black text-slate-600">
              {openEmpresa ? "−" : "+"}
            </span>
          </button>

          {openEmpresa && (
            <div className="absolute right-0 top-full mt-1 z-50 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-600">
                  Contexto de trabajo
                </p>
                <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-500">
                  Seleccioná una empresa para registrar o varias para consultar información conjunta.
                </p>
              </div>

              <div className="flex gap-2 border-b border-slate-100 p-2">
                <button
                  type="button"
                  onClick={() =>
                    empresaActiva?.id && onCambiarEmpresas([empresaActiva])
                  }
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-black text-slate-600 hover:bg-slate-100"
                >
                  Solo activa
                </button>
                <button
                  type="button"
                  onClick={() => onCambiarEmpresas(empresasValidas)}
                  className="flex-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-black text-emerald-700 hover:bg-emerald-100"
                >
                  Todas
                </button>
              </div>

              <div className="max-h-[330px] overflow-y-auto p-2">
                {empresasValidas.map((empresa) => {
                  const seleccionada = idsSeleccionados.has(String(empresa.id));

                  return (
                    <button
                      key={empresa.id}
                      type="button"
                      onClick={() => seleccionarEmpresa(empresa)}
                      className={`mb-1 flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition last:mb-0 ${
                        seleccionada
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-transparent text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[11px] font-black ${
                          seleccionada
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-slate-300 bg-white text-transparent"
                        }`}
                      >
                        ✓
                      </span>

                      <span className="min-w-0 flex-1 truncate text-sm font-bold">
                        {empresa.nombre || empresa.name || "Empresa sin nombre"}
                      </span>

                      {String(empresa.id) === String(empresaActiva?.id) && (
                        <span className="rounded-full bg-slate-900 px-2 py-1 text-[9px] font-black uppercase tracking-wide text-white">
                          Principal
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {empresasSeleccionadas.length > 1 && (
                <div className="border-t border-amber-100 bg-amber-50 px-4 py-3 text-[11px] font-bold leading-relaxed text-amber-800">
                  Modo multiempresa activo: las consultas se combinan y los nuevos registros exigirán una sola empresa.
                </div>
              )}
            </div>
          )}
        </div>

        <UserMenu usuario={usuario} rolActivo={rolActivo} onLogout={onLogout} />
      </div>
    </header>
  );
}
