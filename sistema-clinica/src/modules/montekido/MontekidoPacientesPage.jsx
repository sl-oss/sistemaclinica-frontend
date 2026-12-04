import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const GENEROS_BASE = ["Masculino", "Femenino", "Otro"];

const TIPOS_PLAN_BASE = [
  { id: "sesiones", value: "sesiones", key: "sesiones", label: "Plan por sesiones", metadata: { modelo_limite: "sesiones" } },
  { id: "mensual", value: "mensual", key: "mensual", label: "Plan mensual", metadata: { modelo_limite: "dias", intervalo_limite: "semana" } },
  { id: "individual", value: "individual", key: "individual", label: "Sesión individual", metadata: { modelo_limite: "sin_saldo" } },
  { id: "evaluacion", value: "evaluacion", key: "evaluacion", label: "Evaluación", metadata: { modelo_limite: "sin_saldo" } },
];

function slugCatalogo(texto) {
  return String(texto || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function safeMetadata(valor) {
  if (!valor) return {};
  if (typeof valor === "string") {
    try {
      return JSON.parse(valor);
    } catch {
      return {};
    }
  }
  return valor || {};
}

function catalogosToOptions(catalogos, tipo, fallback = []) {
  const items = (catalogos || [])
    .filter((item) => item.tipo === tipo && item.activo !== false)
    .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))
    .map((item) => ({
      id: item.codigo || slugCatalogo(item.nombre),
      value: item.codigo || slugCatalogo(item.nombre),
      key: item.id || `${tipo}_${item.codigo || slugCatalogo(item.nombre)}_${item.nombre}`,
      label: item.nombre,
      metadata: safeMetadata(item.metadata),
    }));

  return items.length ? items : fallback;
}

function getTipoPlanOption(tipoPlanOptions, codigo) {
  const value = String(codigo || "");
  return (tipoPlanOptions || []).find((item) => (item.value || item.id) === value || item.id === value);
}

function getTipoPlanCodigoFlexible(registro, precio, plan) {
  const metadata = safeMetadata(registro?.metadata);
  return (
    registro?.tipo_plan_codigo ||
    metadata.tipo_plan_codigo ||
    precio?.tipo_plan_codigo ||
    safeMetadata(precio?.metadata).tipo_plan_codigo ||
    plan?.tipo_plan ||
    plan?.codigo ||
    ""
  );
}

function getTipoPlanLabelFlexible(tipoPlanOptions, codigo, plan) {
  const option = getTipoPlanOption(tipoPlanOptions, codigo);
  return option?.label || plan?.nombre || getTipoPlanLabel(plan);
}

function getCantidadSesionesFlexible(tipoPlanOptions, codigo, plan) {
  const option = getTipoPlanOption(tipoPlanOptions, codigo);
  const metadata = option?.metadata || {};
  if (metadata.modelo_limite === "sesiones") return Number(metadata.cantidad_limite || 0) || getSesionesPlan(plan);
  if (metadata.modelo_limite === "sin_saldo") return 1;
  return getSesionesPlan(plan);
}

function terapiaTieneEvaluacionInicial(terapia) {
  if (!terapia) return false;
  return Boolean(
    terapia.tiene_evaluacion_inicial ||
    terapia.tiene_evaluacion ||
    terapia.requiere_evaluacion ||
    Number(terapia.precio_evaluacion || 0) > 0
  );
}

function condicionesToTexto(value) {
  return normalizarArray(value).join(", ");
}

function getEmpresaId() {
  const empresa = JSON.parse(localStorage.getItem("empresa") || "null");
  return empresa?.id || null;
}

function normalizarRolUsuario(valor) {
  return String(valor || "")
    .trim()
    .toLowerCase()
    .replaceAll("-", "_")
    .replaceAll(" ", "_");
}

function permisosPermitenPrecioEspecial(permisos = {}) {
  return (
    permisos.montekido_precios_especiales_editar === true ||
    permisos.precios_especiales_editar === true ||
    permisos.terapias_precios_especiales_editar === true ||
    permisos.configuracion_editar === true
  );
}

function usuarioPuedeEditarPreciosEspecialesSync() {
  const leer = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  };

  const candidatos = [
    leer("usuario"),
    leer("user"),
    leer("profile"),
    leer("perfil"),
    leer("empresa_usuario"),
    leer("empresaUsuario"),
    leer("usuario_empresa"),
    leer("usuarioEmpresa"),
    leer("usuarioActivo"),
    leer("empresa"),
  ].filter(Boolean);

  return candidatos.some((item) => {
    const rol = normalizarRolUsuario(
      item?.rol ||
      item?.role ||
      item?.tipo_usuario ||
      item?.tipoUsuario ||
      item?.perfil ||
      item?.usuario_rol ||
      item?.rol_activo
    );

    return (
      ["owner", "super_owner", "superowner", "propietario"].includes(rol) ||
      permisosPermitenPrecioEspecial(item?.permisos || {})
    );
  });
}

function calcularEdad(fechaNacimiento) {
  if (!fechaNacimiento) return "";
  const hoy = new Date();
  const nacimiento = new Date(fechaNacimiento);
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const mes = hoy.getMonth() - nacimiento.getMonth();

  if (mes < 0 || (mes === 0 && hoy.getDate() < nacimiento.getDate())) edad--;
  return edad;
}

function money(value) {
  return Number(value || 0).toLocaleString("es-SV", {
    style: "currency",
    currency: "USD",
  });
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

    return limpio.split(",").map((item) => item.trim()).filter(Boolean);
  }

  return [];
}

function getTipoPlanLabel(plan) {
  if (!plan) return "-";
  if (plan.tipo_plan === "sesiones") return "Plan por sesiones";
  if (plan.tipo_plan === "mensual") return "Plan mensual";
  if (plan.tipo_plan === "individual") return "Sesión individual";
  if (plan.tipo_plan === "evaluacion") return "Evaluación";
  return plan.tipo_plan || "-";
}

function getSesionesPlan(plan) {
  if (!plan) return null;
  if (plan.tipo_plan === "sesiones") return plan.cantidad_sesiones || null;
  return null;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function MontekidoPacientesPage({ contextoNavegacion }) {
  const empresaId = getEmpresaId();

  const [vista, setVista] = useState("lista");
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState("");

  const [pacientes, setPacientes] = useState([]);
  const [familias, setFamilias] = useState([]);
  const [responsables, setResponsables] = useState([]);
  const [catalogos, setCatalogos] = useState([]);

  const [terapias, setTerapias] = useState([]);
  const [terapeutas, setTerapeutas] = useState([]);
  const [planes, setPlanes] = useState([]);
  const [precios, setPrecios] = useState([]);
  const [terapiaTerapeutas, setTerapiaTerapeutas] = useState([]);
  const [pacienteTerapias, setPacienteTerapias] = useState([]);
  const [pacienteTerapiaTerapeutas, setPacienteTerapiaTerapeutas] = useState([]);
  const [pacienteRelaciones, setPacienteRelaciones] = useState([]);

  const [pacienteEditando, setPacienteEditando] = useState(null);
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [dropEstado, setDropEstado] = useState(false);
  const [dropFamilia, setDropFamilia] = useState(false);
  const [dropGenero, setDropGenero] = useState(false);
  const [dropCondicion, setDropCondicion] = useState(false);
  const [dropTerapia, setDropTerapia] = useState(false);
  const [filtroTerapia, setFiltroTerapia] = useState("todas");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [filtroFamilia, setFiltroFamilia] = useState("todas");
  const [filtroGenero, setFiltroGenero] = useState("todos");
  const [filtroCondicion, setFiltroCondicion] = useState("todas");

  const cerrarDropsFiltros = () => {
    setDropEstado(false);
    setDropFamilia(false);
    setDropGenero(false);
    setDropCondicion(false);
    setDropTerapia(false);
  };

  const cargarDatos = async () => {
    if (!empresaId) return;

    setCargando(true);
    setMensaje("");

    const [
      pacientesRes,
      familiasRes,
      responsablesRes,
      catalogosRes,
      terapiasRes,
      terapeutasRes,
      planesRes,
      preciosRes,
      terapiaTerapeutasRes,
      pacienteTerapiasRes,
      pacienteTerapiaTerapeutasRes,
      pacienteRelacionesRes,
    ] = await Promise.all([
      supabase
        .schema("erp_montekido")
        .from("pacientes")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("created_at", { ascending: false }),

      supabase
        .schema("erp_montekido")
        .from("familias")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre_familia", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("familia_responsables")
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
        .in("tipo", ["genero", "condicion_paciente", "relacion_familiar", "tipo_documento", "tipo_plan"])
        .order("orden", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("terapias")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("terapeutas")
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
        .eq("activo", true),

      supabase
        .schema("erp_montekido")
        .from("terapeuta_terapias")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true),

      supabase
        .schema("erp_montekido")
        .from("paciente_terapias")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true),

      supabase
        .schema("erp_montekido")
        .from("paciente_terapia_terapeutas")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true),

      supabase
        .schema("erp_montekido")
        .from("paciente_familia_relaciones")
        .select("*")
        .eq("empresa_id", empresaId),
    ]);

    if (pacientesRes.error) {
      console.error(pacientesRes.error);
      setMensaje(pacientesRes.error.message || "No se pudieron cargar pacientes.");
      setPacientes([]);
    } else {
      setPacientes(pacientesRes.data || []);
    }

    if (familiasRes.error) console.error(familiasRes.error);
    if (responsablesRes.error) console.error(responsablesRes.error);
    if (catalogosRes.error) console.error(catalogosRes.error);
    if (terapiasRes.error) console.error(terapiasRes.error);
    if (terapeutasRes.error) console.error(terapeutasRes.error);
    if (planesRes.error) console.error(planesRes.error);
    if (preciosRes.error) console.error(preciosRes.error);
    if (terapiaTerapeutasRes.error) console.error(terapiaTerapeutasRes.error);
    if (pacienteTerapiasRes.error) console.error(pacienteTerapiasRes.error);
    if (pacienteTerapiaTerapeutasRes.error) console.error(pacienteTerapiaTerapeutasRes.error);
    if (pacienteRelacionesRes.error) console.error(pacienteRelacionesRes.error);

    setFamilias(familiasRes.data || []);
    setResponsables(responsablesRes.data || []);
    setCatalogos(catalogosRes.data || []);
    setTerapias(terapiasRes.data || []);
    setTerapeutas(terapeutasRes.data || []);
    setPlanes(planesRes.data || []);
    setPrecios(preciosRes.data || []);
    setTerapiaTerapeutas(terapiaTerapeutasRes.data || []);
    setPacienteTerapias(pacienteTerapiasRes.data || []);
    setPacienteTerapiaTerapeutas(pacienteTerapiaTerapeutasRes.data || []);
    setPacienteRelaciones(pacienteRelacionesRes.data || []);

    setCargando(false);
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const familiaMap = useMemo(() => Object.fromEntries(familias.map((f) => [f.id, f])), [familias]);
  const terapiaMap = useMemo(() => Object.fromEntries(terapias.map((t) => [t.id, t])), [terapias]);
  const planMap = useMemo(() => Object.fromEntries(planes.map((p) => [p.id, p])), [planes]);
  const precioMap = useMemo(() => Object.fromEntries(precios.map((p) => [p.id, p])), [precios]);
  const tipoPlanOptions = useMemo(
    () => catalogosToOptions(catalogos, "tipo_plan", TIPOS_PLAN_BASE),
    [catalogos]
  );

  const generosFiltro = useMemo(() => {
    const fromCatalogo = catalogos
      .filter((item) => item.tipo === "genero" && item.activo !== false)
      .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))
      .map((item) => item.nombre)
      .filter(Boolean);

    return fromCatalogo.length ? fromCatalogo : GENEROS_BASE;
  }, [catalogos]);

  const condicionesFiltro = useMemo(() => {
    return catalogos
      .filter((item) => item.tipo === "condicion_paciente" && item.activo !== false)
      .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))
      .map((item) => item.nombre)
      .filter(Boolean);
  }, [catalogos]);

  const getTerapiasPaciente = (pacienteId) =>
    pacienteTerapias.filter((pt) => pt.paciente_id === pacienteId);

  const pacientesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    let resultado = pacientes;
    if (filtroTerapia === "sin_terapia") {
      const idsConTerapia = new Set(pacienteTerapias.map((pt) => pt.paciente_id));
      resultado = resultado.filter((p) => !idsConTerapia.has(p.id));
    } else if (filtroTerapia !== "todas") {
      const ids = new Set(pacienteTerapias.filter((pt) => pt.terapia_id === filtroTerapia).map((pt) => pt.paciente_id));
      resultado = resultado.filter((p) => ids.has(p.id));
    }
    if (filtroEstado === "activos") resultado = resultado.filter((p) => p.activo !== false);
    if (filtroEstado === "inactivos") resultado = resultado.filter((p) => p.activo === false);

    if (filtroFamilia !== "todas") {
      const idsRelacionados = new Set(
        pacienteRelaciones
          .filter((rel) => rel.familia_id === filtroFamilia && rel.activo !== false)
          .map((rel) => rel.paciente_id)
      );
      resultado = resultado.filter((p) => p.familia_id === filtroFamilia || idsRelacionados.has(p.id));
    }

    if (filtroGenero !== "todos") {
      resultado = resultado.filter((p) => String(p.genero || "").toLowerCase() === String(filtroGenero).toLowerCase());
    }

    if (filtroCondicion !== "todas") {
      resultado = resultado.filter((p) =>
        String(p.condiciones || "")
          .toLowerCase()
          .includes(String(filtroCondicion).toLowerCase())
      );
    }

    if (!q) return resultado;

    return resultado.filter((p) => {
      const familia = familiaMap[p.familia_id]?.nombre_familia || "";
      const familiasRelacionadas = pacienteRelaciones
        .filter((rel) => rel.paciente_id === p.id && rel.activo !== false)
        .map((rel) => familiaMap[rel.familia_id]?.nombre_familia)
        .filter(Boolean)
        .join(" ");
      const terapiasTexto = getTerapiasPaciente(p.id)
        .map((pt) => terapiaMap[pt.terapia_id]?.nombre)
        .join(" ");

      return [p.nombre, p.genero, p.condiciones, p.observaciones, familia, familiasRelacionadas, terapiasTexto]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [busqueda, pacientes, familiaMap, terapiaMap, pacienteTerapias, pacienteRelaciones, filtroTerapia, filtroEstado, filtroFamilia, filtroGenero, filtroCondicion]);

  const abrirNuevo = () => {
    setPacienteEditando(null);
    setVista("form");
  };

  const abrirEditar = (paciente) => {
    setPacienteEditando(paciente);
    setVista("form");
  };

  useEffect(() => {
    const pacienteId =
      contextoNavegacion?.id ||
      contextoNavegacion?.raw?.paciente_id ||
      contextoNavegacion?.raw?.pacienteId ||
      null;

    const action = String(contextoNavegacion?.action || contextoNavegacion?.raw?.action || "").toLowerCase();
    const debeAbrir = ["abrir_paciente", "editar", "ver", "view"].includes(action);

    if (!pacienteId || !debeAbrir || !pacientes.length) return;

    const paciente = pacientes.find((p) => p.id === pacienteId);
    if (!paciente) {
      setMensaje("No encontré el paciente seleccionado desde Cobros.");
      return;
    }

    setPacienteEditando(paciente);
    setVista("form");
  }, [contextoNavegacion?.ts, contextoNavegacion?.id, pacientes]);

  useEffect(() => {
    const filtros = contextoNavegacion?.filtros || contextoNavegacion?.raw?.filtros || {};
    const familiaId = filtros.familiaId || filtros.familia_id || null;
    const busquedaFiltro = filtros.busqueda ?? filtros.search ?? filtros.texto ?? undefined;

    if (familiaId) {
      setFiltroFamilia(familiaId);

      const familia = familias.find((f) => f.id === familiaId);
      const nombreFamilia = familia?.nombre_familia || busquedaFiltro || "";

      if (nombreFamilia) {
        setBusqueda(nombreFamilia);
      }

      return;
    }

    if (busquedaFiltro !== undefined) {
      setBusqueda(busquedaFiltro);
    }
  }, [contextoNavegacion?.ts, familias]);

  if (vista === "form") {
    return (
      <PacienteForm
        empresaId={empresaId}
        paciente={pacienteEditando}
        pacientes={pacientes}
        familias={familias}
        setFamilias={setFamilias}
        responsables={responsables}
        catalogos={catalogos}
        setCatalogos={setCatalogos}
        terapias={terapias}
        terapeutas={terapeutas}
        planes={planes}
        precios={precios}
        tipoPlanOptions={tipoPlanOptions}
        terapiaTerapeutas={terapiaTerapeutas}
        pacienteTerapias={pacienteTerapias}
        pacienteTerapiaTerapeutas={pacienteTerapiaTerapeutas}
        pacienteRelaciones={pacienteRelaciones}
        onRefrescar={cargarDatos}
        onTerapiasCreadas={(nuevas, pacienteId) => {
          setPacienteTerapias(prev => [
            ...prev.filter(pt => pt.paciente_id !== pacienteId),
            ...nuevas,
          ]);
        }}
        onVolver={() => {
          setVista("lista");
          setPacienteEditando(null);
        }}
        onGuardado={() => {
          setVista("lista");
          setPacienteEditando(null);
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
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Montekido</p>
            <h1 className="text-2xl font-black">Pacientes</h1>
          </div>

          {/* Searchbar estilo Odoo */}
          <div className="relative flex min-w-0 w-[420px] items-center border-b-2 border-slate-200 focus-within:border-cyan-500 transition-colors">
            <div className="flex flex-1 flex-wrap items-center gap-1 px-1 py-1">
              {filtroEstado !== "todos" && (
                <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-black text-cyan-700">
                  {filtroEstado === "activos" ? "Activos" : "Inactivos"}
                  <button type="button" onClick={() => setFiltroEstado("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                </span>
              )}
              {filtroTerapia !== "todas" && (
                <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-black text-slate-700">
                  {terapias.find((t) => t.id === filtroTerapia)?.nombre || "Terapia"}
                  <button type="button" onClick={() => setFiltroTerapia("todas")} className="ml-0.5 text-slate-400 hover:text-slate-900">&times;</button>
                </span>
              )}
              {filtroFamilia !== "todas" && (
                <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-black text-cyan-700">
                  Familia: {familiaMap[filtroFamilia]?.nombre_familia || "Familia"}
                  <button type="button" onClick={() => { setFiltroFamilia("todas"); setBusqueda(""); }} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                </span>
              )}
              {filtroGenero !== "todos" && (
                <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-black text-slate-700">
                  Género: {filtroGenero}
                  <button type="button" onClick={() => setFiltroGenero("todos")} className="ml-0.5 text-slate-400 hover:text-slate-900">&times;</button>
                </span>
              )}
              {filtroCondicion !== "todas" && (
                <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-black text-slate-700">
                  Condición: {filtroCondicion}
                  <button type="button" onClick={() => setFiltroCondicion("todas")} className="ml-0.5 text-slate-400 hover:text-slate-900">&times;</button>
                </span>
              )}
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onFocus={() => setDropdownAbierto(true)}
                placeholder="Buscar paciente, familia, terapia..."
                className="flex-1 bg-transparent text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400 min-w-[160px] py-0.5"
              />
            </div>
            <button type="button" onClick={() => setDropdownAbierto((v) => !v)}
              className="flex h-full items-center px-2 text-slate-400 hover:text-slate-600">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {dropdownAbierto && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => {
                    setDropdownAbierto(false);
                    cerrarDropsFiltros();
                  }}
                />
                <div className="absolute left-0 top-full z-20 mt-1 min-w-[500px] rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="grid grid-cols-3 divide-x divide-slate-100">
                    <div className="p-4">
                      <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">Filtros</p>
                      {[
                        { label: "Todos", value: "todos" },
                        { label: "Activos", value: "activos" },
                        { label: "Inactivos", value: "inactivos" },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setFiltroEstado(opt.value);
                          }}
                          className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-semibold transition ${filtroEstado === opt.value ? "bg-cyan-50 font-black text-cyan-700" : "text-slate-700 hover:bg-slate-50"}`}
                        >
                          {opt.label}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => {
                          setFiltroEstado("todos");
                          setFiltroFamilia("todas");
                          setFiltroGenero("todos");
                          setFiltroCondicion("todas");
                          setFiltroTerapia("todas");
                          setBusqueda("");
                          cerrarDropsFiltros();
                        }}
                        className="mt-4 rounded-lg border border-slate-200 px-3 py-2 text-xs font-black text-slate-600 transition hover:bg-slate-50"
                      >
                        Limpiar filtros
                      </button>
                    </div>

                    <div className="p-4">
                      <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">Datos</p>

                      <p className="mb-1 text-xs font-bold text-slate-400">Familia</p>
                      <div className="relative mb-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDropFamilia((v) => !v);
                            setDropGenero(false);
                            setDropCondicion(false);
                            setDropTerapia(false);
                          }}
                          className="flex h-8 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-400"
                        >
                          <span className="truncate">{filtroFamilia === "todas" ? "Todas" : familiaMap[filtroFamilia]?.nombre_familia || "Familia"}</span>
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 shrink-0 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                        </button>
                        {dropFamilia && (
                          <div className="absolute left-0 top-full z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                            <button
                              type="button"
                              onClick={() => {
                                setFiltroFamilia("todas");
                                setBusqueda("");
                                setDropFamilia(false);
                              }}
                              className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroFamilia === "todas" ? "font-black text-cyan-700" : "text-slate-700"}`}
                            >
                              Todas las familias
                            </button>
                            {familias.map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => {
                                  setFiltroFamilia(f.id);
                                  setBusqueda(f.nombre_familia || "");
                                  setDropFamilia(false);
                                }}
                                className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroFamilia === f.id ? "font-black text-cyan-700" : "text-slate-700"}`}
                              >
                                {f.nombre_familia || "Sin nombre"}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <p className="mb-1 text-xs font-bold text-slate-400">Género</p>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDropGenero((v) => !v);
                            setDropFamilia(false);
                            setDropCondicion(false);
                            setDropTerapia(false);
                          }}
                          className="flex h-8 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-400"
                        >
                          <span>{filtroGenero === "todos" ? "Todos los géneros" : filtroGenero}</span>
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                        </button>
                        {dropGenero && (
                          <div className="absolute left-0 top-full z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                            <button
                              type="button"
                              onClick={() => { setFiltroGenero("todos"); setDropGenero(false); }}
                              className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroGenero === "todos" ? "font-black text-cyan-700" : "text-slate-700"}`}
                            >
                              Todos
                            </button>
                            {generosFiltro.map((g) => (
                              <button
                                key={g}
                                type="button"
                                onClick={() => { setFiltroGenero(g); setDropGenero(false); }}
                                className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroGenero === g ? "font-black text-cyan-700" : "text-slate-700"}`}
                              >
                                {g}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="p-4">
                      <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">Por</p>

                      <p className="mb-1 text-xs font-bold text-slate-400">Condición</p>
                      <div className="relative mb-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDropCondicion((v) => !v);
                            setDropFamilia(false);
                            setDropGenero(false);
                            setDropTerapia(false);
                          }}
                          className="flex h-8 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-400"
                        >
                          <span className="truncate">{filtroCondicion === "todas" ? "Todas" : filtroCondicion}</span>
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 shrink-0 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                        </button>
                        {dropCondicion && (
                          <div className="absolute left-0 top-full z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                            <button
                              type="button"
                              onClick={() => { setFiltroCondicion("todas"); setDropCondicion(false); }}
                              className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroCondicion === "todas" ? "font-black text-cyan-700" : "text-slate-700"}`}
                            >
                              Todas
                            </button>
                            {condicionesFiltro.map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => { setFiltroCondicion(c); setDropCondicion(false); }}
                                className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroCondicion === c ? "font-black text-cyan-700" : "text-slate-700"}`}
                              >
                                {c}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <p className="mb-1 text-xs font-bold text-slate-400">Terapia</p>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDropTerapia((v) => !v);
                            setDropFamilia(false);
                            setDropGenero(false);
                            setDropCondicion(false);
                          }}
                          className="flex h-8 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-400"
                        >
                          <span className="truncate">{filtroTerapia === "todas" ? "Todas" : filtroTerapia === "sin_terapia" ? "Sin terapia asignada" : terapias.find((t) => t.id === filtroTerapia)?.nombre || "Todas"}</span>
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 shrink-0 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                        </button>
                        {dropTerapia && (
                          <div className="absolute left-0 top-full z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                            <button
                              type="button"
                              onClick={() => { setFiltroTerapia("todas"); setDropTerapia(false); }}
                              className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroTerapia === "todas" ? "font-black text-cyan-700" : "text-slate-700"}`}
                            >
                              Todas las terapias
                            </button>
                            <button
                              type="button"
                              onClick={() => { setFiltroTerapia("sin_terapia"); setDropTerapia(false); }}
                              className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroTerapia === "sin_terapia" ? "font-black text-cyan-700" : "text-slate-700"}`}
                            >
                              Sin terapia asignada
                            </button>
                            {terapias.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => { setFiltroTerapia(t.id); setDropTerapia(false); }}
                                className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroTerapia === t.id ? "font-black text-cyan-700" : "text-slate-700"}`}
                              >
                                {t.nombre}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setDropdownAbierto(false);
                            cerrarDropsFiltros();
                          }}
                          className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-black text-white shadow-sm transition hover:bg-slate-800"
                        >
                          Listo
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-500">{pacientesFiltrados.length} pacientes</span>
            <button type="button" onClick={abrirNuevo}
              className="h-9 rounded-xl bg-slate-950 px-4 text-xs font-black text-white shadow-sm hover:bg-slate-800">
              + Nuevo paciente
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
            Cargando pacientes...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-950 text-white">
                  <th className="px-4 py-3 text-left text-xs font-black">Paciente</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Familia</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Edad</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Terapias / planes</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Condición</th>
                  <th className="px-4 py-3 text-right text-xs font-black">Acción</th>
                </tr>
              </thead>

              <tbody>
                {pacientesFiltrados.map((paciente) => {
                  const familia = familiaMap[paciente.familia_id];
                  const asignadas = getTerapiasPaciente(paciente.id);

                  return (
                    <tr key={paciente.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar src={paciente.foto_url} nombre={paciente.nombre} />
                          <div>
                            <p className="font-black text-slate-900">{paciente.nombre}</p>
                            <p className="text-xs font-bold text-slate-500">
                              {paciente.genero || "Sin género"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 font-bold text-slate-700">
                        {familia?.nombre_familia || "Sin familia"}
                      </td>

                      <td className="px-4 py-3 font-black">
                        {paciente.fecha_nacimiento ? `${calcularEdad(paciente.fecha_nacimiento)} años` : "-"}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {asignadas.length ? (
                            asignadas.map((pt) => {
                              const terapia = terapiaMap[pt.terapia_id];
                              const precio = precioMap[pt.terapia_plan_precio_id];
                              const plan = planMap[pt.plan_base_id || precio?.plan_base_id];
                              const tipoPlanCodigo = getTipoPlanCodigoFlexible(pt, precio, plan);
                              const tipoPlanLabel = getTipoPlanLabelFlexible(tipoPlanOptions, tipoPlanCodigo, plan);

                              return (
                                <span
                                  key={pt.id}
                                  className="rounded-full bg-cyan-50 px-2 py-1 text-[11px] font-black text-cyan-700"
                                >
                                  {terapia?.nombre || "Terapia"}{tipoPlanLabel ? ` · ${tipoPlanLabel}` : ""}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-xs font-bold text-slate-400">Sin terapias</span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 text-sm font-semibold text-slate-600">
                        {paciente.condiciones || paciente.observaciones || "-"}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => abrirEditar(paciente)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-700 hover:bg-slate-100"
                        >
                          Ver / editar expediente
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {pacientesFiltrados.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                      No hay pacientes registrados.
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

function PacienteForm({
  empresaId,
  paciente,
  pacientes,
  familias,
  setFamilias,
  responsables,
  catalogos,
  setCatalogos,
  terapias,
  terapeutas = [],
  planes,
  precios,
  tipoPlanOptions = TIPOS_PLAN_BASE,
  terapiaTerapeutas = [],
  pacienteTerapias,
  pacienteTerapiaTerapeutas = [],
  pacienteRelaciones = [],
  onRefrescar,
  onVolver,
  onGuardado,
  onTerapiasCreadas,
}) {
  const [tab, setTab] = useState("datos");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const [modalSelector, setModalSelector] = useState(null);
  const [modalCondiciones, setModalCondiciones] = useState(false);
  const [modalDias, setModalDias] = useState(null);
  const [modalTerapeutas, setModalTerapeutas] = useState(null);
  const [modalArranque, setModalArranque] = useState(null);
  const [modalNuevoMiembro, setModalNuevoMiembro] = useState(false);

  const [puedeEditarPrecioEspecial, setPuedeEditarPrecioEspecial] = useState(() =>
    usuarioPuedeEditarPreciosEspecialesSync()
  );

  useEffect(() => {
    const cargarPermisoPrecioEspecial = async () => {
      try {
        if (usuarioPuedeEditarPreciosEspecialesSync()) {
          setPuedeEditarPrecioEspecial(true);
          return;
        }

        const { data: authData } = await supabase.auth.getUser();
        const userId = authData?.user?.id;

        if (!empresaId || !userId) return;

        const { data, error } = await supabase
          .from("empresa_usuarios")
          .select("rol, permisos, activo")
          .eq("empresa_id", empresaId)
          .eq("user_id", userId)
          .maybeSingle();

        if (error) {
          console.error(error);
          return;
        }

        const rol = normalizarRolUsuario(data?.rol);
        const permisos = data?.permisos || {};

        setPuedeEditarPrecioEspecial(
          data?.activo !== false &&
            (["owner", "super_owner", "superowner", "propietario"].includes(rol) ||
              permisosPermitenPrecioEspecial(permisos))
        );
      } catch (error) {
        console.error(error);
      }
    };

    cargarPermisoPrecioEspecial();
  }, [empresaId]);

  const [relacionesLocales, setRelacionesLocales] = useState(() => pacienteRelaciones || []);

  const [form, setForm] = useState(() => ({
    nombre: paciente?.nombre || "",
    fechaNacimiento: paciente?.fecha_nacimiento || "",
    genero: paciente?.genero || "",
    familiaId: paciente?.familia_id || "",
    condiciones: paciente?.condiciones || "",
    observaciones: paciente?.observaciones || "",
    fotoUrl: paciente?.foto_url || "",
  }));

  const [terapiaLineas, setTerapiaLineas] = useState(() => {
    if (!paciente?.id) return [];

    return pacienteTerapias
      .filter((pt) => pt.paciente_id === paciente.id)
      .map((pt) => ({
        id: pt.id || crypto.randomUUID(),
        dbId: pt.id,
        terapiaPlanPrecioId: pt.terapia_plan_precio_id || "",
        terapiaId: pt.terapia_id || "",
        planBaseId: pt.plan_base_id || "",
        tipoPlanCodigo: getTipoPlanCodigoFlexible(
          pt,
          precios.find((precio) => precio.id === pt.terapia_plan_precio_id),
          planes.find((plan) => plan.id === pt.plan_base_id)
        ),
        precioBase: pt.precio_base ?? "",
        precioEspecial: pt.precio_especial ?? pt.precio_personalizado ?? "",
        precioEvaluacion: pt.precio_evaluacion ?? pt.metadata?.precio_evaluacion ?? "",
        cantidadSesiones: pt.cantidad_sesiones ?? "",
        dias: normalizarArray(pt.dias_autorizados),
        terapeutasIds: pacienteTerapiaTerapeutas
          .filter((rel) => rel.paciente_terapia_id === pt.id && rel.activo !== false)
          .map((rel) => rel.terapeuta_id)
          .filter(Boolean),
        horaPreferida: pt.hora_preferida || pt.horarios_autorizados?.[0]?.hora || "",
        fechaInicio: pt.fecha_inicio || "",
        planNumeroActual: pt.plan_numero_actual ?? pt.metadata?.plan_numero_actual ?? 1,
        proximaSesionNumero: pt.proxima_sesion_numero ?? pt.metadata?.proxima_sesion_numero ?? 1,
        sesionesConsumidas: pt.sesiones_consumidas ?? pt.metadata?.sesiones_consumidas ?? 0,
        mesNumeroActual: pt.mes_numero_actual ?? pt.metadata?.mes_numero_actual ?? pt.plan_numero_actual ?? 1,
        evaluacionInicialCompletada: Boolean(pt.evaluacion_inicial_completada ?? pt.metadata?.evaluacion_inicial_completada ?? false),
        arranqueManual: Boolean(pt.arranque_manual ?? pt.metadata?.arranque_manual ?? false),
        fechaInicioPlan: pt.metadata?.fecha_inicio_plan || "",
        observacion: pt.observaciones || pt.horarios_autorizados?.[0]?.observacion || "",
      }));
  });

  const generos = useMemo(() => {
    const fromCatalogo = catalogos
      .filter((item) => item.tipo === "genero" && item.activo !== false)
      .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))
      .map((item) => item.nombre)
      .filter(Boolean);

    return fromCatalogo.length ? fromCatalogo : GENEROS_BASE;
  }, [catalogos]);

  const condiciones = useMemo(() => {
    return catalogos
      .filter((item) => item.tipo === "condicion_paciente" && item.activo !== false)
      .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))
      .map((item) => item.nombre)
      .filter(Boolean);
  }, [catalogos]);

  const relacionesFamiliares = useMemo(() => {
    const fromCatalogo = catalogos
      .filter((item) => item.tipo === "relacion_familiar" && item.activo !== false)
      .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))
      .map((item) => item.nombre)
      .filter(Boolean);

    return fromCatalogo.length ? fromCatalogo : ["Mamá", "Papá", "Hermano/a", "Primo/a", "Encargado/a", "Otro"];
  }, [catalogos]);

  const tiposDocumento = useMemo(() => {
    const fromCatalogo = catalogos
      .filter((item) => item.tipo === "tipo_documento" && item.activo !== false)
      .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))
      .map((item) => item.nombre)
      .filter(Boolean);

    return fromCatalogo.length ? fromCatalogo : ["DUI", "NIT", "Pasaporte", "Carnet de Residencia", "Otro"];
  }, [catalogos]);

  const responsablesFamilia = useMemo(() => {
    if (!form.familiaId) return [];
    return responsables.filter((r) => r.familia_id === form.familiaId);
  }, [responsables, form.familiaId]);

  const opcionesFamilias = familias.map((f) => ({
    id: f.id,
    label: f.nombre_familia,
    sublabel: f.codigo || "",
  }));

  const opcionesPrecioTerapia = precios.map((precio) => {
    const terapia = terapias.find((item) => item.id === precio.terapia_id);
    const plan = planes.find((item) => item.id === precio.plan_base_id);
    const tipoPlanCodigo = getTipoPlanCodigoFlexible(null, precio, plan);
    const tipoPlanLabel = getTipoPlanLabelFlexible(tipoPlanOptions, tipoPlanCodigo, plan);
    const sesiones = getCantidadSesionesFlexible(tipoPlanOptions, tipoPlanCodigo, plan);

    return {
      id: precio.id,
      label: `${terapia?.nombre || "Terapia"} · ${tipoPlanLabel || "Tipo de plan"}`,
      sublabel: `${money(precio.precio)}${sesiones ? ` · ${sesiones} sesiones` : ""}`,
    };
  });

  const setCampo = (campo, value) => {
    setForm((prev) => ({ ...prev, [campo]: value }));
  };

  const crearCatalogo = async (tipo, nombre) => {
    const limpio = String(nombre || "").trim();
    if (!limpio) return null;

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("catalogos")
      .insert({
        empresa_id: empresaId,
        tipo,
        nombre: limpio,
        orden: catalogos.filter((item) => item.tipo === tipo).length + 1,
        activo: true,
      })
      .select("*")
      .single();

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo crear el valor.");
      return null;
    }

    setCatalogos((prev) => [...prev, data]);
    return data.nombre;
  };

  const crearFamilia = async (nombre) => {
    const limpio = String(nombre || "").trim();
    if (!limpio) return null;

    const nombreFamilia = limpio.toLowerCase().startsWith("familia")
      ? limpio
      : `Familia ${limpio}`;

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("familias")
      .insert({
        empresa_id: empresaId,
        nombre_familia: nombreFamilia,
        activo: true,
      })
      .select("*")
      .single();

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo crear la familia.");
      return null;
    }

    setFamilias((prev) => [...prev, data]);
    return data.id;
  };

  const abrirGenero = () => {
    setModalSelector({
      titulo: "Seleccionar género",
      opciones: generos.map((g) => ({ id: g, label: g })),
      valorActual: form.genero,
      permitirCrear: true,
      placeholderCrear: "Crear género",
      onCreate: async (nombre) => {
        const nuevo = await crearCatalogo("genero", nombre);
        if (nuevo) setCampo("genero", nuevo);
      },
      onSelect: (value) => setCampo("genero", value),
    });
  };

  const abrirCondicion = () => {
    setModalCondiciones(true);
  };

  const abrirFamilia = () => {
    setModalSelector({
      titulo: "Seleccionar familia",
      opciones: opcionesFamilias,
      valorActual: form.familiaId,
      permitirCrear: true,
      placeholderCrear: "Crear familia",
      onCreate: async (nombre) => {
        const nuevoId = await crearFamilia(nombre);
        if (nuevoId) setCampo("familiaId", nuevoId);
      },
      onSelect: (value) => setCampo("familiaId", value),
    });
  };

  const agregarTerapia = () => {
    setTerapiaLineas((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        terapiaPlanPrecioId: "",
        terapiaId: "",
        planBaseId: "",
        tipoPlanCodigo: "",
        precioBase: "",
        precioEspecial: "",
        precioEvaluacion: "",
        cantidadSesiones: "",
        dias: [],
        terapeutasIds: [],
        horaPreferida: "",
        fechaInicio: "",
        planNumeroActual: 1,
        proximaSesionNumero: 1,
        sesionesConsumidas: 0,
        mesNumeroActual: 1,
        evaluacionInicialCompletada: false,
        arranqueManual: false,
        fechaInicioPlan: "",
        observacion: "",
      },
    ]);
  };

  const seleccionarPrecioTerapia = (lineaId, precioId) => {
    const precio = precios.find((item) => item.id === precioId);
    const plan = planes.find((item) => item.id === precio?.plan_base_id);
    const terapia = terapias.find((item) => item.id === precio?.terapia_id);
    const tipoPlanCodigo = getTipoPlanCodigoFlexible(null, precio, plan);
    const sesiones = getCantidadSesionesFlexible(tipoPlanOptions, tipoPlanCodigo, plan);

    setTerapiaLineas((prev) =>
      prev.map((linea) =>
        linea.id === lineaId
          ? {
              ...linea,
              terapiaPlanPrecioId: precio?.id || "",
              terapiaId: precio?.terapia_id || "",
              planBaseId: precio?.plan_base_id || "",
              tipoPlanCodigo,
              evaluacionInicialCompletada: terapiaTieneEvaluacionInicial(terapia)
                ? Boolean(linea.evaluacionInicialCompletada)
                : false,
              precioBase: precio?.precio ?? "",
              cantidadSesiones: sesiones || "",
              precioEspecial: "",
              precioEvaluacion: linea.precioEvaluacion || "",
              dias: normalizarArray(plan?.dias_sugeridos),
              terapeutasIds: normalizarArray(linea.terapeutasIds).filter((terapeutaId) =>
                terapeutaPuedeDarLinea(terapeutaId, {
                  ...linea,
                  terapiaPlanPrecioId: precio?.id || "",
                  terapiaId: precio?.terapia_id || "",
                  planBaseId: precio?.plan_base_id || "",
                  tipoPlanCodigo,
                })
              ),
              planNumeroActual: linea.planNumeroActual || 1,
              proximaSesionNumero: linea.proximaSesionNumero || 1,
              sesionesConsumidas: linea.sesionesConsumidas || 0,
              mesNumeroActual: linea.mesNumeroActual || 1,
              evaluacionInicialCompletada: linea.evaluacionInicialCompletada || false,
              arranqueManual: linea.arranqueManual || false,
            }
          : linea
      )
    );
  };

  const abrirTerapia = (linea) => {
    setModalSelector({
      titulo: "Seleccionar terapia + plan",
      opciones: opcionesPrecioTerapia,
      valorActual: linea.terapiaPlanPrecioId,
      permitirCrear: false,
      onSelect: (value) => seleccionarPrecioTerapia(linea.id, value),
    });
  };

  const actualizarLinea = (id, patch) => {
    setTerapiaLineas((prev) =>
      prev.map((linea) => {
        if (linea.id !== id) return linea;

        const siguiente = { ...linea, ...patch };

        const planNumero = normalizarNumero(
          patch.planNumeroActual ?? siguiente.planNumeroActual,
          1
        );
        const mesNumero = normalizarNumero(
          patch.mesNumeroActual ?? patch.planNumeroActual ?? siguiente.mesNumeroActual ?? planNumero,
          planNumero
        );
        const proximaSesion = normalizarNumero(
          patch.proximaSesionNumero ?? siguiente.proximaSesionNumero,
          1
        );

        return {
          ...siguiente,
          planNumeroActual: planNumero,
          mesNumeroActual: mesNumero,
          proximaSesionNumero: proximaSesion,
          sesionesConsumidas:
            patch.sesionesConsumidas !== undefined
              ? Number(patch.sesionesConsumidas || 0)
              : Number(siguiente.sesionesConsumidas || 0),
          arranqueManual: patch.arranqueManual !== undefined ? !!patch.arranqueManual : !!siguiente.arranqueManual,
          fechaInicioPlan: patch.fechaInicioPlan !== undefined ? (patch.fechaInicioPlan || null) : (siguiente.fechaInicioPlan || null),
        };
      })
    );
  };

  const eliminarLinea = (id) => {
    setTerapiaLineas((prev) => prev.filter((linea) => linea.id !== id));
  };

  const getReglasTerapeutaLinea = (linea) => {
    const precio = precios.find((p) => p.id === linea.terapiaPlanPrecioId);
    const terapiaId = linea.terapiaId || precio?.terapia_id || "";
    const planBaseId = linea.planBaseId || precio?.plan_base_id || "";
    const tipoPlanCodigo = linea.tipoPlanCodigo || getTipoPlanCodigoFlexible(null, precio, planMap[planBaseId]);

    if (!terapiaId) return [];

    return terapiaTerapeutas.filter((rel) => {
      if (rel.activo === false) return false;
      if (rel.terapia_id !== terapiaId) return false;

      // Si la regla tiene plan, precio o tipo de plan específico, también debe coincidir.
      // Si esos campos vienen vacíos, la terapeuta aplica a cualquier plan de esa terapia.
      const relPlanBaseId = rel.plan_base_id || rel.plan_id || "";
      const relPrecioId = rel.terapia_plan_precio_id || rel.precio_id || "";
      const relTipoPlanCodigo = rel.tipo_plan_codigo || rel.tipo_plan || rel.codigo_tipo_plan || "";

      if (relPrecioId && relPrecioId !== linea.terapiaPlanPrecioId) return false;
      if (relPlanBaseId && relPlanBaseId !== planBaseId) return false;
      if (relTipoPlanCodigo && tipoPlanCodigo && relTipoPlanCodigo !== tipoPlanCodigo) return false;

      return true;
    });
  };

  const terapeutaPuedeDarLinea = (terapeutaId, linea) =>
    getReglasTerapeutaLinea(linea).some((rel) => rel.terapeuta_id === terapeutaId);

  const getTerapeutasOpcionesLinea = (linea) => {
    const reglas = getReglasTerapeutaLinea(linea);
    const habilitados = new Set(reglas.map((rel) => rel.terapeuta_id).filter(Boolean));

    if (!linea.terapiaId && !linea.terapiaPlanPrecioId) {
      return [];
    }

    return terapeutas
      .filter((terapeuta) => habilitados.has(terapeuta.id))
      .map((terapeuta) => ({
        id: terapeuta.id,
        label: terapeuta.nombre,
        sublabel: "Habilitada para esta terapia",
      }));
  };

  const onFotoChange = async (file) => {
    if (!file) return;

    if (file.size > 900000) {
      setMensaje("La foto está muy pesada. Usá una imagen menor a 900KB.");
      return;
    }

    const dataUrl = await fileToDataUrl(file);
    setCampo("fotoUrl", dataUrl);
  };

  const guardarPaciente = async (e) => {
    e.preventDefault();
    setMensaje("");

    if (!empresaId) {
      setMensaje("No se encontró empresa activa.");
      return;
    }

    if (!form.nombre.trim()) {
      setMensaje("El nombre del paciente es obligatorio.");
      return;
    }

    setGuardando(true);

    const payload = {
      empresa_id: empresaId,
      familia_id: form.familiaId || null,
      nombre: form.nombre.trim(),
      fecha_nacimiento: form.fechaNacimiento || null,
      edad: form.fechaNacimiento ? calcularEdad(form.fechaNacimiento) : null,
      genero: form.genero || null,
      condiciones: condicionesToTexto(form.condiciones) || null,
      observaciones: form.observaciones || null,
      foto_url: form.fotoUrl || null,
      activo: true,
    };

    let pacienteId = paciente?.id || null;

    if (pacienteId) {
      const { error } = await supabase
        .schema("erp_montekido")
        .from("pacientes")
        .update(payload)
        .eq("id", pacienteId)
        .eq("empresa_id", empresaId);

      if (error) {
        console.error(error);
        setMensaje(error.message || "No se pudo actualizar el paciente.");
        setGuardando(false);
        return;
      }

      const terapiasPrevias = pacienteTerapias
        .filter((pt) => pt.paciente_id === pacienteId)
        .map((pt) => pt.id)
        .filter(Boolean);

      if (terapiasPrevias.length) {
        await supabase
          .schema("erp_montekido")
          .from("paciente_terapia_terapeutas")
          .delete()
          .eq("empresa_id", empresaId)
          .in("paciente_terapia_id", terapiasPrevias);
      }

      await supabase
        .schema("erp_montekido")
        .from("paciente_terapias")
        .delete()
        .eq("empresa_id", empresaId)
        .eq("paciente_id", pacienteId);
    } else {
      const { data, error } = await supabase
        .schema("erp_montekido")
        .from("pacientes")
        .insert(payload)
        .select("*")
        .single();

      if (error) {
        console.error(error);
        setMensaje(error.message || "No se pudo crear el paciente.");
        setGuardando(false);
        return;
      }

      pacienteId = data.id;
    }

    const lineasValidas = terapiaLineas.filter((linea) => linea.terapiaPlanPrecioId && linea.terapiaId);

    const terapiasInsert = lineasValidas.map((linea) => {
      const planActual = normalizarNumero(linea.planNumeroActual, 1);
      const mesActual = normalizarNumero(linea.mesNumeroActual || linea.planNumeroActual, planActual);
      const proximaSesion = normalizarNumero(linea.proximaSesionNumero, 1);
      const sesionesConsumidas = Number(
        linea.sesionesConsumidas !== "" && linea.sesionesConsumidas !== undefined
          ? linea.sesionesConsumidas
          : Math.max(0, proximaSesion - 1)
      );

      return {
      empresa_id: empresaId,
      paciente_id: pacienteId,
      terapia_id: linea.terapiaId,
      terapeuta_id: linea.terapeutasIds?.[0] || null,
      plan_base_id: linea.planBaseId || null,
      terapia_plan_precio_id: linea.terapiaPlanPrecioId || null,
      precio_base: linea.precioBase === "" ? null : Number(linea.precioBase),
      precio_especial: linea.precioEspecial === "" ? null : Number(linea.precioEspecial),
      precio_evaluacion: linea.precioEvaluacion === "" ? null : Number(linea.precioEvaluacion),
      precio_personalizado: linea.precioEspecial === "" ? null : Number(linea.precioEspecial),
      precio_personalizado_autorizado: linea.precioEspecial !== "",
      cantidad_sesiones: linea.cantidadSesiones === "" ? null : Number(linea.cantidadSesiones),
      frecuencia_dias_semana: linea.dias.length || null,
      dias_autorizados: linea.dias,
      hora_preferida: linea.horaPreferida || null,
      fecha_inicio: linea.fechaInicio || null,

      // Arranque manual para pacientes que ya vienen avanzados.
      plan_numero_actual: planActual,
      proxima_sesion_numero: proximaSesion,
      sesiones_consumidas: sesionesConsumidas,
      mes_numero_actual: mesActual,
      evaluacion_inicial_completada: !!linea.evaluacionInicialCompletada,
      arranque_manual: !!linea.arranqueManual,

      observaciones: linea.observacion || null,
      horarios_autorizados: [
        {
          hora: linea.horaPreferida || "",
          observacion: linea.observacion || "",
          terapeutas_ids: linea.terapeutasIds || [],
        },
      ],
      metadata: {
        arranque_manual: !!linea.arranqueManual,
        precio_evaluacion: linea.precioEvaluacion === "" ? null : Number(linea.precioEvaluacion),
        plan_numero_actual: planActual,
        proxima_sesion_numero: proximaSesion,
        sesiones_consumidas: sesionesConsumidas,
        mes_numero_actual: mesActual,
        evaluacion_inicial_completada: !!linea.evaluacionInicialCompletada,
        terapeutas_ids: linea.terapeutasIds || [],
        hora_preferida: linea.horaPreferida || null,
        tipo_plan_codigo: linea.tipoPlanCodigo || null,
          // Fecha de inicio real del período para pacientes que entran mediado el período
          fecha_inicio_plan: linea.fechaInicioPlan || null,
      },
      activo: true,
      };
    });

    if (terapiasInsert.length) {
      // PostgREST ignora el campo metadata en el INSERT (bug de schema cache con column_default).
      // Solución: insert sin metadata → luego UPDATE explícito de metadata por cada fila.
      const insertSinMeta = terapiasInsert.map(({ metadata, ...resto }) => resto);
      const { data: terapiasCreadas, error } = await supabase
        .schema("erp_montekido")
        .from("paciente_terapias")
        .insert(insertSinMeta)
        .select("*");

      if (error) {
        console.error(error);
        setMensaje(error.message || "Paciente guardado, pero falló terapias.");
        setGuardando(false);
        return;
      }

      // UPDATE separado para metadata (is_updatable=YES, funciona aunque el INSERT lo ignorara)
      if (terapiasCreadas?.length) {
        await Promise.all(
          terapiasCreadas.map((pt, idx) => {
            const meta = terapiasInsert[idx]?.metadata;
            if (!meta) return Promise.resolve();
            return supabase
              .schema("erp_montekido")
              .from("paciente_terapias")
              .update({ metadata: meta })
              .eq("id", pt.id)
              .eq("empresa_id", empresaId);
          })
        );
      }

      // Actualizar pacienteTerapias en memoria con las terapias recién guardadas.
      if (terapiasCreadas?.length) {
        onTerapiasCreadas?.(terapiasCreadas, pacienteId);
      }

      const terapeutasInsert = [];

      (terapiasCreadas || []).forEach((pt, index) => {
        const linea = lineasValidas[index];

        normalizarArray(linea?.terapeutasIds).forEach((terapeutaId) => {
          terapeutasInsert.push({
            empresa_id: empresaId,
            paciente_terapia_id: pt.id,
            terapia_id: pt.terapia_id,
            terapeuta_id: terapeutaId,
            activo: true,
          });
        });
      });

      if (terapeutasInsert.length) {
        const { error: terapeutasError } = await supabase
          .schema("erp_montekido")
          .from("paciente_terapia_terapeutas")
          .insert(terapeutasInsert);

        if (terapeutasError) {
          console.error(terapeutasError);
          setMensaje(terapeutasError.message || "Paciente guardado, pero falló la asignación de terapeutas.");
          setGuardando(false);
          return;
        }
      }
    }

    setGuardando(false);
    onGuardado?.();
  };

  const guardarRelacionPaciente = async (pacienteRelacionadoId, relacion) => {
    if (!paciente?.id || !form.familiaId) {
      setMensaje("Primero guardá el paciente para poder definir relaciones familiares.");
      return;
    }

    const limpio = String(relacion || "").trim();
    if (!limpio) return;

    const basePayload = {
      empresa_id: empresaId,
      familia_id: form.familiaId,
      paciente_id: paciente.id,
      paciente_relacionado_id: pacienteRelacionadoId,
      relacion: limpio,
    };

    const existente = relacionesLocales.find(
      (item) =>
        item.paciente_id === paciente.id &&
        item.paciente_relacionado_id === pacienteRelacionadoId
    );

    let error = null;
    let data = null;

    if (existente?.id) {
      const res = await supabase
        .schema("erp_montekido")
        .from("paciente_familia_relaciones")
        .update(basePayload)
        .eq("id", existente.id)
        .eq("empresa_id", empresaId)
        .select("*")
        .single();

      error = res.error;
      data = res.data;
    } else {
      const res = await supabase
        .schema("erp_montekido")
        .from("paciente_familia_relaciones")
        .insert(basePayload)
        .select("*")
        .single();

      error = res.error;
      data = res.data;
    }

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo guardar la relación.");
      return;
    }

    if (data) {
      setRelacionesLocales((prev) => {
        const sinAnterior = prev.filter(
          (item) =>
            !(
              item.paciente_id === paciente.id &&
              item.paciente_relacionado_id === pacienteRelacionadoId
            )
        );

        return [...sinAnterior, data];
      });
    }

    await onRefrescar?.();
  };

  const crearMiembroFamilia = async (payload) => {
    if (!form.familiaId) return;

    const nombre = String(payload.nombre || "").trim();
    if (!nombre) {
      setMensaje("El nombre del miembro es obligatorio.");
      return;
    }

    const { error } = await supabase
      .schema("erp_montekido")
      .from("familia_responsables")
      .insert({
        empresa_id: empresaId,
        familia_id: form.familiaId,
        nombre,
        relacion: payload.relacion || null,
        genero: payload.genero || null,
        tipo_documento: payload.tipoDocumento || null,
        dui: payload.numeroDocumento || null,
        numero_documento: payload.numeroDocumento || null,
        telefono: payload.telefono || null,
        email: payload.email || null,
        foto_url: payload.fotoUrl || null,
        es_principal: !!payload.esPrincipal,
        es_responsable_pago: !!payload.esResponsablePago,
        puede_retirar: !!payload.puedeRetirar,
        contacto_emergencia: !!payload.contactoEmergencia,
        activo: true,
      });

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo agregar el miembro.");
      return;
    }

    setModalNuevoMiembro(false);
    await onRefrescar?.();
  };

  const familiaSeleccionada = familias.find((f) => f.id === form.familiaId);

  return (
    <>
      <form onSubmit={guardarPaciente} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Montekido
            </p>
            <h1 className="text-2xl font-black">
              {paciente?.id ? "Editar expediente" : "Nuevo paciente"}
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
            ["familia", "Familia"],
            ["terapias", "Terapias asignadas"],
            ["observaciones", "Observaciones"],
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
              {tab === key && <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-full bg-cyan-500" />}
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
            <div className="grid gap-5 md:grid-cols-[180px_1fr]">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                <div className="mx-auto">
                  <Avatar src={form.fotoUrl} nombre={form.nombre || "Paciente"} size="xl" />
                </div>

                <label className="mt-4 inline-flex h-9 cursor-pointer items-center rounded-xl bg-slate-950 px-4 text-xs font-black text-white">
                  Subir foto
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => onFotoChange(e.target.files?.[0])}
                  />
                </label>

                {form.fotoUrl && (
                  <button
                    type="button"
                    onClick={() => setCampo("fotoUrl", "")}
                    className="mt-2 block w-full text-xs font-black text-rose-600"
                  >
                    Quitar foto
                  </button>
                )}
              </div>

              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                <InputLinea
                  label="Nombre del paciente"
                  value={form.nombre}
                  onChange={(value) => setCampo("nombre", value)}
                  placeholder="Nombre completo"
                  required
                />

                <InputLinea
                  label="Fecha de nacimiento"
                  type="date"
                  value={form.fechaNacimiento}
                  onChange={(value) => setCampo("fechaNacimiento", value)}
                />

                <ReadOnlyLinea
                  label="Edad"
                  value={form.fechaNacimiento ? `${calcularEdad(form.fechaNacimiento)} años` : "Automática"}
                />

                <CeldaModalSelector
                  label="Género"
                  value={form.genero}
                  placeholder="Seleccionar género"
                  onOpen={abrirGenero}
                />

                <CeldaModalSelector
                  label="Familia principal"
                  value={familiaSeleccionada?.nombre_familia}
                  placeholder="Seleccionar familia"
                  onOpen={abrirFamilia}
                />

                <CeldaModalSelector
                  label="Condición"
                  value={condicionesToTexto(form.condiciones)}
                  placeholder="Seleccionar una o más condiciones"
                  onOpen={abrirCondicion}
                />
              </div>
            </div>
          )}

          {tab === "familia" && (
            <FamiliaTab
              familiaId={form.familiaId}
              familia={familiaSeleccionada}
              responsablesFamilia={responsablesFamilia}
              pacientesFamilia={pacientes.filter((p) => p.familia_id === form.familiaId)}
              pacienteActualId={paciente?.id}
              pacienteRelaciones={relacionesLocales}
              relacionesFamiliares={relacionesFamiliares}
              onSeleccionarFamilia={abrirFamilia}
              onAgregarMiembro={() => setModalNuevoMiembro(true)}
              onGuardarRelacion={guardarRelacionPaciente}
            />
          )}

          {tab === "terapias" && (
            <TerapiasTab
              lineas={terapiaLineas}
              terapias={terapias}
              terapeutas={terapeutas}
              planes={planes}
              precios={precios}
              tipoPlanOptions={tipoPlanOptions}
              abrirTerapia={abrirTerapia}
              agregarTerapia={agregarTerapia}
              actualizarLinea={actualizarLinea}
              eliminarLinea={eliminarLinea}
              abrirDias={(linea) => setModalDias(linea)}
              abrirTerapeutas={(linea) =>
                setModalTerapeutas({
                  ...linea,
                  opciones: getTerapeutasOpcionesLinea(linea),
                })
              }
              abrirArranque={(linea) => setModalArranque(linea)}
              puedeEditarPrecioEspecial={puedeEditarPrecioEspecial}
            />
          )}

          {tab === "observaciones" && (
            <div className="grid gap-5">
              <TextAreaLinea
                label="Condiciones del paciente"
                value={form.condiciones}
                onChange={(value) => setCampo("condiciones", value)}
                placeholder="Condiciones especiales, diagnóstico, indicaciones..."
              />

              <TextAreaLinea
                label="Observaciones internas"
                value={form.observaciones}
                onChange={(value) => setCampo("observaciones", value)}
                placeholder="Notas internas para administración o terapeutas..."
              />
            </div>
          )}
        </div>
      </form>

      {modalCondiciones && (
        <MultiSelectorModal
          titulo="Seleccionar condiciones"
          opciones={condiciones.map((c) => ({ id: c, label: c }))}
          seleccionadas={normalizarArray(form.condiciones)}
          onClose={() => setModalCondiciones(false)}
          onSave={(seleccionadas) => {
            setCampo("condiciones", seleccionadas.join(", "));
            setModalCondiciones(false);
          }}
        />
      )}

      {modalSelector && (
        <SelectorModal
          {...modalSelector}
          onClose={() => setModalSelector(null)}
          onSelect={(value) => {
            modalSelector.onSelect?.(value);
            setModalSelector(null);
          }}
          onCreate={async (nombre) => {
            await modalSelector.onCreate?.(nombre);
            setModalSelector(null);
          }}
        />
      )}

      {modalArranque && (
        <ArranqueAgendaModal
          linea={modalArranque}
          terapias={terapias}
          planes={planes}
          precios={precios}
          tipoPlanOptions={tipoPlanOptions}
          terapeutas={terapeutas}
          opcionesPrecioTerapia={opcionesPrecioTerapia}
          abrirTerapia={() => abrirTerapia(modalArranque)}
          abrirDias={() => abrirDias(modalArranque)}
          abrirTerapeutas={() =>
            setModalTerapeutas({
              ...modalArranque,
              opciones: getTerapeutasOpcionesLinea(modalArranque),
            })
          }
          puedeEditarPrecioEspecial={puedeEditarPrecioEspecial}
          onClose={() => setModalArranque(null)}
          onSave={(patch) => {
            const lineaActualizada =
              terapiaLineas.find((linea) => linea.id === modalArranque.id) || modalArranque;

            const patchFinal = {
              ...patch,
              // Si días/terapeutas se seleccionaron desde un modal encima,
              // preservamos lo último del estado padre.
              dias: lineaActualizada.dias || patch.dias || [],
              terapeutasIds: lineaActualizada.terapeutasIds || patch.terapeutasIds || [],
            };

            actualizarLinea(modalArranque.id, patchFinal);
            setModalArranque((prev) => (prev ? { ...prev, ...patchFinal } : prev));

            setModalArranque(null);
          }}
        />
      )}

      {modalDias && (
        <MultiSelectorModal
          titulo="Seleccionar días autorizados"
          opciones={DIAS.map((d) => ({ id: d, label: d }))}
          seleccionadas={modalDias.dias}
          onClose={() => setModalDias(null)}
          onSave={(dias) => {
            actualizarLinea(modalDias.id, { dias });

            if (modalArranque?.id === modalDias.id) {
              setModalArranque((prev) =>
                prev
                  ? {
                      ...prev,
                      dias,
                    }
                  : prev
              );
            }

            setModalDias(null);
          }}
        />
      )}

      {modalTerapeutas && (
        <MultiSelectorModal
          titulo="Seleccionar terapeutas autorizados"
          opciones={modalTerapeutas.opciones || []}
          seleccionadas={modalTerapeutas.terapeutasIds || []}
          onClose={() => setModalTerapeutas(null)}
          onSave={(terapeutasIds) => {
            actualizarLinea(modalTerapeutas.id, { terapeutasIds });

            if (modalArranque?.id === modalTerapeutas.id) {
              setModalArranque((prev) =>
                prev
                  ? {
                      ...prev,
                      terapeutasIds,
                    }
                  : prev
              );
            }

            setModalTerapeutas(null);
          }}
        />
      )}

      {modalNuevoMiembro && (
        <NuevoMiembroFamiliaModal
          relaciones={relacionesFamiliares}
          generos={generos}
          tiposDocumento={tiposDocumento}
          onClose={() => setModalNuevoMiembro(false)}
          onSave={crearMiembroFamilia}
        />
      )}
    </>
  );
}

function FamiliaTab({
  familiaId,
  familia,
  responsablesFamilia,
  pacientesFamilia = [],
  pacienteActualId,
  pacienteRelaciones = [],
  relacionesFamiliares = [],
  onSeleccionarFamilia,
  onAgregarMiembro,
  onGuardarRelacion,
}) {
  const [modalRelacion, setModalRelacion] = useState(null);

  if (!familiaId) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
        <p className="font-black text-slate-700">Primero seleccioná una familia principal.</p>
        <button
          type="button"
          onClick={onSeleccionarFamilia}
          className="mt-4 rounded-xl bg-slate-950 px-4 py-2 text-xs font-black text-white"
        >
          Seleccionar familia
        </button>
      </div>
    );
  }

  const pacientesVinculados = pacientesFamilia.filter((p) => p.id !== pacienteActualId);

  const getRelacionPaciente = (pacienteRelacionadoId) => {
    return (
      pacienteRelaciones.find(
        (item) =>
          item.paciente_id === pacienteActualId &&
          item.paciente_relacionado_id === pacienteRelacionadoId
      )?.relacion || "Definir relación"
    );
  };

  return (
    <>
      <div className="space-y-3">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-500">
                Familia principal
              </span>
              <span className="text-sm font-black text-slate-950">
                {familia?.nombre_familia || "Familia"}
              </span>
              <button
                type="button"
                onClick={onSeleccionarFamilia}
                className="rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-black text-cyan-700 hover:bg-cyan-100"
              >
                Cambiar familia
              </button>
            </div>

            <button
              type="button"
              onClick={onAgregarMiembro}
              className="rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-black text-cyan-700 hover:bg-cyan-100"
            >
              + Agregar miembro a esta familia
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200">
          <div className="border-b border-slate-200 bg-slate-50 px-3 py-2">
            <p className="text-xs font-black uppercase text-slate-500">
              Responsables / familiares y pacientes vinculados
            </p>
          </div>

          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left">
                <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Miembro</th>
                <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Relación</th>
                <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Teléfono</th>
                <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Email</th>
                <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Flags</th>
              </tr>
            </thead>

            <tbody>
              {responsablesFamilia.map((r) => (
                <tr key={`responsable-${r.id}`} className="border-b border-slate-100 align-middle">
                  <td className="px-3 py-2">
                    <MiembroCelda
                      foto={r.foto_url}
                      nombre={r.nombre}
                      subtitulo={r.email || "Familiar"}
                    />
                  </td>
                  <td className="px-3 py-2 font-bold text-slate-700">{r.relacion || "-"}</td>
                  <td className="px-3 py-2 font-bold text-slate-700">{r.telefono || "-"}</td>
                  <td className="px-3 py-2 font-bold text-slate-700">{r.email || "-"}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {r.es_principal && <Badge text="Principal" />}
                      {r.es_responsable_pago && <Badge text="Pago" />}
                      {r.puede_retirar && <Badge text="Retira" />}
                      {r.contacto_emergencia && <Badge text="Emerg." />}
                    </div>
                  </td>
                </tr>
              ))}

              {pacientesVinculados.map((p) => (
                <tr key={`paciente-${p.id}`} className="border-b border-slate-100 align-middle">
                  <td className="px-3 py-2">
                    <MiembroCelda
                      foto={p.foto_url}
                      nombre={p.nombre}
                      subtitulo={`${p.fecha_nacimiento ? `${calcularEdad(p.fecha_nacimiento)} años` : "Edad no registrada"}${p.genero ? ` · ${p.genero}` : ""}`}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setModalRelacion(p)}
                      className="rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-black text-cyan-700 hover:bg-cyan-100"
                    >
                      {getRelacionPaciente(p.id)}
                    </button>
                  </td>
                  <td className="px-3 py-2 font-bold text-slate-400">-</td>
                  <td className="px-3 py-2 font-bold text-slate-400">-</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      <Badge text="Pacientes vinculados" />
                    </div>
                  </td>
                </tr>
              ))}

              {responsablesFamilia.length === 0 && pacientesVinculados.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-sm font-black text-slate-400">
                    Esta familia aún no tiene responsables ni pacientes vinculados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalRelacion && (
        <SelectorModal
          titulo={`Relación con ${modalRelacion.nombre}`}
          opciones={relacionesFamiliares.map((item) => ({ id: item, label: item }))}
          valorActual={getRelacionPaciente(modalRelacion.id)}
          permitirCrear={false}
          onClose={() => setModalRelacion(null)}
          onSelect={async (value) => {
            await onGuardarRelacion?.(modalRelacion.id, value);
            setModalRelacion(null);
          }}
        />
      )}
    </>
  );
}

function MiembroCelda({ foto, nombre, subtitulo }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar src={foto} nombre={nombre} />
      <div className="min-w-0">
        <p className="truncate font-black text-slate-800">{nombre}</p>
        {subtitulo && <p className="truncate text-xs font-bold text-slate-500">{subtitulo}</p>}
      </div>
    </div>
  );
}

function TerapiasTab({
  lineas,
  terapias,
  terapeutas = [],
  planes,
  precios,
  tipoPlanOptions = TIPOS_PLAN_BASE,
  abrirTerapia,
  agregarTerapia,
  actualizarLinea,
  eliminarLinea,
  abrirDias,
  abrirTerapeutas,
  abrirArranque,
  puedeEditarPrecioEspecial,
}) {
  const terapiaById = Object.fromEntries(terapias.map((t) => [t.id, t]));
  const terapeutaById = Object.fromEntries(terapeutas.map((t) => [t.id, t]));
  const planById = Object.fromEntries(planes.map((p) => [p.id, p]));
  const precioById = Object.fromEntries(precios.map((p) => [p.id, p]));

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <table className="w-full min-w-[980px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left">
            <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Terapia + plan</th>
            <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Tipo</th>
            <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Precio base</th>
            <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Sesiones</th>
            <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Terapeutas</th>
            <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Días autorizados</th>
            <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Hora</th>
            <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Fecha inicio</th>
            <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Evaluación inicial</th>
            <th className="px-3 py-2 text-xs font-black uppercase text-slate-500">Configurar</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>

        <tbody>
          {lineas.map((linea) => {
            const precio = precioById[linea.terapiaPlanPrecioId];
            const terapia = terapiaById[linea.terapiaId || precio?.terapia_id];
            const plan = planById[linea.planBaseId || precio?.plan_base_id];
            const tipoPlanCodigo = linea.tipoPlanCodigo || getTipoPlanCodigoFlexible(linea, precio, plan);
            const tipoPlanLabel = getTipoPlanLabelFlexible(tipoPlanOptions, tipoPlanCodigo, plan);
            const sesiones = getCantidadSesionesFlexible(tipoPlanOptions, tipoPlanCodigo, plan);
            const tieneEvaluacionInicial = terapiaTieneEvaluacionInicial(terapia);

            return (
              <tr key={linea.id} className="border-b border-slate-100">
                <td className="px-3 py-2">
                  <button
                    type="button"
                    onClick={() => abrirTerapia(linea)}
                    className="min-w-56 border-b border-slate-200 px-1 py-1 text-left text-sm font-black text-slate-800 hover:border-cyan-500"
                  >
                    {terapia?.nombre && tipoPlanLabel
                      ? `${terapia.nombre} · ${tipoPlanLabel}`
                      : "Seleccionar terapia + tipo de plan"}
                  </button>
                </td>

                <td className="px-3 py-2 font-bold text-slate-700">
                  {tipoPlanLabel || "-"}
                </td>

                <td className="px-3 py-2 font-black text-slate-800">
                  {linea.precioBase !== "" ? money(linea.precioBase) : precio ? money(precio.precio) : "-"}
                </td>

                <td className="px-3 py-2 font-bold text-slate-700">
                  {linea.cantidadSesiones || sesiones || "-"}
                </td>

                <td className="px-3 py-2">
                  <button
                    type="button"
                    onClick={() => abrirTerapeutas?.(linea)}
                    className="min-w-44 border-b border-slate-200 px-1 py-1 text-left text-sm font-bold text-slate-700 hover:border-cyan-500"
                  >
                    {linea.terapeutasIds?.length
                      ? linea.terapeutasIds
                          .map((id) => terapeutaById[id]?.nombre)
                          .filter(Boolean)
                          .join(", ")
                      : "Seleccionar terapeutas"}
                  </button>
                </td>

                <td className="px-3 py-2">
                  <button
                    type="button"
                    onClick={() => abrirDias(linea)}
                    className="min-w-32 border-b border-slate-200 px-1 py-1 text-left text-sm font-bold text-slate-700 hover:border-cyan-500"
                  >
                    {linea.dias?.length ? linea.dias.join(", ") : "Seleccionar días"}
                  </button>
                </td>

                <td className="px-3 py-2 font-bold text-slate-700">
                  {linea.horaPreferida || "-"}
                </td>

                <td className="px-3 py-2 font-bold text-slate-700">
                  {linea.fechaInicio || "-"}
                </td>

                <td className="px-3 py-2">
                  <ArranqueAgendaResumen
                    linea={linea}
                    plan={plan}
                    tipoPlanOptions={tipoPlanOptions}
                    tipoPlanCodigo={tipoPlanCodigo}
                    onClick={() => abrirArranque(linea)}
                  />
                </td>

                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => eliminarLinea(linea.id)}
                    className="text-xs font-black text-rose-600"
                  >
                    Eliminar
                  </button>
                </td>
              </tr>
            );
          })}

          <tr>
            <td colSpan={10} className="px-3 py-2">
              <button
                type="button"
                onClick={agregarTerapia}
                className="text-sm font-black text-cyan-600 hover:text-cyan-700"
              >
                + Añadir una línea
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}


function getTipoPlanCodigo(plan) {
  return String(plan?.tipo_plan || plan?.codigo || plan?.tipo || "").toLowerCase();
}

function esPlanMensual(plan) {
  return getTipoPlanCodigo(plan) === "mensual";
}

function esPlanIndividual(plan) {
  const tipo = getTipoPlanCodigo(plan);
  return tipo === "individual" || tipo === "sesion_individual" || tipo === "por_sesion";
}

function normalizarNumero(value, fallback = 1) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function ArranqueAgendaResumen({ linea, plan, tipoPlanOptions = TIPOS_PLAN_BASE, tipoPlanCodigo, onClick }) {
  const codigo = String(tipoPlanCodigo || linea.tipoPlanCodigo || getTipoPlanCodigo(plan) || "").toLowerCase();
  const option = getTipoPlanOption(tipoPlanOptions, codigo);
  const metadata = option?.metadata || {};

  // OJO: quincenal/semanal también pueden vencer por fecha, pero visualmente deben seguir siendo Plan # + Sesión #.
  const esMensual = codigo === "mensual" || codigo.includes("mensual");
  const esIndividual = esPlanIndividual(plan) || metadata.modelo_limite === "sin_saldo";
  const total = Number(linea.cantidadSesiones || getCantidadSesionesFlexible(tipoPlanOptions, codigo, plan) || 0) || "";
  const planActual = normalizarNumero(linea.planNumeroActual || linea.mesNumeroActual, 1);
  const mesActual = normalizarNumero(linea.mesNumeroActual || linea.planNumeroActual, planActual);
  const proximaSesion = normalizarNumero(linea.proximaSesionNumero, 1);

  const titulo = esMensual
    ? `Mes #${mesActual} · Día ${proximaSesion}`
    : esIndividual
      ? `Sesión #${proximaSesion}`
      : `Plan #${planActual} · Sesión ${proximaSesion}${total ? `/${total}` : ""}`;

  return (
    <button
      type="button"
      onClick={onClick}
      title={`${titulo} · ${linea.evaluacionInicialCompletada ? "Evaluación realizada" : "Evaluación pendiente"}`}
      className="min-w-[160px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-cyan-400 hover:bg-cyan-50"
    >
      <p className="truncate text-xs font-black text-slate-800">{titulo}</p>
      <p className="mt-0.5 truncate text-[10px] font-black text-cyan-700">⚙ Configurar todo</p>
    </button>
  );
}

function ArranqueAgendaModal({
  linea,
  terapias,
  planes,
  precios,
  tipoPlanOptions = TIPOS_PLAN_BASE,
  terapeutas = [],
  opcionesPrecioTerapia,
  abrirTerapia,
  abrirDias,
  abrirTerapeutas,
  puedeEditarPrecioEspecial = false,
  onClose,
  onSave,
}) {
  const terapiaById = Object.fromEntries((terapias || []).map((t) => [t.id, t]));
  const planById = Object.fromEntries((planes || []).map((p) => [p.id, p]));
  const precioById = Object.fromEntries((precios || []).map((p) => [p.id, p]));

  const precio = precioById[linea.terapiaPlanPrecioId];
  const terapia = terapiaById[linea.terapiaId || precio?.terapia_id];
  const plan = planById[linea.planBaseId || precio?.plan_base_id];
  const tipoPlanCodigo = linea.tipoPlanCodigo || getTipoPlanCodigoFlexible(linea, precio, plan);
  const tipoPlanLabel = getTipoPlanLabelFlexible(tipoPlanOptions, tipoPlanCodigo, plan);
  const tieneEvaluacionInicial = terapiaTieneEvaluacionInicial(terapia);

  const [form, setForm] = useState(() => ({
    precioEspecial: linea.precioEspecial || "",
    precioEvaluacion: linea.precioEvaluacion || linea.precio_evaluacion || "",
    fechaInicio: linea.fechaInicio || "",
    horaPreferida: linea.horaPreferida || "",
    terapeutasIds: normalizarArray(linea.terapeutasIds),
    observacion: linea.observacion || "",
    arranqueManual: !!linea.arranqueManual,
    planNumeroActual: linea.planNumeroActual || 1,
    proximaSesionNumero: linea.proximaSesionNumero || 1,
    sesionesConsumidas: linea.sesionesConsumidas || 0,
    mesNumeroActual: linea.mesNumeroActual || linea.planNumeroActual || 1,
    evaluacionInicialCompletada: !!linea.evaluacionInicialCompletada,
  }));

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      horaPreferida: linea.horaPreferida ?? prev.horaPreferida ?? "",
      terapeutasIds: normalizarArray(linea.terapeutasIds),
    }));
  }, [linea.horaPreferida, JSON.stringify(linea.terapeutasIds || [])]);

  // OJO: quincenal/semanal pueden vencer por fecha, pero no son mensuales.
  const esMensual = String(tipoPlanCodigo || "").toLowerCase().includes("mensual");
  // Planes basados en tiempo (mensual, quincenal, semanal) necesitan saber el inicio real del período.
  const esPorFecha = ["mensual","quincenal","semanal"].some(t =>
    String(tipoPlanCodigo || "").toLowerCase().includes(t)
  );
  const esIndividual = esPlanIndividual(plan);
  const total = Number(linea.cantidadSesiones || getSesionesPlan(plan) || 0) || "";

  const setCampo = (campo, value) => setForm((prev) => ({ ...prev, [campo]: value }));

  const guardar = () => {
    const prox = normalizarNumero(form.proximaSesionNumero, 1);
    const mes = normalizarNumero(form.mesNumeroActual || form.planNumeroActual, 1);
    const planActual = esMensual ? mes : normalizarNumero(form.planNumeroActual || mes, 1);
    const consumidasCalculadas = Math.max(0, prox - 1);

    onSave({
      precioEspecial: form.precioEspecial,
      precioEvaluacion: form.precioEvaluacion,
      fechaInicio: form.fechaInicio,
      horaPreferida: form.horaPreferida,
      terapeutasIds: normalizarArray(form.terapeutasIds),
      observacion: form.observacion,
      arranqueManual: !!form.arranqueManual,
      planNumeroActual: planActual,
      proximaSesionNumero: prox,
      fechaInicioPlan: form.arranqueManual ? (form.fechaInicioPlan || null) : null,
      sesionesConsumidas:
        form.arranqueManual
          ? Number(form.sesionesConsumidas !== "" && form.sesionesConsumidas !== undefined ? form.sesionesConsumidas : consumidasCalculadas)
          : 0,
      mesNumeroActual: mes,
      evaluacionInicialCompletada: tieneEvaluacionInicial ? !!form.evaluacionInicialCompletada : false,
    });
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-slate-950/50 px-3 py-4 backdrop-blur-sm sm:items-center">
      <div className="my-auto flex max-h-[calc(100vh-32px)] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="shrink-0 border-b border-slate-200 px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-cyan-600">Terapia asignada</p>
              <h2 className="text-lg font-black text-slate-950">Configurar terapia</h2>
              <p className="text-xs font-semibold text-slate-500">
                {terapia?.nombre || "Sin terapia"} · {tipoPlanLabel || "Sin tipo de plan"}
              </p>
            </div>
            <button type="button" onClick={onClose} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-600">
              Cerrar
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="mb-2 text-xs font-black uppercase text-slate-500">Terapia y tipo de plan</p>
            <button
              type="button"
              onClick={abrirTerapia}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm font-black text-slate-800 hover:border-cyan-500"
            >
              {terapia?.nombre && tipoPlanLabel ? `${terapia.nombre} · ${tipoPlanLabel}` : "Seleccionar terapia + tipo de plan"}
            </button>
          </section>

          <section className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
            <InputModalTexto
              label="Precio especial del plan"
              type="number"
              value={form.precioEspecial}
              onChange={(v) => {
                if (!puedeEditarPrecioEspecial) return;
                setCampo("precioEspecial", v);
              }}
              placeholder={puedeEditarPrecioEspecial ? "Opcional" : "Solo owner"}
              disabled={!puedeEditarPrecioEspecial}
            />
            <InputModalTexto
              label="Precio especial evaluación inicial"
              type="number"
              value={form.precioEvaluacion}
              onChange={(v) => {
                if (!puedeEditarPrecioEspecial) return;
                setCampo("precioEvaluacion", v);
              }}
              placeholder={puedeEditarPrecioEspecial ? "Opcional" : "Solo owner"}
              disabled={!puedeEditarPrecioEspecial}
            />
            {!puedeEditarPrecioEspecial && (
              <p className="sm:col-span-2 text-[11px] font-bold text-amber-700">
                Los precios especiales requieren Owner/Super Owner o permiso autorizado.
              </p>
            )}
          </section>

          <section className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
            <InputModalTexto
              label="Fecha inicio agenda"
              type="date"
              value={form.fechaInicio}
              onChange={(v) => setCampo("fechaInicio", v)}
            />
            <InputModalTexto
              label="Hora preferida"
              type="time"
              value={form.horaPreferida}
              onChange={(v) => setCampo("horaPreferida", v)}
            />
            <div>
              <p className="mb-1 text-[10px] font-black uppercase tracking-wide text-slate-500">Días autorizados</p>
              <button
                type="button"
                onClick={abrirDias}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-left text-sm font-bold text-slate-700 hover:border-cyan-500"
              >
                {linea.dias?.length ? linea.dias.join(", ") : "Seleccionar días"}
              </button>
            </div>
            <div>
              <p className="mb-1 text-[10px] font-black uppercase tracking-wide text-slate-500">Terapeutas autorizados</p>
              <button
                type="button"
                onClick={abrirTerapeutas}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-left text-sm font-bold text-slate-700 hover:border-cyan-500"
              >
                {form.terapeutasIds?.length
                  ? form.terapeutasIds
                      .map((id) => terapeutas.find((t) => t.id === id)?.nombre)
                      .filter(Boolean)
                      .join(", ")
                  : "Seleccionar terapeutas"}
              </button>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <button
              type="button"
              onClick={() => setCampo("arranqueManual", !form.arranqueManual)}
              className={`mb-2 w-full rounded-xl border px-3 py-2 text-left text-xs font-black ${
                form.arranqueManual ? "border-cyan-300 bg-cyan-50 text-cyan-800" : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {form.arranqueManual ? "✓ Arranque manual activado" : "Arranque automático"}
              <span className="mt-1 block text-[11px] font-bold opacity-80">
                {form.arranqueManual
                  ? "Usalo solo si el paciente ya venía con sesiones/meses consumidos."
                  : "Agenda empezará desde Plan #1 / Sesión #1 según fecha, días y hora."}
              </span>
            </button>

            {!form.arranqueManual ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white p-3 text-xs font-bold text-slate-500">
                Arranque automático activo: no necesitás tocar correlativos. Se iniciará desde cero.
              </div>
            ) : esMensual ? (
              <div className="grid grid-cols-2 gap-2">
                <InputModalNumero label="Mes #" value={form.mesNumeroActual} onChange={(v) => {
                  setCampo("mesNumeroActual", v);
                  setCampo("planNumeroActual", v);
                }} />
                <InputModalNumero label="Día / visita #" value={form.proximaSesionNumero} onChange={(v) => {
                  const sesion = normalizarNumero(v, 1);
                  setCampo("proximaSesionNumero", v);
                  setCampo("sesionesConsumidas", Math.max(0, sesion - 1));
                }} />
              </div>
            ) : esIndividual ? (
              <div className="grid grid-cols-2 gap-2">
                <InputModalNumero label="Próx. sesión #" value={form.proximaSesionNumero} onChange={(v) => setCampo("proximaSesionNumero", v)} />
                <InputModalNumero label="Ya consumidas" value={form.sesionesConsumidas} onChange={(v) => setCampo("sesionesConsumidas", v)} />
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <InputModalNumero label="Plan / ciclo #" value={form.planNumeroActual} onChange={(v) => {
                  setCampo("planNumeroActual", v);
                  setCampo("mesNumeroActual", v);
                }} />
                <InputModalNumero label={`Próx. sesión${total ? `/${total}` : ""}`} value={form.proximaSesionNumero} onChange={(v) => {
                  const sesion = normalizarNumero(v, 1);
                  setCampo("proximaSesionNumero", v);
                  setCampo("sesionesConsumidas", Math.max(0, sesion - 1));
                }} />
                <InputModalNumero label="Consumidas" value={form.sesionesConsumidas} onChange={(v) => setCampo("sesionesConsumidas", v)} />
              </div>
            )}
            {/* Campo de fecha de inicio real del período — visible para planes basados en tiempo */}
            {form.arranqueManual && esPorFecha && (
              <div className="mt-2">
                <label className="mb-1 block text-[11px] font-black uppercase text-slate-500">
                  Inicio real del período actual
                </label>
                <input
                  type="date"
                  value={form.fechaInicioPlan || ""}
                  onChange={(e) => setCampo("fechaInicioPlan", e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-300"
                />
                <p className="mt-1 text-[10px] text-slate-400">
                  Si el paciente entra mediado el período, indicá cuándo empezó la quincena/mes/semana actual.
                  Ej: entró el 23/06 pero su quincena empezó el 21/06 → ponés 21/06. La renovación se calcula desde esta fecha.
                </p>
              </div>
            )}
          </section>

          {tieneEvaluacionInicial && (
            <section className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-2 text-xs font-black uppercase text-slate-500">Evaluación inicial</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCampo("evaluacionInicialCompletada", false)}
                  className={`rounded-xl px-3 py-2 text-xs font-black ${
                    !form.evaluacionInicialCompletada ? "bg-orange-100 text-orange-700" : "bg-white text-slate-500"
                  }`}
                >
                  Pendiente
                </button>
                <button
                  type="button"
                  onClick={() => setCampo("evaluacionInicialCompletada", true)}
                  className={`rounded-xl px-3 py-2 text-xs font-black ${
                    form.evaluacionInicialCompletada ? "bg-emerald-100 text-emerald-700" : "bg-white text-slate-500"
                  }`}
                >
                  Realizada
                </button>
              </div>
            </section>
          )}

          <InputModalTextarea
            label="Observación"
            value={form.observacion}
            onChange={(v) => setCampo("observacion", v)}
            placeholder="Notas de esta terapia asignada..."
          />
        </div>

        <div className="shrink-0 grid grid-cols-2 gap-2 border-t border-slate-200 p-3">
          <button type="button" onClick={onClose} className="h-10 rounded-xl bg-slate-100 text-xs font-black text-slate-600">
            Cancelar
          </button>
          <button type="button" onClick={guardar} className="h-10 rounded-xl bg-slate-950 text-xs font-black text-white">
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

function InputModalNumero({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</span>
      <input
        type="number"
        min="0"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-800 outline-none focus:border-cyan-500"
      />
    </label>
  );
}

function InputModalTexto({ label, value, onChange, placeholder, type = "text", disabled = false }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</span>
      <input
        type={type}
        value={value ?? ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`h-10 w-full rounded-xl border px-3 text-sm font-semibold outline-none placeholder:text-slate-400 ${
          disabled
            ? "border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed"
            : "border-slate-200 bg-white text-slate-800 focus:border-cyan-500"
        }`}
      />
    </label>
  );
}

function InputModalTextarea({ label, value, onChange, placeholder }) {
  return (
    <label className="block rounded-xl border border-slate-200 bg-slate-50 p-3">
      <span className="mb-1 block text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</span>
      <textarea
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-20 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
      />
    </label>
  );
}


function NuevoMiembroFamiliaModal({ relaciones, generos, tiposDocumento, onClose, onSave }) {
  const [form, setForm] = useState({
    nombre: "",
    relacion: "",
    genero: "",
    tipoDocumento: "",
    numeroDocumento: "",
    telefono: "",
    email: "",
    fotoUrl: "",
    esPrincipal: false,
    esResponsablePago: false,
    puedeRetirar: false,
    contactoEmergencia: false,
  });
  const [selector, setSelector] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const setCampo = (campo, value) => setForm((prev) => ({ ...prev, [campo]: value }));

  const abrirSelector = (titulo, campo, opciones) => {
    setSelector({
      titulo,
      opciones: opciones.map((item) => ({ id: item, label: item })),
      valorActual: form[campo],
      permitirCrear: false,
      onSelect: (value) => setCampo(campo, value),
    });
  };

  const onFoto = async (file) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    setCampo("fotoUrl", dataUrl);
  };

  const guardar = async () => {
    setGuardando(true);
    await onSave?.(form);
    setGuardando(false);
  };

  return (
    <>
      <div className="fixed inset-0 z-[10020] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
        <div className="w-full max-w-4xl overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Familia</p>
              <h2 className="text-xl font-black text-slate-950">Agregar miembro a esta familia</h2>
            </div>

            <button type="button" onClick={onClose} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-200">
              Cerrar
            </button>
          </div>

          <div className="p-5">
            <div className="grid gap-5 md:grid-cols-[120px_1fr]">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
                <Avatar src={form.fotoUrl} nombre={form.nombre || "Miembro"} size="xl" />
                <label className="mt-3 inline-flex cursor-pointer rounded-xl bg-slate-950 px-3 py-2 text-xs font-black text-white">
                  Subir foto
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => onFoto(e.target.files?.[0])} />
                </label>
              </div>

              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <InputLinea label="Nombre" value={form.nombre} onChange={(v) => setCampo("nombre", v)} placeholder="Nombre completo" />

                <CeldaModalSelector label="Relación" value={form.relacion} placeholder="Seleccionar relación" onOpen={() => abrirSelector("Seleccionar relación", "relacion", relaciones)} />

                <CeldaModalSelector label="Género" value={form.genero} placeholder="Seleccionar género" onOpen={() => abrirSelector("Seleccionar género", "genero", generos)} />

                <CeldaModalSelector label="Tipo documento" value={form.tipoDocumento} placeholder="Seleccionar tipo" onOpen={() => abrirSelector("Seleccionar tipo de documento", "tipoDocumento", tiposDocumento)} />

                <InputLinea label="No. de documento" value={form.numeroDocumento} onChange={(v) => setCampo("numeroDocumento", v)} placeholder="Número" />
                <InputLinea label="Teléfono" value={form.telefono} onChange={(v) => setCampo("telefono", v)} placeholder="Teléfono" />
                <InputLinea label="Email" value={form.email} onChange={(v) => setCampo("email", v)} placeholder="Email" />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <ToggleMini active={form.esPrincipal} text="Principal" onClick={() => setCampo("esPrincipal", !form.esPrincipal)} />
              <ToggleMini active={form.esResponsablePago} text="Pago" onClick={() => setCampo("esResponsablePago", !form.esResponsablePago)} />
              <ToggleMini active={form.puedeRetirar} text="Retira" onClick={() => setCampo("puedeRetirar", !form.puedeRetirar)} />
              <ToggleMini active={form.contactoEmergencia} text="Emerg." onClick={() => setCampo("contactoEmergencia", !form.contactoEmergencia)} />
            </div>

            <button type="button" disabled={guardando} onClick={guardar} className="mt-5 h-10 w-full rounded-xl bg-slate-950 text-xs font-black text-white disabled:opacity-60">
              {guardando ? "Guardando..." : "Guardar miembro"}
            </button>
          </div>
        </div>
      </div>

      {selector && (
        <SelectorModal
          {...selector}
          onClose={() => setSelector(null)}
          onSelect={(value) => {
            selector.onSelect?.(value);
            setSelector(null);
          }}
        />
      )}
    </>
  );
}

function ToggleMini({ active, text, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-3 py-2 text-xs font-black transition ${
        active
          ? "bg-cyan-500 text-white"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      }`}
    >
      {text}
    </button>
  );
}

function SelectorModal({
  titulo,
  opciones,
  valorActual,
  permitirCrear,
  placeholderCrear = "Crear",
  onClose,
  onSelect,
  onCreate,
}) {
  const [busqueda, setBusqueda] = useState("");
  const [creando, setCreando] = useState(false);
  const q = busqueda.trim().toLowerCase();

  const filtradas = opciones.filter((item) =>
    [item.label, item.sublabel].join(" ").toLowerCase().includes(q)
  );

  const existe = opciones.some((item) => item.label?.toLowerCase() === q);
  const puedeCrear = permitirCrear && busqueda.trim() && !existe;

  const crear = async () => {
    if (!puedeCrear) return;
    setCreando(true);
    await onCreate(busqueda.trim());
    setCreando(false);
  };

  return (
    <div className="fixed inset-0 z-[10010] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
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
            {filtradas.map((item) => {
              const activo = item.id === valorActual;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`block w-full px-4 py-3 text-left text-sm font-black ${
                    activo ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="block">{item.label}</span>
                  {item.sublabel && (
                    <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                      {item.sublabel}
                    </span>
                  )}
                </button>
              );
            })}

            {filtradas.length === 0 && (
              <div className="px-4 py-8 text-center text-sm font-bold text-slate-400">
                No hay resultados.
              </div>
            )}
          </div>

          {puedeCrear && (
            <button
              type="button"
              disabled={creando}
              onClick={crear}
              className="mt-4 h-10 w-full rounded-xl bg-slate-950 text-xs font-black text-white disabled:opacity-60"
            >
              {creando ? "Creando..." : `+ ${placeholderCrear}: "${busqueda.trim()}"`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function MultiSelectorModal({ titulo, opciones, seleccionadas, onClose, onSave }) {
  const [temp, setTemp] = useState(normalizarArray(seleccionadas));
  const [busqueda, setBusqueda] = useState("");

  const filtradas = opciones.filter((item) =>
    item.label.toLowerCase().includes(busqueda.trim().toLowerCase())
  );

  const toggle = (id) => {
    setTemp((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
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

          <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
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
                  <span className="flex items-center justify-between gap-2">
                    {item.label}
                    {activo && <span className="text-xs">Seleccionado</span>}
                  </span>
                </button>
              );
            })}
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

function Avatar({ src, nombre, size = "md" }) {
  const initial = String(nombre || "P").charAt(0).toUpperCase();
  const cls = size === "xl" ? "h-24 w-24 text-3xl" : "h-10 w-10 text-sm";

  if (src) {
    return (
      <img
        src={src}
        alt={nombre || "Paciente"}
        className={`${cls} rounded-2xl object-cover ring-1 ring-slate-200`}
      />
    );
  }

  return (
    <div className={`${cls} grid place-items-center rounded-2xl bg-cyan-50 font-black text-cyan-700 ring-1 ring-cyan-100`}>
      {initial}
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

function ReadOnlyLinea({ label, value }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
      </label>
      <div className="flex h-10 items-center border-b border-slate-200 px-1 text-sm font-black text-slate-700">
        {value}
      </div>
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
        className="min-h-36 w-full resize-none border-0 border-b border-slate-200 bg-transparent px-1 py-2 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
      />
    </div>
  );
}

function InputTabla({ value, onChange, placeholder, type = "text", disabled = false }) {
  return (
    <input
      type={type}
      value={value || ""}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500 ${
        disabled ? "cursor-not-allowed bg-slate-100 text-slate-400" : ""
      }`}
    />
  );
}

function CeldaModalSelector({ label, value, placeholder, onOpen }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
      </label>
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


function Badge({ text }) {
  return (
    <span className="rounded-full bg-cyan-50 px-2 py-1 text-[11px] font-black text-cyan-700">
      {text}
    </span>
  );
}