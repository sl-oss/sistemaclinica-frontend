import { useEffect, useMemo, useState } from "react";
import MontekidoAgendaPage from "./MontekidoAgendaPage";
import MontekidoPacientesPage from "./MontekidoPacientesPage";
import MontekidoFamiliasPage from "./MontekidoFamiliasPage";
import MontekidoConfiguracionPage from "./MontekidoConfiguracionPage";
import MontekidoTerapeutasPage from "./MontekidoTerapeutasPage";
import MontekidoTerapiasPage from "./MontekidoTerapiasPage";
import MontekidoPagoTerapeutasPage from "./MontekidoPagoTerapeutasPage";
import MontekidoProrrogasSuspensionesPage from "./MontekidoProrrogasSuspensionesPage";
import MontekidoCobrosCxCPage from "./MontekidoCobrosCxCPage";
import MontekidoAsistenciasPage from "./MontekidoAsistenciasPage";
import MontekidoEvaluacionesPage from "./MontekidoEvaluacionesPage";
import ContabilidadMetodosCobroPage from "../contabilidad/ContabilidadMetodosCobroPage";

const MENU = [
  {
    label: "Operación",
    items: [
      { key: "montekido_dashboard", label: "Agenda semanal" },
      { key: "montekido_notificaciones", label: "Notificaciones" },
    ],
  },
  {
    label: "Pacientes",
    items: [
      { key: "montekido_pacientes", label: "Pacientes" },
      { key: "montekido_familias", label: "Familias" },
      { key: "montekido_evaluaciones", label: "Evaluaciones" },
      { key: "montekido_cobros", label: "Cobros" },
      { key: "montekido_asistencias", label: "Asistencias" },
    ],
  },
  {
    label: "Terapias",
    items: [{ key: "montekido_terapias", label: "Terapias" }],
  },
  {
    label: "Terapeutas",
    items: [
      { key: "montekido_terapeutas", label: "Terapeutas" },
      { key: "montekido_comisiones", label: "Pago terapeutas" },
    ],
  },
  {
    label: "Configuración",
    items: [
      { key: "montekido_configuracion", label: "Catálogos / ajustes" },
      { key: "montekido_metodos_cobro", label: "Métodos de pago" },
      { key: "montekido_prorrogas_suspensiones", label: "Prórrogas / suspensiones" },
    ],
  },
];

const MODULO_TO_TAB = {
  agenda: "montekido_dashboard",
  dashboard: "montekido_dashboard",
  operacion: "montekido_dashboard",

  pacientes: "montekido_pacientes",
  paciente: "montekido_pacientes",

  familias: "montekido_familias",
  familia: "montekido_familias",

  evaluaciones: "montekido_evaluaciones",
  evaluacion: "montekido_evaluaciones",
  evaluación: "montekido_evaluaciones",

  cobros: "montekido_cobros",
  cobro: "montekido_cobros",
  cxc: "montekido_cobros",
  cuentas_por_cobrar: "montekido_cobros",

  asistencias: "montekido_asistencias",
  asistencia: "montekido_asistencias",

  terapias: "montekido_terapias",
  terapia: "montekido_terapias",
  servicios: "montekido_terapias",
  servicio: "montekido_terapias",

  terapeutas: "montekido_terapeutas",
  terapeuta: "montekido_terapeutas",

  configuracion: "montekido_configuracion",
  configuración: "montekido_configuracion",
  metodos_pago: "montekido_metodos_cobro",
  metodos_cobro: "montekido_metodos_cobro",
  pagos: "montekido_metodos_cobro",

  prorrogas: "montekido_prorrogas_suspensiones",
  prorroga: "montekido_prorrogas_suspensiones",
  suspensiones: "montekido_prorrogas_suspensiones",
  suspension: "montekido_prorrogas_suspensiones",
  prorrogas_suspensiones: "montekido_prorrogas_suspensiones",

  pago_terapeutas: "montekido_comisiones",
  comisiones: "montekido_comisiones",
};

function normalizarDestino(payload = {}) {
  const pantallaDirecta = payload.pantalla || payload.tab || payload.key;

  if (pantallaDirecta) {
    return {
      tab: pantallaDirecta,
      id: payload.id || null,
      action: payload.action || payload.accion || "view",
    };
  }

  const modulo = String(payload.modulo || payload.module || "").toLowerCase();
  const tab = MODULO_TO_TAB[modulo] || null;

  return {
    tab,
    id: payload.id || null,
    action: payload.action || payload.accion || "view",
  };
}

export default function MontekidoModuleRouter({ pantallaActiva }) {
  const [tabActiva, setTabActiva] = useState(pantallaActiva || "montekido_dashboard");
  const [menuAbierto, setMenuAbierto] = useState(null);
  const [contextoNavegacion, setContextoNavegacion] = useState(null);

  useEffect(() => {
    if (pantallaActiva) setTabActiva(pantallaActiva);
  }, [pantallaActiva]);

  useEffect(() => {
    const handleNavigate = (event) => {
      const destino = normalizarDestino(event.detail || {});

      if (!destino.tab) return;

      setTabActiva(destino.tab);
      setMenuAbierto(null);
      setContextoNavegacion({
        id: destino.id,
        action: destino.action,
        raw: event.detail || {},
        ts: Date.now(),
      });
    };

    window.addEventListener("montekido:navigate", handleNavigate);

    return () => {
      window.removeEventListener("montekido:navigate", handleNavigate);
    };
  }, []);

  const navegar = (modulo, id, action = "view") => {
    const destino = normalizarDestino({ modulo, id, action });

    if (!destino.tab) return;

    setTabActiva(destino.tab);
    setMenuAbierto(null);
    setContextoNavegacion({
      id: destino.id,
      action: destino.action,
      raw: { modulo, id, action },
      ts: Date.now(),
    });
  };

  const renderPantalla = () => {
    switch (tabActiva) {
      case "montekido_dashboard":
        return <MontekidoAgendaPage onNavigate={navegar} contextoNavegacion={contextoNavegacion} />;

      case "montekido_pacientes":
        return <MontekidoPacientesPage contextoNavegacion={contextoNavegacion} />;

      case "montekido_familias":
        return <MontekidoFamiliasPage contextoNavegacion={contextoNavegacion} />;

      case "montekido_configuracion":
        return <MontekidoConfiguracionPage contextoNavegacion={contextoNavegacion} />;

      case "montekido_prorrogas_suspensiones":
        return <MontekidoProrrogasSuspensionesPage contextoNavegacion={contextoNavegacion} />;

      case "montekido_metodos_cobro":
        return <ContabilidadMetodosCobroPage contextoNavegacion={contextoNavegacion} />;

      case "montekido_terapeutas":
        return <MontekidoTerapeutasPage contextoNavegacion={contextoNavegacion} />;

      case "montekido_cobros":
        return <MontekidoCobrosCxCPage onNavigate={navegar} contextoNavegacion={contextoNavegacion} />;

      case "montekido_terapias":
        return <MontekidoTerapiasPage contextoNavegacion={contextoNavegacion} />;

      case "montekido_comisiones":
        return <MontekidoPagoTerapeutasPage contextoNavegacion={contextoNavegacion} />;

      case "montekido_asistencias":
        return <MontekidoAsistenciasPage contextoNavegacion={contextoNavegacion} />;

      case "montekido_evaluaciones":
        return <MontekidoEvaluacionesPage contextoNavegacion={contextoNavegacion} />;

      default: {
        const titulo =
          MENU.flatMap((grupo) => grupo.items).find((item) => item.key === tabActiva)?.label ||
          "Montekido";

        return <PlaceholderPage titulo={titulo} />;
      }
    }
  };

  const activeGroup = useMemo(
    () => MENU.find((grupo) => grupo.items.some((item) => item.key === tabActiva))?.label,
    [tabActiva]
  );

  return (
    <div className="space-y-3">
      <nav className="relative flex h-11 items-center gap-1 border-b border-slate-200 bg-white px-2 shadow-sm">
        {MENU.map((grupo) => {
          const activo = activeGroup === grupo.label;
          const abierto = menuAbierto === grupo.label;

          return (
            <div key={grupo.label} className="relative">
              <button
                type="button"
                onClick={() => setMenuAbierto(abierto ? null : grupo.label)}
                className={`h-9 rounded-md px-3 text-sm font-semibold transition ${
                  activo
                    ? "border border-cyan-500 bg-cyan-50 text-slate-950"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {grupo.label}
              </button>

              {abierto && (
                <div className="absolute left-0 top-10 z-50 w-60 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-xl">
                  {grupo.items.map((item) => {
                    const itemActivo = tabActiva === item.key;

                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setTabActiva(item.key);
                          setMenuAbierto(null);
                          setContextoNavegacion(null);
                        }}
                        className={`block w-full px-4 py-2 text-left text-sm transition ${
                          itemActivo
                            ? "bg-cyan-50 font-black text-cyan-700"
                            : "font-semibold text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {renderPantalla()}
    </div>
  );
}

function PlaceholderPage({ titulo }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-cyan-600">
        Montekido
      </p>

      <h1 className="mt-2 text-2xl font-black">{titulo}</h1>

      <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
        <p className="text-base font-black text-slate-700">
          Pantalla en construcción 🚧
        </p>
      </div>
    </div>
  );
}
