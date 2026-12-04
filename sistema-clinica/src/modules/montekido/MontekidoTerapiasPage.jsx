import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";

const DIAS_SEMANA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

const TIPOS_PLAN = [
  { id: "sesiones", label: "Plan por sesiones" },
  { id: "mensual", label: "Plan mensual" },
  { id: "individual", label: "Sesión individual" },
  { id: "evaluacion", label: "Evaluación" },
];

const FORMAS_PAGO_TERAPEUTA_BASE = [
  { id: "por_sesion_asistida", label: "Pago por sesión asistida" },
  { id: "sueldo_fijo_mensual", label: "Sueldo fijo mensual" },
  { id: "por_dia_trabajado", label: "Pago por día trabajado" },
  { id: "por_hora", label: "Pago por hora" },
  { id: "por_grupo_mensual", label: "Pago por grupo mensual" },
  { id: "no_aplica", label: "No aplica" },
];

function formaPagoTerapeutaLabel(tipo) {
  return FORMAS_PAGO_TERAPEUTA_BASE.find((item) => item.id === tipo)?.label || tipo || "-";
}

function slugCatalogo(texto) {
  return String(texto || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function catalogosToOptions(catalogos, tipo, fallback) {
  const items = catalogos
    .filter((item) => item.tipo === tipo && item.activo !== false)
    .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))
    .map((item) => ({
      id: item.codigo || slugCatalogo(item.nombre),
      value: item.codigo || slugCatalogo(item.nombre),
      key: item.id || `${tipo}_${item.codigo || slugCatalogo(item.nombre)}_${item.nombre}`,
      label: item.nombre,
      metadata: item.metadata || {},
    }));

  return items.length ? items : fallback.map((item) => ({ ...item, value: item.id, key: item.id }));
}

function labelFromOptions(value, options, fallbackFn) {
  return options.find((item) => (item.value || item.id) === value || item.id === value)?.label || fallbackFn?.(value) || value || "-";
}

function normalizarTipoPagoTerapeuta(value) {
  const raw = String(value || "").trim();
  return raw || "no_aplica";
}

function splitDuracion(totalMinutos) {
  const total = Number(totalMinutos || 0);
  return {
    horas: Math.floor(total / 60),
    minutos: total % 60,
  };
}

function joinDuracion(horas, minutos) {
  const h = Number(horas || 0);
  const m = Number(minutos || 0);
  return h * 60 + m;
}

const EMPTY_TERAPIA = {
  nombre: "",
  duracion_minutos: 60,
  requiere_evaluacion: false,
  precio_evaluacion: "",
  descripcion: "",
  activo: true,
};

const EMPTY_PLAN = {
  nombre: "",
  tipo_plan: "sesiones",
  cantidad_sesiones: "",
  frecuencia_dias_semana: "",
  renovable: true,
  acumulable: false,
  vence_por_sesiones: false,
  vence_por_fecha: false,
  cobrar_al_inicio: true,
  cobrar_por_sesion: false,
  cobrar_evaluacion_aparte: false,
  ausencia_justificada_consume: false,
  ausencia_injustificada_consume: true,
  permite_reposicion: false,
  reposicion_requiere_autorizacion: true,
  generar_cxc_automatico: true,
  generar_factura_automatica: false,
  dias_sugeridos: [],
  descripcion: "",
  activo: true,
};

const EMPTY_PRECIO = {
  terapia_id: "",
  plan_base_id: "",
  precio: "",
  precio_evaluacion: "",


  observaciones: "",
  activo: true,
};

function getEmpresaId() {
  const empresa = JSON.parse(localStorage.getItem("empresa") || "null");
  return empresa?.id || null;
}

function normalizarArray(valor) {
  if (Array.isArray(valor)) return valor.filter(Boolean);
  if (valor === null || valor === undefined || valor === "") return [];

  if (typeof valor === "string") {
    const limpio = valor.trim();
    if (!limpio) return [];

    try {
      const parsed = JSON.parse(limpio);
      if (Array.isArray(parsed)) return parsed.filter(Boolean);
    } catch {
      // no era JSON
    }

    if (limpio.startsWith("{") && limpio.endsWith("}")) {
      return limpio
        .slice(1, -1)
        .split(",")
        .map((item) => item.replace(/^"|"$/g, "").trim())
        .filter(Boolean);
    }

    return limpio.split(",").map((item) => item.trim()).filter(Boolean);
  }

  return [];
}

function money(value) {
  return Number(value || 0).toLocaleString("es-SV", {
    style: "currency",
    currency: "USD",
  });
}

function toMoneyNumber(value) {
  if (value === "" || value === null || value === undefined) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function toNumberOrNull(value) {
  if (value === "" || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function tipoPlanLabel(tipo) {
  return TIPOS_PLAN.find((item) => item.id === tipo)?.label || tipo || "-";
}

function resumenPlan(plan) {
  if (plan.tipo_plan === "sesiones") {
    return `${plan.cantidad_sesiones || 0} sesiones${plan.acumulable ? " acumulables" : ""}`;
  }

  if (plan.tipo_plan === "mensual") {
    return `${plan.frecuencia_dias_semana || 0} días/semana · mensual`;
  }

  if (plan.tipo_plan === "individual") return "Se cobra por sesión";
  if (plan.tipo_plan === "evaluacion") return "Evaluación inicial";
  return "-";
}

export default function MontekidoTerapiasPage() {
  const empresaId = getEmpresaId();

  const [tab, setTab] = useState("terapias");
  const [vista, setVista] = useState("lista");
  const [busqueda, setBusqueda] = useState("");
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [dropTerapia, setDropTerapia] = useState(false);
  const [dropTipoPlan, setDropTipoPlan] = useState(false);
  const [dropEvaluacion, setDropEvaluacion] = useState(false);
  const [dropDuracion, setDropDuracion] = useState(false);
  const [dropPagoTerapeuta, setDropPagoTerapeuta] = useState(false);
  const [filtroTerapiaId, setFiltroTerapiaId] = useState("todos");
  const [filtroTipoPlan, setFiltroTipoPlan] = useState("todos");
  const [filtroEvaluacion, setFiltroEvaluacion] = useState("todos");
  const [filtroDuracion, setFiltroDuracion] = useState("todos");
  const [filtroPagoTerapeuta, setFiltroPagoTerapeuta] = useState("todos");
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState("");

  const [terapias, setTerapias] = useState([]);
  const [planes, setPlanes] = useState([]);
  const [precios, setPrecios] = useState([]);
  const [catalogos, setCatalogos] = useState([]);

  const [terapiaEditando, setTerapiaEditando] = useState(null);
  const [planEditando, setPlanEditando] = useState(null);
  const [precioEditando, setPrecioEditando] = useState(null);

  const cargarDatos = async () => {
    if (!empresaId) return;

    setCargando(true);
    setMensaje("");

    const [terapiasRes, planesRes, preciosRes, catalogosRes] = await Promise.all([
      supabase
        .schema("erp_montekido")
        .from("terapias")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("planes_base")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("terapia_plan_precios")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("created_at", { ascending: false }),

      supabase
        .schema("erp_montekido")
        .from("catalogos")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .in("tipo", ["tipo_plan", "forma_pago_terapeuta"])
        .order("orden", { ascending: true }),
    ]);

    if (terapiasRes.error) {
      console.error(terapiasRes.error);
      setMensaje(terapiasRes.error.message || "No se pudieron cargar las terapias.");
      setTerapias([]);
    } else {
      setTerapias(terapiasRes.data || []);
    }

    if (planesRes.error) {
      console.error(planesRes.error);
      setPlanes([]);
    } else {
      setPlanes(planesRes.data || []);
    }

    if (preciosRes.error) {
      console.error(preciosRes.error);
      setPrecios([]);
    } else {
      setPrecios(preciosRes.data || []);
    }

    if (catalogosRes.error) {
      console.error(catalogosRes.error);
      setCatalogos([]);
    } else {
      setCatalogos(catalogosRes.data || []);
    }

    setCargando(false);
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const tipoPlanOptions = catalogosToOptions(catalogos, "tipo_plan", TIPOS_PLAN);
  const tipoPagoTerapeutaOptions = catalogosToOptions(
    catalogos,
    "forma_pago_terapeuta",
    FORMAS_PAGO_TERAPEUTA_BASE
  );

  const opcionesDuracion = useMemo(() => {
    const valores = Array.from(
      new Set(
        terapias
          .map((item) => Number(item.duracion_minutos || 0))
          .filter((value) => Number.isFinite(value) && value > 0)
      )
    ).sort((a, b) => a - b);

    return valores;
  }, [terapias]);

  const terapiaSeleccionada = terapias.find((item) => item.id === filtroTerapiaId);
  const tipoPlanSeleccionado = tipoPlanOptions.find(
    (item) => (item.value || item.id) === filtroTipoPlan || item.id === filtroTipoPlan
  );
  const pagoTerapeutaSeleccionado = tipoPagoTerapeutaOptions.find(
    (item) => (item.value || item.id) === filtroPagoTerapeuta || item.id === filtroPagoTerapeuta
  );

  const limpiarFiltros = () => {
    setBusqueda("");
    setFiltroTerapiaId("todos");
    setFiltroTipoPlan("todos");
    setFiltroEvaluacion("todos");
    setFiltroDuracion("todos");
    setFiltroPagoTerapeuta("todos");
  };

  const filtrosActivos = [
    busqueda.trim(),
    filtroTerapiaId !== "todos",
    filtroTipoPlan !== "todos",
    filtroEvaluacion !== "todos",
    filtroDuracion !== "todos",
    filtroPagoTerapeuta !== "todos",
  ].filter(Boolean).length;

  const terapiasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (tab !== "terapias") return terapias;

    return terapias.filter((item) => {
      const preciosDeTerapia = precios.filter((precio) => precio.terapia_id === item.id);
      const coincideBusqueda =
        !q ||
        [item.nombre, item.descripcion, item.duracion_minutos]
          .join(" ")
          .toLowerCase()
          .includes(q);

      const coincideTerapia = filtroTerapiaId === "todos" || item.id === filtroTerapiaId;

      const coincideTipoPlan =
        filtroTipoPlan === "todos" ||
        preciosDeTerapia.some((precio) => {
          const plan = planes.find((p) => p.id === precio.plan_base_id);
          const codigo = precio.tipo_plan_codigo || plan?.tipo_plan || "";
          return codigo === filtroTipoPlan;
        });

      const coincideEvaluacion =
        filtroEvaluacion === "todos" ||
        (filtroEvaluacion === "requiere" ? !!item.requiere_evaluacion : !item.requiere_evaluacion);

      const coincideDuracion =
        filtroDuracion === "todos" || Number(item.duracion_minutos || 0) === Number(filtroDuracion);

      return coincideBusqueda && coincideTerapia && coincideTipoPlan && coincideEvaluacion && coincideDuracion;
    });
  }, [busqueda, tab, terapias, precios, planes, filtroTerapiaId, filtroTipoPlan, filtroEvaluacion, filtroDuracion]);

  const planesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q || tab !== "planes") return planes;

    return planes.filter((item) =>
      [item.nombre, tipoPlanLabel(item.tipo_plan), item.descripcion, resumenPlan(item)]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [busqueda, tab, planes]);

  const preciosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (tab !== "precios") return precios;

    return precios.filter((item) => {
      const terapia = terapias.find((t) => t.id === item.terapia_id);
      const plan = planes.find((p) => p.id === item.plan_base_id);
      const tipoPlanCodigo = item.tipo_plan_codigo || plan?.tipo_plan || "";
      const textoBusqueda = [
        terapia?.nombre,
        plan?.nombre,
        tipoPlanLabel(tipoPlanCodigo),
        item.precio,
        item.precio_evaluacion,
        item.observaciones,
        formaPagoTerapeutaLabel(item.tipo_pago_terapeuta || "no_aplica"),
      ]
        .join(" ")
        .toLowerCase();

      const coincideBusqueda = !q || textoBusqueda.includes(q);
      const coincideTerapia = filtroTerapiaId === "todos" || item.terapia_id === filtroTerapiaId;
      const coincideTipoPlan = filtroTipoPlan === "todos" || tipoPlanCodigo === filtroTipoPlan;
      const coincideEvaluacion =
        filtroEvaluacion === "todos" ||
        (filtroEvaluacion === "requiere"
          ? Number(item.precio_evaluacion || 0) > 0 || !!terapia?.requiere_evaluacion
          : Number(item.precio_evaluacion || 0) <= 0 && !terapia?.requiere_evaluacion);
      const coincideDuracion =
        filtroDuracion === "todos" || Number(terapia?.duracion_minutos || 0) === Number(filtroDuracion);
      const coincidePago =
        filtroPagoTerapeuta === "todos" || (item.tipo_pago_terapeuta || "no_aplica") === filtroPagoTerapeuta;

      return (
        coincideBusqueda &&
        coincideTerapia &&
        coincideTipoPlan &&
        coincideEvaluacion &&
        coincideDuracion &&
        coincidePago
      );
    });
  }, [
    busqueda,
    tab,
    precios,
    terapias,
    planes,
    filtroTerapiaId,
    filtroTipoPlan,
    filtroEvaluacion,
    filtroDuracion,
    filtroPagoTerapeuta,
  ]);

  const preciosPorTerapia = (terapiaId) =>
    precios.filter((item) => item.terapia_id === terapiaId && item.activo !== false);

  const preciosPorPlan = (planId) =>
    precios.filter((item) => item.plan_base_id === planId && item.activo !== false);

  const eliminarRegistro = async ({ tabla, id, label }) => {
    const ok = window.confirm(
      `¿Desactivar "${label}"?\n\nNo se borrará definitivamente porque puede estar usado en pacientes, agenda o precios.`
    );
    if (!ok) return;

    setMensaje("");

    // IMPORTANTE:
    // Terapias no debe borrarse físicamente si ya fue usada en paciente_terapias,
    // sesiones, precios, agenda, etc. Por eso hacemos borrado lógico con activo=false.
    const { data, error } = await supabase
      .schema("erp_montekido")
      .from(tabla)
      .update({ activo: false })
      .eq("id", id)
      .eq("empresa_id", empresaId)
      .select("id");

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo desactivar el registro.");
      return;
    }

    if (!data?.length) {
      setMensaje("No se desactivó ningún registro. Revisá permisos/RLS o si el registro pertenece a otra empresa.");
      return;
    }

    if (tabla === "terapias") {
      setTerapias((prev) => prev.filter((item) => item.id !== id));
      setPrecios((prev) => prev.filter((item) => item.terapia_id !== id));
    } else if (tabla === "terapia_plan_precios") {
      setPrecios((prev) => prev.filter((item) => item.id !== id));
    } else if (tabla === "planes_base") {
      setPlanes((prev) => prev.filter((item) => item.id !== id));
    }

    // Si se desactiva una terapia, también ocultamos sus precios activos,
    // pero dejamos historial intacto para pacientes y agenda.
    if (tabla === "terapias") {
      const { error: preciosError } = await supabase
        .schema("erp_montekido")
        .from("terapia_plan_precios")
        .update({ activo: false })
        .eq("terapia_id", id)
        .eq("empresa_id", empresaId);

      if (preciosError) {
        console.error(preciosError);
        setMensaje("La terapia se desactivó, pero no se pudieron desactivar algunos precios asociados.");
      }
    }

    await cargarDatos();
  };

  const abrirNuevo = () => {
    if (tab === "terapias") {
      setTerapiaEditando(null);
      setVista("terapia_form");
      return;
    }

    setPrecioEditando(null);
    setVista("precio_form");
  };

  if (vista === "terapia_form") {
    return (
      <TerapiaForm
        empresaId={empresaId}
        terapia={terapiaEditando}
        onVolver={() => {
          setVista("lista");
          setTerapiaEditando(null);
        }}
        onGuardado={() => {
          setVista("lista");
          setTerapiaEditando(null);
          cargarDatos();
        }}
      />
    );
  }

  if (vista === "precio_form") {
    return (
      <PrecioForm
        empresaId={empresaId}
        precio={precioEditando}
        terapias={terapias}
        planes={planes}
        tipoPlanOptions={tipoPlanOptions}
        tipoPagoTerapeutaOptions={tipoPagoTerapeutaOptions}
        onVolver={() => {
          setVista("lista");
          setPrecioEditando(null);
        }}
        onGuardado={() => {
          setVista("lista");
          setPrecioEditando(null);
          setTab("precios");
          cargarDatos();
        }}
      />
    );
  }

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="shrink-0">
            <p className="text-[9px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Montekido
            </p>
            <h1 className="text-xl font-black text-slate-950">Terapias y precios</h1>
          </div>

          <div className="relative flex min-w-0 w-[520px] items-center border-b-2 border-slate-200 transition-colors focus-within:border-cyan-500">
          <div className="relative w-full">
            <div className="flex flex-1 flex-wrap items-center gap-1 px-1 py-1">

              <div className="flex flex-1 flex-wrap items-center gap-1">
                {filtroTerapiaId !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                    Terapia: {terapiaSeleccionada?.nombre || "Seleccionada"}
                    <button type="button" onClick={() => setFiltroTerapiaId("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                  </span>
                )}

                {filtroTipoPlan !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                    Tipo: {tipoPlanSeleccionado?.label || tipoPlanLabel(filtroTipoPlan)}
                    <button type="button" onClick={() => setFiltroTipoPlan("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                  </span>
                )}

                {filtroEvaluacion !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                    Evaluación: {filtroEvaluacion === "requiere" ? "Requiere" : "No requiere"}
                    <button type="button" onClick={() => setFiltroEvaluacion("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                  </span>
                )}

                {filtroDuracion !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                    Duración: {filtroDuracion} min
                    <button type="button" onClick={() => setFiltroDuracion("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                  </span>
                )}

                {filtroPagoTerapeuta !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                    Pago: {pagoTerapeutaSeleccionado?.label || formaPagoTerapeutaLabel(filtroPagoTerapeuta)}
                    <button type="button" onClick={() => setFiltroPagoTerapeuta("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                  </span>
                )}

                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  onFocus={() => setDropdownAbierto(true)}
                  placeholder={tab === "terapias" ? "Buscar terapia, duración o notas..." : "Buscar terapia, tipo de plan, precio o forma de pago..."}
                  className="min-w-[180px] flex-1 bg-transparent py-0.5 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
                />
              </div>

              <button
                type="button"
                onClick={() => setDropdownAbierto((v) => !v)}
                className="flex h-full items-center px-2 text-slate-400 hover:text-slate-600"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>

              {dropdownAbierto && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setDropdownAbierto(false)} />
                  <div className="absolute left-0 top-full z-20 mt-1 min-w-[620px] rounded-xl border border-slate-200 bg-white shadow-xl">
                    <div className="grid grid-cols-3 divide-x divide-slate-100">
                      <div className="p-4">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Vista</p>
                        </div>

                        {[
                          { label: "Terapias", value: "terapias" },
                          { label: "Precios por terapia", value: "precios" },
                        ].map((opcion) => (
                          <button
                            key={opcion.value}
                            type="button"
                            onClick={() => setTab(opcion.value)}
                            className={`mb-1 flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[11px] font-black ${
                              tab === opcion.value ? "bg-cyan-50 text-cyan-700" : "text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {opcion.label}
                            {tab === opcion.value && <span>✓</span>}
                          </button>
                        ))}
                      </div>

                      <div className="p-4">
                        <p className="mb-2 text-[11px] font-black uppercase tracking-widest text-slate-500">{tab === "terapias" ? "Clasificación" : "Precio / plan"}</p>

                        <div className="space-y-2">
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setDropTerapia((v) => !v)}
                              className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-black text-slate-700 hover:border-cyan-300"
                            >
                              <span className="truncate">Terapia: {filtroTerapiaId === "todos" ? "Todas" : terapiaSeleccionada?.nombre || "Seleccionada"}</span>
                              <span className="text-slate-400">⌄</span>
                            </button>
                            {dropTerapia && (
                              <div className="absolute left-0 top-full z-30 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                <button type="button" onClick={() => { setFiltroTerapiaId("todos"); setDropTerapia(false); }} className="w-full rounded-lg px-3 py-2 text-left text-[11px] font-black text-slate-600 hover:bg-slate-50">Todas</button>
                                {terapias.map((item) => (
                                  <button key={item.id} type="button" onClick={() => { setFiltroTerapiaId(item.id); setDropTerapia(false); }} className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${filtroTerapiaId === item.id ? "bg-cyan-50 text-cyan-700" : "text-slate-600 hover:bg-slate-50"}`}>{item.nombre}</button>
                                ))}
                              </div>
                            )}
                          </div>

                          {tab === "precios" && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setDropTipoPlan((v) => !v)}
                              className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-black text-slate-700 hover:border-cyan-300"
                            >
                              <span className="truncate">Tipo de plan: {filtroTipoPlan === "todos" ? "Todos" : tipoPlanSeleccionado?.label || tipoPlanLabel(filtroTipoPlan)}</span>
                              <span className="text-slate-400">⌄</span>
                            </button>
                            {dropTipoPlan && (
                              <div className="absolute left-0 top-full z-30 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                <button type="button" onClick={() => { setFiltroTipoPlan("todos"); setDropTipoPlan(false); }} className="w-full rounded-lg px-3 py-2 text-left text-[11px] font-black text-slate-600 hover:bg-slate-50">Todos</button>
                                {tipoPlanOptions.map((item) => {
                                  const value = item.value || item.id;
                                  return (
                                    <button key={value} type="button" onClick={() => { setFiltroTipoPlan(value); setDropTipoPlan(false); }} className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${filtroTipoPlan === value ? "bg-cyan-50 text-cyan-700" : "text-slate-600 hover:bg-slate-50"}`}>{item.label}</button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          )}

                          {tab === "terapias" && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setDropEvaluacion((v) => !v)}
                              className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-black text-slate-700 hover:border-cyan-300"
                            >
                              <span>Evaluación: {filtroEvaluacion === "todos" ? "Todas" : filtroEvaluacion === "requiere" ? "Requiere" : "No requiere"}</span>
                              <span className="text-slate-400">⌄</span>
                            </button>
                            {dropEvaluacion && (
                              <div className="absolute left-0 top-full z-30 mt-1 w-full rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                {[
                                  { label: "Todas", value: "todos" },
                                  { label: "Requiere", value: "requiere" },
                                  { label: "No requiere", value: "no_requiere" },
                                ].map((item) => (
                                  <button key={item.value} type="button" onClick={() => { setFiltroEvaluacion(item.value); setDropEvaluacion(false); }} className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${filtroEvaluacion === item.value ? "bg-cyan-50 text-cyan-700" : "text-slate-600 hover:bg-slate-50"}`}>{item.label}</button>
                                ))}
                              </div>
                            )}
                          </div>
                          )}
                        </div>
                      </div>

                      <div className="p-4">
                        <p className="mb-2 text-[11px] font-black uppercase tracking-widest text-slate-500">{tab === "terapias" ? "Operación" : "Cobro"}</p>

                        <div className="space-y-2">
                          {tab === "terapias" && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setDropDuracion((v) => !v)}
                              className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-black text-slate-700 hover:border-cyan-300"
                            >
                              <span>Duración: {filtroDuracion === "todos" ? "Todas" : `${filtroDuracion} min`}</span>
                              <span className="text-slate-400">⌄</span>
                            </button>
                            {dropDuracion && (
                              <div className="absolute left-0 top-full z-30 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                <button type="button" onClick={() => { setFiltroDuracion("todos"); setDropDuracion(false); }} className="w-full rounded-lg px-3 py-2 text-left text-[11px] font-black text-slate-600 hover:bg-slate-50">Todas</button>
                                {opcionesDuracion.map((value) => (
                                  <button key={value} type="button" onClick={() => { setFiltroDuracion(String(value)); setDropDuracion(false); }} className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${String(filtroDuracion) === String(value) ? "bg-cyan-50 text-cyan-700" : "text-slate-600 hover:bg-slate-50"}`}>{value} min</button>
                                ))}
                              </div>
                            )}
                          </div>

                          )}

                          {tab === "precios" && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setDropPagoTerapeuta((v) => !v)}
                              className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-black text-slate-700 hover:border-cyan-300"
                            >
                              <span className="truncate">Pago terapeuta: {filtroPagoTerapeuta === "todos" ? "Todos" : pagoTerapeutaSeleccionado?.label || formaPagoTerapeutaLabel(filtroPagoTerapeuta)}</span>
                              <span className="text-slate-400">⌄</span>
                            </button>
                            {dropPagoTerapeuta && (
                              <div className="absolute left-0 top-full z-30 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                <button type="button" onClick={() => { setFiltroPagoTerapeuta("todos"); setDropPagoTerapeuta(false); }} className="w-full rounded-lg px-3 py-2 text-left text-[11px] font-black text-slate-600 hover:bg-slate-50">Todos</button>
                                {tipoPagoTerapeutaOptions.map((item) => {
                                  const value = item.value || item.id;
                                  return (
                                    <button key={value} type="button" onClick={() => { setFiltroPagoTerapeuta(value); setDropPagoTerapeuta(false); }} className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${filtroPagoTerapeuta === value ? "bg-cyan-50 text-cyan-700" : "text-slate-600 hover:bg-slate-50"}`}>{item.label}</button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-3">
            <span className="text-sm font-black text-slate-700">
              {tab === "terapias" ? terapiasFiltradas.length : preciosFiltrados.length} registros
            </span>

            <button
              type="button"
              onClick={abrirNuevo}
              className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white shadow-sm hover:bg-slate-800"
            >
              {tab === "terapias" && "+ Nueva terapia"}
              {tab === "precios" && "+ Asignar precio"}
            </button>
          </div>
        </div>

        <div className="mt-3 flex gap-5 overflow-x-auto border-b border-slate-200">
          {[
            ["terapias", "Terapias"],
            ["precios", "Precios por terapia"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setMensaje("");
              }}
              className={`relative h-10 whitespace-nowrap text-sm font-black ${
                tab === key ? "text-slate-950" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {label}
              {tab === key && (
                <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-full bg-cyan-500" />
              )}
            </button>
          ))}
        </div>
      </section>

      {mensaje && <MensajeError className="mt-3">{mensaje}</MensajeError>}

      {tab === "terapias" && (
        <TerapiasTable
          cargando={cargando}
          terapias={terapiasFiltradas}
          preciosPorTerapia={preciosPorTerapia}
          planes={planes}
          onEditar={(terapia) => {
            setTerapiaEditando(terapia);
            setVista("terapia_form");
          }}
          onPrecio={(terapia) => {
            setPrecioEditando({ terapia_id: terapia.id });
            setVista("precio_form");
          }}
          onDesactivar={(terapia) =>
            eliminarRegistro({
              tabla: "terapias",
              id: terapia.id,
              label: terapia.nombre,
            })
          }
        />
      )}

      {tab === "precios" && (
        <PreciosTable
          cargando={cargando}
          precios={preciosFiltrados}
          terapias={terapias}
          planes={planes}
          tipoPlanOptions={tipoPlanOptions}
          onEditar={(precio) => {
            setPrecioEditando(precio);
            setVista("precio_form");
          }}
          onDesactivar={(precio) => {
            const terapia = terapias.find((item) => item.id === precio.terapia_id);
            const plan = planes.find((item) => item.id === precio.plan_base_id);
            const tipoPlan = tipoPlanOptions.find((item) => (item.value || item.id) === precio.tipo_plan_codigo || item.id === precio.tipo_plan_codigo);

            eliminarRegistro({
              tabla: "terapia_plan_precios",
              id: precio.id,
              label: `${terapia?.nombre || "Terapia"} - ${tipoPlan?.label || plan?.nombre || "Tipo de plan"}`,
            });
          }}
        />
      )}
    </div>
  );
}

function TerapiasTable({ cargando, terapias, preciosPorTerapia, planes, onEditar, onPrecio, onDesactivar }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {cargando ? (
        <Loading text="Cargando terapias..." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-sm">
            <thead>
              <tr className="bg-slate-950 text-white">
                <th className="px-4 py-3 text-left text-xs font-black">Terapia</th>
                <th className="px-4 py-3 text-left text-xs font-black">Evaluación</th>
                <th className="px-4 py-3 text-left text-xs font-black">Planes asignados</th>
                <th className="px-4 py-3 text-left text-xs font-black">Notas</th>
                <th className="px-4 py-3 text-right text-xs font-black">Acción</th>
              </tr>
            </thead>

            <tbody>
              {terapias.map((terapia) => {
                const precios = preciosPorTerapia(terapia.id);

                return (
                  <tr key={terapia.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-black text-slate-900">{terapia.nombre}</p>
                      <p className="text-xs font-bold text-slate-500">
                        {terapia.duracion_minutos || 60} min · {terapia.activo ? "Activa" : "Inactiva"}
                      </p>
                    </td>

                    <td className="px-4 py-3">
                      {terapia.requiere_evaluacion ? (
                        <>
                          <p className="font-black text-slate-800">Sí</p>
                          <p className="text-xs font-semibold text-slate-500">
                            {money(terapia.precio_evaluacion)}
                          </p>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-slate-400">No requiere</span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {precios.length ? (
                        <div className="flex flex-wrap gap-1">
                          {precios.slice(0, 4).map((precio) => {
                            const plan = planes.find((item) => item.id === precio.plan_base_id);
                            return (
                              <span
                                key={precio.id}
                                className="rounded-full bg-cyan-50 px-2 py-1 text-[11px] font-black text-cyan-700"
                              >
                                {plan?.nombre || "Plan"} · {money(precio.precio)}
                              </span>
                            );
                          })}
                          {precios.length > 4 && (
                            <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-black text-slate-600">
                              +{precios.length - 4}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs font-bold text-slate-400">Sin precios</span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <p className="max-w-md truncate text-xs font-semibold text-slate-500">
                        {terapia.descripcion || "-"}
                      </p>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <MiniButton onClick={() => onPrecio(terapia)}>+ Precio</MiniButton>
                        <MiniButton dark onClick={() => onEditar(terapia)}>Editar</MiniButton>
                        <MiniButton danger onClick={() => onDesactivar(terapia)}>Desactivar</MiniButton>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {terapias.length === 0 && <EmptyRow colSpan={5} text="No hay terapias registradas." />}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PlanesTable({ cargando, planes, preciosPorPlan, onEditar, onPrecio, onDesactivar }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {cargando ? (
        <Loading text="Cargando planes..." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1180px] border-collapse text-sm">
            <thead>
              <tr className="bg-slate-950 text-white">
                <th className="px-4 py-3 text-left text-xs font-black">Tipo de plan</th>
                <th className="px-4 py-3 text-left text-xs font-black">Tipo</th>
                <th className="px-4 py-3 text-left text-xs font-black">Reglas clave</th>
                <th className="px-4 py-3 text-left text-xs font-black">Ausencias</th>
                <th className="px-4 py-3 text-left text-xs font-black">Asignaciones</th>
                <th className="px-4 py-3 text-right text-xs font-black">Acción</th>
              </tr>
            </thead>

            <tbody>
              {planes.map((plan) => {
                const asignaciones = preciosPorPlan(plan.id);

                return (
                  <tr key={plan.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-black text-slate-900">{plan.nombre}</p>
                      <p className="text-xs font-bold text-slate-500">{resumenPlan(plan)}</p>
                    </td>

                    <td className="px-4 py-3 font-bold text-slate-700">
                      {tipoPlanLabel(plan.tipo_plan)}
                    </td>

                    <td className="px-4 py-3">
                      <Pill active={plan.renovable} text="Renovable" />
                      <Pill active={plan.acumulable} text="Acumulable" />
                      <Pill active={plan.cobrar_al_inicio} text="Cobro inicio" />
                      <Pill active={plan.cobrar_por_sesion} text="Cobro sesión" />
                    </td>

                    <td className="px-4 py-3">
                      <p className="text-xs font-bold text-slate-700">
                        Justificada: {plan.ausencia_justificada_consume ? "consume" : "no consume"}
                      </p>
                      <p className="text-xs font-bold text-slate-700">
                        Injustificada: {plan.ausencia_injustificada_consume ? "consume" : "no consume"}
                      </p>
                      <p className="text-xs font-bold text-slate-500">
                        {plan.permite_reposicion ? "Permite reposición" : "Sin reposición"}
                      </p>
                    </td>

                    <td className="px-4 py-3">
                      <span className="rounded-full bg-cyan-50 px-2 py-1 text-[11px] font-black text-cyan-700">
                        {asignaciones.length} terapia(s)
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <MiniButton onClick={() => onPrecio(plan)}>+ Precio</MiniButton>
                        <MiniButton dark onClick={() => onEditar(plan)}>Editar</MiniButton>
                        <MiniButton danger onClick={() => onDesactivar(plan)}>Desactivar</MiniButton>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {planes.length === 0 && <EmptyRow colSpan={6} text="No hay planes base registrados." />}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PreciosTable({ cargando, precios, terapias, planes, tipoPlanOptions = TIPOS_PLAN, onEditar, onDesactivar }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {cargando ? (
        <Loading text="Cargando precios..." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-sm">
            <thead>
              <tr className="bg-slate-950 text-white">
                <th className="px-4 py-3 text-left text-xs font-black">Terapia</th>
                <th className="px-4 py-3 text-left text-xs font-black">Tipo de plan</th>
                <th className="px-4 py-3 text-left text-xs font-black">Precio</th>
                <th className="px-4 py-3 text-left text-xs font-black">Estado</th>
                <th className="px-4 py-3 text-right text-xs font-black">Acción</th>
              </tr>
            </thead>

            <tbody>
              {precios.map((precio) => {
                const terapia = terapias.find((item) => item.id === precio.terapia_id);
                const plan = planes.find((item) => item.id === precio.plan_base_id);
                const tipoPlanCodigo = precio.tipo_plan_codigo || plan?.tipo_plan || "";
                const tipoPlan = tipoPlanOptions.find((item) => (item.value || item.id) === tipoPlanCodigo || item.id === tipoPlanCodigo);

                return (
                  <tr key={precio.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-black text-slate-900">
                      {terapia?.nombre || "-"}
                    </td>

                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-700">{tipoPlan?.label || plan?.nombre || "-"}</p>
                      <p className="text-xs font-semibold text-slate-500">
                        {tipoPlanCodigo || ""}
                      </p>
                    </td>

                    <td className="px-4 py-3 font-black text-slate-900">
                      {money(precio.precio)}
                    </td>
<td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-1 text-[11px] font-black ${
                        precio.activo ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}>
                        {precio.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <MiniButton dark onClick={() => onEditar(precio)}>Editar</MiniButton>
                        <MiniButton danger onClick={() => onDesactivar(precio)}>Desactivar</MiniButton>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {precios.length === 0 && <EmptyRow colSpan={5} text="No hay precios por terapia configurados." />}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function TerapiaForm({ empresaId, terapia, onVolver, onGuardado }) {
  const duracionInicial = splitDuracion(terapia?.duracion_minutos ?? 60);
  const [form, setForm] = useState(() => ({
    ...EMPTY_TERAPIA,
    ...(terapia || {}),
    precio_evaluacion: terapia?.precio_evaluacion ?? "",
    duracion_horas: duracionInicial.horas,
    duracion_minutos_extra: duracionInicial.minutos,
  }));
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const setCampo = (campo, valor) => setForm((prev) => ({ ...prev, [campo]: valor }));

  const buscarPlanBasePorTipo = (codigoTipoPlan) => {
    if (!codigoTipoPlan) return null;

    return (
      planes.find((item) => item.tipo_plan === codigoTipoPlan) ||
      planes.find((item) => item.codigo === codigoTipoPlan) ||
      planes.find((item) => slugCatalogo(item.nombre) === codigoTipoPlan) ||
      null
    );
  };

  const asegurarPlanBase = async () => {
    if (form.plan_base_id) return form.plan_base_id;

    const codigoTipoPlan = form.tipo_plan_codigo;
    if (!codigoTipoPlan) return null;

    const existente = buscarPlanBasePorTipo(codigoTipoPlan);
    if (existente?.id) return existente.id;

    const opcion = tipoPlanOptions.find((item) => (item.value || item.id) === codigoTipoPlan || item.id === codigoTipoPlan);
    const metadata = opcion?.metadata || {};

    const payload = {
      empresa_id: empresaId,
      nombre: opcion?.label || codigoTipoPlan,
      // planes_base todavía tiene CHECK fijo. El tipo flexible real vive en Configuración/catalogos.
      tipo_plan:
        metadata.modelo_limite === "sesiones"
          ? "sesiones"
          : metadata.modelo_limite === "dias" || metadata.modelo_limite === "calendario"
            ? "mensual"
            : codigoTipoPlan === "evaluacion"
              ? "evaluacion"
              : "individual",
      cantidad_sesiones: metadata.modelo_limite === "sesiones" ? Number(metadata.cantidad_limite || 0) || null : null,
      frecuencia_dias_semana: metadata.modelo_limite === "dias" && metadata.intervalo_limite === "semana" ? Number(metadata.cantidad_limite || 0) || null : null,
      renovable: metadata.vence_por !== "evento",
      acumulable: Boolean(metadata.acumulable || metadata.acumula_no_usadas),
      vence_por_sesiones: metadata.vence_por === "saldo" || metadata.vence_por === "saldo_o_fecha",
      vence_por_fecha: metadata.vence_por === "fecha" || metadata.vence_por === "saldo_o_fecha",
      cobrar_al_inicio: metadata.modelo_facturacion === "adelantado",
      cobrar_por_sesion: metadata.modelo_facturacion === "al_asistir",
      cobrar_evaluacion_aparte: codigoTipoPlan === "evaluacion",
      permite_reposicion: Boolean(metadata.permite_prorroga),
      reposicion_requiere_autorizacion: Boolean(metadata.prorroga_requiere_autorizacion_owner),
      generar_cxc_automatico: true,
      generar_factura_automatica: false,
      dias_sugeridos: [],
      descripcion: `Generado automáticamente desde Configuración: ${opcion?.label || codigoTipoPlan}`,
      activo: true,
    };

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("planes_base")
      .insert(payload)
      .select("*")
      .single();

    if (error) throw error;
    return data.id;
  };

  const guardar = async (e) => {
    e.preventDefault();
    setMensaje("");

    if (!empresaId) return setMensaje("No se encontró empresa activa.");
    if (!form.nombre.trim()) return setMensaje("El nombre es obligatorio.");

    setGuardando(true);

    const payload = {
      empresa_id: empresaId,
      nombre: form.nombre.trim(),
      duracion_minutos: joinDuracion(form.duracion_horas, form.duracion_minutos_extra),
      requiere_evaluacion: !!form.requiere_evaluacion,
      precio_evaluacion: form.requiere_evaluacion ? toMoneyNumber(form.precio_evaluacion) : 0,
      descripcion: form.descripcion?.trim() || null,
      activo: form.activo !== false,
    };

    const query = terapia?.id
      ? supabase.schema("erp_montekido").from("terapias").update(payload).eq("id", terapia.id).eq("empresa_id", empresaId)
      : supabase.schema("erp_montekido").from("terapias").insert(payload);

    const { error } = await query;

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo guardar.");
      setGuardando(false);
      return;
    }

    setGuardando(false);
    onGuardado?.();
  };

  return (
    <form onSubmit={guardar} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <FormHeader
        titulo={terapia?.id ? "Editar terapia" : "Nueva terapia"}
        subtitulo="Servicio base: nombre, duración y evaluación inicial."
        guardando={guardando}
        onVolver={onVolver}
      />

      <div className="space-y-5 p-4">
        {mensaje && <MensajeError>{mensaje}</MensajeError>}

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <InputLinea label="Nombre" value={form.nombre} onChange={(v) => setCampo("nombre", v)} placeholder="Ej. Terapia de lenguaje" required />
          <InputLinea label="Duración horas" type="number" value={form.duracion_horas} onChange={(v) => setCampo("duracion_horas", v)} placeholder="1" />
          <InputLinea label="Duración minutos" type="number" value={form.duracion_minutos_extra} onChange={(v) => setCampo("duracion_minutos_extra", v)} placeholder="0" />
          <ToggleLinea label="Requiere evaluación" active={form.requiere_evaluacion} onClick={() => setCampo("requiere_evaluacion", !form.requiere_evaluacion)} />

          {form.requiere_evaluacion && (
            <InputLinea label="Precio evaluación" type="number" value={form.precio_evaluacion} onChange={(v) => setCampo("precio_evaluacion", v)} placeholder="0.00" />
          )}

          {terapia?.id && (
            <ToggleLinea label="Activa" active={form.activo} onClick={() => setCampo("activo", !form.activo)} />
          )}
        </div>

        <TextAreaLinea label="Descripción" value={form.descripcion} onChange={(v) => setCampo("descripcion", v)} placeholder="Notas internas sobre esta terapia..." />
      </div>
    </form>
  );
}

function PlanBaseForm({ empresaId, plan, tipoPlanOptions = TIPOS_PLAN, onVolver, onGuardado }) {
  const [tab, setTab] = useState("general");
  const [form, setForm] = useState(() => ({
    ...EMPTY_PLAN,
    ...(plan || {}),
    dias_sugeridos: normalizarArray(plan?.dias_sugeridos),
    cantidad_sesiones: plan?.cantidad_sesiones ?? "",
    frecuencia_dias_semana: plan?.frecuencia_dias_semana ?? "",
  }));
  const [modalTipoPlan, setModalTipoPlan] = useState(false);
  const [modalDias, setModalDias] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const setCampo = (campo, valor) => setForm((prev) => ({ ...prev, [campo]: valor }));

  const tipoPlanTexto = labelFromOptions(form.tipo_plan, tipoPlanOptions, tipoPlanLabel).toLowerCase();
  const esPlanSesiones = form.tipo_plan === "sesiones" || tipoPlanTexto.includes("sesion");
  const esPlanMensual = form.tipo_plan === "mensual" || tipoPlanTexto.includes("mensual");

  const aplicarDefaultsTipo = (tipo) => {
    const texto = labelFromOptions(tipo, tipoPlanOptions, tipoPlanLabel).toLowerCase();
    const esTipoSesiones = tipo === "sesiones" || texto.includes("sesion");
    const esTipoMensual = tipo === "mensual" || texto.includes("mensual");
    const esTipoIndividual = tipo === "individual" || texto.includes("individual");
    const esTipoEvaluacion = tipo === "evaluacion" || texto.includes("evaluacion") || texto.includes("evaluación");

    const patch = { tipo_plan: tipo };

    if (esTipoSesiones) {
      Object.assign(patch, {
        acumulable: true,
        renovable: true,
        vence_por_sesiones: true,
        vence_por_fecha: false,
        cobrar_al_inicio: true,
        cobrar_por_sesion: false,
        ausencia_justificada_consume: false,
        ausencia_injustificada_consume: true,
        permite_reposicion: true,
        reposicion_requiere_autorizacion: true,
      });
    }

    if (esTipoMensual) {
      Object.assign(patch, {
        acumulable: false,
        renovable: true,
        vence_por_sesiones: false,
        vence_por_fecha: true,
        cobrar_al_inicio: true,
        cobrar_por_sesion: false,
        ausencia_justificada_consume: true,
        ausencia_injustificada_consume: true,
        permite_reposicion: false,
        reposicion_requiere_autorizacion: true,
      });
    }

    if (esTipoIndividual) {
      Object.assign(patch, {
        acumulable: false,
        renovable: false,
        vence_por_sesiones: false,
        vence_por_fecha: false,
        cobrar_al_inicio: false,
        cobrar_por_sesion: true,
        ausencia_justificada_consume: false,
        ausencia_injustificada_consume: false,
        permite_reposicion: false,
      });
    }

    if (esTipoEvaluacion) {
      Object.assign(patch, {
        acumulable: false,
        renovable: false,
        vence_por_sesiones: false,
        vence_por_fecha: false,
        cobrar_al_inicio: true,
        cobrar_por_sesion: false,
        ausencia_justificada_consume: false,
        ausencia_injustificada_consume: true,
        permite_reposicion: true,
      });
    }

    setForm((prev) => ({ ...prev, ...patch }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    setMensaje("");

    if (!empresaId) return setMensaje("No se encontró empresa activa.");
    if (!form.nombre.trim()) return setMensaje("El nombre del plan es obligatorio.");

    setGuardando(true);

    const payload = {
      empresa_id: empresaId,
      nombre: form.nombre.trim(),
      tipo_plan: form.tipo_plan,
      cantidad_sesiones: esPlanSesiones ? toNumberOrNull(form.cantidad_sesiones) : null,
      frecuencia_dias_semana: esPlanMensual ? toNumberOrNull(form.frecuencia_dias_semana) : null,
      renovable: !!form.renovable,
      acumulable: !!form.acumulable,
      vence_por_sesiones: !!form.vence_por_sesiones,
      vence_por_fecha: !!form.vence_por_fecha,
      cobrar_al_inicio: !!form.cobrar_al_inicio,
      cobrar_por_sesion: !!form.cobrar_por_sesion,
      cobrar_evaluacion_aparte: !!form.cobrar_evaluacion_aparte,
      ausencia_justificada_consume: !!form.ausencia_justificada_consume,
      ausencia_injustificada_consume: !!form.ausencia_injustificada_consume,
      permite_reposicion: !!form.permite_reposicion,
      reposicion_requiere_autorizacion: !!form.reposicion_requiere_autorizacion,
      generar_cxc_automatico: !!form.generar_cxc_automatico,
      generar_factura_automatica: !!form.generar_factura_automatica,
      dias_sugeridos: normalizarArray(form.dias_sugeridos),
      descripcion: form.descripcion?.trim() || null,
      activo: form.activo !== false,
    };

    const query = plan?.id
      ? supabase.schema("erp_montekido").from("planes_base").update(payload).eq("id", plan.id).eq("empresa_id", empresaId)
      : supabase.schema("erp_montekido").from("planes_base").insert(payload);

    const { error } = await query;

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo guardar el plan.");
      setGuardando(false);
      return;
    }

    setGuardando(false);
    onGuardado?.();
  };

  return (
    <>
      <form onSubmit={guardar} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <FormHeader
          titulo={plan?.id ? "Editar plan base" : "Nuevo plan base"}
          subtitulo="El plan base se reutiliza en varias terapias; el precio se configura aparte."
          guardando={guardando}
          onVolver={onVolver}
        />

        <Tabs
          active={tab}
          onChange={setTab}
          items={[
            ["general", "General"],
          ]}
        />

        <div className="p-4">
          {mensaje && <MensajeError>{mensaje}</MensajeError>}

          {tab === "general" && (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              <InputLinea label="Nombre del plan" value={form.nombre} onChange={(v) => setCampo("nombre", v)} placeholder="Ej. Plan 4 sesiones" required />

              <CeldaModalSelector label="Tipo de plan" value={labelFromOptions(form.tipo_plan, tipoPlanOptions, tipoPlanLabel)} placeholder="Seleccionar tipo" onOpen={() => setModalTipoPlan(true)} />

              {esPlanSesiones && (
                <InputLinea label="Cantidad de sesiones" type="number" value={form.cantidad_sesiones} onChange={(v) => setCampo("cantidad_sesiones", v)} placeholder="4" />
              )}

              {esPlanMensual && (
                <InputLinea label="Días por semana" type="number" value={form.frecuencia_dias_semana} onChange={(v) => setCampo("frecuencia_dias_semana", v)} placeholder="3" />
              )}

              {plan?.id && (
                <ToggleLinea label="Activo" active={form.activo} onClick={() => setCampo("activo", !form.activo)} />
              )}
            </div>
          )}
        </div>
      </form>

      {modalTipoPlan && (
        <SimpleSelectorModal
          titulo="Seleccionar tipo de plan"
          opciones={tipoPlanOptions}
          valorActual={form.tipo_plan}
          onClose={() => setModalTipoPlan(false)}
          onSelect={(value) => {
            aplicarDefaultsTipo(value);
            setModalTipoPlan(false);
          }}
        />
      )}

      {modalDias && (
        <MultiSelectorModal
          titulo="Seleccionar días sugeridos"
          opciones={DIAS_SEMANA.map((dia) => ({ id: dia, label: dia }))}
          seleccionadas={normalizarArray(form.dias_sugeridos)}
          onClose={() => setModalDias(false)}
          onSave={(items) => {
            setCampo("dias_sugeridos", items);
            setModalDias(false);
          }}
        />
      )}
    </>
  );
}

function PrecioForm({ empresaId, precio, terapias, planes, tipoPlanOptions = TIPOS_PLAN, tipoPagoTerapeutaOptions = FORMAS_PAGO_TERAPEUTA_BASE, onVolver, onGuardado }) {
  const planInicial = planes.find((item) => item.id === precio?.plan_base_id);
  const tipoPlanInicial = precio?.tipo_plan_codigo || planInicial?.tipo_plan || "";
  const [form, setForm] = useState(() => ({
    ...EMPTY_PRECIO,
    ...(precio || {}),
    tipo_plan_codigo: tipoPlanInicial,
    tipo_pago_terapeuta: normalizarTipoPagoTerapeuta(precio?.tipo_pago_terapeuta || EMPTY_PRECIO.tipo_pago_terapeuta),
    precio: precio?.precio ?? "",
    precio_evaluacion: precio?.precio_evaluacion ?? "",
    tipo_pago_terapeuta: normalizarTipoPagoTerapeuta(precio?.tipo_pago_terapeuta || EMPTY_PRECIO.tipo_pago_terapeuta),
  }));
  const [modalTerapia, setModalTerapia] = useState(false);
  const [modalPlan, setModalPlan] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const terapia = terapias.find((item) => item.id === form.terapia_id);
  const plan = planes.find((item) => item.id === form.plan_base_id);
  const tipoPlanSeleccionado = tipoPlanOptions.find((item) => (item.value || item.id) === form.tipo_plan_codigo || item.id === form.tipo_plan_codigo);

  const setCampo = (campo, valor) => setForm((prev) => ({ ...prev, [campo]: valor }));

  const buscarPlanBasePorTipo = (codigoTipoPlan) => {
    if (!codigoTipoPlan) return null;

    return (
      planes.find((item) => item.tipo_plan === codigoTipoPlan) ||
      planes.find((item) => item.codigo === codigoTipoPlan) ||
      planes.find((item) => slugCatalogo(item.nombre) === codigoTipoPlan) ||
      null
    );
  };

  const asegurarPlanBase = async () => {
    if (form.plan_base_id) return form.plan_base_id;

    const codigoTipoPlan = form.tipo_plan_codigo;
    if (!codigoTipoPlan) return null;

    const existente = buscarPlanBasePorTipo(codigoTipoPlan);
    if (existente?.id) return existente.id;

    const opcion = tipoPlanOptions.find(
      (item) => (item.value || item.id) === codigoTipoPlan || item.id === codigoTipoPlan
    );
    const metadata = opcion?.metadata || {};

    const payload = {
      empresa_id: empresaId,
      nombre: opcion?.label || codigoTipoPlan,
      tipo_plan: codigoTipoPlan,
      cantidad_sesiones:
        metadata.modelo_limite === "sesiones"
          ? Number(metadata.cantidad_limite || 0) || null
          : null,
      frecuencia_dias_semana:
        metadata.modelo_limite === "dias" && metadata.intervalo_limite === "semana"
          ? Number(metadata.cantidad_limite || 0) || null
          : null,
      renovable: metadata.vence_por !== "evento",
      acumulable: Boolean(metadata.acumulable || metadata.acumula_no_usadas),
      vence_por_sesiones: metadata.vence_por === "saldo" || metadata.vence_por === "saldo_o_fecha",
      vence_por_fecha: metadata.vence_por === "fecha" || metadata.vence_por === "saldo_o_fecha",
      cobrar_al_inicio: metadata.modelo_facturacion === "adelantado",
      cobrar_por_sesion: metadata.modelo_facturacion === "al_asistir",
      cobrar_evaluacion_aparte: codigoTipoPlan === "evaluacion",
      permite_reposicion: Boolean(metadata.permite_prorroga),
      reposicion_requiere_autorizacion: Boolean(metadata.prorroga_requiere_autorizacion_owner),
      generar_cxc_automatico: true,
      generar_factura_automatica: false,
      dias_sugeridos: [],
      descripcion: `Generado automáticamente desde Configuración: ${opcion?.label || codigoTipoPlan}`,
      activo: true,
    };

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("planes_base")
      .insert(payload)
      .select("*")
      .single();

    if (error) throw error;
    return data.id;
  };

  const guardar = async (e) => {
    e.preventDefault();
    setMensaje("");

    if (!empresaId) return setMensaje("No se encontró empresa activa.");
    if (!form.terapia_id) return setMensaje("Seleccioná una terapia.");
    if (!form.tipo_plan_codigo && !form.plan_base_id) return setMensaje("Seleccioná un tipo de plan.");

    setGuardando(true);

    const payload = {
      empresa_id: empresaId,
      terapia_id: form.terapia_id,
      // Opción B: ya no dependemos de planes_base para precios.
      plan_base_id: null,
      tipo_plan_codigo: form.tipo_plan_codigo,
      precio: toMoneyNumber(form.precio),
      precio_evaluacion: form.precio_evaluacion === "" ? null : toMoneyNumber(form.precio_evaluacion),

      observaciones: form.observaciones?.trim() || null,
      activo: form.activo !== false,
    };

    const query = precio?.id
      ? supabase.schema("erp_montekido").from("terapia_plan_precios").update(payload).eq("id", precio.id).eq("empresa_id", empresaId)
      : supabase.schema("erp_montekido").from("terapia_plan_precios").insert(payload);

    const { error } = await query;

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo guardar el precio. Puede que esa terapia ya tenga ese plan.");
      setGuardando(false);
      return;
    }

    setGuardando(false);
    onGuardado?.();
  };

  return (
    <>
      <form onSubmit={guardar} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <FormHeader
          titulo={precio?.id ? "Editar precio por terapia" : "Nuevo precio por terapia"}
          subtitulo="Aquí conectás una terapia con un tipo de plan configurado y definís el precio."
          guardando={guardando}
          onVolver={onVolver}
        />

        <div className="space-y-5 p-4">
          {mensaje && <MensajeError>{mensaje}</MensajeError>}

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            <CeldaModalSelector label="Terapia" value={terapia?.nombre} placeholder="Seleccionar terapia" onOpen={() => setModalTerapia(true)} />
            <CeldaModalSelector label="Tipo de plan" value={tipoPlanSeleccionado?.label || plan?.nombre} placeholder="Seleccionar tipo de plan" onOpen={() => setModalPlan(true)} />
            <InputLinea label="Precio al cliente" type="number" value={form.precio} onChange={(v) => setCampo("precio", v)} placeholder="0.00" />

            {precio?.id && (
              <ToggleLinea label="Activo" active={form.activo} onClick={() => setCampo("activo", !form.activo)} />
            )}
          </div>

          <TextAreaLinea label="Observaciones" value={form.observaciones} onChange={(v) => setCampo("observaciones", v)} placeholder="Notas del precio, pago terapeuta o excepciones..." />
        </div>
      </form>

      {modalTerapia && (
        <SimpleSelectorModal
          titulo="Seleccionar terapia"
          opciones={terapias.map((item) => ({ id: item.id, label: item.nombre }))}
          valorActual={form.terapia_id}
          onClose={() => setModalTerapia(false)}
          onSelect={(value) => {
            setCampo("terapia_id", value);
            setModalTerapia(false);
          }}
        />
      )}

      {modalPlan && (
        <SimpleSelectorModal
          titulo="Seleccionar tipo de plan"
          opciones={tipoPlanOptions.map((item) => ({
            id: item.value || item.id,
            key: item.key || item.id,
            label: item.label,
            metadata: item.metadata || {},
          }))}
          valorActual={form.tipo_plan_codigo}
          onClose={() => setModalPlan(false)}
          onSelect={(value) => {
            setCampo("tipo_plan_codigo", value);
            setCampo("plan_base_id", "");
            setModalPlan(false);
          }}
        />
      )}

    </>
  );
}

function Tabs({ active, onChange, items }) {
  return (
    <div className="flex gap-5 overflow-x-auto border-b border-slate-200 px-4">
      {items.map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          className={`relative h-10 whitespace-nowrap text-sm font-black ${
            active === key ? "text-slate-950" : "text-slate-500 hover:text-slate-900"
          }`}
        >
          {label}
          {active === key && <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-full bg-cyan-500" />}
        </button>
      ))}
    </div>
  );
}

function FormHeader({ titulo, subtitulo, guardando, onVolver }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Montekido</p>
        <h1 className="text-2xl font-black">{titulo}</h1>
        {subtitulo && <p className="text-sm font-semibold text-slate-500">{subtitulo}</p>}
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onVolver} className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700">
          Cancelar
        </button>

        <button type="submit" disabled={guardando} className="h-9 rounded-xl bg-slate-950 px-4 text-xs font-black text-white disabled:opacity-60">
          {guardando ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </div>
  );
}

function SimpleSelectorModal({ titulo, opciones, valorActual, onClose, onSelect }) {
  const [busqueda, setBusqueda] = useState("");
  const query = busqueda.trim().toLowerCase();
  const filtradas = opciones.filter((opcion) => opcion.label.toLowerCase().includes(query));

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Selector</p>
            <h2 className="text-xl font-black text-slate-950">{titulo}</h2>
          </div>

          <button type="button" onClick={onClose} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-200">
            Cerrar
          </button>
        </div>

        <div className="p-4">
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar..."
            autoFocus
            className="h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
          />

          <div className="mt-4 max-h-80 overflow-y-auto rounded-2xl border border-slate-200">
            {filtradas.map((opcion) => {
              const opcionValue = opcion.value || opcion.id;
              const activo = opcionValue === valorActual || opcion.id === valorActual;

              return (
                <button
                  key={opcion.key || opcion.id}
                  type="button"
                  onClick={() => onSelect(opcionValue)}
                  className={`block w-full px-4 py-3 text-left text-sm font-black ${
                    activo ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {opcion.label}
                </button>
              );
            })}

            {filtradas.length === 0 && <div className="px-4 py-6 text-center text-sm font-bold text-slate-400">No hay opciones.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

function MultiSelectorModal({ titulo, opciones, seleccionadas, onClose, onSave }) {
  const [busqueda, setBusqueda] = useState("");
  const [temp, setTemp] = useState(normalizarArray(seleccionadas));
  const filtradas = opciones.filter((opcion) => opcion.label.toLowerCase().includes(busqueda.trim().toLowerCase()));

  const toggle = (id) => {
    setTemp((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Selector múltiple</p>
            <h2 className="text-xl font-black text-slate-950">{titulo}</h2>
          </div>

          <button type="button" onClick={onClose} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-200">
            Cerrar
          </button>
        </div>

        <div className="p-4">
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar..."
            autoFocus
            className="h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
          />

          <div className="mt-4 max-h-80 overflow-y-auto rounded-2xl border border-slate-200">
            {filtradas.map((opcion) => {
              const activo = temp.includes(opcion.id);

              return (
                <button
                  key={opcion.id}
                  type="button"
                  onClick={() => toggle(opcion.id)}
                  className={`block w-full px-4 py-3 text-left text-sm font-black ${
                    activo ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="flex items-center justify-between gap-3">
                    {opcion.label}
                    {activo && <span className="text-xs">Seleccionado</span>}
                  </span>
                </button>
              );
            })}
          </div>

          <button type="button" onClick={() => onSave(temp)} className="mt-4 h-10 w-full rounded-xl bg-slate-950 text-xs font-black text-white">
            Guardar selección
          </button>
        </div>
      </div>
    </div>
  );
}

function InputLinea({ label, value, onChange, placeholder, type = "text", required }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>

      <input
        type={type}
        required={required}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
      />
    </div>
  );
}

function TextAreaLinea({ label, value, onChange, placeholder }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>

      <textarea
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-40 w-full resize-none border-0 border-b border-slate-200 bg-transparent px-1 py-2 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
      />
    </div>
  );
}

function CeldaModalSelector({ label, value, placeholder, onOpen }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>

      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onOpen?.();
        }}
        className="flex h-10 w-full cursor-pointer items-center justify-between gap-2 border-0 border-b border-slate-200 bg-transparent px-1 text-left text-sm font-semibold text-slate-800 transition hover:border-cyan-400 focus:border-cyan-500 focus:outline-none"
      >
        <span className={value ? "truncate" : "truncate text-slate-400"}>{value || placeholder}</span>
        <span className="text-[10px] text-slate-400">⌄</span>
      </button>
    </div>
  );
}

function ToggleLinea({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-10 items-center justify-between rounded-xl px-4 text-sm font-black transition ${
        active ? "bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      }`}
    >
      <span>{label}</span>
      <span>{active ? "Sí" : "No"}</span>
    </button>
  );
}

function MultiPreview({ label, items, placeholder, onOpen }) {
  const seguros = normalizarArray(items);

  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>

      <button
        type="button"
        onClick={onOpen}
        className="min-h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 py-2 text-left text-sm font-semibold outline-none transition hover:border-cyan-400"
      >
        {seguros.length ? (
          <div className="flex flex-wrap gap-1">
            {seguros.map((item) => (
              <span key={item} className="rounded-full bg-cyan-50 px-2 py-1 text-[11px] font-black text-cyan-700">
                {item}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-slate-400">{placeholder}</span>
        )}
      </button>
    </div>
  );
}

function Pill({ active, text }) {
  return (
    <span className={`mr-1 mt-1 inline-flex rounded-full px-2 py-1 text-[11px] font-black ${
      active ? "bg-cyan-50 text-cyan-700" : "bg-slate-100 text-slate-400"
    }`}>
      {text}
    </span>
  );
}

function MiniButton({ children, onClick, dark = false, danger = false }) {
  let cls = "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100";
  if (dark) cls = "bg-slate-950 text-white hover:bg-slate-800";
  if (danger) cls = "bg-rose-50 text-rose-700 hover:bg-rose-100";

  return (
    <button type="button" onClick={onClick} className={`rounded-lg px-3 py-1.5 text-xs font-black ${cls}`}>
      {children}
    </button>
  );
}

function Loading({ text }) {
  return <div className="p-8 text-center text-sm font-black text-slate-500">{text}</div>;
}

function EmptyRow({ colSpan, text }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-sm font-black text-slate-400">
        {text}
      </td>
    </tr>
  );
}

function MensajeError({ children, className = "" }) {
  return (
    <div className={`rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700 ${className}`}>
      {children}
    </div>
  );
}
