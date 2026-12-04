import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabaseClient";

const FALLBACK_SEXO = ["Masculino", "Femenino", "Otro"];
const FALLBACK_TIPO_DOCUMENTO = [
  "DUI",
  "NIT",
  "Pasaporte",
  "Carnet de Residencia",
  "Otro",
];
const FALLBACK_TIPO_CONTRATACION = [
  "Empleada",
  "Sujeto Excluido",
  "Contribuyente",
];
const FALLBACK_IDIOMAS = ["Español", "Inglés"];

function getEmpresaId() {
  const empresa = JSON.parse(localStorage.getItem("empresa") || "null");
  return empresa?.id || null;
}

function opcionesCatalogo(catalogos, tipo, fallback = []) {
  const opciones = catalogos
    .filter((item) => item.tipo === tipo && item.activo !== false)
    .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))
    .map((item) => item.nombre)
    .filter(Boolean);

  return opciones.length ? opciones : fallback;
}

function limpiarTexto(valor) {
  const texto = String(valor || "").trim();
  return texto || null;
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
      // No era JSON, seguimos abajo.
    }

    if (limpio.startsWith("{") && limpio.endsWith("}")) {
      return limpio
        .slice(1, -1)
        .split(",")
        .map((item) => item.replace(/^"|"$/g, "").trim())
        .filter(Boolean);
    }

    return limpio
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}


const EMPTY_FORM = {
  codigo: "",
  nombre: "",
  email: "",
  telefono: "",
  sexo: "",
  tipo_documento: "",
  colonia: "",
  domicilio: "",
  otros_datos_domicilio: "",
  nit: "",
  nrc: "",
  dui: "",
  pasaporte: "",
  nif: "",
  idiomas: [],
  foto_url: "",
  impuestos_pago: [],
  retener_isr: false,
  porcentaje_isr: 0,
  pagar_iva: false,
  porcentaje_iva: 0,
  tipo_contratacion: "Sujeto Excluido",
  terapia_pagos: {},
  actividad_economica: "",
  giro: "",
  fecha_ingreso: "",
  banco: "",
  cuenta_bancaria: "",
  observaciones: "",
  terapia_ids: [],
  activo: true,
};

export default function MontekidoTerapeutasPage() {
  const empresaId = getEmpresaId();

  const [vista, setVista] = useState("lista");
  const [busqueda, setBusqueda] = useState("");
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [dropTerapia, setDropTerapia] = useState(false);
  const [dropContratacion, setDropContratacion] = useState(false);
  const [dropSexo, setDropSexo] = useState(false);
  const [dropEstado, setDropEstado] = useState(false);
  const [filtroTerapiaId, setFiltroTerapiaId] = useState("todos");
  const [filtroContratacion, setFiltroContratacion] = useState("todos");
  const [filtroSexo, setFiltroSexo] = useState("todos");
  const [filtroEstado, setFiltroEstado] = useState("activos");
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState("");

  const [terapeutas, setTerapeutas] = useState([]);
  const [terapeutaTerapias, setTerapeutaTerapias] = useState([]);
  const [terapias, setTerapias] = useState([]);
  const [catalogos, setCatalogos] = useState([]);
  const [impuestosPago, setImpuestosPago] = useState([]);

  const [terapeutaEditando, setTerapeutaEditando] = useState(null);

  const cargarDatos = async () => {
    if (!empresaId) return;

    setCargando(true);
    setMensaje("");

    const [
      terapeutasRes,
      terapeutaTerapiasRes,
      terapiasRes,
      catalogosRes,
      impuestosPagoRes,
    ] = await Promise.all([
        supabase
          .schema("erp_montekido")
          .from("terapeutas")
          .select("*")
          .eq("empresa_id", empresaId)
          .order("created_at", { ascending: false }),

        supabase
          .schema("erp_montekido")
          .from("terapeuta_terapias")
          .select("*")
          .eq("empresa_id", empresaId)
          .eq("activo", true),

        supabase
          .schema("erp_montekido")
          .from("terapias")
          .select("*")
          .eq("empresa_id", empresaId)
          .eq("activo", true)
          .order("nombre", { ascending: true }),

        supabase
          .schema("erp_montekido")
          .from("catalogos")
          .select("*")
          .eq("empresa_id", empresaId)
          .eq("activo", true)
          .in("tipo", ["sexo", "genero", "tipo_documento", "tipo_contratacion", "idioma", "forma_pago_terapeuta", "tipo_pago_terapeuta"])
          .order("orden", { ascending: true }),

        supabase
          .schema("erp_montekido")
          .from("impuestos_pago_terapeuta")
          .select("*")
          .eq("empresa_id", empresaId)
          .eq("activo", true)
          .order("nombre", { ascending: true }),
      ]);

    if (terapeutasRes.error) {
      console.error(terapeutasRes.error);
      setMensaje(terapeutasRes.error.message || "No se pudieron cargar terapeutas.");
      setTerapeutas([]);
    } else {
      setTerapeutas(terapeutasRes.data || []);
    }

    if (terapeutaTerapiasRes.error) console.error(terapeutaTerapiasRes.error);
    if (terapiasRes.error) console.error(terapiasRes.error);
    if (catalogosRes.error) console.error(catalogosRes.error);
    if (impuestosPagoRes.error) console.error(impuestosPagoRes.error);

    setTerapeutaTerapias(terapeutaTerapiasRes.data || []);
    setTerapias(terapiasRes.data || []);
    setCatalogos(catalogosRes.data || []);
    setImpuestosPago(impuestosPagoRes.data || []);
    setCargando(false);
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const getTerapiasDeTerapeuta = (terapeutaId) => {
    const ids = terapeutaTerapias
      .filter((item) => item.terapeuta_id === terapeutaId)
      .map((item) => item.terapia_id);

    return terapias.filter((terapia) => ids.includes(terapia.id));
  };

  const contratacionOptions = useMemo(() => {
    const valores = terapeutas
      .map((item) => item.tipo_contratacion)
      .filter(Boolean);

    return Array.from(new Set([...FALLBACK_TIPO_CONTRATACION, ...valores]));
  }, [terapeutas]);

  const sexoOptions = useMemo(() => {
    const valores = terapeutas
      .map((item) => item.sexo)
      .filter(Boolean);

    return Array.from(new Set([...FALLBACK_SEXO, ...valores]));
  }, [terapeutas]);

  const terapiaSeleccionada = terapias.find((item) => item.id === filtroTerapiaId);

  const filtrosActivos = [
    filtroTerapiaId !== "todos",
    filtroContratacion !== "todos",
    filtroSexo !== "todos",
    filtroEstado !== "activos",
  ].filter(Boolean).length;

  const terapeutasFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return terapeutas.filter((terapeuta) => {
      const terapiasAsignadas = getTerapiasDeTerapeuta(terapeuta.id);
      const nombresTerapias = terapiasAsignadas.map((t) => t.nombre).join(" ");
      const idsTerapias = terapiasAsignadas.map((t) => t.id);

      const coincideBusqueda =
        !q ||
        [
          terapeuta.codigo,
          terapeuta.nombre,
          terapeuta.email,
          terapeuta.telefono,
          terapeuta.tipo_contratacion,
          terapeuta.sexo,
          terapeuta.dui,
          terapeuta.nit,
          terapeuta.nrc,
          terapeuta.pasaporte,
          terapeuta.nif,
          nombresTerapias,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q);

      const coincideTerapia =
        filtroTerapiaId === "todos" || idsTerapias.includes(filtroTerapiaId);

      const coincideContratacion =
        filtroContratacion === "todos" || terapeuta.tipo_contratacion === filtroContratacion;

      const coincideSexo = filtroSexo === "todos" || terapeuta.sexo === filtroSexo;

      const coincideEstado =
        filtroEstado === "todos" ||
        (filtroEstado === "activos" && terapeuta.activo !== false) ||
        (filtroEstado === "inactivos" && terapeuta.activo === false);

      return (
        coincideBusqueda &&
        coincideTerapia &&
        coincideContratacion &&
        coincideSexo &&
        coincideEstado
      );
    });
  }, [
    busqueda,
    terapeutas,
    terapeutaTerapias,
    terapias,
    filtroTerapiaId,
    filtroContratacion,
    filtroSexo,
    filtroEstado,
  ]);

  const abrirNuevo = () => {
    setTerapeutaEditando(null);
    setVista("form");
  };

  const abrirEditar = (terapeuta) => {
    const relaciones = terapeutaTerapias.filter((item) => item.terapeuta_id === terapeuta.id);
    const terapia_ids = relaciones.map((item) => item.terapia_id);
    const terapia_pagos = Object.fromEntries(
      relaciones.map((item) => [
        item.terapia_id,
        {
          forma_pago_terapeuta_id: item.forma_pago_terapeuta_id || "",
          tipo_calculo_pago: item.tipo_calculo_pago || "monto",
          monto_pago: item.monto_pago ?? "",
          porcentaje_pago: item.porcentaje_pago ?? "",
          base_calculo_pago: item.base_calculo_pago || "evento_generado",
          fecha_inicio_terapia_pago: item.fecha_inicio_terapia_pago || item.fecha_inicio_pago || "",
          observaciones_pago: item.observaciones_pago || "",
        },
      ])
    );

    setTerapeutaEditando({
      ...terapeuta,
      terapia_ids,
      terapia_pagos,
    });
    setVista("form");
  };

  if (vista === "form") {
    return (
      <TerapeutaForm
        empresaId={empresaId}
        terapeuta={terapeutaEditando}
        terapias={terapias}
        catalogos={catalogos}
        setCatalogos={setCatalogos}
        impuestosPago={impuestosPago}
        setImpuestosPago={setImpuestosPago}
        onVolver={() => {
          setVista("lista");
          setTerapeutaEditando(null);
        }}
        onGuardado={() => {
          setVista("lista");
          setTerapeutaEditando(null);
          cargarDatos();
        }}
      />
    );
  }

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-4">
            <div className="shrink-0">
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
                Montekido
              </p>
              <h1 className="text-2xl font-black text-slate-950">Terapeutas</h1>
            </div>

            <div className="min-w-[300px] max-w-[540px] flex-1">
            <div className="relative w-full">
              <div className="flex min-h-11 w-full items-center gap-1 border-0 border-b border-slate-200 bg-transparent px-1 py-1 focus-within:border-cyan-500">
                <div className="flex flex-1 flex-wrap items-center gap-1">
                  {filtroTerapiaId !== "todos" && (
                    <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                      Terapia: {terapiaSeleccionada?.nombre || "Seleccionada"}
                      <button
                        type="button"
                        onClick={() => setFiltroTerapiaId("todos")}
                        className="ml-0.5 text-cyan-500 hover:text-cyan-900"
                      >
                        &times;
                      </button>
                    </span>
                  )}

                  {filtroContratacion !== "todos" && (
                    <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                      Contratación: {filtroContratacion}
                      <button
                        type="button"
                        onClick={() => setFiltroContratacion("todos")}
                        className="ml-0.5 text-cyan-500 hover:text-cyan-900"
                      >
                        &times;
                      </button>
                    </span>
                  )}

                  {filtroSexo !== "todos" && (
                    <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                      Género: {filtroSexo}
                      <button
                        type="button"
                        onClick={() => setFiltroSexo("todos")}
                        className="ml-0.5 text-cyan-500 hover:text-cyan-900"
                      >
                        &times;
                      </button>
                    </span>
                  )}

                  {filtroEstado !== "activos" && (
                    <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                      Estado: {filtroEstado === "todos" ? "Todos" : "Inactivos"}
                      <button
                        type="button"
                        onClick={() => setFiltroEstado("activos")}
                        className="ml-0.5 text-cyan-500 hover:text-cyan-900"
                      >
                        &times;
                      </button>
                    </span>
                  )}

                  <input
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    onFocus={() => setDropdownAbierto(true)}
                    placeholder="Buscar terapeuta, terapia, DUI, NIT o contratación..."
                    className="min-w-[180px] flex-1 bg-transparent py-0.5 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setDropdownAbierto((v) => !v)}
                  className="flex h-full items-center px-2 text-slate-400 hover:text-slate-600"
                  title={filtrosActivos ? `${filtrosActivos} filtro(s) activo(s)` : "Filtros"}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>

                {dropdownAbierto && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setDropdownAbierto(false)} />
                    <div className="absolute left-0 top-full z-20 mt-1 w-[620px] max-w-[calc(100vw-3rem)] overflow-visible rounded-xl border border-slate-200 bg-white shadow-xl">
                      <div className="grid grid-cols-2 divide-x divide-slate-100">
                        <div className="p-4">
                          <p className="mb-2 text-[11px] font-black uppercase tracking-widest text-slate-500">
                            Clasificación
                          </p>

                          <div className="space-y-2">
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setDropTerapia((v) => !v)}
                                className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-black text-slate-700 hover:border-cyan-300"
                              >
                                <span className="truncate">
                                  Terapia: {filtroTerapiaId === "todos" ? "Todas" : terapiaSeleccionada?.nombre || "Seleccionada"}
                                </span>
                                <span className="text-slate-400">⌄</span>
                              </button>

                              {dropTerapia && (
                                <div className="absolute left-0 top-full z-30 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFiltroTerapiaId("todos");
                                      setDropTerapia(false);
                                    }}
                                    className="w-full rounded-lg px-3 py-2 text-left text-[11px] font-black text-slate-600 hover:bg-slate-50"
                                  >
                                    Todas
                                  </button>

                                  {terapias.map((item) => (
                                    <button
                                      key={item.id}
                                      type="button"
                                      onClick={() => {
                                        setFiltroTerapiaId(item.id);
                                        setDropTerapia(false);
                                      }}
                                      className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${
                                        filtroTerapiaId === item.id
                                          ? "bg-cyan-50 text-cyan-700"
                                          : "text-slate-600 hover:bg-slate-50"
                                      }`}
                                    >
                                      {item.nombre}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setDropSexo((v) => !v)}
                                className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-black text-slate-700 hover:border-cyan-300"
                              >
                                <span>Género: {filtroSexo === "todos" ? "Todos" : filtroSexo}</span>
                                <span className="text-slate-400">⌄</span>
                              </button>

                              {dropSexo && (
                                <div className="absolute left-0 top-full z-30 mt-1 w-full rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFiltroSexo("todos");
                                      setDropSexo(false);
                                    }}
                                    className="w-full rounded-lg px-3 py-2 text-left text-[11px] font-black text-slate-600 hover:bg-slate-50"
                                  >
                                    Todos
                                  </button>

                                  {sexoOptions.map((item) => (
                                    <button
                                      key={item}
                                      type="button"
                                      onClick={() => {
                                        setFiltroSexo(item);
                                        setDropSexo(false);
                                      }}
                                      className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${
                                        filtroSexo === item
                                          ? "bg-cyan-50 text-cyan-700"
                                          : "text-slate-600 hover:bg-slate-50"
                                      }`}
                                    >
                                      {item}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="p-4">
                          <p className="mb-2 text-[11px] font-black uppercase tracking-widest text-slate-500">
                            Operación
                          </p>

                          <div className="space-y-2">
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setDropContratacion((v) => !v)}
                                className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-black text-slate-700 hover:border-cyan-300"
                              >
                                <span className="truncate">
                                  Contratación: {filtroContratacion === "todos" ? "Todas" : filtroContratacion}
                                </span>
                                <span className="text-slate-400">⌄</span>
                              </button>

                              {dropContratacion && (
                                <div className="absolute left-0 top-full z-30 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFiltroContratacion("todos");
                                      setDropContratacion(false);
                                    }}
                                    className="w-full rounded-lg px-3 py-2 text-left text-[11px] font-black text-slate-600 hover:bg-slate-50"
                                  >
                                    Todas
                                  </button>

                                  {contratacionOptions.map((item) => (
                                    <button
                                      key={item}
                                      type="button"
                                      onClick={() => {
                                        setFiltroContratacion(item);
                                        setDropContratacion(false);
                                      }}
                                      className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${
                                        filtroContratacion === item
                                          ? "bg-cyan-50 text-cyan-700"
                                          : "text-slate-600 hover:bg-slate-50"
                                      }`}
                                    >
                                      {item}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setDropEstado((v) => !v)}
                                className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-black text-slate-700 hover:border-cyan-300"
                              >
                                <span>
                                  Estado: {filtroEstado === "activos" ? "Activos" : filtroEstado === "inactivos" ? "Inactivos" : "Todos"}
                                </span>
                                <span className="text-slate-400">⌄</span>
                              </button>

                              {dropEstado && (
                                <div className="absolute left-0 top-full z-30 mt-1 w-full rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                  {[
                                    { label: "Activos", value: "activos" },
                                    { label: "Inactivos", value: "inactivos" },
                                    { label: "Todos", value: "todos" },
                                  ].map((item) => (
                                    <button
                                      key={item.value}
                                      type="button"
                                      onClick={() => {
                                        setFiltroEstado(item.value);
                                        setDropEstado(false);
                                      }}
                                      className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${
                                        filtroEstado === item.value
                                          ? "bg-cyan-50 text-cyan-700"
                                          : "text-slate-600 hover:bg-slate-50"
                                      }`}
                                    >
                                      {item.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="text-sm font-black text-slate-700">
              {terapeutasFiltrados.length} registros
            </span>

            <button
              type="button"
              onClick={abrirNuevo}
              className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white shadow-sm hover:bg-slate-800"
            >
              + Nuevo terapeuta
            </button>
          </div>
        </div>

        {mensaje && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
            {mensaje}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {cargando ? (
          <div className="p-8 text-center text-sm font-black text-slate-500">
            Cargando terapeutas...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-950 text-white">
                  <th className="px-4 py-3 text-left text-xs font-black">Terapeuta</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Contacto</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Terapias</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Contratación</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Documentos</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Estado</th>
                  <th className="px-4 py-3 text-right text-xs font-black">Acción</th>
                </tr>
              </thead>

              <tbody>
                {terapeutasFiltrados.map((terapeuta) => {
                  const terapiasAsignadas = getTerapiasDeTerapeuta(terapeuta.id);

                  return (
                    <tr key={terapeuta.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <AvatarTerapeuta fotoUrl={terapeuta.foto_url} nombre={terapeuta.nombre} />
                          <div className="min-w-0">
                            <p className="truncate font-black text-slate-900">{terapeuta.nombre}</p>
                            <p className="text-xs font-bold text-slate-500">
                              {terapeuta.codigo || "Sin código"} · {terapeuta.sexo || "Sin sexo"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-700">{terapeuta.telefono || "-"}</p>
                        <p className="text-xs font-semibold text-slate-500">
                          {terapeuta.email || ""}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        {terapiasAsignadas.length ? (
                          <div className="flex flex-wrap gap-1">
                            {terapiasAsignadas.slice(0, 3).map((terapia) => (
                              <span
                                key={terapia.id}
                                className="rounded-full bg-cyan-50 px-2 py-1 text-[11px] font-black text-cyan-700"
                              >
                                {terapia.nombre}
                              </span>
                            ))}
                            {terapiasAsignadas.length > 3 && (
                              <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-black text-slate-600">
                                +{terapiasAsignadas.length - 3}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs font-bold text-slate-400">Sin terapias</span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <p className="font-black text-slate-800">
                          {terapeuta.tipo_contratacion || "-"}
                        </p>
                        {terapeuta.tipo_contratacion === "Contribuyente" && (
                          <p className="text-xs font-semibold text-slate-500">
                            {terapeuta.actividad_economica || terapeuta.giro || "Sin giro"}
                          </p>
                        )}
                        <p className="mt-1 text-xs font-semibold text-slate-500">
                          {/emplead|planilla/i.test(String(terapeuta.tipo_contratacion || ""))
                            ? "Pago por planilla"
                            : `${terapiasAsignadas.length} regla(s) por terapia`}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-700">
                          DUI: {terapeuta.dui || "-"}
                        </p>
                        <p className="text-xs font-semibold text-slate-500">
                          NIT: {terapeuta.nit || "-"} · NRC: {terapeuta.nrc || "-"}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-[11px] font-black ${
                            terapeuta.activo
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {terapeuta.activo ? "Activo" : "Inactivo"}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => abrirEditar(terapeuta)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-700 hover:bg-slate-100"
                        >
                          Editar
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {terapeutasFiltrados.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                      No hay terapeutas registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function TerapeutaForm({
  empresaId,
  terapeuta,
  terapias,
  catalogos,
  setCatalogos,
  impuestosPago = [],
  setImpuestosPago = () => {},
  onVolver,
  onGuardado,
}) {
  const [tab, setTab] = useState("datos");
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    ...(terapeuta || {}),
    idiomas: normalizarArray(terapeuta?.idiomas),
    impuestos_pago: normalizarArray(terapeuta?.impuestos_pago),
    terapia_ids: normalizarArray(terapeuta?.terapia_ids),
    terapia_pagos: terapeuta?.terapia_pagos || {},
  }));
  const [modalCatalogo, setModalCatalogo] = useState(null);
  const [modalTerapias, setModalTerapias] = useState(false);
  const [modalIdiomas, setModalIdiomas] = useState(false);
  const [modalImpuestos, setModalImpuestos] = useState(false);
  const [modalPagoTerapiaId, setModalPagoTerapiaId] = useState(null);
  const fileInputRef = useRef(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const tiposCalculoPagoTerapeuta = [
    { label: "Monto fijo", value: "monto" },
    { label: "Porcentaje", value: "porcentaje" },
    { label: "Monto + porcentaje", value: "mixto" },
    { label: "No aplica", value: "no_aplica" },
  ];

  const basesCalculoPagoTerapeuta = [
    { label: "Evento generado", value: "evento_generado" },
    { label: "Monto pagado por paciente", value: "monto_pagado" },
    { label: "Precio del plan", value: "precio_plan" },
    { label: "Fijo por periodo", value: "fijo_periodo" },
  ];


  const sexos = useMemo(() => {
    const sexo = opcionesCatalogo(catalogos, "sexo", []);
    const genero = opcionesCatalogo(catalogos, "genero", []);
    return sexo.length ? sexo : genero.length ? genero : FALLBACK_SEXO;
  }, [catalogos]);

  const tiposDocumento = useMemo(
    () => opcionesCatalogo(catalogos, "tipo_documento", FALLBACK_TIPO_DOCUMENTO),
    [catalogos]
  );

  const tiposContratacion = useMemo(
    () => opcionesCatalogo(catalogos, "tipo_contratacion", FALLBACK_TIPO_CONTRATACION),
    [catalogos]
  );

  const idiomasOpciones = useMemo(
    () => opcionesCatalogo(catalogos, "idioma", FALLBACK_IDIOMAS),
    [catalogos]
  );

  const formasPagoTerapeuta = useMemo(
    () =>
      catalogos
        .filter(
          (item) =>
            ["forma_pago_terapeuta", "tipo_pago_terapeuta"].includes(item.tipo) &&
            item.activo !== false
        )
        .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0)),
    [catalogos]
  );

  const esPagoPorPlanilla = /emplead|planilla/i.test(String(form.tipo_contratacion || ""));

  const getTerapiaPago = (terapiaId) => ({
    forma_pago_terapeuta_id: "",
    tipo_calculo_pago: "monto",
    monto_pago: "",
    porcentaje_pago: "",
    base_calculo_pago: "evento_generado",
    fecha_inicio_terapia_pago: "",
    observaciones_pago: "",
    ...(form.terapia_pagos?.[terapiaId] || {}),
  });

  const setTerapiaPago = (terapiaId, campo, valor) => {
    setForm((prev) => {
      const actual = {
        forma_pago_terapeuta_id: "",
        tipo_calculo_pago: "monto",
        monto_pago: "",
        porcentaje_pago: "",
        base_calculo_pago: "evento_generado",
        observaciones_pago: "",
        ...(prev.terapia_pagos?.[terapiaId] || {}),
      };

      const actualizado = { ...actual, [campo]: valor };

      if (campo === "tipo_calculo_pago") {
        if (valor === "monto") actualizado.porcentaje_pago = "";
        if (valor === "porcentaje") actualizado.monto_pago = "";
        if (valor === "no_aplica") {
          actualizado.monto_pago = "";
          actualizado.porcentaje_pago = "";
          actualizado.forma_pago_terapeuta_id = "";
          actualizado.fecha_inicio_terapia_pago = "";
        }
      }


      return {
        ...prev,
        terapia_pagos: {
          ...(prev.terapia_pagos || {}),
          [terapiaId]: actualizado,
        },
      };
    });
  };

  const labelTipoCalculoPago = (value) =>
    tiposCalculoPagoTerapeuta.find((item) => item.value === value)?.label || value || "-";

  const labelBaseCalculoPago = (value) =>
    basesCalculoPagoTerapeuta.find((item) => item.value === value)?.label || value || "-";

  const explicacionBaseCalculo = (value) => {
    if (value === "evento_generado") {
      return "Se genera un pago cada vez que ocurre el evento definido en la forma de pago. Ejemplo: sesión consumida o plan completado.";
    }

    if (value === "monto_pagado") {
      return "El porcentaje se calcula sobre lo realmente cobrado al paciente. Ejemplo: si el plan vale $250, el paciente abonó $100 y el terapeuta gana 40%, se genera $40.";
    }

    if (value === "precio_plan") {
      return "El porcentaje se calcula sobre el precio total del plan, aunque el paciente no haya pagado completo. Ejemplo: plan de $250 con 40% genera $100.";
    }

    if (value === "fijo_periodo") {
      return "Monto fijo por semana, quincena o mes, independiente de cuántos pacientes o sesiones tenga en ese periodo.";
    }

    return "Seleccioná la base que el sistema usará para calcular el pago del terapeuta.";
  };


  const terapiasSeleccionadas = useMemo(
    () => terapias.filter((terapia) => normalizarArray(form.terapia_ids).includes(terapia.id)),
    [terapias, form.terapia_ids]
  );

  const terapiaPagoModal = terapiasSeleccionadas.find((terapia) => terapia.id === modalPagoTerapiaId) || null;
  const pagoModal = terapiaPagoModal ? getTerapiaPago(terapiaPagoModal.id) : null;
  const tipoCalculoPagoModal = pagoModal?.tipo_calculo_pago || "monto";

  const setCampo = (campo, valor) => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  };

  const abrirCatalogo = ({ titulo, tipo, opciones, valorActual, onSelect }) => {
    setModalCatalogo({ titulo, tipo, opciones, valorActual, onSelect });
  };

  const crearCatalogo = async (tipo, nombre) => {
    const limpio = String(nombre || "").trim();
    if (!empresaId || !limpio) return null;

    const existe = catalogos.some(
      (item) =>
        item.tipo === tipo &&
        item.nombre?.trim().toLowerCase() === limpio.toLowerCase()
    );

    if (existe) return limpio;

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("catalogos")
      .insert({
        empresa_id: empresaId,
        tipo,
        nombre: limpio,
        activo: true,
        orden: catalogos.filter((item) => item.tipo === tipo).length + 1,
      })
      .select("*")
      .single();

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo crear el catálogo.");
      return null;
    }

    setCatalogos((prev) => [...prev, data]);
    return data.nombre;
  };


  const generarCodigoAutomatico = async () => {
    if (form.codigo || terapeuta?.id || !empresaId) return form.codigo;

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("terapeutas")
      .select("codigo")
      .eq("empresa_id", empresaId)
      .like("codigo", "TER-%")
      .order("codigo", { ascending: false })
      .limit(1);

    if (error) {
      console.error(error);
      return "";
    }

    const ultimo = data?.[0]?.codigo || "TER-0000";
    const numero = Number(String(ultimo).replace(/\D/g, "")) || 0;

    return `TER-${String(numero + 1).padStart(4, "0")}`;
  };

  const subirFoto = async (file) => {
    if (!file || !empresaId) return;

    setMensaje("");

    const ext = file.name.split(".").pop() || "jpg";
    const nombreArchivo = `${empresaId}/terapeutas/${crypto.randomUUID()}.${ext}`;

    const { error } = await supabase.storage
      .from("montekido")
      .upload(nombreArchivo, file, {
        upsert: true,
        contentType: file.type || "image/jpeg",
      });

    if (error) {
      console.error(error);
      setMensaje(
        "No se pudo subir la foto. Revisá que exista el bucket de Storage llamado montekido."
      );
      return;
    }

    const { data } = supabase.storage.from("montekido").getPublicUrl(nombreArchivo);

    setCampo("foto_url", data?.publicUrl || "");
  };

  const aplicarImpuestosSeleccionados = (seleccionados) => {
    const lista = normalizarArray(seleccionados);
    const seleccionadosObj = impuestosPago.filter((item) => lista.includes(item.id));

    const retencion = seleccionadosObj.find((item) => item.tipo === "retencion");
    const iva = seleccionadosObj.find((item) => item.tipo === "iva");

    setForm((prev) => ({
      ...prev,
      impuestos_pago: lista,
      retener_isr: !!retencion,
      porcentaje_isr: retencion ? Number(retencion.porcentaje || 0) : 0,
      pagar_iva: !!iva,
      porcentaje_iva: iva ? Number(iva.porcentaje || 0) : 0,
    }));
  };

  const numeroNullable = (valor) => {
    if (valor === "" || valor === null || valor === undefined) return null;
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : null;
  };

  const guardar = async (e) => {
    e.preventDefault();
    setMensaje("");

    if (!empresaId) {
      setMensaje("No se encontró empresa activa.");
      return;
    }

    if (!form.nombre.trim()) {
      setMensaje("El nombre es obligatorio.");
      return;
    }

    setGuardando(true);

    const codigoFinal = await generarCodigoAutomatico();

    const payload = {
      empresa_id: empresaId,
      codigo: limpiarTexto(codigoFinal),
      nombre: form.nombre.trim(),
      email: limpiarTexto(form.email),
      telefono: limpiarTexto(form.telefono),
      sexo: limpiarTexto(form.sexo),
      tipo_documento: limpiarTexto(form.tipo_documento),
      colonia: limpiarTexto(form.colonia),
      domicilio: limpiarTexto(form.domicilio),
      otros_datos_domicilio: limpiarTexto(form.otros_datos_domicilio),
      nit: limpiarTexto(form.nit),
      nrc: limpiarTexto(form.nrc),
      dui: limpiarTexto(form.dui),
      pasaporte: limpiarTexto(form.pasaporte),
      nif: limpiarTexto(form.nif),
      idiomas: normalizarArray(form.idiomas),
      foto_url: limpiarTexto(form.foto_url),
      impuestos_pago: normalizarArray(form.impuestos_pago),
      retener_isr: !!form.retener_isr,
      porcentaje_isr: Number(form.porcentaje_isr || 0),
      pagar_iva: !!form.pagar_iva,
      porcentaje_iva: Number(form.porcentaje_iva || 0),
      tipo_contratacion: form.tipo_contratacion || "Sujeto Excluido",
      actividad_economica:
        form.tipo_contratacion === "Contribuyente"
          ? limpiarTexto(form.actividad_economica)
          : null,
      giro:
        form.tipo_contratacion === "Contribuyente"
          ? limpiarTexto(form.giro)
          : null,
      fecha_ingreso: form.fecha_ingreso || null,
      banco: limpiarTexto(form.banco),
      cuenta_bancaria: limpiarTexto(form.cuenta_bancaria),
      observaciones: limpiarTexto(form.observaciones),
      activo: form.activo !== false,
    };

    let terapeutaId = terapeuta?.id || null;

    if (terapeutaId) {
      const { error } = await supabase
        .schema("erp_montekido")
        .from("terapeutas")
        .update(payload)
        .eq("id", terapeutaId)
        .eq("empresa_id", empresaId);

      if (error) {
        console.error(error);
        setMensaje(error.message || "No se pudo actualizar el terapeuta.");
        setGuardando(false);
        return;
      }

      await supabase
        .schema("erp_montekido")
        .from("terapeuta_terapias")
        .delete()
        .eq("empresa_id", empresaId)
        .eq("terapeuta_id", terapeutaId);
    } else {
      const { data, error } = await supabase
        .schema("erp_montekido")
        .from("terapeutas")
        .insert(payload)
        .select("*")
        .single();

      if (error) {
        console.error(error);
        setMensaje(error.message || "No se pudo crear el terapeuta.");
        setGuardando(false);
        return;
      }

      terapeutaId = data.id;
    }

    const terapiaIdsNormalizadas = normalizarArray(form.terapia_ids);

    if (terapiaIdsNormalizadas.length) {
      const inserts = terapiaIdsNormalizadas.map((terapiaId) => {
        const pago = getTerapiaPago(terapiaId);
        const tipoCalculo = esPagoPorPlanilla ? "no_aplica" : pago.tipo_calculo_pago || "monto";

        return {
          empresa_id: empresaId,
          terapeuta_id: terapeutaId,
          terapia_id: terapiaId,
          forma_pago_terapeuta_id:
            esPagoPorPlanilla || tipoCalculo === "no_aplica"
              ? null
              : pago.forma_pago_terapeuta_id || null,
          tipo_calculo_pago: tipoCalculo,
          monto_pago:
            esPagoPorPlanilla || tipoCalculo === "porcentaje" || tipoCalculo === "no_aplica"
              ? null
              : numeroNullable(pago.monto_pago),
          porcentaje_pago:
            esPagoPorPlanilla || tipoCalculo === "monto" || tipoCalculo === "no_aplica"
              ? null
              : numeroNullable(pago.porcentaje_pago),
          base_calculo_pago:
            esPagoPorPlanilla || tipoCalculo === "no_aplica"
              ? null
              : pago.base_calculo_pago || "evento_generado",
          fecha_inicio_terapia_pago:
            esPagoPorPlanilla || tipoCalculo === "no_aplica"
              ? null
              : limpiarTexto(pago.fecha_inicio_terapia_pago),
          observaciones_pago: limpiarTexto(pago.observaciones_pago),
          activo: true,
        };
      });

      const { error: terapiasError } = await supabase
        .schema("erp_montekido")
        .from("terapeuta_terapias")
        .insert(inserts);

      if (terapiasError) {
        console.error(terapiasError);
        setMensaje(terapiasError.message || "El terapeuta se guardó, pero falló la asignación de terapias.");
        setGuardando(false);
        return;
      }
    }

    setGuardando(false);
    onGuardado?.();
  };

  return (
    <>
      <form onSubmit={guardar} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Montekido
            </p>
            <h1 className="text-2xl font-black">
              {terapeuta?.id ? "Editar terapeuta" : "Nuevo terapeuta"}
            </h1>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onVolver}
              className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={guardando}
              className="h-9 rounded-xl bg-slate-950 px-4 text-xs font-black text-white disabled:opacity-60"
            >
              {guardando ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </div>

        <div className="flex gap-5 overflow-x-auto border-b border-slate-200 px-4">
          {[
            ["datos", "Datos generales"],
            ["documentos", "Documentos"],
            ["terapias", "Terapias e idiomas"],
            ["contratacion", "Contratación"],
            ["domicilio", "Domicilio"],
            ["otros", "Otros"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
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

        <div className="p-4">
          {mensaje && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
              {mensaje}
            </div>
          )}

          {tab === "datos" && (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              <FotoTerapeuta
                fotoUrl={form.foto_url}
                nombre={form.nombre}
                inputRef={fileInputRef}
                onPick={() => fileInputRef.current?.click()}
                onFile={(file) => subirFoto(file)}
              />

              <ReadOnlyLinea label="Código automático" value={form.codigo || (terapeuta?.id ? "" : "Se genera al guardar")} />
              <InputLinea label="Nombre" value={form.nombre} onChange={(v) => setCampo("nombre", v)} placeholder="Nombre completo" required />
              <InputLinea label="Correo electrónico" value={form.email} onChange={(v) => setCampo("email", v)} placeholder="correo@dominio.com" />
              <InputLinea label="Teléfono" value={form.telefono} onChange={(v) => setCampo("telefono", v)} placeholder="0000-0000" />

              <CeldaModalSelector
                label="Sexo"
                value={form.sexo}
                placeholder="Seleccionar sexo"
                onOpen={() =>
                  abrirCatalogo({
                    titulo: "Seleccionar sexo",
                    tipo: "sexo",
                    opciones: sexos,
                    valorActual: form.sexo,
                    onSelect: (value) => setCampo("sexo", value),
                  })
                }
              />

              <InputLinea label="Fecha ingreso" type="date" value={form.fecha_ingreso} onChange={(v) => setCampo("fecha_ingreso", v)} />
            </div>
          )}

          {tab === "documentos" && (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              <CeldaModalSelector
                label="Tipo de documento"
                value={form.tipo_documento}
                placeholder="Seleccionar documento"
                onOpen={() =>
                  abrirCatalogo({
                    titulo: "Seleccionar tipo de documento",
                    tipo: "tipo_documento",
                    opciones: tiposDocumento,
                    valorActual: form.tipo_documento,
                    onSelect: (value) => setCampo("tipo_documento", value),
                  })
                }
              />

              <InputLinea label="DUI" value={form.dui} onChange={(v) => setCampo("dui", v)} placeholder="00000000-0" />
              <InputLinea label="NIT" value={form.nit} onChange={(v) => setCampo("nit", v)} placeholder="NIT" />
              <InputLinea label="NRC" value={form.nrc} onChange={(v) => setCampo("nrc", v)} placeholder="NRC" />
              <InputLinea label="Pasaporte" value={form.pasaporte} onChange={(v) => setCampo("pasaporte", v)} placeholder="Pasaporte" />
              <InputLinea label="NIF" value={form.nif} onChange={(v) => setCampo("nif", v)} placeholder="NIF" />
            </div>
          )}

          {tab === "terapias" && (
            <div className="space-y-4">
              <div className="grid gap-5 md:grid-cols-2">
                <MultiPreview
                  label="Terapias que brinda"
                  placeholder="Seleccionar terapias"
                  items={terapiasSeleccionadas.map((t) => t.nombre)}
                  onOpen={() => setModalTerapias(true)}
                />

                <MultiPreview
                  label="Idiomas"
                  placeholder="Seleccionar idiomas"
                  items={form.idiomas}
                  onOpen={() => setModalIdiomas(true)}
                />
              </div>

              {terapias.length === 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800">
                  Todavía no hay terapias creadas. Cuando hagamos el módulo de Terapias, aquí aparecerán automáticamente.
                </div>
              )}

              {esPagoPorPlanilla && (
                <div className="rounded-2xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm font-bold text-cyan-800">
                  Este terapeuta está configurado como planilla/empleado. No se aplicará cálculo automático por terapia; el pago se manejará por planilla.
                </div>
              )}

              {!esPagoPorPlanilla && terapiasSeleccionadas.length > 0 && (
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wide text-slate-500">
                      Reglas de pago por terapia
                    </p>
                    <p className="mt-1 text-xs font-semibold text-slate-500">
                      Configurá cuánto gana este terapeuta por cada terapia desde un modal compacto.
                    </p>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {terapiasSeleccionadas.map((terapia) => {
                      const pago = getTerapiaPago(terapia.id);
                      const tipoCalculo = pago.tipo_calculo_pago || "monto";
                      const formaPagoNombre =
                        formasPagoTerapeuta.find((item) => item.id === pago.forma_pago_terapeuta_id)?.nombre ||
                        "Sin forma definida";

                      const montoTexto =
                        tipoCalculo === "porcentaje"
                          ? `${pago.porcentaje_pago || "0"}%`
                          : tipoCalculo === "mixto"
                            ? `$${pago.monto_pago || "0.00"} + ${pago.porcentaje_pago || "0"}%`
                            : tipoCalculo === "no_aplica"
                              ? "No aplica"
                              : `$${pago.monto_pago || "0.00"}`;

                      return (
                        <div
                          key={terapia.id}
                          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-black text-slate-950">{terapia.nombre}</p>
                              <p className="mt-1 truncate text-[11px] font-bold text-slate-500">
                                {formaPagoNombre}
                              </p>
                            </div>

                            <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-black uppercase text-slate-500">
                              {labelTipoCalculoPago(tipoCalculo)}
                            </span>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-cyan-100 px-2 py-1 text-[11px] font-black text-cyan-700">
                              {montoTexto}
                            </span>

                            <span className="rounded-full bg-white px-2 py-1 text-[11px] font-bold text-slate-500">
                              {labelBaseCalculoPago(pago.base_calculo_pago)}
                            </span>
                          </div>

                          {pago.observaciones_pago && (
                            <p className="mt-3 line-clamp-2 text-xs font-semibold text-slate-500">
                              {pago.observaciones_pago}
                            </p>
                          )}

                          <button
                            type="button"
                            onClick={() => setModalPagoTerapiaId(terapia.id)}
                            className="mt-4 h-9 w-full rounded-xl bg-slate-950 text-xs font-black text-white shadow-sm hover:bg-slate-800"
                          >
                            Configurar pago
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "contratacion" && (
            <div className="space-y-5">
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                <CeldaModalSelector
                  label="Tipo de contratación"
                  value={form.tipo_contratacion}
                  placeholder="Seleccionar contratación"
                  onOpen={() =>
                    abrirCatalogo({
                      titulo: "Seleccionar tipo de contratación",
                      tipo: "tipo_contratacion",
                      opciones: tiposContratacion,
                      valorActual: form.tipo_contratacion,
                      onSelect: (value) => setCampo("tipo_contratacion", value),
                    })
                  }
                />

                <MultiPreview
                  label="Impuestos para pago"
                  placeholder="Seleccionar impuestos"
                  items={impuestosPago
                    .filter((item) => normalizarArray(form.impuestos_pago).includes(item.id))
                    .map((item) => `${item.nombre} ${item.porcentaje}%`)}
                  onOpen={() => setModalImpuestos(true)}
                />

                <ResumenImpuestosTerapeuta form={form} />

                {form.tipo_contratacion === "Contribuyente" && (
                  <>
                    <InputLinea
                      label="Actividad económica"
                      value={form.actividad_economica}
                      onChange={(v) => setCampo("actividad_economica", v)}
                      placeholder="Actividad económica"
                    />

                    <InputLinea
                      label="Giro"
                      value={form.giro}
                      onChange={(v) => setCampo("giro", v)}
                      placeholder="Giro"
                    />
                  </>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm font-bold text-slate-600">
                La contratación solo define el tratamiento laboral/fiscal del terapeuta. Si es planilla/empleado, no se aplican reglas por terapia. Si es externo, los montos y porcentajes se configuran en la pestaña <span className="font-black text-slate-950">Terapias e idiomas</span>, por cada terapia que brinda.
              </div>
            </div>
          )}

          {tab === "domicilio" && (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              <InputLinea label="Colonia" value={form.colonia} onChange={(v) => setCampo("colonia", v)} placeholder="Colonia" />
              <InputLinea label="Domicilio" value={form.domicilio} onChange={(v) => setCampo("domicilio", v)} placeholder="Domicilio" />
              <InputLinea label="Otros datos domicilio" value={form.otros_datos_domicilio} onChange={(v) => setCampo("otros_datos_domicilio", v)} placeholder="Punto de referencia, casa, apartamento..." />
            </div>
          )}

          {tab === "otros" && (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              <InputLinea label="Banco" value={form.banco} onChange={(v) => setCampo("banco", v)} placeholder="Banco" />
              <InputLinea label="Cuenta bancaria" value={form.cuenta_bancaria} onChange={(v) => setCampo("cuenta_bancaria", v)} placeholder="Cuenta" />

              <div className="md:col-span-2 xl:col-span-3">
                <TextAreaLinea label="Observaciones" value={form.observaciones} onChange={(v) => setCampo("observaciones", v)} placeholder="Notas internas..." />
              </div>

              {terapeuta?.id && (
                <button
                  type="button"
                  onClick={() => setCampo("activo", !form.activo)}
                  className={`h-10 rounded-xl px-4 text-xs font-black ${
                    form.activo
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {form.activo ? "Activo" : "Inactivo"}
                </button>
              )}
            </div>
          )}
        </div>
      </form>

      {terapiaPagoModal && pagoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
                  Regla de pago
                </p>
                <h3 className="text-xl font-black text-slate-950">{terapiaPagoModal.nombre}</h3>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Definí cuánto gana este terapeuta para esta terapia específica.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalPagoTerapiaId(null)}
                className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-lg font-black text-slate-500 hover:bg-slate-200"
              >
                ×
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-5">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <div>
                  <CeldaModalSelector
                    label="Forma pago terapeuta"
                    value={
                      formasPagoTerapeuta.find((item) => item.id === pagoModal.forma_pago_terapeuta_id)?.nombre ||
                      ""
                    }
                    placeholder="Seleccionar forma"
                    onOpen={() =>
                      abrirCatalogo({
                        titulo: "Seleccionar forma de pago",
                        tipo: null,
                        opciones: formasPagoTerapeuta.map((item) => item.nombre),
                        valorActual:
                          formasPagoTerapeuta.find((item) => item.id === pagoModal.forma_pago_terapeuta_id)?.nombre ||
                          "",
                        onSelect: (value) => {
                          const seleccionada = formasPagoTerapeuta.find((item) => item.nombre === value);
                          setTerapiaPago(terapiaPagoModal.id, "forma_pago_terapeuta_id", seleccionada?.id || "");
                        },
                      })
                    }
                  />

                  {formasPagoTerapeuta.length === 0 && (
                    <p className="mt-1 text-[11px] font-bold text-amber-600">
                      No hay formas de pago configuradas. Crealas en Configuración → Forma pago terapeuta.
                    </p>
                  )}
                </div>

                <CeldaModalSelector
                  label="Tipo de cálculo"
                  value={labelTipoCalculoPago(tipoCalculoPagoModal)}
                  placeholder="Seleccionar cálculo"
                  onOpen={() =>
                    abrirCatalogo({
                      titulo: "Seleccionar tipo de cálculo",
                      tipo: null,
                      opciones: tiposCalculoPagoTerapeuta.map((item) => item.label),
                      valorActual: labelTipoCalculoPago(tipoCalculoPagoModal),
                      onSelect: (value) => {
                        const seleccionada = tiposCalculoPagoTerapeuta.find((item) => item.label === value);
                        setTerapiaPago(terapiaPagoModal.id, "tipo_calculo_pago", seleccionada?.value || "monto");
                      },
                    })
                  }
                />

                <div className="xl:col-span-1">
                  <CeldaModalSelector
                    label="Base de cálculo"
                    value={labelBaseCalculoPago(pagoModal.base_calculo_pago)}
                    placeholder="Seleccionar base"
                    onOpen={() =>
                      abrirCatalogo({
                        titulo: "Seleccionar base de cálculo",
                        tipo: null,
                        opciones: basesCalculoPagoTerapeuta.map((item) => item.label),
                        valorActual: labelBaseCalculoPago(pagoModal.base_calculo_pago),
                        onSelect: (value) => {
                          const seleccionada = basesCalculoPagoTerapeuta.find((item) => item.label === value);
                          setTerapiaPago(terapiaPagoModal.id, "base_calculo_pago", seleccionada?.value || "evento_generado");
                        },
                      })
                    }
                  />

                  <div className="mt-2 rounded-xl border border-cyan-100 bg-cyan-50 px-3 py-2 text-[11px] font-bold leading-relaxed text-cyan-800">
                    {explicacionBaseCalculo(pagoModal.base_calculo_pago)}
                  </div>
                </div>

                {tipoCalculoPagoModal !== "porcentaje" && tipoCalculoPagoModal !== "no_aplica" && (
                  <InputLinea
                    label="Monto"
                    type="number"
                    value={pagoModal.monto_pago}
                    onChange={(v) => setTerapiaPago(terapiaPagoModal.id, "monto_pago", v)}
                    placeholder="0.00"
                  />
                )}

                {tipoCalculoPagoModal !== "monto" && tipoCalculoPagoModal !== "no_aplica" && (
                  <InputLinea
                    label="Porcentaje"
                    type="number"
                    value={pagoModal.porcentaje_pago}
                    onChange={(v) => setTerapiaPago(terapiaPagoModal.id, "porcentaje_pago", v)}
                    placeholder="0.00"
                  />
                )}

                <div className="md:col-span-2 xl:col-span-3 rounded-2xl border border-cyan-200 bg-cyan-50/70 p-4">
                  <p className="text-xs font-black uppercase tracking-wide text-cyan-700">
                    Inicio en esta terapia
                  </p>
                  <p className="mt-1 text-xs font-semibold text-cyan-700/80">
                    Fecha desde la que este terapeuta empieza a dar esta terapia y desde la que aplica esta regla de pago. No es la fecha de ingreso laboral general.
                  </p>

                  <div className="mt-4 max-w-sm">
                    <InputLinea
                      label="Fecha inicio en esta terapia"
                      type="date"
                      value={pagoModal.fecha_inicio_terapia_pago}
                      onChange={(v) => setTerapiaPago(terapiaPagoModal.id, "fecha_inicio_terapia_pago", v)}
                    />
                  </div>
                </div>

                <div className="md:col-span-2 xl:col-span-3">
                  <TextAreaLinea
                    label="Observaciones de pago"
                    value={pagoModal.observaciones_pago}
                    onChange={(v) => setTerapiaPago(terapiaPagoModal.id, "observaciones_pago", v)}
                    placeholder="Ej: Aplica solo a sesiones presenciales, no incluye reposiciones, etc."
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <button
                type="button"
                onClick={() => setModalPagoTerapiaId(null)}
                className="h-10 rounded-xl bg-slate-950 px-5 text-xs font-black text-white hover:bg-slate-800"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

      {modalCatalogo && (
        <CatalogoModal
          titulo={modalCatalogo.titulo}
          opciones={modalCatalogo.opciones}
          valorActual={modalCatalogo.valorActual}
          onClose={() => setModalCatalogo(null)}
          onSelect={(value) => {
            modalCatalogo.onSelect(value);
            setModalCatalogo(null);
          }}
          onCreate={
            modalCatalogo.tipo
              ? async (nombre) => {
                  const nuevo = await crearCatalogo(modalCatalogo.tipo, nombre);
                  if (!nuevo) return;
                  modalCatalogo.onSelect(nuevo);
                  setModalCatalogo(null);
                }
              : undefined
          }
        />
      )}

      {modalImpuestos && (
        <ImpuestosModal
          impuestos={impuestosPago}
          seleccionadas={normalizarArray(form.impuestos_pago)}
          empresaId={empresaId}
          setImpuestosPago={setImpuestosPago}
          onClose={() => setModalImpuestos(false)}
          onSave={(ids) => {
            aplicarImpuestosSeleccionados(ids);
            setModalImpuestos(false);
          }}
        />
      )}

      {modalTerapias && (
        <MultiSelectorModal
          titulo="Seleccionar terapias"
          opciones={terapias.map((t) => ({ id: t.id, nombre: t.nombre }))}
          seleccionadas={form.terapia_ids}
          onClose={() => setModalTerapias(false)}
          onSave={(ids) => {
            setCampo("terapia_ids", ids);
            setModalTerapias(false);
          }}
        />
      )}

      {modalIdiomas && (
        <MultiCatalogoModal
          titulo="Seleccionar idiomas"
          tipo="idioma"
          opciones={idiomasOpciones}
          seleccionadas={form.idiomas}
          onClose={() => setModalIdiomas(false)}
          onSave={(items) => {
            setCampo("idiomas", items);
            setModalIdiomas(false);
          }}
          onCreate={async (nombre) => {
            const nuevo = await crearCatalogo("idioma", nombre);
            return nuevo;
          }}
        />
      )}
    </>
  );
}


function AvatarTerapeuta({ fotoUrl, nombre }) {
  const inicial = nombre?.charAt(0)?.toUpperCase() || "T";

  if (fotoUrl) {
    return (
      <img
        src={fotoUrl}
        alt={nombre || "Terapeuta"}
        className="h-11 w-11 shrink-0 rounded-2xl object-cover ring-1 ring-slate-200"
      />
    );
  }

  return (
    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-cyan-50 font-black text-cyan-700 ring-1 ring-cyan-100">
      {inicial}
    </div>
  );
}

function ReadOnlyLinea({ label, value }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
      </label>

      <div className="flex h-10 items-center border-b border-slate-200 bg-transparent px-1 text-sm font-black text-slate-700">
        {value || "Se genera al guardar"}
      </div>
    </div>
  );
}

function FotoTerapeuta({ fotoUrl, nombre, inputRef, onPick, onFile }) {
  const inicial = nombre?.charAt(0)?.toUpperCase() || "T";

  return (
    <div className="md:col-span-2 xl:col-span-3">
      <label className="mb-2 block text-xs font-black uppercase tracking-wide text-slate-500">
        Foto
      </label>

      <div className="flex items-center gap-4">
        <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200">
          {fotoUrl ? (
            <img src={fotoUrl} alt={nombre || "Terapeuta"} className="h-full w-full object-cover" />
          ) : (
            <span className="text-2xl font-black text-slate-500">{inicial}</span>
          )}
        </div>

        <div>
          <button
            type="button"
            onClick={onPick}
            className="h-9 rounded-xl bg-slate-950 px-4 text-xs font-black text-white shadow-sm hover:bg-slate-800"
          >
            Subir foto
          </button>

          <p className="mt-1 text-xs font-semibold text-slate-500">
            Se guarda en Storage / montekido.
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function ResumenImpuestosTerapeuta({ form }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-black uppercase tracking-wide text-slate-500">
        Configuración fiscal aplicada
      </p>

      <div className="mt-2 space-y-1 text-sm font-bold text-slate-700">
        <p>
          ISR: {form.retener_isr ? `${Number(form.porcentaje_isr || 0)}%` : "No retiene"}
        </p>
        <p>
          IVA: {form.pagar_iva ? `${Number(form.porcentaje_iva || 0)}%` : "No aplica"}
        </p>
      </div>
    </div>
  );
}

function ImpuestosModal({
  impuestos,
  seleccionadas,
  empresaId,
  setImpuestosPago,
  onClose,
  onSave,
}) {
  const [busqueda, setBusqueda] = useState("");
  const [temp, setTemp] = useState(normalizarArray(seleccionadas));
  const [nuevo, setNuevo] = useState({
    nombre: "",
    tipo: "retencion",
    porcentaje: "",
  });
  const [creando, setCreando] = useState(false);

  const filtradas = impuestos.filter((item) =>
    [item.nombre, item.tipo, item.porcentaje]
      .join(" ")
      .toLowerCase()
      .includes(busqueda.trim().toLowerCase())
  );

  const toggle = (id) => {
    setTemp((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const crearImpuesto = async () => {
    const nombre = nuevo.nombre.trim();
    const porcentaje = Number(nuevo.porcentaje || 0);

    if (!nombre || !empresaId) return;

    setCreando(true);

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("impuestos_pago_terapeuta")
      .insert({
        empresa_id: empresaId,
        nombre,
        tipo: nuevo.tipo,
        porcentaje,
        activo: true,
      })
      .select("*")
      .single();

    setCreando(false);

    if (error) {
      console.error(error);
      return;
    }

    setImpuestosPago((prev) => [...prev, data]);
    setTemp((prev) => [...prev, data.id]);
    setNuevo({ nombre: "", tipo: "retencion", porcentaje: "" });
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Impuestos
            </p>
            <h2 className="text-xl font-black text-slate-950">
              Impuestos para pago de terapeuta
            </h2>
          </div>

          <button type="button" onClick={onClose} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-200">
            Cerrar
          </button>
        </div>

        <div className="grid gap-4 p-4 lg:grid-cols-[1fr_260px]">
          <div>
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar impuesto..."
              autoFocus
              className="h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
            />

            <div className="mt-4 max-h-80 overflow-y-auto rounded-2xl border border-slate-200">
              {filtradas.map((item) => {
                const activo = temp.includes(item.id);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggle(item.id)}
                    className={`block w-full px-4 py-3 text-left text-sm font-black ${
                      activo ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span>
                        {item.nombre}
                        <span className="ml-2 text-xs font-bold text-slate-500">
                          {item.tipo === "iva" ? "IVA" : "Retención"} · {item.porcentaje}%
                        </span>
                      </span>

                      {activo && <span className="text-xs">Seleccionado</span>}
                    </span>
                  </button>
                );
              })}

              {filtradas.length === 0 && (
                <div className="px-4 py-6 text-center text-sm font-bold text-slate-400">
                  No hay impuestos.
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSave(temp)}
              className="mt-4 h-10 w-full rounded-xl bg-slate-950 text-xs font-black text-white"
            >
              Guardar selección
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-black uppercase tracking-wide text-slate-500">
              Crear rápido
            </p>

            <input
              value={nuevo.nombre}
              onChange={(e) => setNuevo((prev) => ({ ...prev, nombre: e.target.value }))}
              placeholder="Nombre"
              className="mt-3 h-9 w-full border-0 border-b border-slate-200 bg-transparent text-sm font-semibold outline-none"
            />

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNuevo((prev) => ({ ...prev, tipo: "retencion" }))}
                className={`h-9 rounded-xl text-xs font-black ${
                  nuevo.tipo === "retencion" ? "bg-slate-950 text-white" : "bg-white text-slate-700"
                }`}
              >
                Retención
              </button>

              <button
                type="button"
                onClick={() => setNuevo((prev) => ({ ...prev, tipo: "iva" }))}
                className={`h-9 rounded-xl text-xs font-black ${
                  nuevo.tipo === "iva" ? "bg-slate-950 text-white" : "bg-white text-slate-700"
                }`}
              >
                IVA
              </button>
            </div>

            <input
              type="number"
              value={nuevo.porcentaje}
              onChange={(e) => setNuevo((prev) => ({ ...prev, porcentaje: e.target.value }))}
              placeholder="Porcentaje"
              className="mt-3 h-9 w-full border-0 border-b border-slate-200 bg-transparent text-sm font-semibold outline-none"
            />

            <button
              type="button"
              disabled={creando}
              onClick={crearImpuesto}
              className="mt-4 h-9 w-full rounded-xl bg-cyan-600 text-xs font-black text-white disabled:opacity-60"
            >
              {creando ? "Creando..." : "+ Crear"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CatalogoModal({ titulo, opciones, valorActual, onClose, onSelect, onCreate }) {
  const [busqueda, setBusqueda] = useState("");
  const [creando, setCreando] = useState(false);

  const query = busqueda.trim().toLowerCase();

  const filtradas = opciones.filter((opcion) =>
    opcion.toLowerCase().includes(query)
  );

  const puedeCrear =
    typeof onCreate === "function" &&
    busqueda.trim() &&
    !opciones.some((opcion) => opcion.toLowerCase() === query);

  const crear = async () => {
    if (!puedeCrear || typeof onCreate !== "function") return;
    setCreando(true);
    await onCreate(busqueda.trim());
    setCreando(false);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Catálogo
            </p>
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
            placeholder="Buscar o crear..."
            autoFocus
            className="h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
          />

          <div className="mt-4 max-h-72 overflow-y-auto rounded-2xl border border-slate-200">
            {filtradas.map((opcion) => {
              const activo = opcion === valorActual;

              return (
                <button
                  key={opcion}
                  type="button"
                  onClick={() => onSelect(opcion)}
                  className={`block w-full px-4 py-3 text-left text-sm font-black ${
                    activo ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {opcion}
                </button>
              );
            })}

            {filtradas.length === 0 && (
              <div className="px-4 py-6 text-center text-sm font-bold text-slate-400">
                No hay resultados.
              </div>
            )}
          </div>

          {puedeCrear && (
            <button
              type="button"
              onClick={crear}
              disabled={creando}
              className="mt-4 h-10 w-full rounded-xl bg-slate-950 text-xs font-black text-white disabled:opacity-60"
            >
              {creando ? "Creando..." : `+ Crear "${busqueda.trim()}"`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function MultiSelectorModal({ titulo, opciones, seleccionadas, onClose, onSave }) {
  const [busqueda, setBusqueda] = useState("");
  const [temp, setTemp] = useState(normalizarArray(seleccionadas));

  const filtradas = opciones.filter((opcion) =>
    opcion.nombre.toLowerCase().includes(busqueda.trim().toLowerCase())
  );

  const toggle = (id) => {
    setTemp((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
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
                    {opcion.nombre}
                    {activo && <span className="text-xs">Seleccionado</span>}
                  </span>
                </button>
              );
            })}

            {filtradas.length === 0 && (
              <div className="px-4 py-6 text-center text-sm font-bold text-slate-400">
                No hay resultados.
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSave(temp)}
            className="mt-4 h-10 w-full rounded-xl bg-slate-950 text-xs font-black text-white"
          >
            Guardar selección
          </button>
        </div>
      </div>
    </div>
  );
}

function MultiCatalogoModal({ titulo, opciones, seleccionadas, onClose, onSave, onCreate }) {
  const [busqueda, setBusqueda] = useState("");
  const [temp, setTemp] = useState(normalizarArray(seleccionadas));
  const [creando, setCreando] = useState(false);

  const query = busqueda.trim().toLowerCase();

  const filtradas = opciones.filter((opcion) =>
    opcion.toLowerCase().includes(query)
  );

  const puedeCrear =
    busqueda.trim() &&
    !opciones.some((opcion) => opcion.toLowerCase() === query);

  const toggle = (nombre) => {
    setTemp((prev) =>
      prev.includes(nombre) ? prev.filter((item) => item !== nombre) : [...prev, nombre]
    );
  };

  const crear = async () => {
    if (!puedeCrear) return;

    setCreando(true);
    const nuevo = await onCreate(busqueda.trim());
    setCreando(false);

    if (!nuevo) return;

    setTemp((prev) => (prev.includes(nuevo) ? prev : [...prev, nuevo]));
    setBusqueda("");
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Catálogo múltiple</p>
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
            placeholder="Buscar o crear..."
            autoFocus
            className="h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
          />

          <div className="mt-4 max-h-80 overflow-y-auto rounded-2xl border border-slate-200">
            {filtradas.map((opcion) => {
              const activo = temp.includes(opcion);

              return (
                <button
                  key={opcion}
                  type="button"
                  onClick={() => toggle(opcion)}
                  className={`block w-full px-4 py-3 text-left text-sm font-black ${
                    activo ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="flex items-center justify-between gap-3">
                    {opcion}
                    {activo && <span className="text-xs">Seleccionado</span>}
                  </span>
                </button>
              );
            })}

            {filtradas.length === 0 && (
              <div className="px-4 py-6 text-center text-sm font-bold text-slate-400">
                No hay resultados.
              </div>
            )}
          </div>

          {puedeCrear && (
            <button
              type="button"
              onClick={crear}
              disabled={creando}
              className="mt-4 h-10 w-full rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-700 disabled:opacity-60"
            >
              {creando ? "Creando..." : `+ Crear "${busqueda.trim()}"`}
            </button>
          )}

          <button
            type="button"
            onClick={() => onSave(temp)}
            className="mt-3 h-10 w-full rounded-xl bg-slate-950 text-xs font-black text-white"
          >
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
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
      </label>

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
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
      </label>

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
      {label && (
        <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
          {label}
        </label>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onOpen?.();
        }}
        className="flex h-10 w-full cursor-pointer items-center justify-between gap-2 border-0 border-b border-slate-200 bg-transparent px-1 text-left text-sm font-semibold text-slate-800 transition hover:border-cyan-400 focus:border-cyan-500 focus:outline-none"
      >
        <span className={value ? "truncate" : "truncate text-slate-400"}>
          {value || placeholder}
        </span>

        <span className="text-[10px] text-slate-400">⌄</span>
      </button>
    </div>
  );
}

function MultiPreview({ label, items, placeholder, onOpen }) {
  const itemsSeguros = normalizarArray(items);

  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
      </label>

      <button
        type="button"
        onClick={onOpen}
        className="min-h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 py-2 text-left text-sm font-semibold outline-none transition hover:border-cyan-400"
      >
        {itemsSeguros.length ? (
          <div className="flex flex-wrap gap-1">
            {itemsSeguros.map((item) => (
              <span
                key={item}
                className="rounded-full bg-cyan-50 px-2 py-1 text-[11px] font-black text-cyan-700"
              >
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
