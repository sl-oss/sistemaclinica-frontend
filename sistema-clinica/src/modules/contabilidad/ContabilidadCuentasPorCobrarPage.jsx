import {cargarPagosRegistrados} from './services/pagosRegistradosService';
import FacturaVentaDetallePage from "../ventas/pages/FacturaVentaDetallePage";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabaseClient";

function safeJson(value) {
  try {
    return JSON.parse(value || "{}");
  } catch {
    return {};
  }
}

function esUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || "").trim()
  );
}

function buscarUuidEmpresaEnValor(value) {
  if (!value) return null;

  if (typeof value === "string") {
    if (esUuid(value)) return value.trim();
    const parsed = safeJson(value);
    return buscarUuidEmpresaEnValor(parsed);
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const id = buscarUuidEmpresaEnValor(item);
      if (id) return id;
    }
    return null;
  }

  if (typeof value === "object") {
    const candidatos = [
      value.id,
      value.uuid,
      value.empresa_id,
      value.empresaId,
      value.empresa_activa_id,
      value.empresaActualId,
      value.selectedEmpresaId,
      value.activeEmpresaId,
      value?.empresa?.id,
      value?.empresa?.uuid,
      value?.empresa_activa?.id,
      value?.empresaActiva?.id,
      value?.empresaSeleccionada?.id,
      value?.selectedEmpresa?.id,
    ];

    for (const id of candidatos) {
      if (esUuid(id)) return String(id).trim();
    }
  }

  return null;
}

function getEmpresaId(empresaActivaProp = null) {
  const desdeProp = buscarUuidEmpresaEnValor(empresaActivaProp);
  if (desdeProp) return desdeProp;

  const llavesPreferidas = [
    "empresaActiva",
    "empresa_activa",
    "empresaActual",
    "empresa_actual",
    "empresaSeleccionada",
    "empresa_seleccionada",
    "selectedEmpresa",
    "activeEmpresa",
    "empresa",
    "empresa_montekido",
    "empresa_id",
    "empresaId",
    "empresa_activa_id",
    "empresaActualId",
    "selectedEmpresaId",
    "activeEmpresaId",
  ];

  for (const key of llavesPreferidas) {
    const id = buscarUuidEmpresaEnValor(localStorage.getItem(key));
    if (id) return id;
  }

  // Último recurso: buscar en localStorage, pero solo en llaves relacionadas a empresa.
  // Se ignoran valores como "1" porque empresa_id en Supabase es UUID.
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i) || "";
    if (!key.toLowerCase().includes("empresa")) continue;

    const id = buscarUuidEmpresaEnValor(localStorage.getItem(key));
    if (id) return id;
  }

  return null;
}

function getMeta(row) {
  const meta = row?.metadata || {};
  if (typeof meta === "string") {
    try {
      return JSON.parse(meta);
    } catch {
      return {};
    }
  }
  return meta || {};
}

function makeMap(rows = []) {
  return Object.fromEntries((rows || []).filter((x) => x?.id).map((x) => [x.id, x]));
}

function money(value) {
  return Number(value || 0).toLocaleString("es-SV", {
    style: "currency",
    currency: "USD",
  });
}

function fmtFecha(value) {
  if (!value) return "-";
  const raw = String(value).slice(0, 10);
  const d = new Date(`${raw}T12:00:00`);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("es-SV", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function diffDias(value) {
  if (!value) return 0;
  const raw = String(value).slice(0, 10);
  const base = new Date(`${raw}T12:00:00`);
  const hoy = new Date();
  const today = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 12, 0, 0);
  if (Number.isNaN(base.getTime())) return 0;
  return Math.floor((today.getTime() - base.getTime()) / 86400000);
}

function bucketVencimiento(fechaVencimiento, fechaEmision) {
  const base = fechaVencimiento || fechaEmision;
  const dias = diffDias(base);

  if (dias <= 0) return "al_dia";
  if (dias <= 30) return "b1_30";
  if (dias <= 60) return "b31_60";
  if (dias <= 90) return "b61_90";
  if (dias <= 120) return "b91_120";
  return "b120";
}

function bucketLabel(bucket) {
  return {
    al_dia: "A la fecha",
    b1_30: "1-30",
    b31_60: "31-60",
    b61_90: "61-90",
    b91_120: "91-120",
    b120: "Más antiguo",
  }[bucket] || bucket;
}

function estadoLabel(estado, esSaliente = false) {
  const e = String(estado || "pendiente").toLowerCase();
  if (e === "pagado" || e === "cobrado") return esSaliente ? "Pagado" : "Cobrado";
  if (e === "parcial") return "Parcial";
  if (e === "cancelado") return "Cancelado";
  if (e === "anulado") return "Anulado";
  if (e === "enviado") return "Enviado";
  return "Pendiente";
}

function estadoClase(estado) {
  const e = String(estado || "").toLowerCase();
  if (["pagado", "cobrado"].includes(e)) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (e === "parcial") return "bg-blue-50 text-blue-700 border-blue-200";
  if (["cancelado", "anulado"].includes(e)) return "bg-slate-100 text-slate-500 border-slate-200";
  if (e === "enviado") return "bg-cyan-50 text-cyan-700 border-cyan-200";
  return "bg-orange-50 text-orange-700 border-orange-200";
}

function nombrePaciente(paciente) {
  if (!paciente) return "";
  return (
    paciente.nombre ||
    paciente.nombre_completo ||
    [paciente.primer_nombre, paciente.segundo_nombre, paciente.primer_apellido, paciente.segundo_apellido]
      .filter(Boolean)
      .join(" ")
  );
}

function tipoSolicitud(s) {
  const meta = getMeta(s);
  const raw = String(s?.tipo_solicitud || meta.tipo_solicitud || meta.tipo_cobro || "").toLowerCase();
  const texto = `${s?.concepto || ""} ${s?.descripcion || ""} ${s?.observaciones || ""}`.toLowerCase();

  if (raw === "evaluacion_inicial" || texto.includes("evaluación inicial") || texto.includes("evaluacion inicial")) return "Evaluación inicial";
  if (raw === "sesion_individual") return "Sesión individual";
  if (raw === "renovacion_mensual") return "Renovación mensual";
  if (raw === "renovacion_plan") return "Renovación de plan";
  return "Cobro operativo";
}

function origenLabel(origen, modulo) {
  const mod = String(modulo || "").toLowerCase();
  if (mod === "compras") return "Compras";
  if (mod === "ventas") return "Ventas";
  if (mod === "montekido" || origen === "montekido_cobros") return "Clínica";
  if (origen === "erp_core_cxc") return "Contabilidad";
  return modulo || origen || "-";
}

function terminoAgrupacion(item) {
  return item.plazo && item.plazo !== "-" ? item.plazo : "Sin término de pago";
}

function fechaAgrupacion(item) {
  return item.fechaVencimiento || item.fecha || null;
}

function tipoOperacionDe(row) {
  return String(row?.tipo_operacion || getMeta(row).tipo_operacion || "entrante").toLowerCase();
}

function buildCxcItem(cxc, pagos, maps, facturasMap = {}) {
  const meta = getMeta(cxc);
  const facturaProveedorId =
    meta.factura_proveedor_id ||
    (cxc.origen_modulo === "compras" ? cxc.origen_id : null);
  const facturaProveedor = facturaProveedorId ? facturasMap[facturaProveedorId] : null;
  const pagado = pagos
    .filter((p) => p.cuenta_por_cobrar_id === cxc.id && p.estado !== "anulado")
    .reduce((acc, p) => acc + Number(p.monto || 0), 0);

  const montoTotal = Number(cxc.monto_total || 0);
  const saldoPorPagos = Math.max(0, montoTotal - pagado);
  const saldoDb = cxc.saldo === null || cxc.saldo === undefined ? saldoPorPagos : Number(cxc.saldo || 0);
  const saldo = pagado > 0 ? saldoPorPagos : saldoDb;
  const estadoDb = String(cxc.estado || "pendiente").toLowerCase();
  const estadoCalculado =
    ["cancelado", "anulado"].includes(estadoDb)
      ? estadoDb
      : saldo <= 0
        ? "pagado"
        : pagado > 0 || estadoDb === "parcial"
          ? "parcial"
          : "pendiente";
  const paciente = maps.pacientes[cxc.paciente_id || cxc.cliente_id];
  const clienteNombre = cxc.cliente_nombre || nombrePaciente(paciente) || "Sin cliente";
  const bucket = bucketVencimiento(cxc.fecha_vencimiento, cxc.fecha_emision);

  return {
    id: `cxc-${cxc.id}`,
    origen: "erp_core_cxc",
    origenId: cxc.id,
    clienteId: cxc.cliente_id || cxc.paciente_id,
    clienteNombre,
    clienteTipo: cxc.cliente_tipo || "cliente",
    documento: cxc.concepto || cxc.descripcion || "Cuenta por cobrar",
    referencia: cxc.origen_id || cxc.id,
    plazo:
      facturaProveedor?.termino_pago_nombre ||
      facturaProveedor?.termino_pago ||
      meta.termino_pago_nombre ||
      meta.termino_pago ||
      meta.plazo_pago ||
      meta.terminos_pago ||
      (Number(facturaProveedor?.dias_credito ?? meta.dias_credito) >= 0
        ? Number(facturaProveedor?.dias_credito ?? meta.dias_credito) === 0
          ? "Contado"
          : `${Number(facturaProveedor?.dias_credito ?? meta.dias_credito)} días`
        : "-"),
    fecha: cxc.fecha_emision || cxc.created_at,
    fechaVencimiento: cxc.fecha_vencimiento || null,
    estado: estadoCalculado,
    estadoDb: cxc.estado || "pendiente",
    pagado,
    monto: montoTotal,
    saldo,
    bucket,
    raw: cxc,
    meta,
    modulo: cxc.origen_modulo || meta.origen_modulo || "general",
    tipoOperacion: tipoOperacionDe(cxc),
    sesionId: cxc.sesion_id || meta.sesion_id || meta?.metadata_solicitud?.sesion_id || null,
    facturaProveedorId,
  };
}

function buildMontekidoSolicitudItem(s, maps) {
  const meta = getMeta(s);
  const sesion = maps.sesiones[s.sesion_id || meta.sesion_id] || {};
  const paciente = maps.pacientes[s.paciente_id || sesion.paciente_id || meta.paciente_id];
  const terapia = maps.terapias[s.terapia_id || sesion.terapia_id || meta.terapia_id];

  const clienteNombre = nombrePaciente(paciente) || "Sin cliente";
  const concepto = s.concepto || s.descripcion || s.observaciones || tipoSolicitud(s);
  const detalle = [
    tipoSolicitud(s),
    terapia?.nombre,
    sesion.fecha ? `Sesión ${fmtFecha(sesion.fecha)}` : null,
    sesion.hora || null,
  ].filter(Boolean).join(" · ");

  const fechaBase = s.solicitado_at || s.created_at || sesion.fecha;
  const bucket = bucketVencimiento(null, fechaBase);
  const monto = Number(s.monto || 0);
  const estado = s.estado || "pendiente";

  return {
    id: `montekido-${s.id}`,
    origen: "montekido_cobros",
    origenId: s.id,
    clienteId: s.paciente_id || paciente?.id || null,
    clienteNombre,
    clienteTipo: "paciente",
    documento: concepto,
    referencia: detalle,
    plazo: "-",
    fecha: fechaBase,
    fechaVencimiento: null,
    estado,
    monto,
    saldo: ["pendiente", "enviado", "parcial"].includes(String(estado).toLowerCase()) ? monto : 0,
    bucket,
    raw: s,
    meta,
    modulo: "montekido",
    sesionId: s.sesion_id || meta.sesion_id || null,
  };
}

const COLUMNAS = ["al_dia", "b1_30", "b31_60", "b61_90", "b91_120", "b120"];

export default function ContabilidadCuentasPorCobrarPage({
  onNavigate,
  contextoNavegacion,
  empresaActiva,
  tipoOperacion = "entrante",
  origenModuloInicial = null,
  titulo,
}) {
  const [ventaAbierta,setVentaAbierta]=useState(null);
  const empresaId = getEmpresaId(empresaActiva);
  const cargaRef=useRef(0),scopeRef=useRef(null);scopeRef.current=`${empresaId}:${tipoOperacion}`;

  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("activos");
  const [origenFiltro, setOrigenFiltro] = useState(origenModuloInicial || "todos");
  const esSaliente = tipoOperacion === "saliente";
  const tituloPagina = titulo || (esSaliente ? "Cuentas por pagar" : "Antigüedad de saldos");
  const [gruposAbiertos, setGruposAbiertos] = useState({});
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [agruparPor, setAgruparPor] = useState("ninguno");

  const [cuentas, setCuentas] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [terapias, setTerapias] = useState([]);
  const [sesiones, setSesiones] = useState([]);
  const [facturasProveedor, setFacturasProveedor] = useState([]);

  const maps = useMemo(() => ({
    pacientes: makeMap(pacientes),
    terapias: makeMap(terapias),
    sesiones: makeMap(sesiones),
    facturasProveedor: makeMap(facturasProveedor),
  }), [pacientes, terapias, sesiones, facturasProveedor]);

  const cargar = async () => {
    const version=++cargaRef.current;const scope=`${empresaId}:${tipoOperacion}`;
    if (!empresaId) {
      setMensaje("No encontré un UUID válido de empresa activa. Cerrá sesión, volvé a elegir la empresa o limpiá los empresa_id viejos del localStorage.");
      setCargando(false);
      return;
    }

    setCargando(true);
    setMensaje("");

    const [comunes, pacientesRes, terapiasRes, sesionesRes, facturasRes] = await Promise.all([
      cargarPagosRegistrados(empresaId,{tipo:tipoOperacion}).then(data=>({data,error:null})).catch(error=>({data:null,error})),
      supabase.schema("erp_montekido").from("pacientes").select("*").eq("empresa_id", empresaId),
      supabase.schema("erp_montekido").from("terapias").select("*").eq("empresa_id", empresaId),
      supabase.schema("erp_montekido").from("sesiones").select("*").eq("empresa_id", empresaId).limit(2000),
      supabase
        .schema("erp_core")
        .from("facturas_proveedor")
        .select("id, termino_pago_id, termino_pago_nombre, dias_credito, fecha_vencimiento")
        .eq("empresa_id", empresaId),
    ]);

    if(version!==cargaRef.current||scopeRef.current!==scope)return;
    const cxcRes={data:comunes.data?.cuentas||[],error:comunes.error},pagosRes={data:comunes.data?.pagos||[],error:comunes.error};
    for (const res of [cxcRes, pagosRes, pacientesRes, terapiasRes, sesionesRes, facturasRes]) {
      if (res.error) console.error(res.error);
    }

    if (cxcRes.error) {
      setMensaje(cxcRes.error.message || "No se pudo cargar antigüedad de saldos.");
    }

    setCuentas(cxcRes.data || []);
    setPagos(pagosRes.data || []);
    setPacientes(pacientesRes.data || []);
    setTerapias(terapiasRes.data || []);
    setSesiones(sesionesRes.data || []);
    setFacturasProveedor(facturasRes.data || []);
    setCargando(false);
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId,tipoOperacion]);

  const items = useMemo(() => {
    return cuentas
      .filter((cxc) => tipoOperacionDe(cxc) === tipoOperacion)
      .map((cxc) => buildCxcItem(cxc, pagos, maps, maps.facturasProveedor));
  }, [cuentas, pagos, maps, tipoOperacion]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return items.filter((item) => {
      const estado = String(item.estado || "").toLowerCase();
      const activo = item.saldo > 0 && ["pendiente", "enviado", "parcial"].includes(estado);

      const pasaEstado =
        estadoFiltro === "todos" ||
        (estadoFiltro === "activos" && activo) ||
        (estadoFiltro === "cobrados" && ["cobrado", "pagado"].includes(estado)) ||
        estado === estadoFiltro;

      const pasaOrigen = origenFiltro === "todos" || item.origen === origenFiltro || item.modulo === origenFiltro;

      const texto = [
        item.clienteNombre,
        item.documento,
        item.referencia,
        item.clienteTipo,
        item.modulo,
        item.estado,
      ].join(" ").toLowerCase();

      return pasaEstado && pasaOrigen && (!q || texto.includes(q));
    });
  }, [items, busqueda, estadoFiltro, origenFiltro]);

  const grupos = useMemo(() => {
    if (agruparPor === "ninguno") {
      return [{
        key: "__sin_agrupar__",
        titulo: "",
        items: filtrados,
        buckets: Object.fromEntries(COLUMNAS.map((c) => [c, 0])),
        total: filtrados.reduce((acc, item) => acc + Number(item.saldo || 0), 0),
      }];
    }

    const map = new Map();

    for (const item of filtrados) {
      let key;
      let tituloGrupo;

      if (agruparPor === "proveedor") {
        key = item.clienteId || item.clienteNombre || "sin_proveedor";
        tituloGrupo = item.clienteNombre || "Sin proveedor";
      } else if (agruparPor === "termino") {
        tituloGrupo = terminoAgrupacion(item);
        key = `termino-${tituloGrupo}`;
      } else {
        const fecha = fechaAgrupacion(item);
        tituloGrupo = fecha ? fmtFecha(fecha) : "Sin fecha de vencimiento";
        key = `fecha-${fecha || "sin_fecha"}`;
      }

      const grupo = map.get(key) || {
        key,
        titulo: tituloGrupo,
        items: [],
        buckets: Object.fromEntries(COLUMNAS.map((c) => [c, 0])),
        total: 0,
      };

      grupo.items.push(item);
      grupo.buckets[item.bucket] += Number(item.saldo || 0);
      grupo.total += Number(item.saldo || 0);
      map.set(key, grupo);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (agruparPor === "fecha") {
        const af = fechaAgrupacion(a.items[0]);
        const bf = fechaAgrupacion(b.items[0]);
        return String(af || "9999-12-31").localeCompare(String(bf || "9999-12-31"));
      }
      return a.titulo.localeCompare(b.titulo, "es");
    });
  }, [filtrados, agruparPor]);

  useEffect(() => {
    setGruposAbiertos((prev) => {
      const next = { ...prev };
      for (const grupo of grupos) {
        if (next[grupo.key] === undefined) next[grupo.key] = agruparPor !== "ninguno";
      }
      return next;
    });
  }, [grupos, agruparPor]);

  const toggleGrupo = (key) => {
    setGruposAbiertos((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resumen = useMemo(() => {
    const buckets = Object.fromEntries(COLUMNAS.map((c) => [c, 0]));
    let total = 0;

    for (const item of filtrados) {
      buckets[item.bucket] += Number(item.saldo || 0);
      total += Number(item.saldo || 0);
    }

    return {
      buckets,
      total,
      clientes: new Set(filtrados.map((item) => item.clienteId || item.clienteNombre)).size,
      documentos: filtrados.length,
    };
  }, [filtrados]);

  const irOrigen = (item) => {
    if(item.modulo==="ventas" && item.raw?.origen_tabla==="facturas_venta") {
      setVentaAbierta(item.raw.origen_id);return;
    }
    if (item.facturaProveedorId && typeof onNavigate === "function") {
      onNavigate({
        view: "facturas-proveedor",
        invoiceId: item.facturaProveedorId,
      });
      return;
    }

    if (item.origen === "montekido_cobros") {
      window.dispatchEvent(new CustomEvent("montekido:navigate", { detail: { modulo: "cobros", id: item.origenId } }));
      return;
    }

    if (item.sesionId) {
      window.dispatchEvent(new CustomEvent("montekido:navigate", {
        detail: { modulo: "agenda", id: item.sesionId, action: "abrir_sesion", sesion_id: item.sesionId },
      }));
    }
  };

  if(ventaAbierta) return <FacturaVentaDetallePage key={ventaAbierta} empresaActiva={empresaActiva} facturaId={ventaAbierta} onBack={()=>{setVentaAbierta(null);cargar();}}/>;
  return (
    <div className="space-y-3 text-slate-900">
        <section className="atc-page-header rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
  <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
    <div className="flex min-w-0 flex-1 flex-col gap-3 lg:flex-row lg:items-center">
      <h1 className="shrink-0 text-2xl font-black text-slate-950">
        {tituloPagina}
      </h1>

      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
        {/* Buscador estilo ContabilidadMetodosCobroPage */}
        <div className="relative flex min-w-0 w-full max-w-[560px] items-center border-b-2 border-slate-200 transition-colors focus-within:border-cyan-500 lg:w-[520px]">
          <div className="flex flex-1 flex-wrap items-center gap-1 px-1 py-1">
            {estadoFiltro !== "pendiente" && (
              <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-black text-cyan-700">
                {estadoFiltro === "todos"
                  ? "Todos"
                  : estadoFiltro === "pagado"
                    ? "Pagados"
                    : estadoFiltro === "parcial"
                      ? "Parciales"
                      : estadoFiltro === "vencido"
                        ? "Vencidos"
                        : estadoFiltro}
                <button
                  type="button"
                  onClick={() => setEstadoFiltro("pendiente")}
                  className="ml-0.5 text-cyan-500 hover:text-cyan-900"
                >
                  &times;
                </button>
              </span>
            )}

            {origenFiltro !== "todos" && (
              <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-black text-slate-600">
                {origenFiltro}
                <button
                  type="button"
                  onClick={() => setOrigenFiltro("todos")}
                  className="ml-0.5 text-slate-400 hover:text-slate-800"
                >
                  &times;
                </button>
              </span>
            )}

            {agruparPor !== "ninguno" && (
              <span className="flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-black text-violet-700">
                Agrupado por {agruparPor === "proveedor" ? "proveedor" : agruparPor === "termino" ? "término" : "fecha"}
                <button
                  type="button"
                  onClick={() => setAgruparPor("ninguno")}
                  className="ml-0.5 text-violet-500 hover:text-violet-900"
                >
                  &times;
                </button>
              </span>
            )}

            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              onFocus={() => setDropdownAbierto(true)}
              placeholder={esSaliente ? "Buscar proveedor, factura o referencia..." : "Buscar cliente, concepto o referencia..."}
              className="min-w-[180px] flex-1 bg-transparent py-0.5 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
            />
          </div>

          <button
            type="button"
            onClick={() => setDropdownAbierto((prev) => !prev)}
            className="flex h-full items-center px-2 text-slate-400 hover:text-slate-600"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>

          {dropdownAbierto && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setDropdownAbierto(false)}
              />

              <div className="absolute left-0 top-full z-20 mt-1 w-[min(780px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                <div className="grid gap-0 md:grid-cols-3 md:divide-x md:divide-slate-100">
                  <div className="p-4">
                    <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">
                      Estado
                    </p>

                    {[
                      { label: "Pendientes", value: "pendiente" },
                      { label: "Parciales", value: "parcial" },
                      { label: "Pagados", value: "pagado" },
                      { label: "Vencidos", value: "vencido" },
                      { label: "Todos", value: "todos" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setEstadoFiltro(opt.value);
                          setDropdownAbierto(false);
                        }}
                        className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-semibold transition ${
                          estadoFiltro === opt.value
                            ? "bg-cyan-50 font-black text-cyan-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-4">
                    <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">
                      Origen
                    </p>

                    {[
                      { label: "Todos los orígenes", value: "todos" },
                      { label: esSaliente ? "Compras" : "CxC ERP Core", value: esSaliente ? "compras" : "erp_core_cxc" },
                      ...(!esSaliente ? [{ label: "Cobros Montekido", value: "montekido_cobros" }] : []),
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setOrigenFiltro(opt.value);
                          setDropdownAbierto(false);
                        }}
                        className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-semibold transition ${
                          origenFiltro === opt.value
                            ? "bg-cyan-50 font-black text-cyan-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-4">
                    <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">
                      Agrupar por
                    </p>

                    {[
                      { label: "Sin agrupar", value: "ninguno" },
                      { label: esSaliente ? "Proveedor" : "Cliente", value: "proveedor" },
                      { label: "Término de pago", value: "termino" },
                      { label: "Fecha de vencimiento", value: "fecha" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setAgruparPor(opt.value);
                          setDropdownAbierto(false);
                        }}
                        className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-semibold transition ${
                          agruparPor === opt.value
                            ? "bg-violet-50 font-black text-violet-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-500">
          {filtrados.length} registros
        </span>
      </div>
    </div>

    <div className="flex shrink-0 flex-wrap gap-2 xl:justify-end">
      <button
        type="button"
        onClick={cargar}
        className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-black text-white"
      >
        Actualizar
      </button>
    </div>
  </div>
</section>
        <section className="atc-ledger overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {cargando ? (
            <div className="p-10 text-center text-sm font-black text-slate-500">
              Cargando {tituloPagina.toLowerCase()}...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-950 text-left text-white">
                    <th className="w-[390px] px-3 py-2 text-[11px] font-black">{esSaliente ? "Documento / proveedor" : "Documento / cliente"}</th>
                    <th className="w-[80px] px-3 py-2 text-[11px] font-black">Plazo de pago</th>
                    <th className="w-[95px] px-3 py-2 text-[11px] font-black">Fecha</th>
                    {COLUMNAS.map((col) => (
                      <th key={col} className="px-3 py-2 text-right text-[11px] font-black">{bucketLabel(col)}</th>
                    ))}
                    <th className="px-3 py-2 text-right text-[11px] font-black">Total</th>
                    <th className="px-3 py-2 text-[11px] font-black">Estado</th>
                    <th className="px-3 py-2 text-[11px] font-black">Origen</th>
                  </tr>
                </thead>

                <tbody>
                  {grupos.map((grupo) => (
                    <Fragment key={grupo.key}>
                      {agruparPor !== "ninguno" && (
                        <tr className="border-t border-slate-200 bg-slate-50">
                          <td className="px-3 py-2 font-black text-slate-950">
                            <button
                              type="button"
                              onClick={() => toggleGrupo(grupo.key)}
                              className="inline-flex items-center gap-2 text-left hover:text-cyan-700"
                            >
                              <span className="text-[10px]">{gruposAbiertos[grupo.key] ? "▼" : "▶"}</span>
                              <span>{grupo.titulo}</span>
                              <span className="text-[11px] font-bold text-slate-500">
                                {grupo.items.length} {grupo.items.length === 1 ? "documento" : "documentos"}
                              </span>
                            </button>
                          </td>
                          <td className="px-3 py-2 text-[11px] font-bold text-slate-500">-</td>
                          <td className="px-3 py-2 text-[11px] font-bold text-slate-500">-</td>
                          {COLUMNAS.map((col) => (
                            <td key={col} className="px-3 py-2 text-right text-[11px] font-black text-slate-900">
                              {grupo.buckets[col] ? money(grupo.buckets[col]) : ""}
                            </td>
                          ))}
                          <td className="px-3 py-2 text-right text-[11px] font-black text-slate-950">{money(grupo.total)}</td>
                          <td className="px-3 py-2" />
                          <td className="px-3 py-2" />
                        </tr>
                      )}

                      {(agruparPor === "ninguno" || gruposAbiertos[grupo.key]) && grupo.items.map((item) => (
                        <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50">
                          <td className="px-3 py-2">
                            {item.facturaProveedorId ? (
                              <button
                                type="button"
                                onClick={() => irOrigen(item)}
                                className="block max-w-[340px] truncate text-left text-[11px] font-black text-slate-800 hover:text-cyan-700 hover:underline"
                                title="Abrir factura de proveedor"
                              >
                                {item.documento}
                              </button>
                            ) : (
                              <p className="max-w-[340px] truncate text-[11px] font-black text-slate-800">
                                {item.documento}
                              </p>
                            )}
                            <p className="max-w-[340px] truncate text-[10px] font-bold text-slate-500">
                              {item.clienteNombre} · {item.referencia || "-"}
                            </p>
                          </td>
                          <td className="px-3 py-2 text-[11px] font-bold text-slate-600">{item.plazo}</td>
                          <td className="px-3 py-2 text-[11px] font-bold text-slate-600">{fmtFecha(item.fechaVencimiento || item.fecha)}</td>

                          {COLUMNAS.map((col) => (
                            <td key={col} className="px-3 py-2 text-right text-[11px] font-black">
                              {item.bucket === col ? money(item.saldo) : ""}
                            </td>
                          ))}

                          <td className="px-3 py-2 text-right text-[11px] font-black text-slate-950">
                            {money(item.saldo)}
                          </td>
                          <td className="px-3 py-2">
                            <span className={`inline-flex rounded-full border px-2 py-1 text-[11px] font-black ${estadoClase(item.estado)}`}>
                              {estadoLabel(item.estado, esSaliente)}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              onClick={() => irOrigen(item)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-black text-slate-600 hover:bg-slate-50"
                            >
                              {origenLabel(item.origen, item.modulo)}
                            </button>
                          </td>
                        </tr>
                      ))}

                      {agruparPor !== "ninguno" && gruposAbiertos[grupo.key] && (
                        <tr className="border-t border-slate-100 bg-white">
                          <td className="px-3 py-1.5 text-[11px] font-black text-slate-700">
                            Total {grupo.titulo}
                          </td>
                          <td />
                          <td />
                          {COLUMNAS.map((col) => (
                            <td key={col} className="px-3 py-1.5 text-right text-[11px] font-black text-slate-700">
                              {grupo.buckets[col] ? money(grupo.buckets[col]) : ""}
                            </td>
                          ))}
                          <td className="px-3 py-1.5 text-right text-[11px] font-black text-slate-950">
                            {money(grupo.total)}
                          </td>
                          <td />
                          <td />
                        </tr>
                      )}
                    </Fragment>
                  ))}

                  {filtrados.length === 0 && (
                    <tr>
                      <td colSpan={12} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                        No hay saldos con estos filtros.
                      </td>
                    </tr>
                  )}

                  {filtrados.length > 0 && (
                    <tr className="border-t-2 border-slate-300 bg-slate-100">
                      <td className="px-3 py-2 text-sm font-black text-slate-950">
                        Total general
                      </td>
                      <td />
                      <td />
                      {COLUMNAS.map((col) => (
                        <td key={col} className="px-3 py-2 text-right text-sm font-black text-slate-950">
                          {resumen.buckets[col] ? money(resumen.buckets[col]) : ""}
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right text-sm font-black text-slate-950">
                        {money(resumen.total)}
                      </td>
                      <td />
                      <td />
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
