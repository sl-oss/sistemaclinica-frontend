import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";

function getEmpresaId() {
  const empresa = JSON.parse(localStorage.getItem("empresa") || "null");
  return empresa?.id || null;
}

function money(value) {
  return Number(value || 0).toLocaleString("es-SV", {
    style: "currency",
    currency: "USD",
  });
}

function toDateInput(date) {
  const d = new Date(date);
  return d.toISOString().slice(0, 10);
}

function getInicioMes() {
  const d = new Date();
  return toDateInput(new Date(d.getFullYear(), d.getMonth(), 1));
}

function getFinMes() {
  const d = new Date();
  return toDateInput(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

function getValor(obj, posibles) {
  for (const key of posibles) {
    if (obj?.[key] !== undefined && obj?.[key] !== null && obj?.[key] !== "") return obj[key];
  }

  return null;
}

function normalizarContratacion(tipo) {
  const texto = String(tipo || "").toLowerCase();
  if (texto.includes("contribuyente")) return "Contribuyente";
  if (texto.includes("sujeto")) return "Sujeto Excluido";
  if (texto.includes("empleada") || texto.includes("planilla")) return "Empleada";
  return tipo || "Sujeto Excluido";
}

function numero(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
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
      // No era JSON.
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

function getMeta(row) {
  if (!row?.metadata) return {};
  if (typeof row.metadata === "object") return row.metadata;

  try {
    return JSON.parse(row.metadata);
  } catch {
    return {};
  }
}

function entreFechas(fecha, desde, hasta) {
  const f = String(fecha || "").slice(0, 10);
  return f && f >= desde && f <= hasta;
}

function esPlanilla(terapeuta) {
  return normalizarContratacion(terapeuta?.tipo_contratacion) === "Empleada";
}

function getFormaCodigo(forma) {
  return String(forma?.codigo || getMeta(forma).codigo || forma?.nombre || "").toLowerCase();
}

function getFormaEvento(forma) {
  return String(getMeta(forma).evento || forma?.evento || "").toLowerCase();
}

function getFormaPeriodicidad(forma) {
  return String(getMeta(forma).periodicidad || forma?.periodicidad || "").toLowerCase();
}

function esFormaSesionConsumida(forma) {
  const codigo = getFormaCodigo(forma);
  const evento = getFormaEvento(forma);
  return codigo.includes("sesion_consumida") || evento === "sesion_consumida";
}

function esFormaPlanCompletado(forma) {
  const codigo = getFormaCodigo(forma);
  const evento = getFormaEvento(forma);
  return evento === "periodo_plan_completado" || codigo.includes("plan_") && codigo.includes("completado");
}

function esFormaPagoPaciente(forma) {
  const codigo = getFormaCodigo(forma);
  const evento = getFormaEvento(forma);
  return (
    evento === "pago_paciente_aplicado" ||
    codigo.includes("pago_paciente_aplicado") ||
    (codigo.includes("pago") && codigo.includes("paciente"))
  );
}

function esFormaFija(forma) {
  const codigo = getFormaCodigo(forma);
  const evento = getFormaEvento(forma);
  return evento === "periodo_calendario" || codigo.startsWith("fijo_") || codigo.includes("fijo");
}

function getFechaSesion(sesion) {
  return getValor(sesion, ["fecha", "fecha_sesion", "fecha_inicio", "inicio", "created_at"]);
}

function sesionConsumida(sesion) {
  const meta = getMeta(sesion);
  const estado = String(
    sesion?.estado_codigo ||
      sesion?.estado_nombre ||
      sesion?.estado ||
      sesion?.estado_asistencia ||
      meta.estado_codigo ||
      meta.estado_nombre ||
      ""
  ).toLowerCase();

  return (
    sesion?.consume_sesion === true ||
    meta.consume_sesion === true ||
    estado.includes("consum") ||
    estado.includes("realizada") ||
    estado.includes("complet") ||
    estado.includes("asist")
  );
}

function sesionCobradaOPagada(sesion) {
  const meta = getMeta(sesion);
  const estadoPago = String(sesion?.estado_pago || meta.estado_pago || "").toLowerCase();
  return (
    estadoPago.includes("pag") ||
    estadoPago.includes("cobrad") ||
    sesion?.pagada === true ||
    sesion?.cobrada === true ||
    meta.pagada === true ||
    meta.cobrada === true
  );
}

function getIdSesion(sesion) {
  return getValor(sesion, ["id", "sesion_id"]);
}

function getTerapeutaId(sesion) {
  return getValor(sesion, ["terapeuta_id", "terapeutaId"]);
}

function getPacienteId(sesion) {
  return getValor(sesion, ["paciente_id", "pacienteId"]);
}

function getTerapiaId(sesion, asignacion) {
  return getValor(sesion, ["terapia_id", "terapiaId"]) || getValor(asignacion, ["terapia_id", "terapiaId"]);
}

function getPlanBaseId(sesion, asignacion) {
  return (
    getValor(sesion, ["plan_base_id", "plan_id", "planBaseId"]) ||
    getValor(asignacion, ["plan_base_id", "plan_id", "planBaseId"])
  );
}

function getTerapiaPlanPrecioId(sesion, asignacion) {
  return (
    getValor(sesion, ["terapia_plan_precio_id", "precio_id", "terapiaPlanPrecioId"]) ||
    getValor(asignacion, ["terapia_plan_precio_id", "precio_id", "terapiaPlanPrecioId"])
  );
}

function getPrecioParaRegla(regla, precios, asignacion = null, sesion = null) {
  const precioId =
    getValor(sesion, ["terapia_plan_precio_id", "precio_id", "terapiaPlanPrecioId"]) ||
    getValor(asignacion, ["terapia_plan_precio_id", "precio_id", "terapiaPlanPrecioId"]);

  if (precioId) {
    const encontrado = precios.find((item) => item.id === precioId);
    if (encontrado) return encontrado;
  }

  const planBaseId = getValor(sesion, ["plan_base_id", "plan_id"]) || getValor(asignacion, ["plan_base_id", "plan_id"]);
  if (regla?.terapia_id && planBaseId) {
    const encontrado = precios.find((item) => item.terapia_id === regla.terapia_id && item.plan_base_id === planBaseId);
    if (encontrado) return encontrado;
  }

  return precios.find((item) => item.terapia_id === regla?.terapia_id) || null;
}

function getMontoPagadoFuente(fuente) {
  return numero(
    getValor(fuente, [
      "monto_pagado",
      "total_pagado",
      "pagado",
      "monto_cobrado",
      "monto_pago",
      "monto",
      "total",
      "precio",
    ]),
    0
  );
}

function calcularBruto(regla, baseValor = 0) {
  const tipo = String(regla?.tipo_calculo_pago || "monto").toLowerCase();
  const monto = numero(regla?.monto_pago, 0);
  const porcentaje = numero(regla?.porcentaje_pago, 0);
  const base = numero(baseValor, 0);

  if (tipo === "no_aplica") return 0;
  if (tipo === "porcentaje") return Number((base * (porcentaje / 100)).toFixed(2));
  if (tipo === "mixto") return Number((monto + base * (porcentaje / 100)).toFixed(2));
  return Number(monto.toFixed(2));
}

function calcularImpuestos(bruto, terapeuta, impuestosPago = []) {
  const tipo = normalizarContratacion(terapeuta?.tipo_contratacion);
  const idsSeleccionados = normalizarArray(terapeuta?.impuestos_pago);
  const detalle = [];

  for (const id of idsSeleccionados) {
    const impuesto = impuestosPago.find((item) => item.id === id || item.nombre === id);
    if (!impuesto) continue;

    const porcentaje = numero(impuesto.porcentaje, 0);
    const operacionCruda = String(impuesto.operacion || impuesto.tipo || "").toLowerCase();
    const operacion =
      operacionCruda.includes("suma") || operacionCruda.includes("iva")
        ? "suma"
        : operacionCruda.includes("descuenta") || operacionCruda.includes("retencion") || operacionCruda.includes("retención") || operacionCruda.includes("isr")
          ? "descuenta"
          : "informativo";

    const monto = Number((bruto * (porcentaje / 100)).toFixed(2));

    detalle.push({
      id: impuesto.id,
      nombre: impuesto.nombre,
      porcentaje,
      operacion,
      monto,
    });
  }

  // Compatibilidad con campos viejos del terapeuta.
  if (!detalle.length && terapeuta?.retener_isr) {
    const porcentaje = numero(terapeuta?.porcentaje_isr, 0);
    detalle.push({
      nombre: "ISR",
      porcentaje,
      operacion: "descuenta",
      monto: Number((bruto * (porcentaje / 100)).toFixed(2)),
    });
  }

  if (!detalle.length && terapeuta?.pagar_iva) {
    const porcentaje = numero(terapeuta?.porcentaje_iva, 0);
    detalle.push({
      nombre: "IVA",
      porcentaje,
      operacion: "suma",
      monto: Number((bruto * (porcentaje / 100)).toFixed(2)),
    });
  }

  const descuentos = detalle
    .filter((item) => item.operacion === "descuenta")
    .reduce((sum, item) => sum + numero(item.monto), 0);

  const sumas = detalle
    .filter((item) => item.operacion === "suma")
    .reduce((sum, item) => sum + numero(item.monto), 0);

  return {
    tipo,
    retener_isr: descuentos > 0,
    porcentaje_isr: detalle.filter((item) => item.operacion === "descuenta").reduce((sum, item) => sum + numero(item.porcentaje), 0),
    pagar_iva: sumas > 0,
    porcentaje_iva: detalle.filter((item) => item.operacion === "suma").reduce((sum, item) => sum + numero(item.porcentaje), 0),
    isr: Number(descuentos.toFixed(2)),
    iva: Number(sumas.toFixed(2)),
    neto: Number((bruto - descuentos + sumas).toFixed(2)),
    detalle,
  };
}

function estadoSolicitudLiquida(solicitud) {
  const estado = String(solicitud?.estado || "").toLowerCase();
  return ["cobrado", "pagado", "habilitado", "facturado", "convertido_cxc"].some((item) => estado.includes(item));
}

function fechaSolicitud(solicitud) {
  return (
    getValor(solicitud, ["fecha_pago", "fecha_cobro", "fecha_pagado", "fecha_convertido", "updated_at", "created_at"]) ||
    getValor(getMeta(solicitud), ["fecha_pago", "fecha_cobro"])
  );
}

function getPacienteTerapiaId(fuente) {
  return getValor(fuente, ["paciente_terapia_id", "asignacion_id", "terapia_asignada_id"]);
}

function getCuentaPorCobrarId(fuente) {
  return getValor(fuente, ["cuenta_por_cobrar_id", "cxc_id", "cuenta_cobrar_id"]);
}

function getFechaPagoPaciente(pago) {
  return getValor(pago, ["fecha_pago", "fecha", "created_at"]);
}

function getMontoPagoPaciente(pago) {
  return numero(getValor(pago, ["monto", "monto_pago", "total", "valor"]), 0);
}

function getPacienteIdFuente(fuente) {
  return getValor(fuente, ["paciente_id", "pacienteId"]);
}

function getAsignacionDesdeFuente(fuente, asignaciones = []) {
  const pacienteTerapiaId = getPacienteTerapiaId(fuente);
  const pacienteId = getPacienteIdFuente(fuente);
  const terapiaId = getTerapiaId(fuente, null);

  return (
    asignaciones.find((item) => pacienteTerapiaId && item.id === pacienteTerapiaId) ||
    asignaciones.find((item) => {
      const mismoPaciente = pacienteId && item.paciente_id === pacienteId;
      const mismaTerapia = !terapiaId || item.terapia_id === terapiaId;
      return mismoPaciente && mismaTerapia;
    }) ||
    null
  );
}

function parseFechaLocal(fecha) {
  const raw = String(fecha || "").slice(0, 10);
  if (!raw) return null;
  const [y, m, d] = raw.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function fechaToInputLocal(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDias(fecha, dias) {
  const d = parseFechaLocal(fecha);
  if (!d) return "";
  d.setDate(d.getDate() + Number(dias || 0));
  return fechaToInputLocal(d);
}

function addMeses(fecha, meses) {
  const d = parseFechaLocal(fecha);
  if (!d) return "";
  const day = d.getDate();
  d.setMonth(d.getMonth() + Number(meses || 0));

  // Evita saltos raros si el mes destino tiene menos días.
  if (d.getDate() !== day) d.setDate(0);

  return fechaToInputLocal(d);
}

function getFechaInicioAsignacion(asignacion) {
  const meta = getMeta(asignacion);
  return (
    getValor(asignacion, ["fecha_inicio", "fechaInicio", "fecha_inicio_plan", "created_at"]) ||
    getValor(meta, ["fecha_inicio", "fechaInicio", "fecha_inicio_plan"])
  );
}

function getPeriodicidadPlanForma(forma) {
  const codigo = getFormaCodigo(forma);
  const periodicidad = getFormaPeriodicidad(forma);

  if (periodicidad.includes("semanal") || codigo.includes("semanal")) return "semanal";
  if (periodicidad.includes("quincenal") || codigo.includes("quincenal")) return "quincenal";
  if (periodicidad.includes("mensual") || codigo.includes("mensual")) return "mensual";

  return "";
}

function getFechasPlanCompletado(asignacion, forma, desde, hasta) {
  const periodicidad = getPeriodicidadPlanForma(forma);
  const inicio = String(getFechaInicioAsignacion(asignacion) || "").slice(0, 10);
  if (!inicio || !periodicidad) return [];

  const fechas = [];
  let cursor = inicio;

  for (let i = 1; i <= 80; i += 1) {
    let fechaCorte = "";

    if (periodicidad === "mensual") {
      // Ejemplo: inicia 15/jun -> se completa 14/jul.
      fechaCorte = addDias(addMeses(inicio, i), -1);
    } else if (periodicidad === "quincenal") {
      // Ejemplo: inicia 15/jun -> se completa 30/jun, luego 15/jul.
      fechaCorte = addDias(inicio, 15 * i);
    } else if (periodicidad === "semanal") {
      fechaCorte = addDias(inicio, 7 * i);
    }

    if (!fechaCorte) break;
    if (fechaCorte > hasta) break;
    if (fechaCorte >= desde) fechas.push(fechaCorte);
    cursor = fechaCorte;
  }

  return fechas;
}

function getTerapeutasAsignados(asignacion) {
  const meta = getMeta(asignacion);
  const ids = new Set();

  const directo = getValor(asignacion, ["terapeuta_id", "terapeutaId"]);
  if (directo) ids.add(directo);

  normalizarArray(getValor(meta, ["terapeutas_ids", "terapeutasIds"])).forEach((id) => ids.add(id));

  const horarios = Array.isArray(asignacion?.horarios_autorizados)
    ? asignacion.horarios_autorizados
    : Array.isArray(meta?.horarios_autorizados)
      ? meta.horarios_autorizados
      : [];

  horarios.forEach((horario) => {
    normalizarArray(horario?.terapeutas_ids || horario?.terapeutasIds).forEach((id) => ids.add(id));
  });

  return Array.from(ids).filter(Boolean);
}

function asignacionTieneTerapeuta(asignacion, terapeutaId) {
  const ids = getTerapeutasAsignados(asignacion);
  return ids.includes(terapeutaId);
}

function getBaseValorPlan(regla, asignacion, precio, fuente = null) {
  const base = String(regla?.base_calculo_pago || "").toLowerCase();

  const precioAsignado = numero(
    getValor(asignacion, [
      "precio_especial",
      "precio_personalizado",
      "precio_base",
      "precio",
    ]),
    0
  );

  const precioPlan = precioAsignado || numero(precio?.precio, 0);

  if (base === "precio_plan") return precioPlan;

  if (base === "monto_pagado") {
    // Para plan completado, la obligación con la terapeuta nace al completarse el plan,
    // aunque el paciente aún no haya pagado. Por eso usamos pago real si existe,
    // pero caemos al precio del plan para que no quede sin cálculo.
    return getMontoPagadoFuente(fuente) || precioPlan;
  }

  return precioPlan || getMontoPagadoFuente(fuente);
}

function buildDetalleBase({
  empresaId,
  terapeuta,
  regla,
  forma,
  terapia,
  plan,
  precio,
  pacienteId,
  sesionId,
  fecha,
  concepto,
  tipoMovimiento,
  cantidad,
  tarifa,
  bruto,
  impuestos,
  metadata,
}) {
  return {
    empresa_id: empresaId,
    terapeuta_id: terapeuta.id,
    terapia_id: regla.terapia_id,
    plan_base_id: precio?.plan_base_id || plan?.id || null,
    terapia_plan_precio_id: precio?.id || null,
    paciente_id: pacienteId || null,
    sesion_id: sesionId || null,
    concepto,
    fecha: String(fecha || "").slice(0, 10),
    tipo_pago_terapeuta: forma?.codigo || forma?.nombre || regla.tipo_calculo_pago || "sin_forma",
    tipo_movimiento: tipoMovimiento,
    cantidad: cantidad || 1,
    tarifa: Number(tarifa || bruto || 0),
    bruto,
    tipo_contratacion: impuestos.tipo,
    retener_isr: impuestos.retener_isr,
    porcentaje_isr: impuestos.porcentaje_isr,
    pagar_iva: impuestos.pagar_iva,
    porcentaje_iva: impuestos.porcentaje_iva,
    isr: impuestos.isr,
    iva: impuestos.iva,
    neto: impuestos.neto,
    estado: "pendiente",
    metadata: {
      ...(metadata || {}),
      regla_pago: regla,
      forma_pago: forma,
      terapia_nombre: terapia?.nombre,
      plan_nombre: plan?.nombre,
      impuestos_detalle: impuestos.detalle,
    },
  };
}


function esPrimeraVez(sesion, asignacion) {
  const directo = getValor(sesion, ["es_primera_vez", "primera_vez", "primer_pago", "primera_sesion"]);
  if (directo !== null) return Boolean(directo);

  const ciclo = getValor(sesion, ["numero_ciclo", "ciclo", "renovacion_numero"]);
  if (ciclo !== null) return Number(ciclo) <= 1;

  const sesionesUsadas = getValor(asignacion, ["sesiones_usadas", "sesiones_consumidas"]);
  if (sesionesUsadas !== null) return Number(sesionesUsadas) <= 0;

  return false;
}


export default function MontekidoPagoTerapeutasPage() {
  const empresaId = getEmpresaId();

  const [vista, setVista] = useState("resumen");
  const [fechaDesde, setFechaDesde] = useState(getInicioMes());
  const [fechaHasta, setFechaHasta] = useState(getFinMes());

  const [cargando, setCargando] = useState(true);
  const [generando, setGenerando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const [periodos, setPeriodos] = useState([]);
  const [detalle, setDetalle] = useState([]);

  const [terapeutas, setTerapeutas] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [terapias, setTerapias] = useState([]);
  const [planes, setPlanes] = useState([]);
  const [precios, setPrecios] = useState([]);
  const [asignaciones, setAsignaciones] = useState([]);
  const [terapeutaTerapias, setTerapeutaTerapias] = useState([]);
  const [formasPagoTerapeuta, setFormasPagoTerapeuta] = useState([]);
  const [impuestosPago, setImpuestosPago] = useState([]);
  const [solicitudesCobro, setSolicitudesCobro] = useState([]);

  const [periodoActivo, setPeriodoActivo] = useState(null);
  const [menuAcciones, setMenuAcciones] = useState(null);
  const [modalResumenPeriodo, setModalResumenPeriodo] = useState(null);
  const [modalDetallePeriodo, setModalDetallePeriodo] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [estadoFiltro, setEstadoFiltro] = useState("todos");


  const cargarDatos = async () => {
    if (!empresaId) return;

    setCargando(true);
    setMensaje("");

    const [
      periodosRes,
      terapeutasRes,
      pacientesRes,
      terapiasRes,
      planesRes,
      preciosRes,
      asignacionesRes,
      terapeutaTerapiasRes,
      formasPagoRes,
      impuestosPagoRes,
      solicitudesCobroRes,
    ] = await Promise.all([
      supabase
        .schema("erp_montekido")
        .from("pago_terapeutas_periodos")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("created_at", { ascending: false }),

      supabase
        .schema("erp_montekido")
        .from("terapeutas")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("pacientes")
        .select("*")
        .eq("empresa_id", empresaId),

      supabase
        .schema("erp_montekido")
        .from("terapias")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("planes_base")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("terapia_plan_precios")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true),

      supabase
        .schema("erp_montekido")
        .from("paciente_terapias")
        .select("*")
        .eq("empresa_id", empresaId),

      supabase
        .schema("erp_montekido")
        .from("terapeuta_terapias")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true),

      supabase
        .schema("erp_montekido")
        .from("catalogos")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .in("tipo", ["forma_pago_terapeuta", "tipo_pago_terapeuta"])
        .order("orden", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("impuestos_pago_terapeuta")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("solicitudes_cobro_plan")
        .select("*")
        .eq("empresa_id", empresaId)
        .gte("created_at", fechaDesde)
        .lte("created_at", `${fechaHasta}T23:59:59`),
    ]);

    if (periodosRes.error) {
      console.error(periodosRes.error);
      setMensaje(periodosRes.error.message || "No se pudieron cargar períodos.");
    } else {
      setPeriodos(periodosRes.data || []);
    }

    for (const res of [
      terapeutasRes,
      pacientesRes,
      terapiasRes,
      planesRes,
      preciosRes,
      asignacionesRes,
      terapeutaTerapiasRes,
      formasPagoRes,
      impuestosPagoRes,
      solicitudesCobroRes,
    ]) {
      if (res.error) console.error(res.error);
    }

    setTerapeutas(terapeutasRes.data || []);
    setPacientes(pacientesRes.data || []);
    setTerapias(terapiasRes.data || []);
    setPlanes(planesRes.data || []);
    setPrecios(preciosRes.data || []);
    setAsignaciones(asignacionesRes.data || []);
    setTerapeutaTerapias(terapeutaTerapiasRes.data || []);
    setFormasPagoTerapeuta(formasPagoRes.data || []);
    setImpuestosPago(impuestosPagoRes.data || []);
    setSolicitudesCobro(solicitudesCobroRes.data || []);

    setCargando(false);
  };

  const cargarDetalle = async (periodo) => {
    setPeriodoActivo(periodo);

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("pago_terapeutas_detalle")
      .select("*")
      .eq("empresa_id", empresaId)
      .eq("periodo_id", periodo.id)
      .order("terapeuta_id", { ascending: true });

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo cargar detalle.");
      setDetalle([]);
      return;
    }

    let detalleData = data || [];

    const sesionIds = Array.from(
      new Set(detalleData.map((item) => item.sesion_id).filter(Boolean).map((id) => String(id)))
    );

    let sesionesDetalle = [];
    if (sesionIds.length) {
      const { data: sesionesData, error: sesionesError } = await supabase
        .schema("erp_montekido")
        .from("sesiones")
        .select("*")
        .eq("empresa_id", empresaId)
        .in("id", sesionIds);

      if (sesionesError) console.error(sesionesError);
      sesionesDetalle = sesionesData || [];
    }

    const pacienteIds = Array.from(
      new Set(
        [
          ...detalleData.map((item) => item.paciente_id),
          ...sesionesDetalle.map((sesion) => sesion.paciente_id),
        ]
          .filter(Boolean)
          .map((id) => String(id))
      )
    );

    let pacientesDetalle = [];
    if (pacienteIds.length) {
      const conocidos = new Set(pacientes.map((p) => String(p.id)));
      const faltantes = pacienteIds.filter((id) => !conocidos.has(id));

      if (faltantes.length) {
        const { data: pacientesData, error: pacientesError } = await supabase
          .schema("erp_montekido")
          .from("pacientes")
          .select("*")
          .eq("empresa_id", empresaId)
          .in("id", faltantes);

        if (pacientesError) console.error(pacientesError);
        pacientesDetalle = pacientesData || [];

        if (pacientesDetalle.length) {
          setPacientes((actuales) => {
            const map = new Map(actuales.map((p) => [String(p.id), p]));
            pacientesDetalle.forEach((p) => map.set(String(p.id), p));
            return Array.from(map.values());
          });
        }
      }
    }

    const pacientesMap = new Map([...pacientes, ...pacientesDetalle].map((p) => [String(p.id), p]));
    const sesionesMap = new Map(sesionesDetalle.map((s) => [String(s.id), s]));

    detalleData = detalleData.map((item) => {
      const sesion = item.sesion_id ? sesionesMap.get(String(item.sesion_id)) : null;
      const pacienteId = item.paciente_id || sesion?.paciente_id;
      const paciente = pacienteId ? pacientesMap.get(String(pacienteId)) : null;
      const metadata = getMeta(item);

      return {
        ...item,
        paciente_id: pacienteId || item.paciente_id,
        metadata: {
          ...metadata,
          paciente_id: pacienteId || metadata.paciente_id,
          paciente_nombre: metadata.paciente_nombre || getNombrePaciente(paciente),
          fuente: {
            ...(metadata.fuente || {}),
            sesion: (metadata.fuente || {}).sesion || sesion || undefined,
          },
        },
      };
    });

    setDetalle(detalleData);
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const buscarPrecio = (sesion, asignacion) => {
    const precioId = getTerapiaPlanPrecioId(sesion, asignacion);
    if (precioId) {
      const encontrado = precios.find((item) => item.id === precioId);
      if (encontrado) return encontrado;
    }

    const terapiaId = getTerapiaId(sesion, asignacion);
    const planBaseId = getPlanBaseId(sesion, asignacion);

    if (terapiaId && planBaseId) {
      return precios.find((item) => item.terapia_id === terapiaId && item.plan_base_id === planBaseId);
    }

    return null;
  };

  const getFormaPago = (regla) =>
    formasPagoTerapeuta.find((item) => item.id === regla.forma_pago_terapeuta_id) || null;

  const getReglasLiquidables = () =>
    terapeutaTerapias.filter((regla) => {
      const terapeuta = terapeutas.find((item) => item.id === regla.terapeuta_id);
      if (!terapeuta || esPlanilla(terapeuta)) return false;
      if (regla.activo === false) return false;
      if (!regla.forma_pago_terapeuta_id) return false;
      if (String(regla.tipo_calculo_pago || "").toLowerCase() === "no_aplica") return false;
      return true;
    });

  const generarDetalleDesdeRegla = ({
    regla,
    terapeuta,
    forma,
    terapia,
    plan = null,
    precio = null,
    pacienteId = null,
    sesionId = null,
    fuente = null,
    fecha,
    concepto,
    tipoMovimiento,
    cantidad = 1,
    baseValor = 0,
  }) => {
    const bruto = calcularBruto(regla, baseValor);
    if (bruto <= 0) return null;

    const impuestos = calcularImpuestos(bruto, terapeuta, impuestosPago);

    return buildDetalleBase({
      empresaId,
      terapeuta,
      regla,
      forma,
      terapia,
      plan,
      precio,
      pacienteId,
      sesionId,
      fecha,
      concepto,
      tipoMovimiento,
      cantidad,
      tarifa: bruto,
      bruto,
      impuestos,
      metadata: {
        base_calculo_pago: regla.base_calculo_pago,
        base_valor: baseValor,
        paciente_id: pacienteId,
        paciente_nombre: getNombrePaciente(pacientes.find((p) => String(p.id) === String(pacienteId))),
        fuente,
      },
    });
  };

  const generarCalculo = async () => {
    if (!empresaId) return;

    setGenerando(true);
    setMensaje("");

    const [
      sesionesRes,
      solicitudesRes,
      cuentasPorCobrarRes,
      pagosCxcRes,
    ] = await Promise.all([
      supabase
        .schema("erp_montekido")
        .from("sesiones")
        .select("*")
        .eq("empresa_id", empresaId)
        .gte("fecha", fechaDesde)
        .lte("fecha", fechaHasta),

      supabase
        .schema("erp_montekido")
        .from("solicitudes_cobro_plan")
        .select("*")
        .eq("empresa_id", empresaId)
        .gte("created_at", fechaDesde)
        .lte("created_at", `${fechaHasta}T23:59:59`),

      supabase
        .schema("erp_core")
        .from("cuentas_por_cobrar")
        .select("*")
        .eq("empresa_id", empresaId),

      supabase
        .schema("erp_core")
        .from("pagos_cxc")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("estado", "aplicado")
        .gte("fecha_pago", fechaDesde)
        .lte("fecha_pago", fechaHasta),
    ]);

    if (sesionesRes.error) {
      console.error(sesionesRes.error);
      setMensaje(sesionesRes.error.message || "No se pudieron leer las sesiones de Agenda.");
      setGenerando(false);
      return;
    }

    if (solicitudesRes.error) console.error(solicitudesRes.error);
    if (cuentasPorCobrarRes.error) console.error(cuentasPorCobrarRes.error);
    if (pagosCxcRes.error) console.error(pagosCxcRes.error);

    const sesiones = sesionesRes.data || [];
    const solicitudes = solicitudesRes.error ? solicitudesCobro : (solicitudesRes.data || []);
    const cuentasPorCobrar = cuentasPorCobrarRes.error ? [] : (cuentasPorCobrarRes.data || []);
    const pagosCxc = pagosCxcRes.error ? [] : (pagosCxcRes.data || []);
    const cxcMap = Object.fromEntries(cuentasPorCobrar.map((item) => [item.id, item]));
    const reglas = getReglasLiquidables();

    const detalles = [];
    const usados = new Set();

    const reglaAplicaSesion = (regla, sesion) => {
      const terapeutaSesion = getTerapeutaId(sesion);
      const terapiaSesion = getTerapiaId(sesion, null);
      const fecha = getFechaSesion(sesion)?.slice?.(0, 10);
      if (!fecha || !entreFechas(fecha, fechaDesde, fechaHasta)) return false;
      if (regla.fecha_inicio_terapia_pago && fecha < regla.fecha_inicio_terapia_pago) return false;
      if (terapeutaSesion && terapeutaSesion !== regla.terapeuta_id) return false;
      if (terapiaSesion && terapiaSesion !== regla.terapia_id) return false;
      return true;
    };

    // 1) Sesión consumida: se genera por cada sesión dada/consumida en Agenda.
    for (const regla of reglas) {
      const forma = getFormaPago(regla);
      if (!esFormaSesionConsumida(forma)) continue;

      const terapeuta = terapeutas.find((item) => item.id === regla.terapeuta_id);
      const terapia = terapias.find((item) => item.id === regla.terapia_id);

      for (const sesion of sesiones) {
        if (!sesionConsumida(sesion)) continue;
        if (!reglaAplicaSesion(regla, sesion)) continue;

        const asignacion =
          asignaciones.find((item) => {
            const mismoPaciente = item.paciente_id === getPacienteId(sesion);
            const mismaTerapia = !getTerapiaId(sesion, null) || item.terapia_id === getTerapiaId(sesion, null);
            return mismoPaciente && mismaTerapia;
          }) || null;

        const precio = getPrecioParaRegla(regla, precios, asignacion, sesion);
        const plan = precio ? planes.find((item) => item.id === precio.plan_base_id) : null;
        const baseValor =
          regla.base_calculo_pago === "monto_pagado"
            ? (sesionCobradaOPagada(sesion) ? getMontoPagadoFuente(sesion) : 0)
            : regla.base_calculo_pago === "precio_plan"
              ? numero(precio?.precio, 0)
              : numero(precio?.precio || getMontoPagadoFuente(sesion), 0);

        const detalle = generarDetalleDesdeRegla({
          regla,
          terapeuta,
          forma,
          terapia,
          plan,
          precio,
          pacienteId: getPacienteId(sesion),
          sesionId: getIdSesion(sesion),
          fuente: { sesion, asignacion },
          fecha: getFechaSesion(sesion)?.slice?.(0, 10) || fechaDesde,
          concepto: `Sesión consumida - ${terapia?.nombre || "Terapia"}`,
          tipoMovimiento: "sesion_consumida",
          baseValor,
        });

        if (detalle) {
          const key = `sesion:${regla.id}:${detalle.sesion_id || ""}:${detalle.fecha}`;
          if (!usados.has(key)) {
            usados.add(key);
            detalles.push(detalle);
          }
        }
      }
    }

    // 2) Plan completado: se genera cuando el paciente cumple el período de su plan.
    // No depende de que el paciente ya haya pagado; la obligación con la terapeuta nace al completar el plan.
    for (const regla of reglas) {
      const forma = getFormaPago(regla);
      if (!esFormaPlanCompletado(forma)) continue;

      const terapeuta = terapeutas.find((item) => item.id === regla.terapeuta_id);
      const terapia = terapias.find((item) => item.id === regla.terapia_id);
      if (!terapeuta || !terapia) continue;

      const asignacionesRegla = asignaciones.filter((asignacion) => {
        if (asignacion.activo === false) return false;
        if (asignacion.terapia_id !== regla.terapia_id) return false;
        if (regla.fecha_inicio_terapia_pago) {
          const fechaInicioAsignacion = String(getFechaInicioAsignacion(asignacion) || "").slice(0, 10);
          if (fechaInicioAsignacion && fechaInicioAsignacion < regla.fecha_inicio_terapia_pago) return false;
        }

        return asignacionTieneTerapeuta(asignacion, regla.terapeuta_id);
      });

      for (const asignacion of asignacionesRegla) {
        const precio = getPrecioParaRegla(regla, precios, asignacion, null);
        const plan = precio
          ? planes.find((item) => item.id === precio.plan_base_id)
          : planes.find((item) => item.id === asignacion.plan_base_id);

        const fechasCorte = getFechasPlanCompletado(asignacion, forma, fechaDesde, fechaHasta);

        for (const fecha of fechasCorte) {
          if (regla.fecha_inicio_terapia_pago && fecha < regla.fecha_inicio_terapia_pago) continue;

          const baseValor = getBaseValorPlan(regla, asignacion, precio, asignacion);

          const detalle = generarDetalleDesdeRegla({
            regla,
            terapeuta,
            forma,
            terapia,
            plan,
            precio,
            pacienteId: asignacion.paciente_id,
            sesionId: null,
            fuente: asignacion,
            fecha,
            concepto: `Plan ${getPeriodicidadPlanForma(forma) || "completado"} completado - ${terapia?.nombre || "Terapia"}`,
            tipoMovimiento: "plan_completado",
            baseValor,
          });

          if (detalle) {
            const key = `plan-asignacion:${regla.id}:${asignacion.id}:${fecha}`;
            if (!usados.has(key)) {
              usados.add(key);
              detalles.push(detalle);
            }
          }
        }
      }

      // Compatibilidad: si Agenda ya creó solicitudes de cobro/cierre de plan, también las tomamos,
      // evitando duplicar por la llave de solicitud.
      for (const solicitud of solicitudes.filter(estadoSolicitudLiquida)) {
        const fecha = fechaSolicitud(solicitud)?.slice?.(0, 10);
        if (!fecha || !entreFechas(fecha, fechaDesde, fechaHasta)) continue;
        if (regla.fecha_inicio_terapia_pago && fecha < regla.fecha_inicio_terapia_pago) continue;

        const asignacion =
          asignaciones.find((item) => {
            const porId = getPacienteTerapiaId(solicitud) && item.id === getPacienteTerapiaId(solicitud);
            const mismoPaciente = solicitud.paciente_id && item.paciente_id === solicitud.paciente_id;
            const mismaTerapia = !solicitud.terapia_id || item.terapia_id === solicitud.terapia_id;
            return porId || (mismoPaciente && mismaTerapia);
          }) || null;

        if (asignacion?.terapia_id && asignacion.terapia_id !== regla.terapia_id) continue;
        if (solicitud.terapia_id && solicitud.terapia_id !== regla.terapia_id) continue;
        if (asignacion && !asignacionTieneTerapeuta(asignacion, regla.terapeuta_id)) continue;

        const precio = getPrecioParaRegla(regla, precios, asignacion, solicitud);
        const plan = precio ? planes.find((item) => item.id === precio.plan_base_id) : null;
        const baseValor = getBaseValorPlan(regla, asignacion, precio, solicitud);

        const detalle = generarDetalleDesdeRegla({
          regla,
          terapeuta,
          forma,
          terapia,
          plan,
          precio,
          pacienteId: solicitud.paciente_id || asignacion?.paciente_id,
          sesionId: null,
          fuente: solicitud,
          fecha,
          concepto: `Plan completado/cobrado - ${terapia?.nombre || "Terapia"}`,
          tipoMovimiento: "plan_completado",
          baseValor,
        });

        if (detalle) {
          const key = `plan-solicitud:${regla.id}:${solicitud.id || ""}:${fecha}`;
          if (!usados.has(key)) {
            usados.add(key);
            detalles.push(detalle);
          }
        }
      }
    }

    // 3) Por pago del paciente: se genera únicamente cuando hay pago/abono aplicado en CxC.
    for (const regla of reglas) {
      const forma = getFormaPago(regla);
      if (!esFormaPagoPaciente(forma)) continue;

      const terapeuta = terapeutas.find((item) => item.id === regla.terapeuta_id);
      const terapia = terapias.find((item) => item.id === regla.terapia_id);
      if (!terapeuta || !terapia) continue;

      for (const pago of pagosCxc) {
        const fecha = getFechaPagoPaciente(pago)?.slice?.(0, 10);
        if (!fecha || !entreFechas(fecha, fechaDesde, fechaHasta)) continue;
        if (regla.fecha_inicio_terapia_pago && fecha < regla.fecha_inicio_terapia_pago) continue;

        const cxc = cxcMap[getCuentaPorCobrarId(pago)] || null;
        const fuente = { ...(cxc || {}), ...(pago || {}) };
        const asignacion = getAsignacionDesdeFuente(fuente, asignaciones);

        const terapiaFuente = getTerapiaId(fuente, asignacion);
        if (terapiaFuente && terapiaFuente !== regla.terapia_id) continue;
        if (asignacion?.terapia_id && asignacion.terapia_id !== regla.terapia_id) continue;
        if (asignacion && !asignacionTieneTerapeuta(asignacion, regla.terapeuta_id)) continue;

        // Si el CxC no trae terapia/asignación, evitamos aplicar pagos ambiguos a todas las terapias.
        if (!terapiaFuente && !asignacion) continue;

        const precio = getPrecioParaRegla(regla, precios, asignacion, fuente);
        const plan = precio
          ? planes.find((item) => item.id === precio.plan_base_id)
          : planes.find((item) => item.id === asignacion?.plan_base_id);

        const baseValor = getMontoPagoPaciente(pago);

        const detalle = generarDetalleDesdeRegla({
          regla,
          terapeuta,
          forma,
          terapia,
          plan,
          precio,
          pacienteId: fuente.paciente_id || asignacion?.paciente_id,
          sesionId: null,
          fuente: { pago, cuenta_por_cobrar: cxc },
          fecha,
          concepto: `Pago paciente aplicado - ${terapia?.nombre || "Terapia"}`,
          tipoMovimiento: "pago_paciente",
          baseValor,
        });

        if (detalle) {
          const key = `pago-paciente:${regla.id}:${pago.id || ""}:${fecha}`;
          if (!usados.has(key)) {
            usados.add(key);
            detalles.push(detalle);
          }
        }
      }
    }

    // 4) Pago fijo por periodo: depende de la fecha de inicio en esa terapia.
    for (const regla of reglas) {
      const forma = getFormaPago(regla);
      if (!esFormaFija(forma)) continue;

      const fechaInicio = regla.fecha_inicio_terapia_pago || fechaDesde;
      if (fechaInicio > fechaHasta) continue;

      const terapeuta = terapeutas.find((item) => item.id === regla.terapeuta_id);
      const terapia = terapias.find((item) => item.id === regla.terapia_id);
      const precio = getPrecioParaRegla(regla, precios);
      const plan = precio ? planes.find((item) => item.id === precio.plan_base_id) : null;
      const periodicidad = getFormaPeriodicidad(forma) || getFormaCodigo(forma).replace("fijo_", "");

      const detalle = generarDetalleDesdeRegla({
        regla,
        terapeuta,
        forma,
        terapia,
        plan,
        precio,
        fecha: fechaHasta,
        concepto: `Pago fijo ${periodicidad || "por periodo"} - ${terapia?.nombre || "Terapia"}`,
        tipoMovimiento: "fijo_periodo",
        cantidad: 1,
        baseValor: numero(precio?.precio, 0),
        fuente: { fecha_inicio_terapia_pago: fechaInicio, fecha_desde: fechaDesde, fecha_hasta: fechaHasta },
      });

      if (detalle) {
        const key = `fijo:${regla.id}:${fechaDesde}:${fechaHasta}`;
        if (!usados.has(key)) {
          usados.add(key);
          detalles.push(detalle);
        }
      }
    }

    if (!detalles.length) {
      setMensaje("No encontré movimientos liquidables en ese rango. Revisá que Agenda tenga sesiones consumidas/cobros y que las reglas existan en Terapeutas → Terapias que brinda.");
      setGenerando(false);
      return;
    }

    const totalBruto = detalles.reduce((sum, item) => sum + Number(item.bruto || 0), 0);
    const totalIsr = detalles.reduce((sum, item) => sum + Number(item.isr || 0), 0);
    const totalIva = detalles.reduce((sum, item) => sum + Number(item.iva || 0), 0);
    const totalNeto = detalles.reduce((sum, item) => sum + Number(item.neto || 0), 0);

    const { data: periodo, error: periodoError } = await supabase
      .schema("erp_montekido")
      .from("pago_terapeutas_periodos")
      .insert({
        empresa_id: empresaId,
        fecha_desde: fechaDesde,
        fecha_hasta: fechaHasta,
        nombre: `Pago terapeutas ${fechaDesde} al ${fechaHasta}`,
        estado: "pendiente",
        total_bruto: Number(totalBruto.toFixed(2)),
        total_isr: Number(totalIsr.toFixed(2)),
        total_iva: Number(totalIva.toFixed(2)),
        total_neto: Number(totalNeto.toFixed(2)),
      })
      .select("*")
      .single();

    if (periodoError) {
      console.error(periodoError);
      setMensaje(periodoError.message || "No se pudo crear el período.");
      setGenerando(false);
      return;
    }

    const { error: detalleError } = await supabase
      .schema("erp_montekido")
      .from("pago_terapeutas_detalle")
      .insert(detalles.map((item) => ({ ...item, periodo_id: periodo.id })));

    if (detalleError) {
      console.error(detalleError);
      setMensaje(detalleError.message || "Se creó el período, pero falló el detalle.");
      setGenerando(false);
      return;
    }

    setGenerando(false);
    await cargarDatos();
    await cargarDetalle(periodo);
    setVista("resumen");
  };

  const pagarPeriodo = async (periodo) => {
    const ok = window.confirm(`¿Marcar como pagado ${periodo.nombre || "este período"}?`);
    if (!ok) return;

    const { error: periodoError } = await supabase
      .schema("erp_montekido")
      .from("pago_terapeutas_periodos")
      .update({
        estado: "pagado",
        pagado_en: new Date().toISOString(),
      })
      .eq("id", periodo.id)
      .eq("empresa_id", empresaId);

    if (periodoError) {
      console.error(periodoError);
      setMensaje(periodoError.message || "No se pudo pagar el período.");
      return;
    }

    await supabase
      .schema("erp_montekido")
      .from("pago_terapeutas_detalle")
      .update({ estado: "pagado" })
      .eq("periodo_id", periodo.id)
      .eq("empresa_id", empresaId);

    await cargarDatos();
    await cargarDetalle({ ...periodo, estado: "pagado" });
  };

  const eliminarPeriodo = async (periodo) => {
    const ok = window.confirm(
      `¿Eliminar el cálculo "${periodo.nombre || "Pago terapeutas"}"?\n\nEsto borrará el período y todo su detalle.`
    );
    if (!ok) return;

    setMensaje("");
    setMenuAcciones(null);

    const { error: detalleError } = await supabase
      .schema("erp_montekido")
      .from("pago_terapeutas_detalle")
      .delete()
      .eq("periodo_id", periodo.id)
      .eq("empresa_id", empresaId);

    if (detalleError) {
      console.error(detalleError);
      setMensaje(detalleError.message || "No se pudo eliminar el detalle del cálculo.");
      return;
    }

    const { error: periodoError } = await supabase
      .schema("erp_montekido")
      .from("pago_terapeutas_periodos")
      .delete()
      .eq("id", periodo.id)
      .eq("empresa_id", empresaId);

    if (periodoError) {
      console.error(periodoError);
      setMensaje(periodoError.message || "No se pudo eliminar el cálculo.");
      return;
    }

    if (periodoActivo?.id === periodo.id) {
      setPeriodoActivo(null);
      setDetalle([]);
    }

    await cargarDatos();
  };

  const verResumenPeriodo = async (periodo) => {
    setMenuAcciones(null);
    await cargarDetalle(periodo);
    setModalResumenPeriodo(periodo);
  };

  const verDetallePeriodo = async (periodo) => {
    setMenuAcciones(null);
    await cargarDetalle(periodo);
    setModalDetallePeriodo(periodo);
  };

  const ultimoPeriodo = periodos[0] || null;
  const periodosPendientes = periodos.filter((item) => item.estado === "pendiente");
  const totalPendiente = periodosPendientes.reduce((sum, item) => sum + Number(item.total_neto || 0), 0);
  const totalPagadoMes = periodos
    .filter((item) => item.estado === "pagado" && item.fecha_desde?.slice(0, 7) === fechaDesde.slice(0, 7))
    .reduce((sum, item) => sum + Number(item.total_neto || 0), 0);

  const periodosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return periodos.filter((periodo) => {
      const matchEstado = estadoFiltro === "todos" || periodo.estado === estadoFiltro;
      const matchBusqueda =
        !q ||
        String(periodo.nombre || "").toLowerCase().includes(q) ||
        String(periodo.fecha_desde || "").toLowerCase().includes(q) ||
        String(periodo.fecha_hasta || "").toLowerCase().includes(q) ||
        String(periodo.estado || "").toLowerCase().includes(q);

      return matchEstado && matchBusqueda;
    });
  }, [periodos, busqueda, estadoFiltro]);

  const totalPendientesConteo = periodos.filter((item) => item.estado === "pendiente").length;
  const totalPagadosConteo = periodos.filter((item) => item.estado === "pagado").length;

  const resumenDetalle = useMemo(() => {
    const map = new Map();

    for (const item of detalle) {
      const actual =
        map.get(item.terapeuta_id) || {
          terapeuta_id: item.terapeuta_id,
          cantidad: 0,
          bruto: 0,
          isr: 0,
          iva: 0,
          neto: 0,
        };

      actual.cantidad += 1;
      actual.bruto += Number(item.bruto || 0);
      actual.isr += Number(item.isr || 0);
      actual.iva += Number(item.iva || 0);
      actual.neto += Number(item.neto || 0);

      map.set(item.terapeuta_id, actual);
    }

    return Array.from(map.values());
  }, [detalle]);

  const detalleAgrupadoPorTerapeuta = useMemo(() => {
    const map = new Map();

    for (const item of detalle) {
      const actual = map.get(item.terapeuta_id) || [];
      actual.push(item);
      map.set(item.terapeuta_id, actual);
    }

    return Array.from(map.entries()).map(([terapeuta_id, movimientos]) => ({
      terapeuta_id,
      movimientos,
      total_bruto: movimientos.reduce((sum, item) => sum + Number(item.bruto || 0), 0),
      total_isr: movimientos.reduce((sum, item) => sum + Number(item.isr || 0), 0),
      total_iva: movimientos.reduce((sum, item) => sum + Number(item.iva || 0), 0),
      total_neto: movimientos.reduce((sum, item) => sum + Number(item.neto || 0), 0),
    }));
  }, [detalle]);

  if (vista === "nuevo") {
    return (
      <NuevaCalculoView
        fechaDesde={fechaDesde}
        setFechaDesde={setFechaDesde}
        fechaHasta={fechaHasta}
        setFechaHasta={setFechaHasta}
        generando={generando}
        mensaje={mensaje}
        onGenerar={generarCalculo}
        onVolver={() => setVista("resumen")}
      />
    );
  }

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="shrink-0">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Montekido</p>
            <h1 className="text-xl font-black text-slate-950">Pago de terapeutas</h1>
          </div>

          <div className="relative flex min-w-0 w-[420px] items-center border-b-2 border-slate-200 transition-colors focus-within:border-cyan-500">
            <div className="flex flex-1 flex-wrap items-center gap-1 px-1 py-1">
              {estadoFiltro !== "todos" && (
                <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-black text-cyan-700">
                  {estadoFiltro === "pendiente" ? "Pendientes" : "Pagados"}
                  <button type="button" onClick={() => setEstadoFiltro("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                </span>
              )}

              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onFocus={() => setDropdownAbierto(true)}
                placeholder="Buscar cálculo, fecha o estado..."
                className="min-w-[160px] flex-1 bg-transparent py-0.5 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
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
                <div className="absolute left-0 top-full z-20 mt-1 min-w-[420px] rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="grid grid-cols-2 divide-x divide-slate-100">
                    <div className="p-4">
                      <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">Estado</p>
                      {[
                        { label: "Todos", value: "todos" },
                        { label: "Pendientes", value: "pendiente" },
                        { label: "Pagados", value: "pagado" },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setEstadoFiltro(opt.value);
                            setDropdownAbierto(false);
                          }}
                          className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-semibold transition ${estadoFiltro === opt.value ? "bg-cyan-50 font-black text-cyan-700" : "text-slate-700 hover:bg-slate-50"}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="p-4">
                      <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">Fechas</p>
                      <label className="mb-1 block text-xs font-bold text-slate-500">Desde</label>
                      <input type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)}
                        className="mb-3 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs font-bold outline-none focus:border-cyan-500" />
                      <label className="mb-1 block text-xs font-bold text-slate-500">Hasta</label>
                      <input type="date" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)}
                        className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs font-bold outline-none focus:border-cyan-500" />
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-3">
            <div className="flex gap-4 text-sm font-semibold text-slate-600">
              <span>Pendiente: <strong className="text-amber-600">{money(totalPendiente)}</strong></span>
              <span>Pagado mes: <strong className="text-emerald-700">{money(totalPagadoMes)}</strong></span>
              <span>Períodos: <strong className="text-cyan-700">{periodosFiltrados.length}</strong></span>
            </div>

            <button
              type="button"
              onClick={() => setVista("nuevo")}
              className="h-9 rounded-xl bg-slate-950 px-4 text-sm font-black text-white hover:bg-slate-800"
            >
              + Nuevo cálculo
            </button>
          </div>
        </div>

        {mensaje && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800">
            {mensaje}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="font-black">Historial de cálculos</h2>
          </div>

          {cargando ? (
            <Loading text="Cargando pagos..." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-950 text-white">
                    <th className="px-4 py-3 text-left text-xs font-black">Período</th>
                    <th className="px-4 py-3 text-left text-xs font-black">Bruto</th>
                    <th className="px-4 py-3 text-left text-xs font-black">Descuentos</th>
                    <th className="px-4 py-3 text-left text-xs font-black">Sumas</th>
                    <th className="px-4 py-3 text-left text-xs font-black">Neto</th>
                    <th className="px-4 py-3 text-left text-xs font-black">Estado</th>
                    <th className="px-4 py-3 text-right text-xs font-black">Acción</th>
                  </tr>
                </thead>

                <tbody>
                  {periodosFiltrados.map((periodo) => (
                    <tr key={periodo.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-black text-slate-900">{periodo.nombre || "Pago terapeutas"}</p>
                        <p className="text-xs font-bold text-slate-500">
                          {periodo.fecha_desde} al {periodo.fecha_hasta}
                        </p>
                      </td>

                      <td className="px-4 py-3 font-black text-slate-800">{money(periodo.total_bruto)}</td>
                      <td className="px-4 py-3 font-bold text-rose-700">{money(periodo.total_isr)}</td>
                      <td className="px-4 py-3 font-bold text-emerald-700">{money(periodo.total_iva)}</td>
                      <td className="px-4 py-3 font-black text-slate-950">{money(periodo.total_neto)}</td>

                      <td className="px-4 py-3">
                        <EstadoBadge estado={periodo.estado} />
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="relative flex justify-end">
                          <button
                            type="button"
                            onClick={(event) => {
                              const rect = event.currentTarget.getBoundingClientRect();
                              setMenuAcciones((actual) =>
                                actual?.id === periodo.id
                                  ? null
                                  : {
                                      id: periodo.id,
                                      periodo,
                                      top: Math.min(rect.bottom + 8, window.innerHeight - 190),
                                      left: Math.max(12, Math.min(rect.right - 192, window.innerWidth - 204)),
                                    }
                              );
                            }}
                            className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-lg font-black text-slate-700 shadow-sm hover:bg-slate-50"
                            title="Acciones"
                          >
                            ⋮
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {periodosFiltrados.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                        No hay cálculos generados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {menuAcciones && (
        <>
          <div
            className="fixed inset-0 z-[9998]"
            onClick={() => setMenuAcciones(null)}
          />

          <div
            className="fixed z-[9999] w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1 text-left shadow-2xl"
            style={{
              top: `${menuAcciones.top}px`,
              left: `${menuAcciones.left}px`,
            }}
          >
            <button
              type="button"
              onClick={() => verResumenPeriodo(menuAcciones.periodo)}
              className="block w-full px-4 py-2 text-left text-xs font-black text-slate-700 hover:bg-slate-50"
            >
              Ver resumen
            </button>

            <button
              type="button"
              onClick={() => verDetallePeriodo(menuAcciones.periodo)}
              className="block w-full px-4 py-2 text-left text-xs font-black text-slate-700 hover:bg-slate-50"
            >
              Ver detalle
            </button>

            {menuAcciones.periodo.estado === "pendiente" && (
              <button
                type="button"
                onClick={() => {
                  const periodo = menuAcciones.periodo;
                  setMenuAcciones(null);
                  pagarPeriodo(periodo);
                }}
                className="block w-full px-4 py-2 text-left text-xs font-black text-slate-700 hover:bg-slate-50"
              >
                Pagar
              </button>
            )}

            <button
              type="button"
              onClick={() => eliminarPeriodo(menuAcciones.periodo)}
              className="block w-full px-4 py-2 text-left text-xs font-black text-rose-700 hover:bg-rose-50"
            >
              Eliminar
            </button>
          </div>
        </>
      )}

      {modalResumenPeriodo && (
        <ResumenCalculoModal
          periodo={modalResumenPeriodo}
          resumenDetalle={resumenDetalle}
          terapeutas={terapeutas}
          onClose={() => setModalResumenPeriodo(null)}
        />
      )}

      {modalDetallePeriodo && (
        <DetalleCalculoModal
          periodo={modalDetallePeriodo}
          detalleAgrupado={detalleAgrupadoPorTerapeuta}
          terapeutas={terapeutas}
          pacientes={pacientes}
          onClose={() => setModalDetallePeriodo(null)}
        />
      )}

    </div>
  );
}

function getParsedMetadata(item) {
  const metadata = item?.metadata || {};
  if (typeof metadata === "string") {
    try {
      return JSON.parse(metadata);
    } catch {
      return {};
    }
  }

  return metadata || {};
}

function getMovimientoFuente(item) {
  return getParsedMetadata(item)?.fuente || {};
}

function getMovimientoImpuestos(item) {
  return getParsedMetadata(item)?.impuestos_detalle || [];
}

function getNombrePaciente(paciente) {
  if (!paciente) return "";
  const partes = [
    paciente.primer_nombre,
    paciente.segundo_nombre,
    paciente.tercer_nombre,
    paciente.primer_apellido,
    paciente.segundo_apellido,
    paciente.tercer_apellido,
  ].filter(Boolean);

  const nombresApellidos = [
    paciente.nombres,
    paciente.apellidos,
  ].filter(Boolean).join(" ").trim();

  return (
    paciente.nombre ||
    paciente.nombre_completo ||
    paciente.nombre_paciente ||
    nombresApellidos ||
    partes.join(" ").trim() ||
    paciente.codigo ||
    ""
  );
}

function getTextoPacienteMovimiento(item, pacientes = []) {
  const fuente = getMovimientoFuente(item);
  const metadata = getParsedMetadata(item);
  const cuenta = fuente?.cuenta_por_cobrar || fuente;
  const pago = fuente?.pago || {};
  const sesion = fuente?.sesion || fuente;
  const asignacion = fuente?.asignacion || fuente;
  const pacienteId =
    item?.paciente_id ||
    cuenta?.paciente_id ||
    pago?.paciente_id ||
    sesion?.paciente_id ||
    asignacion?.paciente_id ||
    metadata?.paciente_id;

  const paciente = pacientes.find((p) => String(p.id) === String(pacienteId));

  const pacienteNombre =
    getNombrePaciente(paciente) ||
    cuenta?.paciente_nombre ||
    cuenta?.nombre_paciente ||
    cuenta?.paciente ||
    cuenta?.metadata?.paciente_nombre ||
    cuenta?.metadata?.nombre_paciente ||
    pago?.paciente_nombre ||
    sesion?.paciente_nombre ||
    sesion?.nombre_paciente ||
    asignacion?.paciente_nombre ||
    asignacion?.nombre_paciente ||
    metadata?.paciente_nombre ||
    metadata?.nombre_paciente;

  return pacienteNombre || "Paciente sin nombre";
}

function getAsignacionMovimiento(item) {
  const fuente = getMovimientoFuente(item);
  return fuente?.asignacion || fuente?.cuenta_por_cobrar?.asignacion || fuente;
}

function getSesionMovimiento(item) {
  const fuente = getMovimientoFuente(item);
  return fuente?.sesion || fuente;
}

function getPlanSesionMovimiento(item) {
  const metadata = getParsedMetadata(item);
  const asignacion = getAsignacionMovimiento(item);
  const sesion = getSesionMovimiento(item);

  const planNumero =
    getValor(sesion, ["plan_numero", "plan_numero_actual", "numero_plan", "mes_numero_actual"]) ||
    getValor(asignacion, ["plan_numero_actual", "mes_numero_actual"]) ||
    getValor(asignacion?.metadata, ["plan_numero_actual", "mes_numero_actual"]);

  const sesionNumero =
    getValor(sesion, ["sesion_numero", "numero_sesion", "sesion_actual", "proxima_sesion_numero"]) ||
    getValor(asignacion, ["proxima_sesion_numero"]) ||
    getValor(asignacion?.metadata, ["proxima_sesion_numero"]);

  const sesionesConsumidas =
    getValor(asignacion, ["sesiones_consumidas"]) ||
    getValor(asignacion?.metadata, ["sesiones_consumidas"]);

  const cantidadSesiones =
    getValor(asignacion, ["cantidad_sesiones", "sesiones_totales"]) ||
    getValor(asignacion?.metadata, ["cantidad_sesiones", "sesiones_totales"]);

  const partes = [];

  if (planNumero) partes.push(`Plan #${planNumero}`);
  else if (metadata.plan_nombre) partes.push(metadata.plan_nombre);

  if (sesionNumero && cantidadSesiones) partes.push(`Sesión #${sesionNumero} de ${cantidadSesiones}`);
  else if (sesionNumero) partes.push(`Sesión #${sesionNumero}`);
  else if (sesionesConsumidas && cantidadSesiones) partes.push(`Sesiones consumidas ${sesionesConsumidas}/${cantidadSesiones}`);

  return partes.join(" · ") || metadata.plan_nombre || item.plan_base_id || "Sin plan";
}

function getTextoPeriodoMovimiento(item) {
  const fuente = getMovimientoFuente(item);
  const cuenta = fuente?.cuenta_por_cobrar || fuente;
  const asignacion = getAsignacionMovimiento(item);
  const desde =
    cuenta?.fecha_desde ||
    cuenta?.periodo_desde ||
    cuenta?.fecha_inicio ||
    cuenta?.metadata?.fecha_desde ||
    cuenta?.metadata?.fecha_inicio ||
    asignacion?.fecha_inicio ||
    asignacion?.metadata?.fecha_inicio;
  const hasta =
    cuenta?.fecha_hasta ||
    cuenta?.periodo_hasta ||
    cuenta?.fecha_fin ||
    cuenta?.metadata?.fecha_hasta ||
    cuenta?.metadata?.fecha_fin;

  if (desde && hasta) return `${String(desde).slice(0, 10)} al ${String(hasta).slice(0, 10)}`;
  return item?.fecha || "-";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function descargarArchivo(nombre, contenido, tipo = "text/csv;charset=utf-8;") {
  const blob = new Blob([contenido], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvValue(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function exportarResumenExcel(periodo, resumenDetalle, terapeutas) {
  const rows = [
    ["Terapeuta", "Movimientos", "Bruto", "Descuentos", "Sumas", "Neto"],
    ...resumenDetalle.map((row) => {
      const terapeuta = terapeutas.find((item) => item.id === row.terapeuta_id);
      return [
        terapeuta?.nombre || "Terapeuta",
        row.cantidad,
        Number(row.bruto || 0).toFixed(2),
        Number(row.isr || 0).toFixed(2),
        Number(row.iva || 0).toFixed(2),
        Number(row.neto || 0).toFixed(2),
      ];
    }),
  ];

  descargarArchivo(
    `resumen_pago_terapeutas_${periodo?.fecha_desde || ""}_${periodo?.fecha_hasta || ""}.csv`,
    rows.map((row) => row.map(csvValue).join(",")).join("\n")
  );
}

function exportarDetalleExcel(periodo, detalleAgrupado, terapeutas, pacientes) {
  const rows = [
    ["Terapeuta", "Fecha", "Paciente", "Terapia", "Plan/Sesión", "Evento", "Periodo", "Base cálculo", "Base valor", "Bruto", "Impuestos", "Neto"],
  ];

  detalleAgrupado.forEach((grupo) => {
    const terapeuta = terapeutas.find((item) => item.id === grupo.terapeuta_id);

    grupo.movimientos.forEach((item) => {
      const metadata = getParsedMetadata(item);
      const impuestos = getMovimientoImpuestos(item)
        .map((imp) => `${imp.operacion === "descuenta" ? "-" : imp.operacion === "suma" ? "+" : ""}${imp.nombre}: ${money(imp.monto)}`)
        .join(" | ");

      rows.push([
        terapeuta?.nombre || "Terapeuta",
        item.fecha || "",
        getTextoPacienteMovimiento(item, pacientes),
        metadata.terapia_nombre || item.terapia_id || "Terapia",
        getPlanSesionMovimiento(item),
        item.concepto || item.tipo_movimiento || "",
        getTextoPeriodoMovimiento(item),
        metadata.base_calculo_pago || "",
        Number(metadata.base_valor || 0).toFixed(2),
        Number(item.bruto || 0).toFixed(2),
        impuestos,
        Number(item.neto || 0).toFixed(2),
      ]);
    });
  });

  descargarArchivo(
    `detalle_pago_terapeutas_${periodo?.fecha_desde || ""}_${periodo?.fecha_hasta || ""}.csv`,
    rows.map((row) => row.map(csvValue).join(",")).join("\n")
  );
}

function exportarResumenPDF(periodo, resumenDetalle, terapeutas) {
  const filas = resumenDetalle.map((row) => {
    const terapeuta = terapeutas.find((item) => item.id === row.terapeuta_id);
    return `<tr>
      <td>${escapeHtml(terapeuta?.nombre || "Terapeuta")}</td>
      <td>${escapeHtml(row.cantidad)}</td>
      <td>${escapeHtml(money(row.bruto))}</td>
      <td>${escapeHtml(money(row.isr))}</td>
      <td>${escapeHtml(money(row.iva))}</td>
      <td>${escapeHtml(money(row.neto))}</td>
    </tr>`;
  }).join("");

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Resumen pago terapeutas</title>
    <style>body{font-family:Arial,sans-serif;font-size:11px;margin:20px}h1{font-size:16px;margin-bottom:4px}
    p{font-size:11px;color:#555;margin:0 0 12px}table{width:100%;border-collapse:collapse}
    th{background:#0f172a;color:white;padding:6px 8px;text-align:left;font-size:10px}
    td{padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px}</style></head>
    <body><h1>Resumen de pago a terapeutas</h1>
    <p>${escapeHtml(periodo?.fecha_desde)} al ${escapeHtml(periodo?.fecha_hasta)}</p>
    <table><thead><tr><th>Terapeuta</th><th>Movimientos</th><th>Bruto</th><th>Descuentos</th><th>Sumas</th><th>Neto</th></tr></thead><tbody>${filas}</tbody></table></body></html>`;

  const v = window.open("", "_blank");
  v.document.write(html);
  v.document.close();
  v.focus();
  setTimeout(() => v.print(), 400);
}

function exportarDetallePDF(periodo, detalleAgrupado, terapeutas, pacientes) {
  const bloques = detalleAgrupado.map((grupo) => {
    const terapeuta = terapeutas.find((item) => item.id === grupo.terapeuta_id);
    const filas = grupo.movimientos.map((item) => {
      const metadata = getParsedMetadata(item);
      const impuestos = getMovimientoImpuestos(item)
        .map((imp) => `${imp.operacion === "descuenta" ? "-" : imp.operacion === "suma" ? "+" : ""}${imp.nombre}: ${money(imp.monto)}`)
        .join("<br/>");

      return `<tr>
        <td>${escapeHtml(item.fecha || "")}</td>
        <td>${escapeHtml(getTextoPacienteMovimiento(item, pacientes))}</td>
        <td>${escapeHtml(metadata.terapia_nombre || item.terapia_id || "Terapia")}<br/><small>${escapeHtml(getPlanSesionMovimiento(item))}</small></td>
        <td>${escapeHtml(item.concepto || item.tipo_movimiento || "")}<br/><small>${escapeHtml(getTextoPeriodoMovimiento(item))}</small></td>
        <td>${escapeHtml(metadata.base_calculo_pago || "")}<br/><small>${escapeHtml(money(metadata.base_valor))}</small></td>
        <td>${escapeHtml(money(item.bruto))}</td>
        <td>${impuestos || "Sin impuestos"}</td>
        <td>${escapeHtml(money(item.neto))}</td>
      </tr>`;
    }).join("");

    return `<h2>${escapeHtml(terapeuta?.nombre || "Terapeuta")}</h2>
      <p>Bruto ${escapeHtml(money(grupo.total_bruto))} · Descuentos ${escapeHtml(money(grupo.total_isr))} · Sumas ${escapeHtml(money(grupo.total_iva))} · Neto ${escapeHtml(money(grupo.total_neto))}</p>
      <table><thead><tr><th>Fecha</th><th>Paciente</th><th>Terapia / plan</th><th>Evento</th><th>Base</th><th>Bruto</th><th>Impuestos</th><th>Neto</th></tr></thead><tbody>${filas}</tbody></table>`;
  }).join("<br/>");

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Detalle pago terapeutas</title>
    <style>body{font-family:Arial,sans-serif;font-size:10px;margin:18px}h1{font-size:15px;margin-bottom:4px}h2{font-size:12px;margin:14px 0 4px}
    p{font-size:10px;color:#555;margin:0 0 8px}table{width:100%;border-collapse:collapse;margin-bottom:10px}
    th{background:#0f172a;color:white;padding:5px 6px;text-align:left;font-size:9px}
    td{padding:4px 6px;border-bottom:1px solid #e2e8f0;font-size:9px;vertical-align:top}
    small{color:#64748b;font-weight:bold}</style></head>
    <body><h1>Detalle de pago a terapeutas</h1>
    <p>${escapeHtml(periodo?.fecha_desde)} al ${escapeHtml(periodo?.fecha_hasta)}</p>${bloques}</body></html>`;

  const v = window.open("", "_blank");
  v.document.write(html);
  v.document.close();
  v.focus();
  setTimeout(() => v.print(), 400);
}

function ResumenCalculoModal({ periodo, resumenDetalle, terapeutas, onClose }) {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-4xl overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Resumen del cálculo
            </p>
            <h2 className="text-xl font-black text-slate-950">{periodo?.nombre || "Pago terapeutas"}</h2>
            <p className="mt-1 text-xs font-bold text-slate-500">
              {periodo?.fecha_desde} al {periodo?.fecha_hasta}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportarResumenExcel(periodo, resumenDetalle, terapeutas)}
              className="h-9 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 hover:bg-emerald-100"
            >
              Excel
            </button>
            <button
              type="button"
              onClick={() => exportarResumenPDF(periodo, resumenDetalle, terapeutas)}
              className="h-9 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 hover:bg-rose-100"
            >
              PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-lg font-black text-slate-500 hover:bg-slate-200"
            >
              ×
            </button>
          </div>
        </div>

        <div className="p-5">
          <div className="grid gap-3 md:grid-cols-4">
            <InfoBox titulo="Bruto" valor={money(periodo?.total_bruto)} />
            <InfoBox titulo="Descuentos" valor={money(periodo?.total_isr)} />
            <InfoBox titulo="Sumas" valor={money(periodo?.total_iva)} />
            <InfoBox titulo="Neto" valor={money(periodo?.total_neto)} />
          </div>

          <div className="mt-5 max-h-[55vh] overflow-y-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-950 text-white">
                  <th className="px-4 py-3 text-left text-xs font-black">Terapeuta</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Movimientos</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Bruto</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Descuentos</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Sumas</th>
                  <th className="px-4 py-3 text-left text-xs font-black">Neto</th>
                </tr>
              </thead>

              <tbody>
                {resumenDetalle.map((row) => {
                  const terapeuta = terapeutas.find((item) => item.id === row.terapeuta_id);

                  return (
                    <tr key={row.terapeuta_id} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-black text-slate-900">{terapeuta?.nombre || "Terapeuta"}</td>
                      <td className="px-4 py-3 font-bold text-slate-600">{row.cantidad}</td>
                      <td className="px-4 py-3 font-black text-slate-800">{money(row.bruto)}</td>
                      <td className="px-4 py-3 font-bold text-rose-700">{money(row.isr)}</td>
                      <td className="px-4 py-3 font-bold text-emerald-700">{money(row.iva)}</td>
                      <td className="px-4 py-3 font-black text-slate-950">{money(row.neto)}</td>
                    </tr>
                  );
                })}

                {resumenDetalle.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                      Sin resumen.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function DetalleCalculoModal({ periodo, detalleAgrupado, terapeutas, pacientes = [], onClose }) {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-7xl overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Detalle del cálculo
            </p>
            <h2 className="text-xl font-black text-slate-950">{periodo?.nombre || "Pago terapeutas"}</h2>
            <p className="mt-1 text-xs font-bold text-slate-500">
              {periodo?.fecha_desde} al {periodo?.fecha_hasta}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportarDetalleExcel(periodo, detalleAgrupado, terapeutas, pacientes)}
              className="h-9 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 hover:bg-emerald-100"
            >
              Excel
            </button>
            <button
              type="button"
              onClick={() => exportarDetallePDF(periodo, detalleAgrupado, terapeutas, pacientes)}
              className="h-9 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 hover:bg-rose-100"
            >
              PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-lg font-black text-slate-500 hover:bg-slate-200"
            >
              ×
            </button>
          </div>
        </div>

        <div className="max-h-[78vh] overflow-y-auto p-5">
          {detalleAgrupado.map((grupo) => {
            const terapeuta = terapeutas.find((item) => item.id === grupo.terapeuta_id);

            return (
              <div key={grupo.terapeuta_id} className="mb-5 overflow-hidden rounded-2xl border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 px-4 py-3">
                  <div>
                    <p className="text-sm font-black text-slate-950">{terapeuta?.nombre || "Terapeuta"}</p>
                    <p className="text-xs font-bold text-slate-500">{grupo.movimientos.length} movimiento(s)</p>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs font-black">
                    <span className="rounded-full bg-white px-2 py-1 text-slate-700">Bruto {money(grupo.total_bruto)}</span>
                    <span className="rounded-full bg-white px-2 py-1 text-rose-700">Desc. {money(grupo.total_isr)}</span>
                    <span className="rounded-full bg-white px-2 py-1 text-emerald-700">Sumas {money(grupo.total_iva)}</span>
                    <span className="rounded-full bg-slate-950 px-2 py-1 text-white">Neto {money(grupo.total_neto)}</span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1250px] border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-950 text-white">
                        <th className="px-3 py-2 text-left font-black">Fecha</th>
                        <th className="px-3 py-2 text-left font-black">Paciente</th>
                        <th className="px-3 py-2 text-left font-black">Terapia / plan</th>
                        <th className="px-3 py-2 text-left font-black">Periodo / evento</th>
                        <th className="px-3 py-2 text-left font-black">Base</th>
                        <th className="px-3 py-2 text-left font-black">Bruto</th>
                        <th className="px-3 py-2 text-left font-black">Impuestos</th>
                        <th className="px-3 py-2 text-left font-black">Neto</th>
                      </tr>
                    </thead>

                    <tbody>
                      {grupo.movimientos.map((item) => {
                        const impuestos = getMovimientoImpuestos(item);
                        const metadata = getParsedMetadata(item);

                        return (
                          <tr key={item.id || `${item.terapeuta_id}-${item.fecha}-${item.concepto}`} className="border-t border-slate-100 align-top">
                            <td className="px-3 py-3 font-bold text-slate-700">{item.fecha || "-"}</td>
                            <td className="px-3 py-3 font-bold text-slate-700">{getTextoPacienteMovimiento(item, pacientes)}</td>
                            <td className="px-3 py-3">
                              <p className="font-black text-slate-900">{metadata.terapia_nombre || item.terapia_id || "Terapia"}</p>
                              <p className="text-[11px] font-bold text-slate-500">{getPlanSesionMovimiento(item)}</p>
                            </td>
                            <td className="px-3 py-3">
                              <p className="font-bold text-slate-700">{item.concepto || item.tipo_movimiento || "-"}</p>
                              <p className="text-[11px] font-bold text-slate-500">{getTextoPeriodoMovimiento(item)}</p>
                            </td>
                            <td className="px-3 py-3">
                              <p className="font-black text-slate-800">{metadata.base_calculo_pago || "-"}</p>
                              <p className="text-[11px] font-bold text-slate-500">Base {money(metadata.base_valor)}</p>
                            </td>
                            <td className="px-3 py-3 font-black text-slate-800">{money(item.bruto)}</td>
                            <td className="px-3 py-3">
                              {impuestos.length ? (
                                <div className="space-y-1">
                                  {impuestos.map((imp, index) => (
                                    <div key={`${imp.id || imp.nombre}-${index}`} className="rounded-lg bg-slate-50 px-2 py-1 font-bold text-slate-600">
                                      <span className={imp.operacion === "descuenta" ? "text-rose-700" : imp.operacion === "suma" ? "text-emerald-700" : "text-slate-600"}>
                                        {imp.operacion === "descuenta" ? "−" : imp.operacion === "suma" ? "+" : ""}
                                        {imp.nombre}: {money(imp.monto)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <span className="font-bold text-slate-400">Sin impuestos</span>
                              )}
                            </td>
                            <td className="px-3 py-3 font-black text-slate-950">{money(item.neto)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}

          {detalleAgrupado.length === 0 && (
            <div className="rounded-2xl border border-slate-200 p-8 text-center text-sm font-black text-slate-400">
              Sin movimientos.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function NuevaCalculoView({
  fechaDesde,
  setFechaDesde,
  fechaHasta,
  setFechaHasta,
  generando,
  mensaje,
  onGenerar,
  onVolver,
}) {
  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Montekido</p>
            <h1 className="text-2xl font-black">Nuevo cálculo</h1>
            <p className="text-sm font-semibold text-slate-500">
              Seleccioná el período y generá el cálculo automático.
            </p>
          </div>

          <button
            type="button"
            onClick={onVolver}
            className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700 hover:bg-slate-100"
          >
            Volver
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-5 md:grid-cols-3">
          <InputLinea label="Desde" type="date" value={fechaDesde} onChange={setFechaDesde} />
          <InputLinea label="Hasta" type="date" value={fechaHasta} onChange={setFechaHasta} />

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800">
            Los impuestos se calculan según Configuración: los que descuentan restan y los que suman se agregan al neto.
          </div>
        </div>

        <button
          type="button"
          onClick={onGenerar}
          disabled={generando}
          className="mt-5 h-10 rounded-xl bg-slate-950 px-5 text-xs font-black text-white shadow-sm hover:bg-slate-800 disabled:opacity-60"
        >
          {generando ? "Generando..." : "Generar cálculo"}
        </button>

        {mensaje && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800">
            {mensaje}
          </div>
        )}
      </section>
    </div>
  );
}

function InputLinea({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>

      <input
        type={type}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
      />
    </div>
  );
}

function InfoCard({ titulo, valor, detalle }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{titulo}</p>
      <p className="mt-1 text-2xl font-black text-slate-950">{valor}</p>
      <p className="mt-1 text-xs font-bold text-slate-500">{detalle}</p>
    </div>
  );
}

function InfoBox({ titulo, valor }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{titulo}</p>
      <p className="mt-1 text-base font-black text-slate-900">{valor}</p>
    </div>
  );
}

function MiniButton({ children, onClick, dark = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg px-3 py-1.5 text-xs font-black ${
        dark
          ? "bg-slate-950 text-white hover:bg-slate-800"
          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

function EstadoBadge({ estado }) {
  const pagado = estado === "pagado";

  return (
    <span className={`rounded-full px-2 py-1 text-[11px] font-black ${
      pagado ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
    }`}>
      {pagado ? "Pagado" : "Pendiente"}
    </span>
  );
}

function Loading({ text }) {
  return <div className="p-8 text-center text-sm font-black text-slate-500">{text}</div>;
}
