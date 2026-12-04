import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabaseClient";

const DIAS = [
  { key: "lunes", label: "Lun" },
  { key: "martes", label: "Mar" },
  { key: "miercoles", label: "Mié" },
  { key: "jueves", label: "Jue" },
  { key: "viernes", label: "Vie" },
  { key: "sabado", label: "Sáb" },
  { key: "domingo", label: "Dom" },
];

const ALIASES = {
  lunes: "lunes", lun: "lunes",
  martes: "martes", mar: "martes",
  miercoles: "miercoles", miércoles: "miercoles", mie: "miercoles", mié: "miercoles",
  jueves: "jueves", jue: "jueves",
  viernes: "viernes", vie: "viernes",
  sabado: "sabado", sábado: "sabado", sab: "sabado", sáb: "sabado",
  domingo: "domingo", dom: "domingo",
};

function getEmpresaId() {
  const empresa = JSON.parse(localStorage.getItem("empresa") || "null");
  return empresa?.id || null;
}

// Determina si el usuario actual tiene rol owner/super_owner en la empresa activa,
// consultando la tabla public.usuarios_empresa via Supabase Auth.
async function obtenerEsOwnerActual(empresaId) {
  try {
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id;
    if (!userId || !empresaId) return false;
    const { data, error } = await supabase
      .from("empresa_usuarios")
      .select("rol")
      .eq("empresa_id", empresaId)
      .eq("user_id", userId)
      .eq("activo", true)
      .maybeSingle();
    if (error) {
      console.error("No se pudo verificar el rol del usuario:", error);
      return false;
    }
    return ["owner", "super_owner"].includes(String(data?.rol || "").toLowerCase());
  } catch (err) {
    console.error("Error verificando rol owner:", err);
    return false;
  }
}

function normalizarTerapeutaTerapia(row) {
  return {
    ...row,
    terapeuta_id: row.terapeuta_id || row.terapeutas_id || row.terapeuta || row.id_terapeuta || null,
    terapia_id: row.terapia_id || row.terapias_id || row.servicio_id || row.id_terapia || null,
    activo: row.activo !== false,
  };
}

function resolverTerapeutaId(asignacion, terapiaId, terapeutaTerapias, terapeutas) {
  if (asignacion?.terapeuta_id) return asignacion.terapeuta_id;

  const posibles = (terapeutaTerapias || [])
    .map(normalizarTerapeutaTerapia)
    .filter((x) => x.terapia_id === terapiaId && x.activo !== false)
    .map((x) => x.terapeuta_id)
    .filter(Boolean);

  if (!posibles.length) return null;

  const activos = (terapeutas || [])
    .filter((t) => posibles.includes(t.id) && t.activo !== false)
    .sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""));

  return activos[0]?.id || posibles[0] || null;
}


function terapeutasIdsAsignacion(asignacion, terapiaId, pacienteTerapiaTerapeutas, terapeutaTerapias, terapeutas) {
  const directos = (pacienteTerapiaTerapeutas || [])
    .filter((rel) => rel.paciente_terapia_id === asignacion?.id && rel.activo !== false)
    .map((rel) => rel.terapeuta_id)
    .filter(Boolean);

  if (directos.length) return Array.from(new Set(directos));

  const meta = getMeta(asignacion);
  const desdeMeta = Array.isArray(meta.terapeutas_ids) ? meta.terapeutas_ids.filter(Boolean) : [];
  if (desdeMeta.length) return Array.from(new Set(desdeMeta));

  const uno = resolverTerapeutaId(asignacion, terapiaId, terapeutaTerapias, terapeutas);
  return uno ? [uno] : [];
}

function terapeutasAsignados(asignacion, terapiaId, pacienteTerapiaTerapeutas, terapeutaTerapias, terapeutas) {
  const ids = terapeutasIdsAsignacion(asignacion, terapiaId, pacienteTerapiaTerapeutas, terapeutaTerapias, terapeutas);
  return ids
    .map((id) => (terapeutas || []).find((t) => t.id === id))
    .filter(Boolean)
    .sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""));
}

function nombreTerapeutasCorto(terapeutasLista = []) {
  if (!terapeutasLista.length) return "Sin terapeuta";
  if (terapeutasLista.length === 1) return terapeutasLista[0].nombre || "Terapeuta";
  return terapeutasLista.map((t) => nombreCorto(t.nombre || "Terapeuta")).join(" + ");
}

function sumarMinutosHora(hora, minutos = 60) {
  if (!hora) return "";
  const [h, m] = String(hora).split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return "";
  const total = h * 60 + m + Number(minutos || 0);
  const hh = String(Math.floor((total % 1440) / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function rangoHoraSesion(sesion, terapia) {
  const horaInicio = sesion?.hora || "";
  if (!horaInicio) return "";
  const duracion = Number(sesion?.duracion_minutos || terapia?.duracion_minutos || sesion?.metadata?.duracion_minutos || 60) || 60;
  const horaFin = sesion?.hora_fin || sesion?.metadata?.hora_fin || sumarMinutosHora(horaInicio, duracion);
  return `${horaInicio}${horaFin ? `-${horaFin}` : ""}`;
}

function dateKey(date) {
  const d = new Date(date);
  d.setHours(12, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

function eachDateISO(desde, hasta) {
  if (!desde || !hasta) return [];
  const start = new Date(`${desde}T12:00:00`);
  const end = new Date(`${hasta}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return [];
  const out = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    out.push(dateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

function startOfWeek(date = new Date()) {
  const d = new Date(date);
  d.setHours(12, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function getDayFromISO(iso) {
  if (!iso) return 1;
  const n = Number(String(iso).slice(8, 10));
  return Number.isFinite(n) && n >= 1 && n <= 31 ? n : 1;
}

function getCicloMensualKey(fechaISO, diaCorte = 1) {
  if (!fechaISO) return "";
  const fecha = new Date(`${fechaISO}T12:00:00`);
  const corte = Math.min(Math.max(Number(diaCorte || 1), 1), 28);

  let year = fecha.getFullYear();
  let month = fecha.getMonth();

  if (fecha.getDate() < corte) {
    month -= 1;
    if (month < 0) {
      month = 11;
      year -= 1;
    }
  }

  return `${year}-${String(month + 1).padStart(2, "0")}-${String(corte).padStart(2, "0")}`;
}

function restarDiasISO(fechaISO, dias) {
  const d = new Date(`${fechaISO}T12:00:00`);
  d.setDate(d.getDate() - Number(dias || 0));
  return dateKey(d);
}

function contarDiasRango(desde, hasta) {
  return eachDateISO(desde, hasta).length;
}

function extensionMensualDias(fechaISO, asignacion, diaCorteMensual, prorrogasSuspensiones = []) {
  if (!fechaISO || !asignacion?.id) return 0;

  const cicloOriginal = getCicloMensualKey(fechaISO, diaCorteMensual);
  const cicloAnterior = getCicloMensualKey(restarDiasISO(fechaISO, 28), diaCorteMensual);
  let total = 0;

  for (const item of prorrogasSuspensiones || []) {
    if (!item || item.estado !== "activa") continue;
    if (!item.prorrogable || item.cobra || item.consume_sesion) continue;

    const aplicaAsignacion =
      (item.aplicar_a === "terapia_asignada" && item.paciente_terapia_id === asignacion.id) ||
      (item.aplicar_a === "paciente" && item.paciente_id === asignacion.paciente_id);

    if (!aplicaAsignacion) continue;

    const cicloItem = getCicloMensualKey(item.fecha_desde, diaCorteMensual);
    if (cicloItem !== cicloOriginal && cicloItem !== cicloAnterior) continue;

    const dias = Number(item.dias_extension_cobro || 0) || contarDiasRango(item.fecha_desde, item.fecha_hasta);
    total += dias;
  }

  return total;
}

function addMonthsISO(fechaISO, meses = 1) {
  const d = new Date(`${fechaISO}T12:00:00`);
  const day = d.getDate();
  d.setMonth(d.getMonth() + meses);
  if (d.getDate() !== day) d.setDate(0);
  return dateKey(d);
}

function fechaRenovacionMensual(fechaISO, asignacion, diaCorteMensual, prorrogasSuspensiones = []) {
  const cicloStart = getCicloMensualKey(fechaISO, diaCorteMensual);
  const extension = extensionMensualDias(fechaISO, asignacion, diaCorteMensual, prorrogasSuspensiones);
  return {
    cicloStart,
    extension,
    renovacion: addDays(new Date(`${addMonthsISO(cicloStart, 1)}T12:00:00`), extension).toISOString().slice(0, 10),
  };
}

// Calcula la fecha de renovacion segun el ciclo: mensual, quincenal o semanal.
function fechaRenovacionPorCiclo(fechaISO, cicloCobro, asignacion, diaCorteMensual, prorrogasSuspensiones = []) {
  const ciclo = String(cicloCobro || "mensual").toLowerCase();
  if (ciclo === "quincenal") {
    // fechaISO es el inicio del período actual (ciclo.fecha_inicio).
    // NO usar getCicloMensualKey: normalizaría 30/06 → 15/06 y daría siempre la misma fecha.
    // +15 días directamente desde el inicio real del período.
    const extension = extensionMensualDias(fechaISO, asignacion, diaCorteMensual, prorrogasSuspensiones);
    const renovacion = addDays(new Date(`${fechaISO}T12:00:00`), 15 + extension).toISOString().slice(0, 10);
    return { cicloStart: fechaISO, extension, renovacion };
  }
  if (ciclo === "semanal") {
    // Mismo principio: usar fechaISO (inicio del período actual) directamente.
    const extension = extensionMensualDias(fechaISO, asignacion, diaCorteMensual, prorrogasSuspensiones);
    const renovacion = addDays(new Date(`${fechaISO}T12:00:00`), 7 + extension).toISOString().slice(0, 10);
    return { cicloStart: fechaISO, extension, renovacion };
  }
  // Default: mensual
  return fechaRenovacionMensual(fechaISO, asignacion, diaCorteMensual, prorrogasSuspensiones);
}

function weekDays(monday) {
  return DIAS.map((dia, index) => ({
    ...dia,
    date: addDays(monday, index),
    iso: dateKey(addDays(monday, index)),
  }));
}

function fmtDia(date) {
  return new Intl.DateTimeFormat("es-SV", { day: "2-digit", month: "short" }).format(date);
}

function fmtRange(monday) {
  return `${fmtDia(monday)} al ${fmtDia(addDays(monday, 6))}`;
}

function isoInput(date) {
  return dateKey(date);
}

function monthStartISO(date = new Date()) {
  const d = new Date(date);
  d.setDate(1);
  d.setHours(12, 0, 0, 0);
  return dateKey(d);
}

function parseISODate(value) {
  if (!value) return new Date();
  const d = new Date(`${value}T12:00:00`);
  if (Number.isNaN(d.getTime())) return new Date();
  return d;
}

function semanasDelMes(mesISO) {
  const base = parseISODate(mesISO || monthStartISO());
  const year = base.getFullYear();
  const month = base.getMonth();

  const primero = new Date(year, month, 1, 12, 0, 0, 0);
  const ultimo = new Date(year, month + 1, 0, 12, 0, 0, 0);

  const inicio = startOfWeek(primero);
  const semanas = [];
  let cursor = new Date(inicio);

  while (cursor <= ultimo || cursor.getMonth() === month) {
    const fin = addDays(cursor, 6);
    semanas.push({
      iso: dateKey(cursor),
      inicio: new Date(cursor),
      fin,
      label: `${fmtRange(cursor)} · ${cursor.getFullYear()}`,
    });
    cursor = addDays(cursor, 7);
    if (semanas.length > 8) break;
  }

  return semanas;
}

function normalizarArray(valor) {
  if (Array.isArray(valor)) return valor.filter(Boolean);
  if (!valor) return [];
  if (typeof valor === "string") {
    try {
      const parsed = JSON.parse(valor);
      if (Array.isArray(parsed)) return parsed.filter(Boolean);
    } catch {}
    return valor.split(",").map((x) => x.trim()).filter(Boolean);
  }
  return [];
}

function normalizarDia(dia) {
  return ALIASES[String(dia || "").toLowerCase().trim()] || String(dia || "").toLowerCase().trim();
}

function getMeta(item) {
  const sources = [];

  const metadata = item?.metadata || {};
  if (typeof metadata === "string") {
    try { sources.push(JSON.parse(metadata)); } catch { sources.push({}); }
  } else {
    sources.push(metadata || {});
  }

  for (const key of ["config", "configuracion", "valor", "value"]) {
    const raw = item?.[key];
    if (!raw) continue;
    if (typeof raw === "string") {
      try { sources.push(JSON.parse(raw)); } catch { sources.push({ [key]: raw }); }
    } else if (typeof raw === "object") {
      sources.push(raw);
    }
  }

  return Object.assign({}, ...sources);
}

function getConfigValue(item, keys, fallback = undefined) {
  const meta = getMeta(item);

  for (const key of keys) {
    if (item?.[key] !== undefined && item?.[key] !== null) return item[key];
    if (meta?.[key] !== undefined && meta?.[key] !== null) return meta[key];
  }

  return fallback;
}

function normalizarEstadoLegacy(value) {
  const estado = String(value || "").toLowerCase();

  if (["confirmada", "confirmado"].includes(estado)) return "confirmada";
  if (["realizada", "terapia_tomada", "terapia_terminada", "sesion_terminada", "sesión_terminada", "asistio", "asistió"].includes(estado)) return "realizada";
  if (["ausente_justificada", "ausente_justificado", "cancelada_justificada", "prorroga_autorizada"].includes(estado)) return "ausente_justificada";
  if (["ausente_sin_justificar", "ausente_injustificada", "ausente_injustificado", "no_asistio", "no_confirmo"].includes(estado)) return "ausente_injustificada";
  if (["reprogramada", "reposicion_autorizada"].includes(estado)) return "reprogramada";
  if (["cancelada", "cancelado", "plan_cancelado"].includes(estado)) return "cancelada";

  return "programada";
}

function normalizarSesionInsert(row = {}) {
  const estadoCodigo = row.estado_codigo || row.estado || "borrador";
  const estadoNombre = row.estado_nombre || row.estado || "Borrador";
  const estadoColor = row.estado_color || row.color_estado || "#3b82f6";
  const estadoLegacy = normalizarEstadoLegacy(row.estado || estadoCodigo);

  const metadata = {
    ...(getMeta(row) || {}),
    ...(row.metadata || {}),
  };

  const consumeSesion = row.consume_sesion === true || metadata.consume_sesion === true;
  const prorrogable = row.prorrogable === true || metadata.prorroga_aplicada === true || metadata.prorrogable === true;
  const cobraSesion = row.cobra_sesion === true || metadata.cobra === true;
  const cuentaAsistencia = row.cuenta_asistencia === true || metadata.cuenta_asistencia === true;
  const generaReposicion = row.genera_reposicion === true || row.requiere_reposicion === true || metadata.genera_reposicion === true;
  const requiereAutorizacion = row.requiere_autorizacion === true || metadata.requiere_autorizacion_owner === true;

  return {
    ...row,

    // Campos legacy / requeridos por la tabla real.
    duracion_minutos: Number(row.duracion_minutos || metadata.duracion_minutos || 60),
    estado: estadoLegacy,
    estado_asistencia: row.estado_asistencia || "pendiente",
    estado_pago: row.estado_pago || "pendiente",
    monto_cobro: Number(row.monto_cobro || metadata.monto_cobro || 0),
    genera_cuenta_por_cobrar: row.genera_cuenta_por_cobrar === true || cobraSesion === true,

    // Campos nuevos de agenda.
    estado_codigo: estadoCodigo,
    estado_nombre: estadoNombre,
    estado_color: estadoColor,
    color_estado: row.color_estado || estadoColor,
    plan_numero: Number(row.plan_numero || 1),
    numero_sesion: row.numero_sesion === undefined || row.numero_sesion === "" ? null : Number(row.numero_sesion),
    total_sesiones: row.total_sesiones === undefined || row.total_sesiones === "" ? null : row.total_sesiones,
    es_generada: row.es_generada !== false,
    plan_no_renovado: row.plan_no_renovado === true,
    metadata,
    updated_at: row.updated_at || new Date().toISOString(),

    // Booleanos NOT NULL / reglas configurables.
    consume_sesion: consumeSesion,
    prorrogable,
    requiere_reposicion: row.requiere_reposicion === true || generaReposicion,
    cobra_sesion: cobraSesion,
    cuenta_asistencia: cuentaAsistencia,
    genera_reposicion: generaReposicion,
    requiere_autorizacion: requiereAutorizacion,
    autorizado_owner: row.autorizado_owner === true,
    es_renovacion: row.es_renovacion === true,
    cobro_requerido: row.cobro_requerido === true,
    es_reprogramacion: row.es_reprogramacion === true,
    prorroga_autorizada: row.prorroga_autorizada === true,
    bloqueada_por_prorroga: row.bloqueada_por_prorroga === true,
    es_evaluacion_inicial: row.es_evaluacion_inicial === true,
  };
}

function numeroArranquePlan(asignacion, fallback = 1) {
  const meta = getMeta(asignacion);
  return Number(meta.plan_numero_actual ?? asignacion?.plan_numero_actual ?? fallback ?? 1) || 1;
}

function numeroArranqueMes(asignacion, fallback = 1) {
  const meta = getMeta(asignacion);
  return Number(
    meta.mes_numero_actual ??
    asignacion?.mes_numero_actual ??
    meta.plan_numero_actual ??
    asignacion?.plan_numero_actual ??
    fallback ??
    1
  ) || 1;
}

function numeroProximaSesionArranque(asignacion, fallback = 1) {
  const meta = getMeta(asignacion);
  return Math.max(1, Number(meta.proxima_sesion_numero ?? asignacion?.proxima_sesion_numero ?? fallback ?? 1) || 1);
}

function sesionesConsumidasArranque(asignacion, fallback = 0) {
  const meta = getMeta(asignacion);
  const prox = numeroProximaSesionArranque(asignacion, 1);
  const desdeCampo = Number(meta.sesiones_consumidas ?? fallback ?? 0);
  if (Number.isFinite(desdeCampo) && desdeCampo > 0) return desdeCampo;
  return Math.max(0, prox - 1);
}

function evaluacionInicialCompletadaAsignacion(asignacion) {
  const meta = getMeta(asignacion);
  return Boolean(
    asignacion?.evaluacion_inicial_completada === true ||
    meta.evaluacion_inicial_completada === true ||
    meta.evaluacion_inicial_completada === "true"
  );
}

const ESTADOS_COBRO_PAGADO = ["cobrado", "pagado", "habilitado", "facturado"];
const ESTADOS_COBRO_ACTIVO = ["pendiente", "enviado", "convertido_cxc"];

function hoyISO() {
  return new Date().toISOString().slice(0, 10);
}

function estadoCobroPagado(estado) {
  return ESTADOS_COBRO_PAGADO.includes(String(estado || "").toLowerCase());
}

function estadoCobroActivo(estado) {
  return ESTADOS_COBRO_ACTIVO.includes(String(estado || "").toLowerCase());
}

function tipoSolicitudCobro(solicitud) {
  const meta = getMeta(solicitud);
  return String(solicitud?.tipo_solicitud || meta.tipo_solicitud || meta.tipo_cobro || "").toLowerCase();
}

function solicitudEvaluacionPagada(solicitudes = [], pacienteTerapiaId, sesionId = null) {
  return solicitudes.find((s) => {
    const meta = getMeta(s);
    if (tipoSolicitudCobro(s) !== "evaluacion_inicial") return false;
    if (!estadoCobroPagado(s.estado)) return false;
    if (sesionId && (s.sesion_id === sesionId || meta.sesion_id === sesionId)) return true;
    return pacienteTerapiaId && s.paciente_terapia_id === pacienteTerapiaId;
  });
}

function solicitudEvaluacionActiva(solicitudes = [], pacienteTerapiaId, sesionId = null) {
  return solicitudes.find((s) => {
    const meta = getMeta(s);
    if (tipoSolicitudCobro(s) !== "evaluacion_inicial") return false;
    if (!estadoCobroActivo(s.estado)) return false;
    if (sesionId && (s.sesion_id === sesionId || meta.sesion_id === sesionId)) return true;
    return pacienteTerapiaId && s.paciente_terapia_id === pacienteTerapiaId;
  });
}

function evaluacionRealizadaEnSesiones(sesiones = []) {
  return sesiones.some((s) => {
    const codigo = String(s?.estado_codigo || "").toLowerCase();
    const nombre = String(s?.estado_nombre || "").toLowerCase();
    return esEvaluacionInicialSesion(s) && (codigo === "realizada" || nombre === "realizada" || s?.metadata?.evaluacion_realizada === true);
  });
}

function evaluacionInicialCompletadaAgenda(asignacion, sesionesAsignacion = []) {
  const meta = getMeta(asignacion);

  if (evaluacionRealizadaEnSesiones(sesionesAsignacion)) return true;

  const marcadaCompletada = evaluacionInicialCompletadaAsignacion(asignacion);
  const marcadaPorPago = Boolean(
    meta.pago_evaluacion_inicial_aplicado ||
    meta.pago_evaluacion_inicial_at ||
    meta.cuenta_por_cobrar_id ||
    meta.solicitud_cobro_id
  );

  // Pago de evaluación NO es igual a evaluación realizada.
  // El pago solo permite reprogramarla/iniciarla; no desbloquea sesiones normales.
  if (marcadaPorPago) return false;

  return marcadaCompletada;
}

function evaluacionPagadaSesion(solicitudes = [], sesion = {}) {
  if (!esEvaluacionInicialSesion(sesion)) return false;
  return Boolean(
    estadoCobroPagado(sesion.renovacion_estado) ||
    estadoCobroPagado(sesion?.metadata?.cobro_evaluacion_estado) ||
    sesion?.metadata?.evaluacion_cobro_pagado ||
    sesion?.metadata?.pago_aplicado ||
    solicitudEvaluacionPagada(solicitudes, sesion.paciente_terapia_id, sesion.id)
  );
}

function solicitudEvaluacionPagadaSesion(solicitudes = [], sesion = {}) {
  if (!esEvaluacionInicialSesion(sesion)) return null;
  return solicitudEvaluacionPagada(solicitudes, sesion.paciente_terapia_id, sesion.id) || null;
}

function fechaPagoEvaluacionSesion(solicitudes = [], sesion = {}) {
  const meta = getMeta(sesion);
  const solicitud = solicitudEvaluacionPagadaSesion(solicitudes, sesion);
  const metaSolicitud = getMeta(solicitud);
  return (
    meta.fecha_pago_evaluacion ||
    meta.evaluacion_pagada_at ||
    meta.pago_aplicado_at ||
    meta.pago_evaluacion_inicial_at ||
    solicitud?.fecha_pago ||
    solicitud?.pagado_at ||
    solicitud?.cobrado_at ||
    metaSolicitud.fecha_pago ||
    metaSolicitud.pagado_at ||
    metaSolicitud.cobrado_at ||
    solicitud?.updated_at ||
    null
  );
}

function evaluacionPagadaEnFechaPasada(solicitudes = [], sesion = {}) {
  return Boolean(
    esEvaluacionInicialSesion(sesion) &&
    evaluacionPagadaSesion(solicitudes, sesion) &&
    sesion.fecha &&
    sesion.fecha < hoyISO()
  );
}

function formatearFechaCortaFlexible(raw) {
  if (!raw) return "-";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
  return d.toLocaleDateString("es-SV", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function fechaPagoSolicitudCobro(solicitud) {
  const meta = getMeta(solicitud);
  return solicitud?.fecha_pago || solicitud?.pagado_at || solicitud?.cobrado_at || meta.fecha_pago || meta.pagado_at || meta.cobrado_at || solicitud?.updated_at || null;
}

function boolFlexible(value, fallback = false) {
  if (typeof value === "boolean") return value;
  if (value === 1 || value === "1") return true;
  if (value === 0 || value === "0") return false;

  const text = String(value ?? "").trim().toLowerCase();
  if (["true", "sí", "si", "yes", "y", "activo", "activa", "on"].includes(text)) return true;
  if (["false", "no", "not", "n", "inactivo", "inactiva", "off"].includes(text)) return false;

  return fallback;
}

function pickBool(meta, keys, fallback = false) {
  for (const key of keys) {
    if (meta?.[key] !== undefined && meta?.[key] !== null) return boolFlexible(meta[key], fallback);
  }
  return fallback;
}

function codigoEstado(estado) {
  return estado?.codigo || estado?.nombre?.toLowerCase()?.replaceAll(" ", "_") || "";
}

function estadoDefault(estados) {
  return estados.find((e) => codigoEstado(e) === "borrador") || estados.find((e) => e.nombre?.toLowerCase() === "borrador") || {
    nombre: "Borrador",
    codigo: "borrador",
    color: "#3b82f6",
    metadata: { cobra: false, consume_sesion: false, prorrogable: false },
  };
}

function metaBool(item, key) {
  return Boolean(getMeta(item)?.[key]);
}

function colorTexto(hex) {
  const color = String(hex || "#3b82f6").replace("#", "");
  if (color.length !== 6) return "#fff";
  const r = parseInt(color.slice(0, 2), 16);
  const g = parseInt(color.slice(2, 4), 16);
  const b = parseInt(color.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 >= 150 ? "#111827" : "#fff";
}

function colorEstadoCatalogo(estado, fallback = "#3b82f6") {
  const meta = getMeta(estado);
  return (
    estado?.color ||
    estado?.estado_color ||
    estado?.color_estado ||
    estado?.color_agenda ||
    meta.color ||
    meta.estado_color ||
    meta.color_estado ||
    meta.color_agenda ||
    meta.color_en_agenda ||
    fallback
  );
}

function buscarEstadoCatalogoPorSesion(estados = [], sesion = {}) {
  const codigoSesion = String(sesion.estado_codigo || sesion.estado || "").toLowerCase();
  const nombreSesion = String(sesion.estado_nombre || "").toLowerCase();

  return estados.find((estado) => {
    const codigo = String(codigoEstado(estado) || "").toLowerCase();
    const nombre = String(estado.nombre || "").toLowerCase();

    return (codigoSesion && codigo === codigoSesion) || (nombreSesion && nombre === nombreSesion);
  }) || null;
}

function colorSesionDesdeCatalogo(sesion = {}, estados = [], fallback = "#3b82f6") {
  const estado = buscarEstadoCatalogoPorSesion(estados, sesion);
  return colorEstadoCatalogo(estado, sesion.estado_color || sesion.color_estado || fallback);
}

function estiloAgendaSesion(colorBase, { cobro = false, bloqueada = false } = {}) {
  if (bloqueada) {
    return {
      background: colorBase,
      color: colorTexto(colorBase),
      boxShadow: "0 6px 14px rgba(100, 116, 139, 0.22)",
      borderColor: "rgba(255,255,255,.28)",
    };
  }

  if (cobro) {
    const colorCobro = "#f97316";
    return {
      background: `linear-gradient(135deg, ${colorBase} 0%, ${colorBase} 52%, ${colorCobro} 100%)`,
      color: colorTexto(colorBase),
      boxShadow: "0 0 0 1px rgba(255,255,255,.22) inset, 0 8px 18px rgba(249,115,22,.35)",
      borderColor: "rgba(255,255,255,.34)",
    };
  }

  return {
    background: colorBase,
    color: colorTexto(colorBase),
    boxShadow: "0 0 0 1px rgba(255,255,255,.12) inset, 0 5px 12px rgba(15,23,42,.16)",
    borderColor: "rgba(255,255,255,.22)",
  };
}

function iconoCobroAgenda(sesion, esCobro) {
  if (!esCobro) return "";
  const codigo = String(sesion?.estado_codigo || "").toLowerCase();
  return codigo === "cobro_evaluacion" || evaluacionConCobroPendiente(sesion) ? "🧾 " : "💲 ";
}

function totalSesiones(plan, asignacion) {
  return Number(asignacion?.cantidad_sesiones || plan?.cantidad_sesiones || 0) || null;
}

function tieneEvaluacionInicial(plan, asignacion, terapia, precio) {
  const metaPlan = getMeta(plan);
  const metaAsig = getMeta(asignacion);
  const metaTerapia = getMeta(terapia);
  const metaPrecio = getMeta(precio);

  const boolFields = [
    asignacion?.tiene_evaluacion_inicial,
    asignacion?.evaluacion_inicial,
    asignacion?.requiere_evaluacion_inicial,
    asignacion?.tiene_evaluacion,
    asignacion?.requiere_evaluacion,

    plan?.tiene_evaluacion_inicial,
    plan?.evaluacion_inicial,
    plan?.requiere_evaluacion_inicial,
    plan?.tiene_evaluacion,
    plan?.requiere_evaluacion,

    terapia?.tiene_evaluacion_inicial,
    terapia?.evaluacion_inicial,
    terapia?.requiere_evaluacion_inicial,
    terapia?.tiene_evaluacion,
    terapia?.requiere_evaluacion,

    precio?.tiene_evaluacion_inicial,
    precio?.evaluacion_inicial,
    precio?.requiere_evaluacion_inicial,
    precio?.tiene_evaluacion,
    precio?.requiere_evaluacion,

    metaPlan.tiene_evaluacion_inicial,
    metaPlan.evaluacion_inicial,
    metaPlan.requiere_evaluacion_inicial,
    metaPlan.tiene_evaluacion,
    metaPlan.requiere_evaluacion,

    metaAsig.tiene_evaluacion_inicial,
    metaAsig.evaluacion_inicial,
    metaAsig.requiere_evaluacion_inicial,
    metaAsig.tiene_evaluacion,
    metaAsig.requiere_evaluacion,

    metaTerapia.tiene_evaluacion_inicial,
    metaTerapia.evaluacion_inicial,
    metaTerapia.requiere_evaluacion_inicial,
    metaTerapia.tiene_evaluacion,
    metaTerapia.requiere_evaluacion,

    metaPrecio.tiene_evaluacion_inicial,
    metaPrecio.evaluacion_inicial,
    metaPrecio.requiere_evaluacion_inicial,
    metaPrecio.tiene_evaluacion,
    metaPrecio.requiere_evaluacion,
  ];

  if (boolFields.some((v) => v === true || v === "true" || v === "si" || v === "sí" || v === "Si" || v === "Sí")) {
    return true;
  }

  const precioEval = [
    asignacion?.precio_evaluacion,
    asignacion?.evaluacion_precio,
    asignacion?.monto_evaluacion,
    asignacion?.costo_evaluacion,

    plan?.precio_evaluacion,
    plan?.evaluacion_precio,
    plan?.monto_evaluacion,
    plan?.costo_evaluacion,

    terapia?.precio_evaluacion,
    terapia?.evaluacion_precio,
    terapia?.monto_evaluacion,
    terapia?.costo_evaluacion,

    precio?.precio_evaluacion,
    precio?.evaluacion_precio,
    precio?.monto_evaluacion,
    precio?.costo_evaluacion,

    metaPlan.precio_evaluacion,
    metaPlan.evaluacion_precio,
    metaPlan.monto_evaluacion,
    metaPlan.costo_evaluacion,

    metaAsig.precio_evaluacion,
    metaAsig.evaluacion_precio,
    metaAsig.monto_evaluacion,
    metaAsig.costo_evaluacion,

    metaTerapia.precio_evaluacion,
    metaTerapia.evaluacion_precio,
    metaTerapia.monto_evaluacion,
    metaTerapia.costo_evaluacion,

    metaPrecio.precio_evaluacion,
    metaPrecio.evaluacion_precio,
    metaPrecio.monto_evaluacion,
    metaPrecio.costo_evaluacion,
  ];

  return precioEval.some((v) => Number(v || 0) > 0);
}

function esEvaluacionInicialSesion(sesion) {
  return Boolean(
    sesion?.es_evaluacion_inicial ||
    sesion?.metadata?.es_evaluacion_inicial ||
    sesion?.metadata?.evaluacion_inicial
  );
}

function detalleAfectadoTooltip(sesion, plan) {
  const meta = getMeta(sesion);

  const planOrigen =
    meta.plan_origen ||
    meta.plan_numero_origen ||
    meta.plan_suspendido ||
    meta.plan_numero ||
    sesion?.plan_numero;

  const sesionOrigen =
    meta.sesion_origen ||
    meta.numero_sesion_origen ||
    meta.sesion_suspendida ||
    meta.numero_sesion ||
    sesion?.numero_sesion;

  const totalOrigen =
    meta.total_sesiones_origen ||
    meta.total_sesiones ||
    sesion?.total_sesiones ||
    plan?.cantidad_sesiones;

  if (!planOrigen && !sesionOrigen) return null;
  if (planOrigen && !sesionOrigen) return `Plan #${planOrigen}${totalOrigen ? ` · Total ${totalOrigen} sesiones` : ""}`;

  return `Plan #${planOrigen || "-"} · Sesión ${sesionOrigen}${totalOrigen ? `/${totalOrigen}` : ""}`;
}

function evaluacionConCobroPendiente(sesion) {
  // No aplica si ya fue reprogramada o convertida (ya paso por el flujo de cobro)
  const codigo = String(sesion?.estado_codigo || "").toLowerCase();
  if (["evaluacion_reprogramada", "realizada", "asistio"].includes(codigo)) return false;
  if (sesion?.metadata?.convertida_desde_sesion_bloqueada && sesion?.metadata?.evaluacion_cobro_pagado) return false;
  return Boolean(
    esEvaluacionInicialSesion(sesion) &&
    !estadoCobroPagado(sesion?.renovacion_estado || sesion?.metadata?.cobro_evaluacion_estado) &&
    !sesion?.metadata?.evaluacion_cobro_pagado &&
    !sesion?.metadata?.pago_aplicado
  );
}

function sesionBloqueadaPorEvaluacion(sesion) {
  return Boolean(
    sesion?.metadata?.bloqueada_por_evaluacion_pendiente ||
    sesion?.bloqueada_por_evaluacion_pendiente
  );
}

function normalizarTelefonoWhatsApp(value = "") {
  const digits = String(value || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 8) return `503${digits}`;
  return digits;
}

function contactosWhatsAppPaciente(paciente = {}) {
  const meta = getMeta(paciente);
  const responsablesFamilia = Array.isArray(paciente.responsables_familia)
    ? paciente.responsables_familia
    : Array.isArray(paciente.familia_responsables)
      ? paciente.familia_responsables
      : Array.isArray(meta.responsables_familia)
        ? meta.responsables_familia
        : [];

  const candidatosResponsables = responsablesFamilia.map((r) => ({
    rol: r.es_principal ? "Responsable principal" : (r.relacion || r.parentesco || "Responsable"),
    nombre: r.nombre || r.nombre_completo || "Responsable",
    telefono: r.telefono || r.celular || r.whatsapp || r.telefono_movil,
  }));

  const candidatos = [
    ...candidatosResponsables,
    {
      rol: "Papá",
      nombre: paciente.padre_nombre || paciente.nombre_padre || meta.padre_nombre || meta.nombre_padre || "Papá",
      telefono: paciente.padre_telefono || paciente.telefono_padre || paciente.papa_telefono || paciente.telefono_papa || meta.padre_telefono || meta.telefono_padre || meta.papa_telefono,
    },
    {
      rol: "Mamá",
      nombre: paciente.madre_nombre || paciente.nombre_madre || meta.madre_nombre || meta.nombre_madre || "Mamá",
      telefono: paciente.madre_telefono || paciente.telefono_madre || paciente.mama_telefono || paciente.telefono_mama || meta.madre_telefono || meta.telefono_madre || meta.mama_telefono,
    },
    {
      rol: "Responsable",
      nombre: paciente.responsable_nombre || paciente.nombre_responsable || meta.responsable_nombre || meta.nombre_responsable || "Responsable",
      telefono: paciente.telefono_responsable || paciente.responsable_telefono || meta.telefono_responsable || meta.responsable_telefono,
    },
    {
      rol: "Contacto principal",
      nombre: paciente.contacto_nombre || paciente.nombre_contacto || meta.contacto_nombre || meta.nombre_contacto || "Contacto principal",
      telefono: paciente.telefono_contacto || paciente.contacto_telefono || paciente.telefono_familiar || paciente.telefono || paciente.celular || paciente.whatsapp || meta.telefono_contacto || meta.contacto_telefono || meta.telefono_familiar || meta.telefono || meta.celular || meta.whatsapp,
    },
  ];

  const vistos = new Set();

  return candidatos
    .map((c) => ({
      ...c,
      telefonoNormalizado: normalizarTelefonoWhatsApp(c.telefono),
    }))
    .filter((c) => {
      if (!c.telefonoNormalizado) return false;
      const key = `${c.rol}|${c.telefonoNormalizado}`;
      if (vistos.has(key)) return false;
      vistos.add(key);
      return true;
    });
}

function sesionBloqueadaPorCobroAnterior(sesion) {
  return Boolean(
    sesion?.metadata?.bloqueada_por_cobro_anterior ||
    sesion?.bloqueada_por_cobro_anterior
  );
}

function esSesionReprogramadaOReposicion(sesion) {
  return Boolean(
    sesion?.es_reprogramacion ||
    sesion?.sesion_origen_id ||
    sesion?.metadata?.reprogramada_desde ||
    sesion?.metadata?.reposicion_programada ||
    sesion?.metadata?.tipo_reprogramacion
  );
}

function sesionBloqueadaPorNoContinuada(sesion) {
  if (esSesionReprogramadaOReposicion(sesion)) return false;

  return Boolean(
    sesion?.metadata?.bloqueada_por_sesion_anterior_no_continuada ||
    sesion?.bloqueada_por_sesion_anterior_no_continuada ||
    String(sesion?.estado_codigo || "").toLowerCase() === "sesion_anterior_no_continuada"
  );
}

function sesionNormalPendienteDeContinuar(sesion) {
  if (!sesion) return false;
  if (esEvaluacionInicialSesion(sesion)) return false;
  if (sesion?.es_renovacion || sesion?.plan_no_renovado) return false;
  if (sesion?.metadata?.bloqueada_por_evaluacion_pendiente) return false;
  if (sesion?.metadata?.bloqueada_por_cobro_anterior) return false;
  if (sesion?.metadata?.bloqueada_por_sesion_anterior_no_continuada) return false;

  const codigo = String(sesion.estado_codigo || "").toLowerCase();
  const nombre = String(sesion.estado_nombre || "").toLowerCase();

  // Una reposición/reprogramación SÍ se puede operar,
  // pero mientras siga en borrador/confirmada debe bloquear las sesiones futuras.
  if (esSesionReprogramadaOReposicion(sesion)) {
    return ["borrador", "confirmada", "no_iniciada", "pendiente", "programada"].includes(codigo) ||
      ["borrador", "confirmada"].includes(nombre);
  }

  // Si una sesión normal aún está en agenda sin operar, las siguientes no deben quedar libres.
  if (["borrador", "confirmada", "no_iniciada", "pendiente", "programada"].includes(codigo)) return true;
  if (["borrador", "confirmada"].includes(nombre)) return true;

  // Si el estado prorrogó/reprogramó la sesión, tampoco libera las futuras hasta resolver esa reposición.
  // Ausencia justificada SIN prorroga: no bloquea las sesiones siguientes.
  // El plan mensual/semanal sigue corriendo aunque el paciente no haya asistido.
  const esAusenciaTerminal = ["ausente_justificada", "ausente_sin_justificar", "ausente"].includes(codigo);
  if (esAusenciaTerminal && !sesion.prorrogable && !sesion.requiere_reposicion && !sesion.metadata?.prorroga_aplicada) return false;

  if (sesion.prorrogable || sesion.requiere_reposicion || sesion.metadata?.prorroga_aplicada) return true;

  return false;
}

function fechaHoraCierreSesion(sesion) {
  const raw = sesion?.metadata?.estado_cambiado_at || sesion?.metadata?.cerrado_at || sesion?.updated_at || sesion?.fecha;
  if (!raw) return "-";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString("es-SV", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function solicitudActivaNoPagada(solicitudes = [], sesion) {
  return solicitudes.find((s) => {
    const meta = getMeta(s);
    const estado = String(s.estado || "").toLowerCase();
    const activa = estadoCobroActivo(estado);
    if (!activa) return false;
    if (meta.sesion_id === sesion?.id || s.sesion_id === sesion?.id) return true;
    return false;
  });
}

function solicitudPagadaPorSesion(solicitudes = [], sesion) {
  return solicitudes.find((s) => {
    const meta = getMeta(s);
    const estado = String(s.estado || "").toLowerCase();
    if (!estadoCobroPagado(estado)) return false;
    if (meta.sesion_id === sesion?.id || s.sesion_id === sesion?.id) return true;
    return false;
  });
}

function etiquetaPlanSesion(sesion, plan) {
  if (esEvaluacionInicialSesion(sesion)) return "Evaluación inicial";

  if (sesion?.metadata?.reposicion_programada) {
    // Para planes mensuales/quincenales, mostrar 'Reposicion - Mes #X - Sesion Y'
    const tipoRep = tipoAgendaDesdeSesion(plan, {
      ...sesion,
      metadata: { ...(sesion?.metadata || {}), reposicion_programada: false },
    });
    if (tipoRep === "mensual") {
      const lblPeriodo = labelPeriodo(sesion);
      const planNum = sesion?.plan_numero || sesion?.metadata?.plan_origen || 1;
      const sesNum = sesion?.numero_sesion || sesion?.metadata?.numero_sesion_origen || sesion?.metadata?.sesion_origen || "";
      return `Reposición - ${lblPeriodo} #${planNum}${sesNum ? ` · Sesión ${sesNum}` : ""}`;
    }
    return textoTipoSesion(plan, sesion, "Reposición");
  }

  if (sesion?.bloqueada_por_prorroga || sesion?.metadata?.bloqueada_por_prorroga) {
    const prefijo = sesion?.metadata?.prorroga_tipo === "suspension" ? "Suspensión" : "Prórroga";
    return textoTipoSesion(plan, sesion, prefijo);
  }

  return textoTipoSesion(plan, sesion);
}

function nombreCorto(nombre = "") {
  const partes = String(nombre || "").trim().split(/\s+/).filter(Boolean);
  if (partes.length <= 2) return partes.join(" ");
  return `${partes[0]} ${partes[2] || partes[1]}`;
}

function iniciales(nombre = "") {
  return String(nombre || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase())
    .join("") || "-";
}

function sesionCodigo(plan, sesion) {
  if (evaluacionConCobroPendiente(sesion)) return "COB-EVAL";
  if (esEvaluacionInicialSesion(sesion)) return "EVAL";
  if (sesion?.metadata?.reposicion_programada) return "REP";
  if (sesion?.bloqueada_por_prorroga || sesion?.metadata?.bloqueada_por_prorroga) return "SUS";

  const tipo = tipoAgendaDesdeSesion(plan, sesion);
  const numero = sesion?.numero_sesion || 1;

  if (sesion?.metadata?.renovar_mensual || sesion?.es_renovacion || sesion?.plan_no_renovado || String(sesion?.estado_codigo || "").includes("renovar")) {
    const proxPlan = Number(sesion?.plan_numero_siguiente || sesion?.metadata?.plan_numero_siguiente || sesion?.plan_numero || 1);
    if (tipo === "mensual") return `M${proxPlan}-1`;
    if (tipo === "individual") return `S${numero}`;
    const total = sesion?.total_sesiones || plan?.cantidad_sesiones || 0;
    return `P${proxPlan}-1/${total}`;
  }

  if (tipo === "mensual") return `M${sesion?.plan_numero || 1}-${numero}`;
  if (tipo === "individual") return `S${numero}`;
  if (tipo === "evaluacion") return "EVAL";

  const total = sesion?.total_sesiones || plan?.cantidad_sesiones || 0;
  return `P${sesion?.plan_numero || 1}-${numero}${total ? `/${total}` : ""}`;
}

function estadoCorto(sesion) {
  if (esEvaluacionInicialSesion(sesion)) return "Evaluación";
  if (sesion?.metadata?.reposicion_programada) {
    const tipoRep = tipoAgendaDesdeSesion(null, {
      ...sesion,
      metadata: { ...(sesion?.metadata || {}), reposicion_programada: false },
    });
    if (tipoRep === "mensual") return `${labelPeriodo(sesion)} #${sesion?.plan_numero || sesion?.metadata?.plan_origen || 1}`;
    return "Reposición";
  }
  if (sesion?.bloqueada_por_prorroga || sesion?.metadata?.bloqueada_por_prorroga) return sesion?.metadata?.prorroga_tipo === "suspension" ? "Suspendido" : "Prórroga";
  if (sesion?.metadata?.renovar_mensual) return "Renovar";
  if (sesion?.es_renovacion || sesion?.plan_no_renovado) return "Renovar";
  const nombre = String(sesion?.estado_nombre || "Borrador");
  if (nombre.toLowerCase().includes("borrador")) return "Borrador";
  if (nombre.toLowerCase().includes("confirm")) return "Confirmada";
  if (nombre.toLowerCase().includes("realiz")) return "Realizada";
  if (nombre.toLowerCase().includes("ausente just")) return "Justificada";
  if (nombre.toLowerCase().includes("ausente")) return "Ausente";
  return nombre;
}

function planEsMensual(plan, tipoPlanCatalogo) {
  const codigo = String(tipoPlanCatalogo?.codigo || plan?.tipo_plan || "").toLowerCase();
  const nombre = String(tipoPlanCatalogo?.nombre || "").toLowerCase();
  return codigo.includes("mensual") || codigo.includes("mes") || nombre.includes("mensual") || nombre.includes("mes");
}

function planPermiteProrroga(plan, tipoPlanCatalogo) {
  const meta = getMeta(tipoPlanCatalogo);
  if (typeof meta.permite_prorroga === "boolean") return meta.permite_prorroga;
  if (typeof meta.acumulable === "boolean") return meta.acumulable;
  if (planEsMensual(plan, tipoPlanCatalogo)) return false;
  return true;
}

function buscarTipoPlanCatalogo(tiposPlan = [], codigo) {
  const c = String(codigo || "").toLowerCase();
  if (!c) return null;

  return (tiposPlan || []).find((tp) => {
    const meta = getMeta(tp);
    const valores = [
      tp.id,
      tp.codigo,
      tp.nombre,
      tp.clave,
      tp.valor,
      meta.codigo,
      meta.nombre,
      meta.tipo_plan_codigo,
      meta.clave,
    ].map((x) => String(x || "").toLowerCase());

    return valores.includes(c);
  }) || null;
}

function tipoPlanCodigoDesde(asignacion, precio, plan) {
  const metaAsig = getMeta(asignacion);
  const metaPrecio = getMeta(precio);
  const metaPlan = getMeta(plan);

  return (
    asignacion?.tipo_plan_id ||
    metaAsig.tipo_plan_id ||
    precio?.tipo_plan_id ||
    metaPrecio.tipo_plan_id ||
    plan?.tipo_plan_id ||
    metaPlan.tipo_plan_id ||
    asignacion?.tipo_plan_codigo ||
    metaAsig.tipo_plan_codigo ||
    precio?.tipo_plan_codigo ||
    metaPrecio.tipo_plan_codigo ||
    plan?.tipo_plan ||
    plan?.codigo ||
    metaPlan.tipo_plan_codigo ||
    metaPlan.codigo ||
    ""
  );
}

function reglasTipoPlan(tiposPlan = [], asignacion, precio, plan) {
  const codigo = tipoPlanCodigoDesde(asignacion, precio, plan);
  const catalogo = buscarTipoPlanCatalogo(tiposPlan, codigo);

  // La configuración actual del catálogo debe mandar sobre snapshots antiguos.
  const metaSnapshot = {
    ...getMeta(plan),
    ...getMeta(precio),
    ...getMeta(asignacion),
  };
  const metaCatalogo = getMeta(catalogo);
  const meta = {
    ...metaSnapshot,
    ...metaCatalogo,
  };

  const legacyTipo = String(
    getConfigValue(catalogo, ["codigo", "clave", "nombre"], "") ||
    plan?.tipo_plan ||
    codigo ||
    ""
  ).toLowerCase();

  let modeloLimite =
    getConfigValue(catalogo, ["modelo_limite", "modeloLimite", "modelo_uso"], null) ||
    meta.modelo_limite ||
    meta.modelo_uso ||
    null;

  if (!modeloLimite) {
    if (["individual", "sin_saldo", "evento"].includes(legacyTipo)) modeloLimite = "sin_saldo";
    else if (legacyTipo.includes("mensual") || legacyTipo.includes("mes")) modeloLimite = "dias";
    else modeloLimite = "sesiones";
  }

  if (modeloLimite === "calendario") modeloLimite = "dias";

  let cicloCobro =
    getConfigValue(catalogo, ["ciclo_cobro", "cicloCobro"], null) ||
    meta.ciclo_cobro ||
    null;

  if (!cicloCobro) {
    if (modeloLimite === "sin_saldo") cicloCobro = "evento";
    else if (modeloLimite === "dias") cicloCobro = "mensual";
    else cicloCobro = "renovacion";
  }

  let momentoCobro =
    getConfigValue(catalogo, ["momento_cobro", "momentoCobro", "modelo_facturacion"], null) ||
    meta.momento_cobro ||
    meta.modelo_facturacion ||
    null;

  if (momentoCobro === "adelantado") momentoCobro = "antes_de_usar";
  if (momentoCobro === "al_consumir_saldo") momentoCobro = "al_renovar";
  if (!momentoCobro) momentoCobro = modeloLimite === "sin_saldo" ? "al_asistir" : "antes_de_usar";

  const cantidadLimite =
    Number(meta.cantidad_limite || asignacion?.cantidad_sesiones || plan?.cantidad_sesiones || 0) || null;

  const permiteProrroga = boolFlexible(
    getConfigValue(catalogo, ["permite_prorroga", "permite_prorroga_reposicion", "permite_reposicion", "acumulable"], undefined),
    pickBool(meta, ["permite_prorroga", "permite_prorroga_reposicion", "permite_reposicion", "acumulable"], modeloLimite === "sin_saldo" ? false : true)
  );

  const requiereOwnerProrroga = boolFlexible(
    getConfigValue(catalogo, ["prorroga_requiere_autorizacion_owner", "owner_autoriza_prorroga", "requiere_owner_prorroga"], undefined),
    pickBool(meta, ["prorroga_requiere_autorizacion_owner", "owner_autoriza_prorroga", "requiere_owner_prorroga"], false)
  );

  return {
    catalogo,
    codigo,
    modeloLimite,
    cantidadLimite,
    intervaloLimite: meta.intervalo_limite || (modeloLimite === "dias" ? "semana" : null),
    cicloCobro,
    momentoCobro,
    permiteProrroga,
    requiereOwnerProrroga,
  };
}


function reglasTipoPlanDesdeSesion(tiposPlan = [], asignacion, precio, plan, sesion = {}) {
  const base = reglasTipoPlan(tiposPlan, asignacion, precio, plan);
  const metaSesion = getMeta(sesion);
  const catalogo = base.catalogo;
  const catalogoMeta = getMeta(catalogo);

  const modeloCatalogo = getConfigValue(catalogo, ["modelo_limite", "modeloLimite", "modelo_uso"], undefined);
  let modeloLimite =
    modeloCatalogo ||
    base.modeloLimite ||
    sesion?.modelo_limite ||
    metaSesion.modelo_limite ||
    metaSesion.modeloLimite ||
    metaSesion.tipo_modelo;

  if (modeloLimite === "calendario") modeloLimite = "dias";

  let cicloCobro =
    getConfigValue(catalogo, ["ciclo_cobro", "cicloCobro"], undefined) ||
    base.cicloCobro ||
    sesion?.ciclo_cobro ||
    metaSesion.ciclo_cobro ||
    metaSesion.cicloCobro;

  let momentoCobro =
    getConfigValue(catalogo, ["momento_cobro", "momentoCobro", "modelo_facturacion"], undefined) ||
    base.momentoCobro ||
    sesion?.momento_cobro ||
    metaSesion.momento_cobro ||
    metaSesion.momentoCobro;

  if (modeloLimite === "sin_saldo") {
    cicloCobro = cicloCobro || "evento";
    momentoCobro = momentoCobro || "al_asistir";
  }

  const permiteCatalogo = getConfigValue(catalogo, ["permite_prorroga", "permite_prorroga_reposicion", "permite_reposicion", "acumulable"], undefined);
  const ownerCatalogo = getConfigValue(catalogo, ["prorroga_requiere_autorizacion_owner", "owner_autoriza_prorroga", "requiere_owner_prorroga"], undefined);

  const permiteProrroga =
    permiteCatalogo !== undefined
      ? boolFlexible(permiteCatalogo, modeloLimite === "sin_saldo" ? false : true)
      : metaSesion.permite_prorroga !== undefined
        ? boolFlexible(metaSesion.permite_prorroga, modeloLimite === "sin_saldo" ? false : true)
        : boolFlexible(base.permiteProrroga, modeloLimite === "sin_saldo" ? false : true);

  const requiereOwnerProrroga =
    ownerCatalogo !== undefined
      ? boolFlexible(ownerCatalogo, false)
      : metaSesion.prorroga_requiere_autorizacion_owner !== undefined
        ? boolFlexible(metaSesion.prorroga_requiere_autorizacion_owner, false)
        : boolFlexible(base.requiereOwnerProrroga, false);

  return {
    ...base,
    modeloLimite,
    cicloCobro,
    momentoCobro,
    permiteProrroga,
    requiereOwnerProrroga,
    fuenteReglaProrroga: catalogo ? "catalogo_actual" : "snapshot",
  };
}

function esPlanPorSesionesConfig(reglas) {
  return reglas?.modeloLimite === "sesiones";
}

function esPlanPorDiasConfig(reglas) {
  return reglas?.modeloLimite === "dias";
}

function esEventoUnicoConfig(reglas) {
  return reglas?.modeloLimite === "sin_saldo";
}

function tipoAgendaDesdeSesion(plan, sesion = {}) {
  const metaPlan = getMeta(plan);
  const metaSesion = getMeta(sesion);

  const modelo = String(
    sesion?.modelo_limite ||
    metaSesion.modelo_limite ||
    metaSesion.modeloLimite ||
    metaSesion.tipo_modelo ||
    ""
  ).toLowerCase();

  const ciclo = String(
    sesion?.ciclo_cobro ||
    metaSesion.ciclo_cobro ||
    metaSesion.cicloCobro ||
    ""
  ).toLowerCase();

  const momento = String(
    sesion?.momento_cobro ||
    metaSesion.momento_cobro ||
    metaSesion.momentoCobro ||
    ""
  ).toLowerCase();

  if (modelo === "sin_saldo" || ciclo === "evento" || momento === "al_asistir") return "individual";
  if (modelo === "dias" || ciclo === "mensual") return "mensual";
  if (modelo === "sesiones") return "plan";

  const raw = String(
    plan?.tipo_plan ||
    plan?.tipo ||
    plan?.modalidad ||
    plan?.codigo ||
    metaPlan.tipo_plan ||
    metaPlan.tipo ||
    metaPlan.modalidad ||
    metaSesion.tipo_plan ||
    metaSesion.tipo_plan_codigo ||
    ""
  ).toLowerCase();

  if (raw.includes("mensual") || raw.includes("mes")) return "mensual";
  if (raw.includes("individual") || raw.includes("evento")) return "individual";
  if (raw.includes("sesion") || raw.includes("sesión")) {
    if (!raw.includes("plan") && !raw.includes("paquete")) return "individual";
  }
  if (raw.includes("evaluacion") || raw.includes("evaluación")) return "evaluacion";
  if (raw.includes("plan") || raw.includes("paquete")) return "plan";

  const total = Number(sesion?.total_sesiones || metaSesion.total_sesiones || plan?.cantidad_sesiones || 0);
  // Si hay plan, no clasificar como individual aunque no tengamos total todavia.
  if (!total && !plan && (sesion?.numero_sesion || metaSesion.numero_sesion)) return "individual";
  if (!plan && (sesion?.numero_sesion || metaSesion.numero_sesion)) return "individual";

  return "plan";
}

function textoTipoSesion(plan, sesion = {}, prefijo = "") {
  const tipo = tipoAgendaDesdeSesion(plan, sesion);
  const planNumero = sesion?.plan_numero || sesion?.metadata?.plan_numero || 1;
  const planSiguiente = sesion?.plan_numero_siguiente || sesion?.metadata?.plan_numero_siguiente || planNumero;
  const numeroSesion = sesion?.numero_sesion || sesion?.metadata?.numero_sesion || 1;
  const total = sesion?.total_sesiones || sesion?.metadata?.total_sesiones || plan?.cantidad_sesiones || "";

  const base =
    // Las renovaciones muestran "Plan #X · Renovación" ANTES del chequeo de tipo.
    // Sin esto, si tipoAgendaDesdeSesion devuelve "individual" (cuando el plan no está en maps),
    // la renovación muestra "Sesión #1" en vez de "Plan #X · Renovación".
    (sesion?.es_renovacion || sesion?.plan_no_renovado) && tipo !== "mensual"
      ? `Plan #${planSiguiente} · Renovación`
      : tipo === "mensual"
        ? `${labelPeriodo(sesion)} #${sesion?.es_renovacion || sesion?.plan_no_renovado || sesion?.metadata?.renovar_mensual ? planSiguiente : planNumero} · Sesión ${numeroSesion}`
        : tipo === "individual"
          // Para planes con múltiples períodos, mostrar el número de plan aunque el tipo sea "individual"
          // (ocurre cuando el objeto plan no está disponible en maps → tipoAgendaDesdeSesion devuelve "individual")
          ? planNumero > 1
            ? `Plan #${planNumero} · Sesión ${numeroSesion}${total ? `/${total}` : ""}`
            : `Sesión #${numeroSesion}`
          : tipo === "evaluacion"
            ? "Evaluación"
            : `Plan #${planNumero} · Sesión ${numeroSesion}${total ? `/${total}` : ""}`;

  return prefijo ? `${prefijo} · ${base}` : base;
}

function debeCrearCobroPorConfig(reglas, sesion) {
  if (evaluacionConCobroPendiente(sesion)) return true;
  const renovacion = Boolean(sesion?.es_renovacion || sesion?.plan_no_renovado || sesion?.metadata?.renovar_mensual);
  if (reglas?.cicloCobro === "evento" || reglas?.momentoCobro === "al_asistir") return true;
  if (renovacion && ["renovacion", "mensual", "semanal", "quincenal"].includes(reglas?.cicloCobro)) return true;
  if (renovacion && reglas?.momentoCobro === "al_renovar") return true;
  return false;
}

function tipoCobroPorConfig(reglas, sesion) {
  if (evaluacionConCobroPendiente(sesion)) return "evaluacion_inicial";
  if (reglas?.cicloCobro === "evento" || reglas?.momentoCobro === "al_asistir") return "sesion_individual";
  if (reglas?.cicloCobro === "mensual") return "renovacion_mensual";
  if (reglas?.cicloCobro === "semanal") return "renovacion_semanal";
  if (reglas?.cicloCobro === "quincenal") return "renovacion_quincenal";
  return "renovacion_plan";
}

// Retorna el label del periodo segun el ciclo de cobro: 'Mes', 'Quincena', 'Semana'
function labelPeriodo(sesion) {
  const ciclo = String(sesion?.metadata?.ciclo_cobro || "").toLowerCase();
  if (ciclo === "quincenal") return "Quincena";
  if (ciclo === "semanal") return "Semana";
  return "Mes"; // mensual o default
}

function planTexto(plan, sesion) {
  if (esEvaluacionInicialSesion(sesion)) return "Evaluación";
  if (sesion?.metadata?.reposicion_programada) {
    const tipoRep = tipoAgendaDesdeSesion(plan, {
      ...sesion,
      metadata: { ...(sesion?.metadata || {}), reposicion_programada: false },
    });
    if (tipoRep === "mensual") return `${labelPeriodo(sesion)} #${sesion?.plan_numero || sesion?.metadata?.plan_origen || 1}`;
    return "Reposición";
  }
  if (sesion?.bloqueada_por_prorroga || sesion?.metadata?.bloqueada_por_prorroga) return "Prórroga";
  if (sesion?.metadata?.renovar_mensual) return `${labelPeriodo(sesion)} #${sesion?.plan_numero_siguiente || sesion?.metadata?.plan_numero_siguiente || Number(sesion?.plan_numero || 1)}`;

  const tipo = tipoAgendaDesdeSesion(plan, sesion);

  if (sesion?.es_renovacion || sesion?.plan_no_renovado) {
    if (tipo === "mensual") return `${labelPeriodo(sesion)} #${sesion?.plan_numero_siguiente || sesion?.metadata?.plan_numero_siguiente || Number(sesion?.plan_numero || 1)}`;
    if (tipo === "individual") return "Sesión";
    return `Plan #${sesion?.plan_numero_siguiente || sesion?.metadata?.plan_numero_siguiente || Number(sesion?.plan_numero || 1)}`;
  }

  if (tipo === "mensual") return `${labelPeriodo(sesion)} #${sesion?.plan_numero || 1}`;
  if (tipo === "individual") return "Sesión";
  if (tipo === "evaluacion") return "Evaluación";
  return `Plan #${sesion?.plan_numero || 1}`;
}

function sesionTexto(plan, sesion) {
  if (esEvaluacionInicialSesion(sesion)) return "Eval.";
  if (sesion?.metadata?.reposicion_programada) return "Rep.";
  if (sesion?.bloqueada_por_prorroga || sesion?.metadata?.bloqueada_por_prorroga) return "";
  if (sesion?.es_renovacion || sesion?.plan_no_renovado) return "";

  const tipo = tipoAgendaDesdeSesion(plan, sesion);

  if (tipo === "mensual") return `${sesion?.numero_sesion || 1}`;
  if (tipo === "individual") return `#${sesion?.numero_sesion || 1}`;
  if (tipo === "evaluacion") return "Eval.";

  const total = sesion?.total_sesiones || plan?.cantidad_sesiones || 0;
  return `${sesion?.numero_sesion || 1}${total ? `/${total}` : ""}`;
}

function estadoRegla(estado) {
  const codigo = codigoEstado(estado);
  const meta = getMeta(estado);

  const fallback =
    ["realizada", "asistio", "asistió"].includes(codigo)
      ? { cobra: true, consume: true, prorroga: false, asistencia: true, bloquea: false, requiereAutorizacion: false, requiereComentario: false }
      : ["ausente_justificada", "cancelada_justificada"].includes(codigo)
        ? { cobra: false, consume: false, prorroga: true, asistencia: false, bloquea: false, requiereAutorizacion: false, requiereComentario: true }
        : ["ausente_sin_justificar", "no_confirmo", "no_asistio"].includes(codigo)
          ? { cobra: true, consume: true, prorroga: false, asistencia: false, bloquea: false, requiereAutorizacion: false, requiereComentario: false }
          : ["plan_no_renovado", "renovar_plan"].includes(codigo)
            ? { cobra: false, consume: false, prorroga: false, asistencia: false, bloquea: true, requiereAutorizacion: false, requiereComentario: false }
            : { cobra: false, consume: false, prorroga: false, asistencia: false, bloquea: false, requiereAutorizacion: false, requiereComentario: false };

  return {
    cobra: pickBool(meta, ["cobra", "se_cobra", "cobrar", "generar_cobro"], fallback.cobra),
    consume: pickBool(meta, ["consume_sesion", "consume", "descuenta_sesion", "cuenta_sesion"], fallback.consume),
    prorroga: pickBool(meta, ["prorrogable", "prorroga", "genera_prorroga", "requiere_reposicion"], fallback.prorroga),
    asistencia: pickBool(meta, ["cuenta_asistencia", "asistencia", "llego"], fallback.asistencia),
    bloquea: pickBool(meta, ["bloquear_cambios", "bloquea_cambio_estado", "bloquea_agenda", "bloquea_renovacion", "bloquea"], fallback.bloquea),
    requiereAutorizacion: pickBool(meta, ["requiere_autorizacion", "requiere_autorizacion_owner", "solo_owner"], fallback.requiereAutorizacion),
    requiereComentario: pickBool(meta, ["requiere_comentario", "comentario_obligatorio"], fallback.requiereComentario),
  };
}

function sesionCuentaParaRenovar(sesion, estados = []) {
  const codigo = String(sesion?.estado_codigo || "").toLowerCase();
  const nombre = String(sesion?.estado_nombre || "").toLowerCase();

  if (["realizada", "asistio", "asistió", "ausente_sin_justificar", "no_confirmo", "no_asistio"].includes(codigo)) {
    return true;
  }

  if (nombre.includes("realizada") || nombre.includes("ausente sin justificar")) {
    return true;
  }

  const regla = reglaSesionDesdeEstados(sesion, estados);
  return regla.cobra === true && regla.consume === true && regla.prorroga !== true;
}

function reglaSesionDesdeEstados(sesion, estados) {
  const estado = estados.find((e) => codigoEstado(e) === sesion.estado_codigo)
    || estados.find((e) => String(e.nombre || "").toLowerCase() === String(sesion.estado_nombre || "").toLowerCase());

  if (estado) return estadoRegla(estado);

  return estadoRegla({
    codigo: sesion.estado_codigo,
    nombre: sesion.estado_nombre,
    metadata: {
      cobra: sesion.metadata?.cobra,
      consume_sesion: sesion.consume_sesion,
      prorrogable: sesion.prorrogable,
    },
  });
}

function buscarProrrogaSuspension(sesion, prorrogasSuspensiones = []) {
  if (!sesion?.fecha) return null;

  return (prorrogasSuspensiones || []).find((item) => {
    if (!item || item.estado !== "activa") return false;
    if (sesion.fecha < item.fecha_desde || sesion.fecha > item.fecha_hasta) return false;

    if (item.aplicar_a === "empresa") return true;

    if (item.aplicar_a === "paciente") {
      return item.paciente_id && item.paciente_id === sesion.paciente_id;
    }

    return item.paciente_terapia_id && item.paciente_terapia_id === sesion.paciente_terapia_id;
  }) || null;
}

function aplicarProrrogaSuspension(sesion, prorroga) {
  if (!prorroga) return sesion;

  const nombre = prorroga.tipo === "suspension"
    ? "Suspensión autorizada"
    : prorroga.tipo === "vacaciones"
      ? "Vacaciones / viaje"
      : prorroga.tipo === "cierre"
        ? "Cierre operativo"
        : "Ausente justificada";

  return {
    ...sesion,
    estado_codigo: `prorroga_suspension_${prorroga.tipo || "prorroga"}`,
    estado_nombre: prorroga.motivo || nombre,
    estado_color: prorroga.prorrogable ? "#f59e0b" : "#64748b",
    consume_sesion: !!prorroga.consume_sesion,
    prorrogable: !!prorroga.prorrogable,
    requiere_reposicion: !!prorroga.prorrogable,
    bloqueada_por_prorroga: true,
    prorroga_suspension_id: prorroga.id,
    metadata: {
      ...(sesion.metadata || {}),
      prorroga_suspension_id: prorroga.id,
      prorroga_desde: prorroga.fecha_desde,
      prorroga_hasta: prorroga.fecha_hasta,
      prorroga_tipo: prorroga.tipo,
      prorroga_motivo: prorroga.motivo,
      plan_origen: sesion.plan_numero,
      plan_numero_origen: sesion.plan_numero,
      sesion_origen: sesion.numero_sesion,
      numero_sesion_origen: sesion.numero_sesion,
      total_sesiones_origen: sesion.total_sesiones,
      cobra: !!prorroga.cobra,
      consume_sesion: !!prorroga.consume_sesion,
      prorroga_aplicada: !!prorroga.prorrogable,
      bloqueada_por_prorroga: true,
    },
  };
}

export default function MontekidoAgendaPage({ onNavigate, contextoNavegacion }) {
  const empresaId = getEmpresaId();
  const [esOwner, setEsOwner] = useState(false);

  useEffect(() => {
    let activo = true;
    obtenerEsOwnerActual(empresaId).then((valor) => { if (activo) setEsOwner(valor); });
    return () => { activo = false; };
  }, [empresaId]);

  const [semanaInicio, setSemanaInicio] = useState(startOfWeek(new Date()));
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState("");

  const [pacientes, setPacientes] = useState([]);
  const [terapeutas, setTerapeutas] = useState([]);
  const [terapeutaTerapias, setTerapeutaTerapias] = useState([]);
  const [pacienteTerapiaTerapeutas, setPacienteTerapiaTerapeutas] = useState([]);
  const [terapias, setTerapias] = useState([]);
  const [planes, setPlanes] = useState([]);
  const [precios, setPrecios] = useState([]);
  const [asignaciones, setAsignaciones] = useState([]);
  const [sesiones, setSesiones] = useState([]);
  const [sesionesHistoricas, setSesionesHistoricas] = useState([]);
  const [estados, setEstados] = useState([]);
  const [tiposPlan, setTiposPlan] = useState([]);
  const [planesPaciente, setPlanesPaciente] = useState([]);
  const [solicitudes, setSolicitudes] = useState([]);
  const [prorrogasSuspensiones, setProrrogasSuspensiones] = useState([]);
  const cobrosAutoRef = useRef(new Set());

  const [sesionActiva, setSesionActiva] = useState(null);
  const [comentarioEstado, setComentarioEstado] = useState("");
  const [habilitarModal, setHabilitarModal] = useState(null);
  const [nuevoPlanModal, setNuevoPlanModal] = useState(null);
  const [reprogramarModal, setReprogramarModal] = useState(null);
  const [decisionProrroga, setDecisionProrroga] = useState(null);
  const [prorrogaEspecial, setProrrogaEspecial] = useState(null);
  const [selectorSemanaAbierto, setSelectorSemanaAbierto] = useState(false);
  const [mesSelectorSemana, setMesSelectorSemana] = useState(monthStartISO(new Date()));
  const generandoAgendaRef = useRef(false);
  const navegacionAgendaRef = useRef(null);

  const diasSemana = useMemo(() => weekDays(semanaInicio), [semanaInicio]);
  const desde = diasSemana[0]?.iso;
  const hasta = diasSemana[6]?.iso;

  const maps = useMemo(() => ({
    pacientes: Object.fromEntries(pacientes.map((x) => [x.id, x])),
    terapeutas: Object.fromEntries(terapeutas.map((x) => [x.id, x])),
    terapias: Object.fromEntries(terapias.map((x) => [x.id, x])),
    planes: Object.fromEntries(planes.map((x) => [x.id, x])),
    precios: Object.fromEntries(precios.map((x) => [x.id, x])),
    asignaciones: Object.fromEntries(asignaciones.map((x) => [x.id, x])),
    tiposPlan: Object.fromEntries(tiposPlan.map((x) => [String(x.codigo || x.nombre || "").toLowerCase(), x])),
  }), [pacientes, terapeutas, terapias, planes, precios, asignaciones, tiposPlan]);

  const terapeutasPorTerapia = useMemo(() => {
    const map = new Map();
    for (const tt of terapeutaTerapias) {
      if (!map.has(tt.terapia_id)) map.set(tt.terapia_id, []);
      const terapeuta = maps.terapeutas[tt.terapeuta_id];
      if (terapeuta) map.get(tt.terapia_id).push(terapeuta);
    }
    return map;
  }, [terapeutaTerapias, maps.terapeutas]);

  const cargarBase = async () => {
    const [pacientesRes, familiasRes, responsablesRes, terapeutasRes, terapiasRes, planesRes, preciosRes, asignacionesRes, pacienteTerapiaTerapeutasRes, estadosRes, tiposPlanRes, ciclosRes, solicitudesRes, prorrogasSuspensionesRes] =
      await Promise.all([
        supabase.schema("erp_montekido").from("pacientes").select("*").eq("empresa_id", empresaId).eq("activo", true),
        supabase.schema("erp_montekido").from("familias").select("*").eq("empresa_id", empresaId),
        supabase.schema("erp_montekido").from("familia_responsables").select("*").eq("empresa_id", empresaId),
        supabase.schema("erp_montekido").from("terapeutas").select("*").eq("empresa_id", empresaId).eq("activo", true),
        supabase.schema("erp_montekido").from("terapias").select("*").eq("empresa_id", empresaId).eq("activo", true),
        supabase.schema("erp_montekido").from("planes_base").select("*").eq("empresa_id", empresaId).eq("activo", true),
        supabase.schema("erp_montekido").from("terapia_plan_precios").select("*").eq("empresa_id", empresaId).eq("activo", true),
        supabase.schema("erp_montekido").from("paciente_terapias").select("*").eq("empresa_id", empresaId).eq("activo", true),
        supabase.schema("erp_montekido").from("paciente_terapia_terapeutas").select("*").eq("empresa_id", empresaId).eq("activo", true),
        supabase.schema("erp_montekido").from("catalogos").select("*").eq("empresa_id", empresaId).eq("tipo", "estado_sesion").eq("activo", true).order("orden", { ascending: true }),
        supabase.schema("erp_montekido").from("catalogos").select("*").eq("empresa_id", empresaId).eq("tipo", "tipo_plan").eq("activo", true).order("orden", { ascending: true }),
        supabase.schema("erp_montekido").from("paciente_terapia_planes").select("*").eq("empresa_id", empresaId).in("estado", ["activo", "prorrogado", "no_renovado"]),
        supabase.schema("erp_montekido").from("solicitudes_cobro_plan").select("*").eq("empresa_id", empresaId).in("estado", ["pendiente", "enviado", "convertido_cxc", "cobrado", "pagado", "habilitado", "facturado", "cancelado"]),
        supabase
          .schema("erp_montekido")
          .from("prorrogas_suspensiones")
          .select("*")
          .eq("empresa_id", empresaId)
          .eq("estado", "activa"),
      ]);

    let terapeutaTerapiasRes = await supabase
      .schema("erp_montekido")
      .from("terapeuta_terapias")
      .select("*")
      .eq("empresa_id", empresaId)
      .eq("activo", true);

    if (terapeutaTerapiasRes.error) {
      terapeutaTerapiasRes = await supabase
        .schema("erp_montekido")
        .from("terapeutas_terapias")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true);
    }

    for (const res of [pacientesRes, familiasRes, responsablesRes, terapeutasRes, terapeutaTerapiasRes, terapiasRes, planesRes, preciosRes, asignacionesRes, pacienteTerapiaTerapeutasRes, estadosRes, tiposPlanRes, ciclosRes, solicitudesRes, prorrogasSuspensionesRes]) {
      if (res.error) console.error(res.error);
    }

    const familiasBase = familiasRes.data || [];
    const responsablesBase = responsablesRes.data || [];
    const responsablesPorFamiliaMap = new Map();
    for (const responsable of responsablesBase) {
      if (!responsablesPorFamiliaMap.has(responsable.familia_id)) responsablesPorFamiliaMap.set(responsable.familia_id, []);
      responsablesPorFamiliaMap.get(responsable.familia_id).push(responsable);
    }

    const pacientesEnriquecidos = (pacientesRes.data || []).map((paciente) => ({
      ...paciente,
      familia: familiasBase.find((familia) => familia.id === paciente.familia_id) || null,
      responsables_familia: responsablesPorFamiliaMap.get(paciente.familia_id) || [],
    }));

    const base = {
      pacientes: pacientesEnriquecidos,
      terapeutas: terapeutasRes.data || [],
      terapeutaTerapias: (terapeutaTerapiasRes.data || []).map(normalizarTerapeutaTerapia),
      terapias: terapiasRes.data || [],
      planes: planesRes.data || [],
      precios: preciosRes.data || [],
      asignaciones: asignacionesRes.data || [],
      pacienteTerapiaTerapeutas: pacienteTerapiaTerapeutasRes.data || [],
      estados: estadosRes.data || [],
      tiposPlan: tiposPlanRes.data || [],
      ciclos: ciclosRes.data || [],
      solicitudes: solicitudesRes.data || [],
      prorrogasSuspensiones: prorrogasSuspensionesRes.data || [],
    };

    setPacientes(base.pacientes);
    setTerapeutas(base.terapeutas);
    setTerapeutaTerapias((base.terapeutaTerapias || []).map(normalizarTerapeutaTerapia));
    setTerapias(base.terapias);
    setPlanes(base.planes);
    setPrecios(base.precios);
    setAsignaciones(base.asignaciones);
    setPacienteTerapiaTerapeutas(base.pacienteTerapiaTerapeutas || []);
    setEstados(base.estados);
    setTiposPlan(base.tiposPlan);
    setPlanesPaciente(base.ciclos);
    setSolicitudes(base.solicitudes);
    setProrrogasSuspensiones(base.prorrogasSuspensiones || []);

    return base;
  };

  const cargarSesiones = async () => {
    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("sesiones")
      .select("*")
      .eq("empresa_id", empresaId)
      .lte("fecha", hasta)
      .order("fecha", { ascending: true });

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudieron cargar sesiones.");
      setSesiones([]);
      setSesionesHistoricas([]);
      return [];
    }

    const historicas = data || [];
    const visibles = historicas.filter((s) => s.fecha >= desde && s.fecha <= hasta);

    setSesionesHistoricas(historicas);
    setSesiones(visibles);
    // Retornamos historicas (no solo visibles) para que asegurarSemana pueda detectar
    // evaluaciones iniciales generadas en semanas anteriores y no volver a crearlas.
    return historicas;
  };

  const getTipoPlanCatalogo = (base, plan, asignacion = null, precio = null) => {
    const codigo = tipoPlanCodigoDesde(asignacion, precio, plan);
    return buscarTipoPlanCatalogo(base.tiposPlan, codigo);
  };

  const getTerapeutaParaAsignacion = (base, asignacion, terapiaId) => {
    const ids = terapeutasIdsAsignacion(
      asignacion,
      terapiaId,
      base.pacienteTerapiaTerapeutas,
      base.terapeutaTerapias,
      base.terapeutas
    );
    return ids[0] || null;
  };

  const getTerapeutasParaAsignacion = (base, asignacion, terapiaId) =>
    terapeutasAsignados(
      asignacion,
      terapiaId,
      base.pacienteTerapiaTerapeutas,
      base.terapeutaTerapias,
      base.terapeutas
    );

  const asegurarCicloActivo = async (base, asignacion, plan, precio) => {
    const reglas = reglasTipoPlan(base.tiposPlan, asignacion, precio, plan);
    const esPorDias = esPlanPorDiasConfig(reglas);

    const numeroPlanInicial = esPorDias
      ? numeroArranqueMes(asignacion, asignacion?.plan_numero_actual || 1)
      : numeroArranquePlan(asignacion, asignacion?.plan_numero_actual || 1);

    const sesionesConsumidasInicial = esPorDias
      ? 0
      : sesionesConsumidasArranque(asignacion, asignacion?.sesiones_consumidas || 0);

    const existente = base.ciclos.find((c) => c.paciente_terapia_id === asignacion.id && ["activo", "prorrogado", "no_renovado"].includes(c.estado));

    if (existente) {
      if (asignacion.arranque_manual || getMeta(asignacion).arranque_manual) {
        existente.numero_plan = numeroPlanInicial;
        existente.sesiones_consumidas = sesionesConsumidasInicial;
        // Solo sobreescribir fecha_inicio si el ciclo NO tiene una fecha más reciente que
        // la asignación original. Si tiene una fecha posterior (fue creado por habilitarPlan
        // para una quincena nueva), respetar esa fecha — es la correcta para calcular renovación.
        const fechaInicioCalculada = asignacion.fecha_inicio || existente.fecha_inicio || desde;
        if (!existente.fecha_inicio || existente.fecha_inicio <= (asignacion.fecha_inicio || desde)) {
          existente.fecha_inicio = fechaInicioCalculada;
        }

        supabase.schema("erp_montekido").from("paciente_terapia_planes").update({
          numero_plan: numeroPlanInicial,
          sesiones_consumidas: sesionesConsumidasInicial,
          fecha_inicio: existente.fecha_inicio,
        }).eq("id", existente.id).eq("empresa_id", empresaId).then(({ error }) => {
          if (error) console.error(error);
        });
      }

      return existente;
    }

    // Antes de crear un ciclo nuevo, verificar si ya hay ciclos finalizados en DB.
    // Si los hay, el paciente está entre períodos (esperando habilitarPlan).
    // Crear un ciclo con fecha_inicio incorrecta rompería el cálculo de renovaciones.
    const { data: ultimoCicloFinalizado } = await supabase
      .schema("erp_montekido")
      .from("paciente_terapia_planes")
      .select("*")
      .eq("paciente_terapia_id", asignacion.id)
      .eq("empresa_id", empresaId)
      .order("numero_plan", { ascending: false })
      .limit(1)
      .single();

    if (ultimoCicloFinalizado) {
      // Hay ciclos previos pero ninguno activo. Usar el último finalizado como referencia
      // para que asegurarSemana calcule fechas correctas sin crear un ciclo basura.
      // habilitarPlan se encargará de crear el ciclo activo real cuando corresponda.
      return ultimoCicloFinalizado;
    }

    const nuevo = {
      empresa_id: empresaId,
      paciente_terapia_id: asignacion.id,
      paciente_id: asignacion.paciente_id,
      terapia_id: asignacion.terapia_id || precio?.terapia_id || null,
      plan_base_id: asignacion.plan_base_id || precio?.plan_base_id || null,
      terapia_plan_precio_id: asignacion.terapia_plan_precio_id || null,
      numero_plan: numeroPlanInicial,
      sesiones_totales: reglas.modeloLimite === "sesiones" ? (reglas.cantidadLimite || totalSesiones(plan, asignacion)) : null,
      sesiones_consumidas: sesionesConsumidasInicial,
      sesiones_prorrogadas: Number(asignacion.sesiones_prorrogadas_pendientes || 0),
      estado: "activo",
      // Soporte para pacientes que ingresan mediado el período:
      // Si la asignación trae fecha_inicio_plan o fecha_inicio_ciclo en metadata
      // (ej: "quincena actual empezó el 21/06, el paciente entró el 23/06"),
      // usamos esa fecha como inicio del ciclo para que la renovación se calcule
      // desde el inicio real del período, no desde la fecha de registro.
      fecha_inicio: getMeta(asignacion).fecha_inicio_plan ||
                    getMeta(asignacion).fecha_inicio_ciclo ||
                    asignacion.fecha_inicio || desde,
      metadata: {
        arranque_manual: !!(asignacion.arranque_manual || getMeta(asignacion).arranque_manual),
        plan_numero_actual: numeroPlanInicial,
        proxima_sesion_numero: numeroProximaSesionArranque(asignacion, 1),
        sesiones_consumidas_arranque: sesionesConsumidasInicial,
        mes_numero_actual: numeroArranqueMes(asignacion, numeroPlanInicial),
      },
    };

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("paciente_terapia_planes")
      .insert(nuevo)
      .select("*")
      .single();

    if (error) {
      console.error(error);
      return nuevo;
    }

    base.ciclos.push(data);
    return data;
  };

  const asegurarSemana = async (base) => {
    const borrador = estadoDefault(base.estados);
    const existentes = await cargarSesiones();
    // Exponemos sesiones y planesPaciente en base para que autoHabilitarPlanesPagados las encuentre
    base.sesiones = existentes;
    base.planesPaciente = base.ciclos;
    const yaExiste = new Set(existentes.map((s) => `${s.paciente_terapia_id}|${s.fecha}`));
    // Extiende yaExiste con sesiones generadas en este lote (para evitar duplicados en el mismo render)
    const yaExisteLocal = new Set(yaExiste);
    const evaluacionesExistentes = new Set(
      existentes
        .filter((s) => esEvaluacionInicialSesion(s))
        .map((s) => s.paciente_terapia_id)
        .filter(Boolean)
    );
    const solicitudesEvaluacionPagadas = new Set(
      (base.solicitudes || [])
        .filter((s) => tipoSolicitudCobro(s) === "evaluacion_inicial" && estadoCobroPagado(s.estado))
        .map((s) => s.paciente_terapia_id)
        .filter(Boolean)
    );

    const solicitudesEvaluacionExistentes = new Set(
      (base.solicitudes || [])
        .filter((s) => tipoSolicitudCobro(s) === "evaluacion_inicial" && estadoCobroActivo(s.estado))
        .map((s) => s.paciente_terapia_id)
        .filter(Boolean)
    );
    const nuevas = [];
    const evaluacionesEnNuevas = new Set(); // rastrea asignaciones que ya tienen evaluacion en este lote

    for (const asig of base.asignaciones) {
      const dias = normalizarArray(asig.dias_autorizados).map(normalizarDia);
      if (!dias.length || !asig.paciente_id) continue;

      const fechaInicioAsignacion = asig.fecha_inicio || asig.created_at?.slice?.(0, 10) || null;
      if (fechaInicioAsignacion && hasta < fechaInicioAsignacion) continue;

      const precio = base.precios.find((p) => p.id === asig.terapia_plan_precio_id);
      const plan = base.planes.find((p) => p.id === (asig.plan_base_id || precio?.plan_base_id));
      const tipoPlan = getTipoPlanCatalogo(base, plan, asig, precio);
      const reglasPlan = reglasTipoPlan(base.tiposPlan, asig, precio, plan);
      const terapiaId = asig.terapia_id || precio?.terapia_id || null;
      const terapeutaId = getTerapeutaParaAsignacion(base, asig, terapiaId);
      const terapeutasAsignacion = getTerapeutasParaAsignacion(base, asig, terapiaId);
      const ciclo = await asegurarCicloActivo(base, asig, plan, precio);

      const esIndividualSinLimite = reglasPlan?.modeloLimite === "sin_saldo" || reglasPlan?.cicloCobro === "evento" || reglasPlan?.momentoCobro === "al_asistir";
      const total = esIndividualSinLimite ? 0 : Number(ciclo.sesiones_totales || reglasPlan.cantidadLimite || totalSesiones(plan, asig) || 0);
      const consumidasRaw = Number(ciclo.sesiones_consumidas || 0);
      const prorrogadas = Number(ciclo.sesiones_prorrogadas || 0);
      // Capear consumidas al total: si el contador superó el total (bug previo que contaba
      // sesiones de planes anteriores contra este ciclo), disponibles caería a 0 y
      // debeRenovar dispararía inmediatamente para cualquier sesión.
      const consumidas = total ? Math.min(consumidasRaw, total) : consumidasRaw;
      const disponibles = total ? Math.max(total + prorrogadas - consumidas, 0) : 999;
      // Solo solicitudes PENDIENTES de cobro (no pagadas ni ya habilitadas de períodos anteriores).
      // Si se incluye "cobrado"/"habilitado", la solicitud del período anterior infecta la nueva
      // sesión de renovación con renovacion_estado="cobrado" → aparece "Cobrada" sin haber cobrado nada.
      // Los estados "cobrado"/"habilitado" se manejan en autoHabilitarPlanesPagados por sesion_id.
      const solicitudPendiente = base.solicitudes.find((s) => s.paciente_terapia_id === asig.id && ["pendiente", "enviado", "convertido_cxc"].includes(s.estado));
      const terapiaActual = base.terapias.find((t) => t.id === terapiaId);
      const duracionSesion = Number(terapiaActual?.duracion_minutos || 60) || 60;
      const tieneEvaluacion = tieneEvaluacionInicial(plan, asig, terapiaActual, precio);
      const sesionesAsignacionExistentes = existentes.filter((s) => s.paciente_terapia_id === asig.id);
      const evaluacionYaCompletada = evaluacionInicialCompletadaAgenda(asig, sesionesAsignacionExistentes);
      const evaluacionYaProgramada = evaluacionesExistentes.has(asig.id) || solicitudesEvaluacionExistentes.has(asig.id);
      // evaluacionCreada es por iteracion de asignacion, pero tambien chequeamos
      // evaluacionesEnNuevas (global del lote) para el caso de doble render.
      let evaluacionCreada = evaluacionesEnNuevas.has(asig.id);

      // Para sesiones individuales (total=0), arrancar contadorReal desde el maximo
      // numero_sesion ya guardado en BD para esta asignacion, para no repetir/reiniciar
      // el correlativo cuando se generan sesiones de semanas futuras.
      // Tomar en cuenta tanto las sesiones ya generadas en BD como el arranque manual
      // configurado en la asignacion (sesiones_consumidas / proxima_sesion_numero),
      // para pacientes nuevos que ya venian con sesiones previas fuera del sistema.
      const maxSesionEnBD = esIndividualSinLimite
        ? sesionesAsignacionExistentes
            .filter((s) => !s.es_evaluacion_inicial && !s.es_renovacion && !s.plan_no_renovado && s.numero_sesion)
            .reduce((max, s) => Math.max(max, Number(s.numero_sesion) || 0), 0)
        : 0;
      const arranqueManualSesiones = esIndividualSinLimite
        ? Number(asig.sesiones_consumidas || asig.metadata?.sesiones_consumidas || 0)
        : 0;
      const maxSesionIndividualExistente = Math.max(maxSesionEnBD, arranqueManualSesiones);
      let contadorReal = maxSesionIndividualExistente;
      // Si ya existe una sesion de renovacion en BD para el plan actual o siguiente,
      // marcar renovacionCreada = true para no generar duplicados.
      const planNumeroActualAsig = Number(asig.plan_numero_actual || asig.metadata?.plan_numero_actual || 1);
      // Si ya existe CUALQUIER sesión de renovación pendiente (es_renovacion=true) para esta
      // asignación, no crear otra — independientemente del plan_numero que tenga guardado.
      // Antes esto comparaba plan_numero >= planNumeroActualAsig+1, pero esa comparación
      // puede desincronizarse (p.ej. si asig.plan_numero_actual aún no se refrescó tras un
      // habilitar reciente) y permitir que se cuele una segunda renovación duplicada.
      const renovacionYaEnBD = sesionesAsignacionExistentes.some(
        (s) => s.es_renovacion === true
      );
      let renovacionCreada = renovacionYaEnBD;

      for (const dia of diasSemana) {
        if (!dias.includes(dia.key)) continue;
        if (fechaInicioAsignacion && dia.iso < fechaInicioAsignacion) continue;
        if (yaExisteLocal.has(`${asig.id}|${dia.iso}`)) continue;

        if (tieneEvaluacion && !evaluacionYaCompletada && !evaluacionYaProgramada && !evaluacionCreada) {
          // La evaluacion siempre se crea en fechaInicioAsignacion, no en el dia visible.
          // Esto evita que si el usuario esta parado en la semana del 09 y la terapia
          // empieza el 02, la evaluacion se genere el 09 en vez del 02.
          const fechaEvaluacion = fechaInicioAsignacion || dia.iso;
          // Solo insertar si la fecha de evaluacion ya paso o esta en el rango visible.
          // Evita crear evaluaciones en semanas futuras antes de que llegue ese dia.
          if (fechaEvaluacion > hasta) {
            evaluacionCreada = true;
            evaluacionesEnNuevas.add(asig.id);
            continue;
          }
          nuevas.push({
            empresa_id: empresaId,
            paciente_id: asig.paciente_id,
            terapeuta_id: terapeutaId,
            terapia_id: terapiaId,
            plan_base_id: asig.plan_base_id || precio?.plan_base_id || null,
            terapia_plan_precio_id: asig.terapia_plan_precio_id || null,
            paciente_terapia_id: asig.id,
            fecha: fechaEvaluacion,
            hora: asig.hora_preferida || null,
            estado_codigo: "cobro_evaluacion",
            estado_nombre: "Cobro evaluación",
            estado_color: "#f97316",
            cobro_requerido: true,
            renovacion_estado: null, // null = aun no se envio solicitud; se actualiza al enviar
            plan_numero: Number(ciclo.numero_plan || (plan?.tipo_plan === "mensual" ? numeroArranqueMes(asig, 1) : numeroArranquePlan(asig, 1)) || 1),
            numero_sesion: null,
            total_sesiones: total || null,
            plan_no_renovado: false,
            es_renovacion: false,
            es_evaluacion_inicial: true,
            es_generada: true,
            metadata: {
              ciclo_id: ciclo.id,
              tipo_plan_codigo: tipoPlan?.codigo || plan?.tipo_plan || null,
              fecha_inicio_asignacion: fechaInicioAsignacion,
                  ciclo_fecha_inicio: ciclo?.fecha_inicio || fechaInicioAsignacion,
              permite_prorroga: false,
              es_evaluacion_inicial: true,
              evaluacion_inicial: true,
              plan_inicia_despues_evaluacion: true,
              cobro_evaluacion_estado: "pendiente",
            },
          });
          evaluacionCreada = true;
          evaluacionesEnNuevas.add(asig.id); // marca global para este lote
          // Bloquea que se genere una sesion normal en la misma fecha que la evaluacion
          yaExisteLocal.add(`${asig.id}|${fechaEvaluacion}`);
          continue;
        }

        // Para planes por dias (mensual/quincenal/semanal), la renovacion se dispara
        // por FECHA (cuando llega la fecha de fin del periodo), no por cantidad de sesiones.
        // Para planes por sesiones fijas, si se dispara por contador.
        const esPlanPorDiasGen = reglasPlan?.modeloLimite === "dias";
        const cicloCobro = String(reglasPlan?.cicloCobro || "").toLowerCase();
        let debeRenovar = false;
        if (!esIndividualSinLimite && total > 0) {
          if (esPlanPorDiasGen) {
            // Para quincenal/semanal: la renovación se basa en el inicio del ciclo ACTUAL,
            // no en la fecha de inicio original de la asignación. Si no se hace esto, después
            // de habilitar el período 2, la fecha base sigue siendo la del período 1 y cualquier
            // día siguiente dispara otra renovación inmediatamente.
            const fechaBaseRenovacion = ["quincenal", "semanal"].includes(cicloCobro) && ciclo?.fecha_inicio
              ? ciclo.fecha_inicio
              : fechaInicioAsignacion;
            const { renovacion: fechaRenovacionPeriodo } = fechaRenovacionPorCiclo(
              fechaBaseRenovacion, cicloCobro, asig,
              Number(asig.dia_cobro_mensual || asig.metadata?.dia_corte_mensual || getDayFromISO(fechaInicioAsignacion) || 1),
              []
            );
            debeRenovar = dia.iso >= fechaRenovacionPeriodo;
            if (debeRenovar) {
              console.log(
                "[asegurarSemana] debeRenovar=true detectado:",
                "asig.id=", asig.id,
                "dia.iso=", dia.iso,
                "ciclo.id=", ciclo?.id,
                "ciclo.numero_plan=", ciclo?.numero_plan,
                "ciclo.fecha_inicio=", ciclo?.fecha_inicio,
                "ciclo.estado=", ciclo?.estado,
                "fechaBaseRenovacion=", fechaBaseRenovacion,
                "fechaRenovacionPeriodo=", fechaRenovacionPeriodo,
                "renovacionCreada(antes)=", renovacionCreada
              );
            }
          } else {
            // Para planes por sesiones fijas: renovar cuando se consumen todas
            debeRenovar = contadorReal >= disponibles;
          }
        }

        if (debeRenovar) {
          if (!renovacionCreada) {
            // Verificación final justo antes de crear la renovación: una llamada concurrente
            // a asegurarSemana (doble efecto de React, navegación rápida entre semanas) puede
            // haber leído `existentes` ANTES de que esta u otra llamada insertara su propia
            // sesión de renovación. Esta query directa a DB, hecha en el momento exacto de
            // decidir, cierra esa ventana de carrera y evita renovaciones duplicadas.
            const { data: renovacionExistenteEnVivo } = await supabase
              .schema("erp_montekido")
              .from("sesiones")
              .select("id")
              .eq("paciente_terapia_id", asig.id)
              .eq("empresa_id", empresaId)
              .eq("es_renovacion", true)
              .limit(1)
              .maybeSingle();

            if (!renovacionExistenteEnVivo) {
              nuevas.push({
                empresa_id: empresaId,
                paciente_id: asig.paciente_id,
                terapeuta_id: terapeutaId,
                terapia_id: terapiaId,
                plan_base_id: asig.plan_base_id || precio?.plan_base_id || null,
                terapia_plan_precio_id: asig.terapia_plan_precio_id || null,
                paciente_terapia_id: asig.id,
                fecha: dia.iso,
                hora: asig.hora_preferida || null,
                estado_codigo: "renovar_plan",
                estado_nombre: solicitudPendiente ? "Cobro solicitado" : "Renovar plan",
                estado_color: "#3b82f6",
                plan_numero: Number(ciclo.numero_plan || 1) + 1,
                numero_sesion: 1,
                total_sesiones: total || null,
                plan_no_renovado: true,
                es_renovacion: true,
                cobro_requerido: true,
                renovacion_estado: solicitudPendiente?.estado || "pendiente",
                es_generada: true,
                metadata: {
                  ciclo_id: ciclo.id,
                  tipo_plan_codigo: tipoPlan?.codigo || plan?.tipo_plan || null,
                  fecha_inicio_asignacion: fechaInicioAsignacion,
                  ciclo_fecha_inicio: ciclo?.fecha_inicio || fechaInicioAsignacion,
                  solicitud_id: solicitudPendiente?.id || null,
                  estado_color_real: "#3b82f6",
                },
              });
            } else {
              console.log("[asegurarSemana] renovación ya existe en DB (detectada en chequeo en vivo) — evitando duplicado para", asig.id, dia.iso);
            }
          }

          renovacionCreada = true;
          continue;
        }

        contadorReal += 1;

        nuevas.push({
          empresa_id: empresaId,
          paciente_id: asig.paciente_id,
          terapeuta_id: terapeutaId,
          terapia_id: terapiaId,
          plan_base_id: asig.plan_base_id || precio?.plan_base_id || null,
          terapia_plan_precio_id: asig.terapia_plan_precio_id || null,
          paciente_terapia_id: asig.id,
          fecha: dia.iso,
          hora: asig.hora_preferida || null,
          estado_codigo: codigoEstado(borrador) || "borrador",
          estado_nombre: borrador.nombre || "Borrador",
          estado_color: borrador.color || "#3b82f6",
          cobro_requerido: false,
          renovacion_estado: "no_aplica",
          es_evaluacion_inicial: false,
          plan_numero: Number(ciclo.numero_plan || (plan?.tipo_plan === "mensual" ? numeroArranqueMes(asig, 1) : numeroArranquePlan(asig, 1)) || 1),
          numero_sesion: total ? consumidas + contadorReal : contadorReal,
          total_sesiones: total || null,
          plan_no_renovado: false,
          es_renovacion: false,
          es_generada: true,
          metadata: {
            ciclo_id: ciclo.id,
            tipo_plan_codigo: reglasPlan.codigo || tipoPlan?.codigo || plan?.tipo_plan || null,
            modelo_limite: reglasPlan.modeloLimite,
            cantidad_limite: reglasPlan.cantidadLimite,
            intervalo_limite: reglasPlan.intervaloLimite,
            ciclo_cobro: reglasPlan.cicloCobro,
            momento_cobro: reglasPlan.momentoCobro,
            fecha_inicio_asignacion: fechaInicioAsignacion,
                  ciclo_fecha_inicio: ciclo?.fecha_inicio || fechaInicioAsignacion,
            permite_prorroga: reglasPlan.permiteProrroga,
            terapeutas_ids: terapeutasAsignacion.map((t) => t.id),
            terapeutas_nombres: terapeutasAsignacion.map((t) => t.nombre).filter(Boolean),
              },
        });
      }
    }

    if (nuevas.length) {
      const filasNormalizadas = nuevas.map(normalizarSesionInsert);

      // Evita duplicados dentro del mismo lote y reduce choques por doble render/StrictMode.
      // Adicionalmente garantiza que solo se inserte UNA evaluacion inicial por paciente_terapia_id,
      // aunque el componente se haya renderizado dos veces antes de que el primer insert confirmara.
      const unicas = [];
      const keys = new Set();
      const evaluacionesEnLote = new Set(); // max 1 evaluacion por asignacion en este lote
      for (const fila of filasNormalizadas) {
        const key = [
          fila.empresa_id,
          fila.paciente_terapia_id,
          fila.fecha,
          fila.es_evaluacion_inicial ? "eval" : fila.es_renovacion ? "renovacion" : "normal",
        ].join("|");

        // Si ya pusimos una evaluacion inicial para esta asignacion en este lote, la saltamos
        if (fila.es_evaluacion_inicial) {
          if (evaluacionesEnLote.has(fila.paciente_terapia_id)) continue;
          evaluacionesEnLote.add(fila.paciente_terapia_id);
        }

        if (!keys.has(key)) {
          keys.add(key);
          unicas.push(fila);
        }
      }

      const { error } = await supabase.schema("erp_montekido").from("sesiones").insert(unicas);

      if (error) {
        // En desarrollo React puede disparar el efecto dos veces; y en producción también puede haber
        // una sesión ya generada por otro usuario. La restricción de Supabase protege la data.
        if (error.code === "23505" || String(error.message || "").includes("sesiones_unicas_generadas_semana")) {
          await cargarSesiones();
        } else {
          console.error(error);
          setMensaje(error.message || "No se pudieron generar sesiones.");
        }
      }
    }

    await cargarSesiones();
  };

  const iniciar = async () => {
    if (!empresaId) return;

    // Cola de serialización GLOBAL por empresaId (no por rango de semana).
    // El lock anterior (empresaId+desde+hasta) permitía que dos llamadas para
    // RANGOS DE FECHA DISTINTOS corrieran en paralelo — eso es exactamente lo que
    // generaba renovaciones duplicadas: dos ejecuciones de asegurarSemana leían
    // `existentes` casi al mismo tiempo, sin verse entre sí, y cada una creaba su
    // propia sesión de renovación para un día distinto. Encolando TODAS las
    // ejecuciones para la misma empresa (sin importar la semana visible), solo una
    // corre a la vez y la siguiente arranca recién cuando la anterior terminó de
    // escribir en la DB — eliminando la ventana de carrera por completo.
    const queueKey = empresaId;
    if (!MontekidoAgendaPage._iniciarQueue) MontekidoAgendaPage._iniciarQueue = new Map();
    const colaPrevia = MontekidoAgendaPage._iniciarQueue.get(queueKey) || Promise.resolve();

    const miEjecucion = colaPrevia
      .catch(() => {}) // si la ejecución anterior falló, no propagar el error a esta
      .then(async () => {
        generandoAgendaRef.current = true;
        setCargando(true);
        setMensaje("");
        try {
          const base = await cargarBase();
          await asegurarSemana(base);
          // Auto-habilitar planes por dias que ya fueron cobrados/pagados
          await autoHabilitarPlanesPagados(base);
        } finally {
          generandoAgendaRef.current = false;
          setCargando(false);
        }
      });

    MontekidoAgendaPage._iniciarQueue.set(queueKey, miEjecucion);
    return miEjecucion;
  };

  useEffect(() => {
    iniciar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId, desde, hasta]);

  const sesionesCalculadas = useMemo(() => {
    const porAsignacion = new Map();

    for (const sesion of sesionesHistoricas) {
      const key = sesion.paciente_terapia_id || `sin-${sesion.id}`;
      if (!porAsignacion.has(key)) porAsignacion.set(key, []);
      porAsignacion.get(key).push(sesion);
    }

    const calculadas = [];

    for (const [key, lista] of porAsignacion.entries()) {
      const asignacion = maps.asignaciones[key];
      const fechaInicioAsignacion =
        asignacion?.fecha_inicio ||
        lista.find((s) => s.metadata?.fecha_inicio_asignacion)?.metadata?.fecha_inicio_asignacion ||
        null;

      // Calcular fecha minima de sesiones de plan: si hay evaluacion realizada/reprogramada
      // en una fecha posterior a la original, ignorar sesiones de plan anteriores a esa fecha.
      const evalRealizada = lista.find((s) => {
        if (!esEvaluacionInicialSesion(s)) return false;
        const cod = String(s.estado_codigo || "").toLowerCase();
        return ["realizada","asistio","evaluacion_reprogramada"].includes(cod);
      });
      const fechaMinPlan = evalRealizada?.fecha || null;

      const ordenadas = [...lista]
        .filter((s) => {
          if (fechaInicioAsignacion && s.fecha < fechaInicioAsignacion) return false;
          // Excluir sesiones de plan anteriores a la evaluacion realizada
          if (fechaMinPlan && !esEvaluacionInicialSesion(s) && s.fecha < fechaMinPlan) return false;
          return true;
        })
        .sort((a, b) => {
          const fa = `${a.fecha || ""} ${a.hora || "00:00"}`;
          const fb = `${b.fecha || ""} ${b.hora || "00:00"}`;
          return fa.localeCompare(fb);
        });

      const primerPrecio = maps.precios[ordenadas[0]?.terapia_plan_precio_id || asignacion?.terapia_plan_precio_id];
      const primerPlan = maps.planes[ordenadas[0]?.plan_base_id || asignacion?.plan_base_id || primerPrecio?.plan_base_id];
      const reglasPrimerPlan = reglasTipoPlan(tiposPlan, asignacion, primerPrecio, primerPlan);

      let planNumeroActual = esPlanPorDiasConfig(reglasPrimerPlan)
        ? numeroArranqueMes(asignacion, ordenadas[0]?.plan_numero || 1)
        // Para esPlanPorSesiones: empezar desde el plan_numero de la primera sesión histórica,
        // no desde asig.plan_numero_actual. Así el contador arranca en 1 y se resetea correctamente
        // cuando aparece una sesión de un período nuevo (plan_numero mayor).
        : (Number(ordenadas[0]?.plan_numero) || 1);

      let consumidasPlanActual = esPlanPorDiasConfig(reglasPrimerPlan)
        ? 0
        : sesionesConsumidasArranque(asignacion, 0);

      let reservadasFuturas = 0;
      let contadorIndividual = Math.max(0, numeroProximaSesionArranque(asignacion, 1) - 1);
      let renovacionPendienteMostrada = false;
      let cobroAnteriorPendiente = false;
      let sesionAnteriorNoContinuada = false;

      for (const sesion of ordenadas) {
        const precio = maps.precios[sesion.terapia_plan_precio_id || asignacion?.terapia_plan_precio_id];
        const plan = maps.planes[sesion.plan_base_id || asignacion?.plan_base_id || precio?.plan_base_id];
        const reglasPlan = reglasTipoPlan(tiposPlan, asignacion, precio, plan);
        // Para terapias individuales (sin_saldo/evento), total=0 siempre.
        // Ignorar total_sesiones de BD para que el arranque manual no genere 'Renovar plan'.
        const esPlanPorSesiones = esPlanPorSesionesConfig(reglasPlan);
        const esPlanPorDias = esPlanPorDiasConfig(reglasPlan);
        const esIndividual = esEventoUnicoConfig(reglasPlan);
        const esIndividualSinLimite = reglasPlan.modeloLimite === "sin_saldo" || reglasPlan.cicloCobro === "evento" || reglasPlan.momentoCobro === "al_asistir";
        const total = esIndividualSinLimite
          ? 0
          : Number(sesion.total_sesiones || reglasPlan.cantidadLimite || asignacion?.cantidad_sesiones || plan?.cantidad_sesiones || 0);

        let calculada = { ...sesion };
        const terapiaActualSesion = maps.terapias[sesion.terapia_id || asignacion?.terapia_id || precio?.terapia_id];
        const requiereEvaluacionPendiente =
          tieneEvaluacionInicial(plan, asignacion, terapiaActualSesion, precio) &&
          !evaluacionInicialCompletadaAgenda(asignacion, ordenadas) &&
          !esEvaluacionInicialSesion(sesion);

        if (esEvaluacionInicialSesion(sesion)) {
          const evaluacionPagada = evaluacionPagadaSesion(solicitudes, sesion);
          // Estados terminales de la evaluacion: ya fue operada, no sobreescribir
          const codigoEvalActual = String(calculada.estado_codigo || sesion.estado_codigo || "").toLowerCase();
          const esEstadoTerminalEval = ["realizada","asistio","ausente_justificada","ausente_sin_justificar","evaluacion_reprogramada"].includes(codigoEvalActual);
          calculada = {
            ...calculada,
            es_evaluacion_inicial: true,
            plan_numero: Number(sesion.plan_numero || planNumeroActual || 1),
            numero_sesion: null,
            total_sesiones: total || null,
            consume_sesion: false,
            prorrogable: false,
            requiere_reposicion: false,
            es_renovacion: false,
            plan_no_renovado: false,
            // Si ya tiene estado terminal, respetar ese estado en vez de sobreescribir con evaluacion_pagada
            estado_codigo: esEstadoTerminalEval ? codigoEvalActual : (evaluacionPagada ? "evaluacion_pagada" : calculada.estado_codigo),
            estado_nombre: esEstadoTerminalEval ? calculada.estado_nombre : (evaluacionPagada ? "Evaluación pagada" : calculada.estado_nombre),
            estado_color: esEstadoTerminalEval ? calculada.estado_color : (evaluacionPagada ? "#22c55e" : calculada.estado_color),
            cobro_requerido: evaluacionPagada ? false : calculada.cobro_requerido,
            renovacion_estado: evaluacionPagada ? "cobrado" : calculada.renovacion_estado,
            metadata: {
              ...(calculada.metadata || {}),
              es_evaluacion_inicial: true,
              evaluacion_inicial: true,
              evaluacion_cobro_pagado: evaluacionPagada,
              fecha_pago_evaluacion: fechaPagoEvaluacionSesion(solicitudes, sesion),
              cobro_evaluacion_estado: evaluacionPagada ? "cobrado" : (calculada.metadata?.cobro_evaluacion_estado || calculada.renovacion_estado || "pendiente"),
              cobra: !evaluacionPagada,
              consume_sesion: false,
              fecha_inicio_asignacion: fechaInicioAsignacion,
                  ciclo_fecha_inicio: sesion?.metadata?.ciclo_fecha_inicio || fechaInicioAsignacion,
            },
          };
          calculadas.push(calculada);
          continue;
        }

        if (requiereEvaluacionPendiente) {
          calculada = {
            ...calculada,
            estado_codigo: "evaluacion_pendiente",
            estado_nombre: "Evaluación inicial pendiente",
            estado_color: "#94a3b8",
            consume_sesion: false,
            prorrogable: false,
            requiere_reposicion: false,
            cobra_sesion: false,
            cuenta_asistencia: false,
            genera_reposicion: false,
            cobro_requerido: false,
            metadata: {
              ...(calculada.metadata || {}),
              bloqueada_por_evaluacion_pendiente: true,
              motivo_bloqueo: "Debe completar evaluación inicial antes de trabajar esta sesión.",
              puede_convertirse_en_evaluacion: true,
              evaluacion_inicial_pagada: Boolean(solicitudEvaluacionPagada(solicitudes, sesion.paciente_terapia_id, null)),
              fecha_pago_evaluacion: fechaPagoSolicitudCobro(solicitudEvaluacionPagada(solicitudes, sesion.paciente_terapia_id, null)),
              fecha_inicio_asignacion: fechaInicioAsignacion,
                  ciclo_fecha_inicio: sesion?.metadata?.ciclo_fecha_inicio || fechaInicioAsignacion,
            },
          };
          // Saltar los bloques de plan/individual para no sobreescribir el bloqueo
          calculadas.push(calculada);
          continue;
        }

        if (esPlanPorSesiones) {
          // Si total=0: terapia por sesion individual sin limite. Usar contadorIndividual.
          const esSinLimite = total === 0;
          if (esSinLimite) {
            const prorrogaActivaInd = buscarProrrogaSuspension(sesion, prorrogasSuspensiones);
            const sesionConProrrogaInd = aplicarProrrogaSuspension(sesion, prorrogaActivaInd);
            const reglaInd = prorrogaActivaInd
              ? { cobra: !!prorrogaActivaInd.cobra, consume: !!prorrogaActivaInd.consume_sesion, prorroga: !!prorrogaActivaInd.prorrogable, asistencia: false, bloquea: true }
              : reglaSesionDesdeEstados(sesionConProrrogaInd, estados);
            const codigoInd = String(sesionConProrrogaInd.estado_codigo || "").toLowerCase();
            const esBorradorOReservaInd = ["borrador", "confirmada"].includes(codigoInd);
            const cobroYaPagadoInd = Boolean(solicitudPagadaPorSesion(solicitudes, sesionConProrrogaInd)) || estadoCobroPagado(sesionConProrrogaInd.renovacion_estado) || Boolean(sesionConProrrogaInd.metadata?.cobro_pagado || sesionConProrrogaInd.metadata?.pago_aplicado);
            const esSesionNormalNoEspecialInd = !esEvaluacionInicialSesion(sesionConProrrogaInd) && !sesionConProrrogaInd.es_renovacion && !sesionConProrrogaInd.plan_no_renovado;
            // Reposiciones/reprogramaciones reales mantienen su numero_sesion heredado y no avanzan el contador.
            const esReposicionRealInd = Boolean(sesionConProrrogaInd.es_reprogramacion || sesionConProrrogaInd.sesion_origen_id || sesionConProrrogaInd.metadata?.reprogramada_desde);
            const ocupaCorrelativoInd = (sesionAnteriorNoContinuada || cobroAnteriorPendiente) && esSesionNormalNoEspecialInd && !esBorradorOReservaInd;
            if (reglaInd.consume || esBorradorOReservaInd || cobroYaPagadoInd || ocupaCorrelativoInd) contadorIndividual += 1;
            calculada = { ...calculada, ...sesionConProrrogaInd, plan_numero: 1, numero_sesion: Number(sesionConProrrogaInd.numero_sesion) || contadorIndividual || 1, total_sesiones: null,
              consume_sesion: reglaInd.consume, prorrogable: reglaInd.prorroga, requiere_reposicion: reglaInd.prorroga, es_renovacion: false, plan_no_renovado: false,
              metadata: { ...(sesionConProrrogaInd.metadata || {}), cobra: reglaInd.cobra, consume_sesion: reglaInd.consume, fecha_inicio_asignacion: fechaInicioAsignacion },
            };
          } else {

          const posicionOriginal = consumidasPlanActual + reservadasFuturas + 1;

          // Si esta sesión pertenece a un período nuevo (plan_numero mayor al actual)
          // Y no es una sesión de renovación (esas deben mostrarse como renovación antes del reset),
          // reiniciar contadores para el nuevo período.
          const sesionPlanNumParaReset = Number(sesion.plan_numero || planNumeroActual);
          const esInicioNuevoPerido = sesionPlanNumParaReset > planNumeroActual
            && !sesion.es_renovacion && !sesion.plan_no_renovado;

          if (esInicioNuevoPerido) {
            planNumeroActual = sesionPlanNumParaReset;
            consumidasPlanActual = 0;
            reservadasFuturas = 0;
            renovacionPendienteMostrada = false;
          }

          const posicionOriginalFinal = esInicioNuevoPerido
            ? 1
            : posicionOriginal;
          const posicionReal = Math.min(posicionOriginalFinal, total || 1);

          // Para no repetir 4/4 dos veces: al pasar del total, la casilla se vuelve renovación.
          // Si ya hay solicitud/cobro, se pinta como P2-1/4 + chip "Cobro solicitado".
          const debeRenovar = (total > 0 && posicionOriginalFinal > total) ||
            // Respetar la flag de renovación del DB. Si es_renovacion=true (creada por
            // asegurarSemana como sesión de renovación), mostrarla como renovación aunque
            // el contador diga que no es necesario todavía. Sin esto cae a "pendiente_cierre_plan"
            // que bloquea cambios de estado aunque la sesión ya fue habilitada parcialmente.
            (sesion.renovacion_estado !== "habilitado" && !sesion.metadata?.habilitado_desde_renovacion &&
              (sesion.es_renovacion === true || sesion.plan_no_renovado === true));

          if (debeRenovar) {
            const solicitudRenovacion = solicitudes.find((s) => {
              const meta = getMeta(s);
              return s.paciente_terapia_id === sesion.paciente_terapia_id
                && ["pendiente", "enviado", "convertido_cxc", "cobrado", "pagado", "habilitado"].includes(s.estado)
                && (meta.tipo_cobro === "renovacion_plan" || !meta.tipo_cobro);
            });

            if (renovacionPendienteMostrada && (!solicitudRenovacion || solicitudRenovacion.estado !== "pagado")) {
              continue;
            }

            renovacionPendienteMostrada = true;

            calculada = {
              ...calculada,
              es_renovacion: true,
              plan_no_renovado: true,
              cobro_requerido: true,
              estado_codigo: calculada.renovacion_estado === "enviado" ? "cobro_solicitado" : "renovar_plan",
              estado_nombre: calculada.renovacion_estado === "enviado" ? "Cobro solicitado" : "Renovar plan",
              estado_color: "#3b82f6",
              plan_numero: planNumeroActual + 1,
              numero_sesion: 1,
              total_sesiones: total,
              metadata: {
                ...(calculada.metadata || {}),
                renovacion_calculada: true,
                renovacion_pendiente_habilitar: true,
                  estado_color_real: "#3b82f6",
                fecha_inicio_asignacion: fechaInicioAsignacion,
                  ciclo_fecha_inicio: sesion?.metadata?.ciclo_fecha_inicio || fechaInicioAsignacion,
              },
            };
          } else {
            const prorrogaActiva = buscarProrrogaSuspension(sesion, prorrogasSuspensiones);
            const sesionConProrroga = aplicarProrrogaSuspension(sesion, prorrogaActiva);
            const regla = prorrogaActiva
              ? {
                  cobra: !!prorrogaActiva.cobra,
                  consume: !!prorrogaActiva.consume_sesion,
                  prorroga: !!prorrogaActiva.prorrogable,
                  asistencia: false,
                  bloquea: true,
                }
              : reglaSesionDesdeEstados(sesionConProrroga, estados);
            const codigo = String(sesionConProrroga.estado_codigo || "").toLowerCase();
            const esBorradorOReserva = ["borrador", "confirmada"].includes(codigo);

            const sesionBaseNormal = (sesion.es_renovacion || sesion.plan_no_renovado || sesion.estado_codigo === "renovar_plan")
              ? {
                  ...sesionConProrroga,
                  estado_codigo: "pendiente_cierre_plan",
                  estado_nombre: "Pendiente cierre",
                  estado_color: "#64748b",
                  es_renovacion: false,
                  plan_no_renovado: false,
                  cobro_requerido: false,
                }
              : sesionConProrroga;

            calculada = {
              ...calculada,
              ...sesionBaseNormal,
              plan_numero: planNumeroActual,
              numero_sesion: posicionReal,
              total_sesiones: total,
              consume_sesion: regla.consume,
              prorrogable: regla.prorroga,
              requiere_reposicion: regla.prorroga,
              es_renovacion: false,
              plan_no_renovado: false,
              metadata: {
                ...(sesionBaseNormal.metadata || {}),
                cobra: regla.cobra,
                consume_sesion: regla.consume,
                prorroga_aplicada: regla.prorroga,
                plan_origen: planNumeroActual,
                sesion_origen: posicionReal,
                total_sesiones_origen: total,
                fecha_inicio_asignacion: fechaInicioAsignacion,
                  ciclo_fecha_inicio: sesion?.metadata?.ciclo_fecha_inicio || fechaInicioAsignacion,
              },
            };

            if (sesionCuentaParaRenovar(sesionConProrroga, estados)) {
              consumidasPlanActual += 1;
              reservadasFuturas = 0;
            } else if (esBorradorOReserva) {
              reservadasFuturas += 1;
            }

            // No adelantamos planNumeroActual aquí con borradores.
            // El nuevo plan solo se habilita cuando aparezca Renovar plan y se confirme cobro/habilitación.
          }
          } // cierre else total>0 en esPlanPorSesiones
        } else if (esPlanPorDias) {
          const prorrogaActiva = buscarProrrogaSuspension(sesion, prorrogasSuspensiones);
          const sesionConProrroga = aplicarProrrogaSuspension(sesion, prorrogaActiva);
          const regla = prorrogaActiva
            ? {
                cobra: !!prorrogaActiva.cobra,
                consume: !!prorrogaActiva.consume_sesion,
                prorroga: !!prorrogaActiva.prorrogable,
                asistencia: false,
                bloquea: true,
              }
            : reglaSesionDesdeEstados(sesionConProrroga, estados);

          // Mensual NO reinicia el 1 del mes. Reinicia el día de cobro.
          // Si hubo suspensión prorrogable sin cobro, el ciclo se extiende esos días.
          const diaCorteMensual =
            Number(asignacion?.dia_cobro_mensual || asignacion?.dia_corte_mensual || getDayFromISO(fechaInicioAsignacion));
          // Para quincenal/semanal: calcular el inicio del período actual según cuántos períodos
          // completos han pasado desde el inicio de la asignación. Esto evita que getCicloMensualKey
          // normalice fechas como 30/06 de vuelta al inicio mensual (15/06).
          let fechaBaseMensual = fechaInicioAsignacion || sesion.fecha;
          if (["quincenal", "semanal"].includes(reglasPlan.cicloCobro) && sesion.fecha) {
            // Si la sesión tiene ciclo_fecha_inicio en metadata (guardado en asegurarSemana),
            // usarlo directamente — es el inicio real del período, incluso si el paciente
            // ingresó al sistema mediado la quincena/semana.
            // Fallback: buscar en planesPaciente por ciclo_id para sesiones sin ese campo.
            const cicloId = sesion.metadata?.ciclo_id;
            const cicloDelPlan = planesPaciente.find(c => c.id === cicloId);
            const cicloFechaInicio = sesion.metadata?.ciclo_fecha_inicio || cicloDelPlan?.fecha_inicio;
            if (cicloFechaInicio) {
              fechaBaseMensual = cicloFechaInicio;
            } else if (fechaInicioAsignacion) {
              const diasPeriodo = reglasPlan.cicloCobro === "quincenal" ? 15 : 7;
              const msTranscurridos = new Date(`${sesion.fecha}T12:00:00`) - new Date(`${fechaInicioAsignacion}T12:00:00`);
              const diasTranscurridos = Math.floor(msTranscurridos / 86400000);
              const nPeriodo = Math.max(0, Math.floor(diasTranscurridos / diasPeriodo));
              fechaBaseMensual = addDays(new Date(`${fechaInicioAsignacion}T12:00:00`), nPeriodo * diasPeriodo).toISOString().slice(0, 10);
            }
          }
          const infoRenovacion = fechaRenovacionPorCiclo(fechaBaseMensual, reglasPlan.cicloCobro, asignacion, diaCorteMensual, prorrogasSuspensiones);
          const diasExtensionMensual = infoRenovacion.extension;
          const fechaParaCiclo = diasExtensionMensual > 0 ? restarDiasISO(sesion.fecha, diasExtensionMensual) : sesion.fecha;
          // Para quincenal/semanal: usar fechaBaseMensual (inicio real del período actual, ya
          // calculado arriba por número de períodos transcurridos) como clave de ciclo.
          // getCicloMensualKey NO sirve acá porque solo entiende cortes mensuales — dos quincenas
          // del mismo mes calendario colapsan en la misma key y el contador nunca se resetea.
          const cicloKey = ["quincenal", "semanal"].includes(reglasPlan.cicloCobro)
            ? fechaBaseMensual
            : getCicloMensualKey(fechaParaCiclo, diaCorteMensual);
          // Si el plan ya fue habilitado en esta sesión (marcada así por habilitarPlan),
          // no sobrescribir su estado. Ignorar que la fecha caiga en zona de renovación.
          const yaFueHabilitadaEstaRenovacion =
            sesion.renovacion_estado === "habilitado" ||
            sesion.metadata?.habilitado_desde_renovacion === true;
          // Confiar en el flag de la DB primero. Si la DB dice es_renovacion=true, respetar.
          // Solo usar el cálculo de fecha para sesiones que NO estén marcadas como renovación
          // y tampoco hayan sido ya habilitadas.
          const esRenovacionSegunDB = sesion.es_renovacion || sesion.plan_no_renovado;
          const debeRenovarMensual = !yaFueHabilitadaEstaRenovacion &&
            (esRenovacionSegunDB || sesion.fecha >= infoRenovacion.renovacion);

          if (!calculadas.__mensualContadores) calculadas.__mensualContadores = {};
          const contadorKey = `${key}|${cicloKey}`;

          if (!calculadas.__mensualContadores[contadorKey]) {
            // cicloInicioAsignacion = cicloKey del PRIMER período del paciente.
            // Si el admin seteó fecha_inicio_plan (paciente entró mediado el período),
            // ese valor es el inicio real del primer período → debe coincidir con cicloKey.
            // Sin esto: cicloInicioAsignacion="2026-06-22" (fecha registro) pero
            // cicloKey="2026-06-18" (inicio real) → esCicloInicial=false → contador arranca
            // en 0 → sesión muestra "Sesión #1" en vez de "#3" y renovación se calcula mal.
            const metaAsig = getMeta(asignacion);
            const fechaInicioPlanReal = metaAsig.fecha_inicio_plan || metaAsig.fecha_inicio_ciclo;
            const cicloInicioAsignacion = ["quincenal", "semanal"].includes(reglasPlan.cicloCobro)
              ? (fechaInicioPlanReal || fechaInicioAsignacion || sesion.fecha)
              : getCicloMensualKey(fechaInicioAsignacion || sesion.fecha, diaCorteMensual);
            const esCicloInicial = cicloKey === cicloInicioAsignacion;
            calculadas.__mensualContadores[contadorKey] = esCicloInicial
              ? Math.max(0, numeroProximaSesionArranque(asignacion, 1) - 1)
              : 0;
          }

          // Las sesiones suspendidas SI avanzan el correlativo (Mes#1 Ses1, Ses2, Ses3...)
          // pero NO consumen sesion ni cobran.
          if (!debeRenovarMensual) {
            calculadas.__mensualContadores[contadorKey] += 1;
          }

          const planNumeroMensualActual = Number(sesion.plan_numero || asignacion?.plan_numero_actual || planNumeroActual || 1);
          // Si hay prorroga activa, mostrar ausente_justificada (no bloqueada) con su correlativo
          const sesionFinalMensual = prorrogaActiva ? {
            ...sesionConProrroga,
            estado_codigo: "ausente_justificada",
            estado_nombre: prorrogaActiva.motivo || "Suspensión autorizada",
            estado_color: "#f59e0b",
            consume_sesion: false,
            prorrogable: false,
            bloqueada_por_prorroga: false,
            metadata: { ...(sesionConProrroga.metadata || {}), prorroga_aplicada: false, bloqueada_por_prorroga: false },
          } : sesionConProrroga;
          calculada = {
            ...calculada,
            ...sesionFinalMensual,
            // Para planes por dias, sesion.plan_numero en BD ya es el nuevo plan (#2, #3...)
            // Solo usar planNumeroMensualActual directamente, sin sumar 1.
            plan_numero: planNumeroMensualActual,
            numero_sesion: debeRenovarMensual
              ? null
              : calculadas.__mensualContadores[contadorKey],
            total_sesiones: null,
            consume_sesion: debeRenovarMensual ? false : regla.consume,
            prorrogable: debeRenovarMensual ? false : regla.prorroga,
            requiere_reposicion: debeRenovarMensual ? false : regla.prorroga,
            es_renovacion: debeRenovarMensual,
            plan_no_renovado: debeRenovarMensual,
            estado_codigo: debeRenovarMensual ? "renovar_mensual" : sesionFinalMensual.estado_codigo,
            estado_nombre: debeRenovarMensual ? "Renovar mes" : sesionFinalMensual.estado_nombre,
            estado_color: debeRenovarMensual ? "#ef4444" : sesionFinalMensual.estado_color,
            metadata: {
              ...(sesionConProrroga.metadata || {}),
              cobra: debeRenovarMensual ? false : regla.cobra,
              consume_sesion: debeRenovarMensual ? false : regla.consume,
              prorroga_aplicada: debeRenovarMensual ? false : regla.prorroga,
              fecha_inicio_asignacion: fechaInicioAsignacion,
                  ciclo_fecha_inicio: sesion?.metadata?.ciclo_fecha_inicio || fechaInicioAsignacion,
              ciclo_mensual_key: cicloKey,
              dia_corte_mensual: diaCorteMensual,
              dias_extension_mensual: diasExtensionMensual,
              fecha_para_ciclo_mensual: fechaParaCiclo,
              fecha_renovacion_mensual: infoRenovacion.renovacion,
              renovar_mensual: debeRenovarMensual,
              modelo_limite: reglasPlan.modeloLimite,
              ciclo_cobro: reglasPlan.cicloCobro,
              momento_cobro: reglasPlan.momentoCobro,
            },
          };
        } else if (esIndividual) {
          const prorrogaActiva = buscarProrrogaSuspension(sesion, prorrogasSuspensiones);
          const sesionConProrrogaBase = aplicarProrrogaSuspension(sesion, prorrogaActiva);

          const solicitudRealSesion = solicitudActivaNoPagada(solicitudes, sesionConProrrogaBase);
          const codigoBase = String(sesionConProrrogaBase.estado_codigo || "").toLowerCase();

          const cobroSolicitadoSinSolicitudReal =
            codigoBase === "cobro_solicitado" &&
            !solicitudRealSesion;

          const sesionConProrroga = cobroSolicitadoSinSolicitudReal
            ? {
                ...sesionConProrrogaBase,
                estado_codigo: "borrador",
                estado_nombre: "Borrador",
                estado_color: "#3b82f6",
                cobro_requerido: false,
                renovacion_estado: null,
                metadata: {
                  ...(sesionConProrrogaBase.metadata || {}),
                  cobro_solicitado_sin_pago: false,
                  cobro_heredado_limpiado: true,
                },
              }
            : sesionConProrrogaBase;

          const regla = prorrogaActiva
            ? {
                cobra: !!prorrogaActiva.cobra,
                consume: !!prorrogaActiva.consume_sesion,
                prorroga: !!prorrogaActiva.prorrogable,
                asistencia: false,
                bloquea: true,
              }
            : reglaSesionDesdeEstados(sesionConProrroga, estados);

          const codigo = String(sesionConProrroga.estado_codigo || "").toLowerCase();
          const esBorradorOReserva = ["borrador", "confirmada"].includes(codigo);
          const cobroYaPagadoSesion =
            Boolean(solicitudPagadaPorSesion(solicitudes, sesionConProrroga)) ||
            estadoCobroPagado(sesionConProrroga.renovacion_estado) ||
            Boolean(sesionConProrroga.metadata?.cobro_pagado || sesionConProrroga.metadata?.pago_aplicado);

          // Toda sesión individual programada ocupa correlativo, aunque quede bloqueada por secuencia.
          // - Si es borrador/confirmada: esBorradorOReserva ya la cuenta, no necesita fallback.
          // - Si está bloqueada (cobro anterior o no continuada): ocupa correlativo para no repetir números.
          // - Si ya se cobró: cobroYaPagadoSesion la cuenta.
          const esSesionNormalNoEspecial =
            !esEvaluacionInicialSesion(sesionConProrroga) &&
            !sesionConProrroga.es_renovacion &&
            !sesionConProrroga.plan_no_renovado;

          // Solo aplica el fallback de secuencia cuando la sesión NO es borrador/confirmada
          // (es decir, está genuinamente bloqueada por cobro anterior o no continuada).
          const ocupaCorrelativoPorSecuencia =
            (sesionAnteriorNoContinuada || cobroAnteriorPendiente) &&
            esSesionNormalNoEspecial &&
            !esBorradorOReserva;

          // Reposiciones/reprogramaciones reales SI avanzan el contador secuencial
          // pero se MUESTRAN con el numero_sesion heredado de la original, no con
          // el numero que toque al contador en su posicion temporal.
          const esReposicionReal =
            Boolean(sesionConProrroga.es_reprogramacion || sesionConProrroga.sesion_origen_id || sesionConProrroga.metadata?.reprogramada_desde);

          if (regla.consume || esBorradorOReserva || cobroYaPagadoSesion || ocupaCorrelativoPorSecuencia) {
            contadorIndividual += 1;
          }

          calculada = {
            ...calculada,
            ...sesionConProrroga,
            plan_numero: 1,
            // Confiar en el numero_sesion ya persistido en BD cuando existe (reposiciones,
            // o sesiones ya generadas con su numero correcto). Solo usar el contador como
            // fallback para sesiones nuevas que aun no tienen numero asignado.
            numero_sesion: Number(sesionConProrroga.numero_sesion) || contadorIndividual || 1,
            total_sesiones: null,
            consume_sesion: regla.consume,
            prorrogable: regla.prorroga,
            requiere_reposicion: regla.prorroga,
            es_renovacion: false,
            plan_no_renovado: false,
            metadata: {
              ...(sesionConProrroga.metadata || {}),
              cobra: regla.cobra,
              consume_sesion: regla.consume,
              prorroga_aplicada: regla.prorroga,
              fecha_inicio_asignacion: fechaInicioAsignacion,
                  ciclo_fecha_inicio: sesion?.metadata?.ciclo_fecha_inicio || fechaInicioAsignacion,
              modelo_limite: reglasPlan.modeloLimite,
              ciclo_cobro: reglasPlan.cicloCobro,
              momento_cobro: reglasPlan.momentoCobro,
            },
          };
        }

        const solicitudPagadaAntesDeBloqueo = solicitudPagadaPorSesion(solicitudes, calculada);
        const pagadaAntesDeBloqueo = Boolean(
          solicitudPagadaAntesDeBloqueo ||
          estadoCobroPagado(calculada.renovacion_estado) ||
          calculada.metadata?.cobro_pagado ||
          calculada.metadata?.pago_aplicado
        );

        if (
          sesionAnteriorNoContinuada &&
          !pagadaAntesDeBloqueo &&
          !esSesionReprogramadaOReposicion(calculada) &&
          !esEvaluacionInicialSesion(calculada) &&
          !calculada.es_renovacion &&
          !calculada.plan_no_renovado &&
          !calculada.metadata?.desbloqueada_sin_pago
        ) {
          calculada = {
            ...calculada,
            estado_codigo: "sesion_anterior_no_continuada",
            estado_nombre: "Sesión anterior no continuada",
            estado_color: "#94a3b8",
            consume_sesion: false,
            prorrogable: false,
            requiere_reposicion: false,
            cobra_sesion: false,
            cuenta_asistencia: false,
            genera_reposicion: false,
            cobro_requerido: false,
            renovacion_estado: null,
            metadata: {
              ...(calculada.metadata || {}),
              bloqueada_por_sesion_anterior_no_continuada: true,
              bloqueada_por_cobro_anterior: false,
              cobro_solicitado_sin_pago: false,
              cobro_pagado: false,
              pago_aplicado: false,
              solicitud_id: null,
              motivo_bloqueo: "Hay una sesión anterior pendiente de operar o reprogramar.",
            },
          };
        } else if (
          cobroAnteriorPendiente &&
          !esEvaluacionInicialSesion(calculada) &&
          !calculada.es_renovacion &&
          !calculada.plan_no_renovado &&
          !calculada.metadata?.desbloqueada_sin_pago
        ) {
          calculada = {
            ...calculada,
            estado_codigo: "cobro_anterior_pendiente",
            estado_nombre: "Cobro anterior pendiente",
            estado_color: "#94a3b8",
            consume_sesion: false,
            prorrogable: false,
            requiere_reposicion: false,
            cobra_sesion: false,
            cuenta_asistencia: false,
            genera_reposicion: false,
            cobro_requerido: false,
            metadata: {
              ...(calculada.metadata || {}),
              bloqueada_por_cobro_anterior: true,
              motivo_bloqueo: "La sesión anterior tiene cobro pendiente.",
            },
          };
        }

        if (requiereEvaluacionPendiente && !esEvaluacionInicialSesion(calculada)) {
          calculada = {
            ...calculada,
            estado_codigo: "evaluacion_pendiente",
            estado_nombre: "Evaluación inicial pendiente",
            estado_color: "#94a3b8",
            consume_sesion: false,
            prorrogable: false,
            requiere_reposicion: false,
            cobra_sesion: false,
            cuenta_asistencia: false,
            genera_reposicion: false,
            cobro_requerido: false,
            es_renovacion: false,
            plan_no_renovado: false,
            metadata: {
              ...(calculada.metadata || {}),
              bloqueada_por_evaluacion_pendiente: true,
              motivo_bloqueo: "Debe completar evaluación inicial antes de trabajar esta sesión.",
              puede_convertirse_en_evaluacion: true,
              evaluacion_inicial_pagada: Boolean(solicitudEvaluacionPagada(solicitudes, sesion.paciente_terapia_id, null)),
              fecha_pago_evaluacion: fechaPagoSolicitudCobro(solicitudEvaluacionPagada(solicitudes, sesion.paciente_terapia_id, null)),
              fecha_inicio_asignacion: fechaInicioAsignacion,
                  ciclo_fecha_inicio: sesion?.metadata?.ciclo_fecha_inicio || fechaInicioAsignacion,
            },
          };
        }

        if (calculada.metadata?.advertencia_cobro_anterior && !cobroAnteriorPendiente) {
          calculada = {
            ...calculada,
            metadata: {
              ...(calculada.metadata || {}),
              advertencia_cobro_anterior: false,
              cobro_anterior_pagado: true,
            },
          };
        }

        const bloqueadaArtificialmente = Boolean(
          calculada.metadata?.bloqueada_por_cobro_anterior ||
          calculada.metadata?.bloqueada_por_sesion_anterior_no_continuada ||
          ["cobro_anterior_pendiente", "sesion_anterior_no_continuada"].includes(String(calculada.estado_codigo || "").toLowerCase())
        );

        const solicitudPagadaSesion = solicitudPagadaPorSesion(solicitudes, calculada);

        // Solo marcar como "Cobrada" sesiones reales, no las filas bloqueadas artificialmente
        // por una sesión anterior. Esto evita que una futura bloqueada se pinte como pagada.
        if (solicitudPagadaSesion && !bloqueadaArtificialmente) {
          calculada = {
            ...calculada,
            cobro_requerido: false,
            renovacion_estado: "cobrado",
            metadata: {
              ...(calculada.metadata || {}),
              cobro_pagado: true,
              pago_aplicado: true,
              solicitud_cobro_pagada_id: solicitudPagadaSesion.id,
              fecha_pago_cobro: fechaPagoSolicitudCobro(solicitudPagadaSesion),
              cobro_solicitado_sin_pago: false,
              advertencia_cobro_anterior: false,
              cobro_anterior_pagado: true,
              bloqueada_por_cobro_anterior: false,
              bloqueada_por_sesion_anterior_no_continuada: false,
            },
          };
        }

        calculadas.push(calculada);

        const estaPagadaCalculada = Boolean(
          estadoCobroPagado(calculada.renovacion_estado) ||
          calculada.metadata?.cobro_pagado ||
          calculada.metadata?.pago_aplicado ||
          solicitudPagadaPorSesion(solicitudes, calculada)
        );

        const estaBloqueadaPorCobroAnterior = !estaPagadaCalculada && Boolean(calculada.metadata?.bloqueada_por_cobro_anterior);
        const estaBloqueadaPorNoContinuada = !estaPagadaCalculada && Boolean(calculada.metadata?.bloqueada_por_sesion_anterior_no_continuada);
        const estaBloqueadaPorEvaluacion = Boolean(calculada.metadata?.bloqueada_por_evaluacion_pendiente);
        const estaPendienteDeContinuar = !estaPagadaCalculada && sesionNormalPendienteDeContinuar(calculada);

        // Para planes por dias (mensual/semanal/quincenal), una ausencia justificada
        // no bloquea la siguiente sesion - el plan sigue corriendo normalmente.
        const codigoCalculada = String(calculada?.estado_codigo || "").toLowerCase();
        // Cubrir planes por dias Y planes con cicloCobro mensual/quincenal/semanal
        const cicloCobroSesion = String(calculada?.metadata?.ciclo_cobro || reglasPlan?.cicloCobro || "").toLowerCase();
        const esPlanPeriodico = esPlanPorDias || ["mensual","quincenal","semanal","renovacion"].includes(cicloCobroSesion);
        // En planes periodicos, una ausencia NUNCA bloquea la siguiente sesion,
        // aunque el estado tenga prorrogable=true en el catalogo.
        // La prorroga es opcional (el terapeuta puede reprogramar), no obligatoria.
        const esAusenciaEnPlanDias = esPlanPeriodico &&
          ["ausente_justificada", "ausente_sin_justificar", "ausente"].includes(codigoCalculada);

        if (!esAusenciaEnPlanDias && (estaBloqueadaPorCobroAnterior || estaBloqueadaPorNoContinuada || estaPendienteDeContinuar)) {
          // Si una sesión previa no se ha operado/resuelto, las futuras no deben quedar libres.
          cobroAnteriorPendiente = false;
          sesionAnteriorNoContinuada = true;
        } else if (!esEvaluacionInicialSesion(calculada) && !estaBloqueadaPorEvaluacion) {
          cobroAnteriorPendiente = Boolean(solicitudActivaNoPagada(solicitudes, calculada));
          sesionAnteriorNoContinuada = false;
        }
      }
    }

    return calculadas;
  }, [sesionesHistoricas, maps.planes, maps.precios, maps.asignaciones, maps.terapias, estados, prorrogasSuspensiones, solicitudes, tiposPlan]);

  // IMPORTANTE:
  // No generamos solicitudes de cobro automáticamente al renderizar Agenda.
  // Las solicitudes se generan únicamente al cambiar una sesión a un estado cuya configuración tenga "Se cobra = Sí",
  // o al presionar manualmente el botón de cobrar/renovar.


  const reposicionesVirtuales = useMemo(() => {
    const existentes = new Set(
      sesionesCalculadas.map((s) => `${s.paciente_terapia_id}|${s.fecha}`)
    );

    const virtuales = [];

    for (const prorroga of prorrogasSuspensiones || []) {
      if (!prorroga?.prorrogable) continue;
      if (!prorroga.fecha_reposicion_desde || !prorroga.fecha_reposicion_hasta) continue;

      const fechas = eachDateISO(prorroga.fecha_reposicion_desde, prorroga.fecha_reposicion_hasta)
        .filter((iso) => iso >= desde && iso <= hasta);

      if (!fechas.length) continue;

      let asignacionesObjetivo = [];

      if (prorroga.aplicar_a === "terapia_asignada" && prorroga.paciente_terapia_id) {
        const asignacion = maps.asignaciones[prorroga.paciente_terapia_id];
        if (asignacion) asignacionesObjetivo = [asignacion];
      } else if (prorroga.aplicar_a === "paciente" && prorroga.paciente_id) {
        asignacionesObjetivo = asignaciones.filter((a) => a.paciente_id === prorroga.paciente_id);
      } else {
        continue;
      }

      for (const asignacion of asignacionesObjetivo) {
        const precio = maps.precios[asignacion.terapia_plan_precio_id];
        const terapiaId = asignacion.terapia_id || precio?.terapia_id || prorroga.terapia_id || null;
        const planId = asignacion.plan_base_id || precio?.plan_base_id || null;
        const plan = maps.planes[planId];
        const terapeutaId = resolverTerapeutaId(asignacion, terapiaId, terapeutaTerapias, terapeutas);

        for (const fecha of fechas) {
          const key = `${asignacion.id}|${fecha}`;
          const indiceReposicion = fechas.indexOf(fecha);
          const fechaOrigen = addDays(parseISODate(prorroga.fecha_desde), indiceReposicion).toISOString().slice(0, 10);
          const sesionOrigen = sesionesCalculadas.find((s) =>
            s.paciente_terapia_id === asignacion.id &&
            s.fecha === fechaOrigen &&
            !s.es_virtual
          );

          const metaProrroga = getMeta(prorroga);
          const planOrigen = metaProrroga.plan_origen || metaProrroga.plan_numero_origen || sesionOrigen?.plan_numero || asignacion.plan_numero_actual || 1;
          const numeroSesionOrigen = metaProrroga.sesion_origen || metaProrroga.numero_sesion_origen || sesionOrigen?.numero_sesion || null;
          const totalOrigen = metaProrroga.total_sesiones_origen || sesionOrigen?.total_sesiones || totalSesiones(plan, asignacion);

          // Aunque ya exista una sesión borrador ese día, la reposición debe verse.
          // Al agregarse después, sobreescribe visualmente la casilla del día.
          virtuales.push({
            id: `reposicion-${prorroga.id}-${asignacion.id}-${fecha}`,
            empresa_id: empresaId,
            paciente_id: asignacion.paciente_id,
            terapeuta_id: terapeutaId,
            terapia_id: terapiaId,
            plan_base_id: planId,
            terapia_plan_precio_id: asignacion.terapia_plan_precio_id || null,
            paciente_terapia_id: asignacion.id,
            fecha,
            hora: asignacion.hora_preferida || null,
            estado_codigo: "reposicion_programada",
            estado_nombre: "Reposición programada",
            estado_color: "#0ea5e9",
            // Heredar plan_numero y numero_sesion de la sesion original suspendida
            plan_numero: Number(planOrigen || asignacion.plan_numero_actual || 1),
            numero_sesion: numeroSesionOrigen || null,
            total_sesiones: totalOrigen || totalSesiones(plan, asignacion),
            consume_sesion: false,
            prorrogable: false,
            requiere_reposicion: false,
            es_generada: false,
            es_virtual: true,
            metadata: {
              reposicion_programada: true,
              prorroga_suspension_id: prorroga.id,
              prorroga_motivo: prorroga.motivo,
              prorroga_desde: prorroga.fecha_desde,
              prorroga_hasta: prorroga.fecha_hasta,
              reposicion_desde: prorroga.fecha_reposicion_desde,
              reposicion_hasta: prorroga.fecha_reposicion_hasta,
              fecha_original: fechaOrigen,
              plan_origen: planOrigen,
              // Heredar ciclo_cobro de la asignacion para que tipoAgendaDesdeSesion lo clasifique correctamente
              ciclo_cobro: sesionOrigen?.metadata?.ciclo_cobro || null,
              modelo_limite: sesionOrigen?.metadata?.modelo_limite || null,
              plan_numero_origen: planOrigen,
              sesion_origen: numeroSesionOrigen,
              numero_sesion_origen: numeroSesionOrigen,
              total_sesiones_origen: totalOrigen,
              fecha_inicio_asignacion: asignacion.fecha_inicio || null,
            },
          });
        }
      }
    }

    return virtuales;
  }, [
    prorrogasSuspensiones,
    sesionesCalculadas,
    desde,
    hasta,
    maps.asignaciones,
    maps.precios,
    maps.planes,
    asignaciones,
    terapeutaTerapias,
    terapeutas,
    empresaId,
  ]);

  const filas = useMemo(() => {
    // Para cada asignacion con evaluacion inicial, calcular la fecha minima de sesiones de plan.
    // Si la evaluacion fue realizada en una fecha posterior a la original,
    // no mostrar sesiones de plan anteriores a esa fecha.
    const fechaMinPlanPorAsignacion = {};
    for (const s of sesionesHistoricas) {
      if (!esEvaluacionInicialSesion(s)) continue;
      const codigoEval = String(s.estado_codigo || "").toLowerCase();
      const esRealizada = ["realizada","asistio"].includes(codigoEval);
      const esReprogramada = codigoEval === "evaluacion_reprogramada";
      if ((esRealizada || esReprogramada) && s.paciente_terapia_id && s.fecha) {
        const actual = fechaMinPlanPorAsignacion[s.paciente_terapia_id];
        if (!actual || s.fecha > actual) {
          fechaMinPlanPorAsignacion[s.paciente_terapia_id] = s.fecha;
        }
      }
    }

    const visibles = sesionesCalculadas
      .filter((s) => {
        if (s.fecha < desde || s.fecha > hasta) return false;
        // Ocultar sesiones de plan anteriores a la fecha de evaluacion realizada
        if (!esEvaluacionInicialSesion(s) && s.paciente_terapia_id) {
          const fechaMin = fechaMinPlanPorAsignacion[s.paciente_terapia_id];
          if (fechaMin && s.fecha < fechaMin) return false;
        }
        return true;
      })
      .concat(reposicionesVirtuales);

    return visibles.map((s) => {
      const asignacion = maps.asignaciones[s.paciente_terapia_id];
      const precio = maps.precios[s.terapia_plan_precio_id];
      const terapiaId = s.terapia_id || asignacion?.terapia_id || precio?.terapia_id;
      const terapeutasLista = terapeutasAsignados(
        asignacion,
        terapiaId,
        pacienteTerapiaTerapeutas,
        terapeutaTerapias,
        terapeutas
      );
      const terapeutaId = s.terapeuta_id || terapeutasLista[0]?.id || resolverTerapeutaId(asignacion, terapiaId, terapeutaTerapias, terapeutas);
      const terapia = maps.terapias[s.terapia_id || terapiaId];
      const duracion = Number(s.duracion_minutos || terapia?.duracion_minutos || s.metadata?.duracion_minutos || 60) || 60;
      const horaFin = s.hora_fin || s.metadata?.hora_fin || (s.hora ? sumarMinutosHora(s.hora, duracion) : null);

      return {
        ...s,
        terapeuta_id: terapeutaId || s.terapeuta_id,
        terapeutas_asignados: terapeutasLista,
        terapeutas_nombres: terapeutasLista.map((t) => t.nombre).filter(Boolean),
        duracion_minutos: duracion,
        hora_fin: horaFin,
        paciente: maps.pacientes[s.paciente_id],
        terapeuta: maps.terapeutas[terapeutaId] || maps.terapeutas[s.terapeuta_id],
        terapia,
        plan: maps.planes[s.plan_base_id],
        asignacion,
        solicitud: solicitudes.find((sol) => sol.id === s.metadata?.solicitud_id || sol.paciente_terapia_id === s.paciente_terapia_id),
      };
    });
  }, [sesionesCalculadas, reposicionesVirtuales, desde, hasta, maps, solicitudes, terapeutaTerapias, terapeutas]);

  const grupos = useMemo(() => {
    const map = new Map();
    for (const s of filas) {
      const key = [s.terapeuta_id || "sin", s.terapia_id || "sin", s.paciente_id || "sin", s.paciente_terapia_id || s.id].join("|");
      const actual = map.get(key) || { key, terapeuta: s.terapeuta, terapeutasAsignados: s.terapeutas_asignados || [], terapia: s.terapia, paciente: s.paciente, plan: s.plan, dias: {} };
      const dia = diasSemana.find((d) => d.iso === s.fecha);
      if (dia) {
        const existente = actual.dias[dia.key];
        if (!existente || s.metadata?.reposicion_programada || s.es_virtual) {
          actual.dias[dia.key] = s;
        }
      }
      map.set(key, actual);
    }
    return Array.from(map.values()).sort((a, b) => (a.terapeuta?.nombre || "").localeCompare(b.terapeuta?.nombre || "") || (a.paciente?.nombre || "").localeCompare(b.paciente?.nombre || ""));
  }, [filas, diasSemana]);

  useEffect(() => {
    const sesionId =
      contextoNavegacion?.id ||
      contextoNavegacion?.raw?.sesion_id ||
      contextoNavegacion?.raw?.sesionId ||
      null;

    const action = String(contextoNavegacion?.action || contextoNavegacion?.raw?.action || "").toLowerCase();
    const debeAbrir = ["abrir_sesion", "sesion", "detalle_sesion", "view"].includes(action);

    if (!sesionId || !debeAbrir) return;

    const marca = `${contextoNavegacion?.ts || ""}-${sesionId}`;
    if (navegacionAgendaRef.current === marca) return;

    const abrirSesionDesdeContexto = async () => {
      let sesion =
        filas.find((s) => s.id === sesionId) ||
        sesionesCalculadas.find((s) => s.id === sesionId) ||
        sesionesHistoricas.find((s) => s.id === sesionId) ||
        sesiones.find((s) => s.id === sesionId);

      if (!sesion) {
        const { data, error } = await supabase
          .schema("erp_montekido")
          .from("sesiones")
          .select("*")
          .eq("empresa_id", empresaId)
          .eq("id", sesionId)
          .maybeSingle();

        if (error) {
          console.error(error);
          setMensaje(error.message || "No se pudo abrir la sesión seleccionada desde Cobros.");
          return;
        }

        sesion = data;
      }

      if (!sesion) {
        setMensaje("No encontré la sesión seleccionada desde Cobros.");
        return;
      }

      if (sesion.fecha && (sesion.fecha < desde || sesion.fecha > hasta)) {
        setSemanaInicio(startOfWeek(new Date(`${sesion.fecha}T12:00:00`)));
      }

      // Evita que al cerrar el modal la agenda quede vacía mientras se termina de regenerar/cargar la semana.
      setSesionesHistoricas((prev) => {
        const existe = prev.some((s) => s.id === sesion.id);
        return existe ? prev.map((s) => (s.id === sesion.id ? { ...s, ...sesion } : s)) : [...prev, sesion];
      });

      setSesiones((prev) => {
        const existe = prev.some((s) => s.id === sesion.id);
        return existe ? prev.map((s) => (s.id === sesion.id ? { ...s, ...sesion } : s)) : [...prev, sesion];
      });

      navegacionAgendaRef.current = marca;
      setSesionActiva(sesion);
    };

    abrirSesionDesdeContexto();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextoNavegacion?.ts, contextoNavegacion?.id, filas, sesionesCalculadas, sesionesHistoricas, sesiones, empresaId, desde, hasta]);


  const navegar = (modulo, id, action = "view") => {
    if (!id) return;
    if (onNavigate) return onNavigate(modulo, id, action);
    window.dispatchEvent(new CustomEvent("montekido:navigate", { detail: { modulo, id, action } }));
  };

  const moverSemana = (delta) => setSemanaInicio((prev) => addDays(prev, delta * 7));

  const cambiarEstado = async (sesion, estado, opciones = {}) => {
    const reglaValidacion = estadoRegla(estado);
    const comentarioFinal = opciones.comentario || comentarioEstado;
    if (reglaValidacion.requiereComentario && !comentarioFinal.trim()) {
      setMensaje("Este estado requiere comentario/autorización en configuración.");
      return;
    }

    // Solo las reposiciones VIRTUALES generadas desde Prórrogas/Suspensiones se editan allá.
    // Las reposiciones reales creadas por Agenda (es_reprogramacion / sesion_origen_id)
    // sí deben poder cambiar estado desde Agenda.
    if (sesion.es_virtual) {
      setMensaje("Esta reposición viene de Prórrogas / suspensiones. Editala desde esa vista.");
      return;
    }

    if (sesion.bloqueada_por_prorroga || sesion.metadata?.bloqueada_por_prorroga) {
      setMensaje("Esta sesión está cubierta por una Prórroga/Suspensión activa. Editala desde Configuración → Prórrogas / suspensiones.");
      return;
    }

    const reglaActual = reglaSesionDesdeEstados(sesion, estados);
    // evaluacion_pagada nunca bloquea cambios de estado - es un estado calculado intermedio
    const esEvaluacionPagadaEstado = String(sesion?.estado_codigo||"").toLowerCase() === "evaluacion_pagada";
    if (reglaActual.bloquea && !esEvaluacionPagadaEstado && opciones.autorizacionOwner !== true) {
      setMensaje("Este estado está bloqueado. Solo owner/super owner puede autorizar un cambio posterior.");
      return;
    }

    if (sesion.es_renovacion || sesion.plan_no_renovado) {
      setMensaje("Esta casilla es de renovación. Podés solicitar cobro o habilitar el siguiente plan, pero no bloquea la atención.");
      return;
    }

    const regla = estadoRegla(estado);
    const codigo = codigoEstado(estado);
    const estadoColorFinal = colorEstadoCatalogo(estado, sesion.estado_color || "#3b82f6");
    const estadoCambiadoAt = new Date().toISOString();
    const asignacion = maps.asignaciones[sesion.paciente_terapia_id];
    const precioEstado = maps.precios[sesion.terapia_plan_precio_id || asignacion?.terapia_plan_precio_id];
    const plan = maps.planes[sesion.plan_base_id || asignacion?.plan_base_id || precioEstado?.plan_base_id];
    const reglasEstadoPlan = reglasTipoPlanDesdeSesion(tiposPlan, asignacion, precioEstado, plan, sesion);
    const permiteProrroga = reglasEstadoPlan.permiteProrroga;

    if (
      regla.prorroga &&
      !permiteProrroga &&
      !reglasEstadoPlan.requiereOwnerProrroga &&
      opciones.autorizacionEspecial !== true
    ) {
      setMensaje("Revisá la configuración del tipo de plan: este estado permite prórroga, pero el tipo de plan no tiene activada prórroga/reposición ni autorización de owner.");
      return;
    }

    const prorrogaReal = regla.prorroga && (permiteProrroga || opciones.autorizacionEspecial === true);
    const requiereAutorizacion = regla.prorroga && !permiteProrroga && reglasEstadoPlan.requiereOwnerProrroga && opciones.autorizacionEspecial !== true;

    const yaConsumida = Boolean(sesion.consume_sesion);
    const yaProrrogada = Boolean(sesion.prorrogable);
    const esEvaluacionInicial = esEvaluacionInicialSesion(sesion);

    if (
      esEvaluacionInicial &&
      evaluacionPagadaSesion(solicitudes, sesion) &&
      sesion.fecha &&
      sesion.fecha < hoyISO() &&
      codigo === "realizada"
    ) {
      setMensaje("Esta evaluación fue pagada después de su fecha original. Reprogramala en una casilla de hoy o una fecha futura; no se puede marcar como realizada en una semana anterior.");
      return;
    }

    const consumeFinal = esEvaluacionInicial ? false : regla.consume;
    const prorrogaFinal = esEvaluacionInicial ? false : prorrogaReal;

    const deltaConsume = consumeFinal && !yaConsumida ? 1 : !consumeFinal && yaConsumida ? -1 : 0;
    const deltaProrroga = prorrogaFinal && !yaProrrogada ? 1 : !prorrogaFinal && yaProrrogada ? -1 : 0;

    const { error: sesionError } = await supabase
      .schema("erp_montekido")
      .from("sesiones")
      .update({
        estado_codigo: codigo,
        estado_nombre: estado.nombre,
        estado_color: estadoColorFinal,
        consume_sesion: consumeFinal,
        prorrogable: prorrogaFinal,
        requiere_reposicion: prorrogaFinal,
        prorroga_autorizada: opciones.autorizacionEspecial === true,
        observaciones: comentarioFinal || sesion.observaciones || null,
        metadata: {
          ...(sesion.metadata || {}),
          estado_regla_origen: "erp_montekido.catalogos.metadata",
          cobra: regla.cobra,
          consume_sesion: consumeFinal,
          cuenta_asistencia: regla.asistencia,
          bloquear_cambios: regla.bloquea,
          bloquea_agenda: regla.bloquea,
          prorroga_solicitada: esEvaluacionInicial ? false : regla.prorroga,
          prorroga_aplicada: prorrogaFinal,
          requiere_autorizacion_owner: requiereAutorizacion,
          prorroga_autorizada_owner: opciones.autorizacionEspecial === true,
          tipo_prorroga: opciones.autorizacionEspecial ? "especial_owner" : "normal",
          requiere_comentario: regla.requiereComentario,
          estado_cambiado_at: estadoCambiadoAt,
          // Guardar fecha de reprogramacion para mostrarla en sesiones originales
          ...(opciones.fechaReprogramacion ? { fecha_reprogramacion: opciones.fechaReprogramacion } : {}),
        },
        updated_at: estadoCambiadoAt,
      })
      .eq("id", sesion.id)
      .eq("empresa_id", empresaId);

    if (sesionError) {
      console.error(sesionError);
      setMensaje(sesionError.message || "No se pudo actualizar la sesión.");
      return;
    }

    await supabase.schema("erp_montekido").from("sesion_eventos").insert({
      empresa_id: empresaId,
      sesion_id: sesion.id,
      paciente_terapia_id: sesion.paciente_terapia_id,
      estado_anterior: sesion.estado_codigo,
      estado_nuevo: codigo,
      consume_sesion: consumeFinal,
      prorrogable: prorrogaFinal,
      comentario: comentarioFinal || null,
    });

    const precio = precioEstado || maps.precios[sesion.terapia_plan_precio_id || asignacion?.terapia_plan_precio_id];
    const reglasPlanActual = reglasTipoPlanDesdeSesion(tiposPlan, asignacion, precio, plan, sesion);
    const esBorrador = String(codigo || "").toLowerCase() === "borrador";

    // Solo se crea cobro cuando el usuario CAMBIA el estado a uno que tiene "Se cobra = Sí".
    // Borrador nunca cobra. La evaluación inicial solo se cobra una vez por paciente_terapia.
    if (regla.cobra && !esBorrador) {
      const tipoCobroEstado = esEvaluacionInicial
        ? "evaluacion_inicial"
        : tipoCobroPorConfig(reglasPlanActual, sesion);

      // Para planes (por sesiones, mensual, quincenal, semanal), el cobro se genera SOLO
      // en la casilla de renovacion, no al marcar cada sesion como realizada.
      const tiposRenovacion = ["renovacion_plan", "renovacion_mensual", "renovacion_quincenal", "renovacion_semanal"];
      const esCobroDeRenovacion = tiposRenovacion.includes(tipoCobroEstado);
      const esUltimaSesionDelPlan = sesion.es_renovacion || sesion.plan_no_renovado ||
        String(sesion.estado_codigo || "").toLowerCase().includes("renovar");

      if (!esCobroDeRenovacion || esUltimaSesionDelPlan) {
        // El estado manda: si el catalogo del estado dice "cobra",
        // se genera requerimiento de cobro automaticamente.
        await crearSolicitudCobroAuto(
          { ...sesion, estado_codigo: codigo, estado_nombre: estado.nombre },
          tipoCobroEstado
        );
      }
    }

    if (prorrogaReal && opciones.usarTablaProrrogas === true) {
      const fechaReposicionDesde = opciones.fechaReprogramacion || opciones.fechaDesdeReprogramacion || null;
      const fechaReposicionHasta = opciones.fechaReprogramacion || opciones.fechaHastaReprogramacion || null;

      const { error: prorrogaError } = await supabase
        .schema("erp_montekido")
        .from("prorrogas_suspensiones")
        .insert({
          empresa_id: empresaId,
          paciente_id: sesion.paciente_id,
          paciente_terapia_id: sesion.paciente_terapia_id,
          terapia_id: sesion.terapia_id || null,
          terapeuta_id: sesion.terapeuta_id || null,
          fecha_desde: sesion.fecha,
          fecha_hasta: sesion.fecha,
          fecha_reposicion_desde: fechaReposicionDesde,
          fecha_reposicion_hasta: fechaReposicionHasta,
          reposicion_modo: fechaReposicionDesde && fechaReposicionHasta ? "intervalo" : "sin_reposicion",
          tipo: "prorroga",
          estado: "activa",
          aplicar_a: "terapia_asignada",
          motivo: comentarioFinal || "Prórroga / reposición autorizada",
          comentario: comentarioFinal || null,
          cobra: false,
          consume_sesion: false,
          prorrogable: true,
          requiere_autorizacion: true,
          dias_extension_cobro: 1,
          extiende_ciclo_mensual: true,
          metadata: {
            origen: "agenda_mensual",
            sesion_id: sesion.id,
            fecha_original: sesion.fecha,
            modo_prorroga: opciones.modoProrroga || "dia",
            plan_origen: sesion.plan_numero,
            plan_numero_origen: sesion.plan_numero,
            sesion_origen: sesion.numero_sesion,
            numero_sesion_origen: sesion.numero_sesion,
            total_sesiones_origen: sesion.total_sesiones,
          },
        });

      if (prorrogaError) {
        console.error(prorrogaError);
        setMensaje(prorrogaError.message || "No se pudo crear la prórroga mensual.");
        return;
      }
    } else if (prorrogaReal && (opciones.fechaReprogramacion || (opciones.fechaDesdeReprogramacion && opciones.fechaHastaReprogramacion))) {
      const borrador = estadoDefault(estados);
      const fechasReposicion = opciones.fechaReprogramacion
        ? [opciones.fechaReprogramacion]
        : eachDateISO(opciones.fechaDesdeReprogramacion, opciones.fechaHastaReprogramacion);

      const sesionesReposicion = fechasReposicion.map((fechaReposicion, index) => ({
        empresa_id: empresaId,
        paciente_id: sesion.paciente_id,
        terapeuta_id: sesion.terapeuta_id || null,
        terapia_id: sesion.terapia_id || null,
        plan_base_id: sesion.plan_base_id || null,
        terapia_plan_precio_id: sesion.terapia_plan_precio_id || null,
        paciente_terapia_id: sesion.paciente_terapia_id,
        fecha: fechaReposicion,
        hora: opciones.horaReprogramacion || sesion.hora || null,
        estado_codigo: codigoEstado(borrador) || "borrador",
        estado_nombre: borrador.nombre || "Borrador",
        estado_color: borrador.color || "#3b82f6",
        plan_numero: sesion.plan_numero || 1,
        numero_sesion: sesion.numero_sesion ? Number(sesion.numero_sesion) + index : null,
        total_sesiones: sesion.total_sesiones || null,
        consume_sesion: false,
        prorrogable: false,
        requiere_reposicion: false,
        es_generada: false,
        plan_no_renovado: false,
        es_reprogramacion: true,
        sesion_origen_id: sesion.id,
        observaciones: opciones.comentario || "Sesión reprogramada desde agenda.",
        metadata: {
          ...(sesion.metadata || {}),
          reprogramada_desde: sesion.id,
          reposicion_programada: true,
          fecha_original: sesion.fecha,
          motivo_reprogramacion: comentarioFinal || null,
          tipo_reprogramacion: opciones.modoProrroga === "intervalo" ? "intervalo_autorizado" : "manual_fecha_libre",
          intervalo_desde: opciones.fechaDesdeReprogramacion || null,
          intervalo_hasta: opciones.fechaHastaReprogramacion || null,
        },
      }));

      const { error: reprogramarError } = await supabase
        .schema("erp_montekido")
        .from("sesiones")
        .insert(sesionesReposicion);

      if (reprogramarError) {
        console.error(reprogramarError);
        setMensaje(reprogramarError.message || "No se pudo crear la reposición. Revisá si alguna fecha ya tiene sesión para este paciente/terapia.");
      } else {
        await supabase.schema("erp_montekido").from("sesion_eventos").insert({
          empresa_id: empresaId,
          sesion_id: sesion.id,
          paciente_terapia_id: sesion.paciente_terapia_id,
          estado_anterior: codigo,
          estado_nuevo: opciones.modoProrroga === "intervalo" ? "reprogramada_intervalo" : "reprogramada",
          consume_sesion: false,
          prorrogable: true,
          comentario: opciones.modoProrroga === "intervalo"
            ? `Reprogramado intervalo ${opciones.fechaDesdeReprogramacion} a ${opciones.fechaHastaReprogramacion}`
            : `Reprogramada para ${opciones.fechaReprogramacion}`,
        });
      }
    }

    if (esEvaluacionInicial && codigo === "realizada" && asignacion) {
      await supabase.schema("erp_montekido").from("paciente_terapias").update({
        evaluacion_inicial_completada: true,
      }).eq("id", asignacion.id).eq("empresa_id", empresaId);

      // Cancelar sesiones de plan anteriores a la fecha real de la evaluacion.
      // Usamos UPDATE en vez de DELETE para no depender de politicas RLS de borrado.
      if (sesion.fecha) {
        const { data: sesionesAnteriores } = await supabase
          .schema("erp_montekido").from("sesiones")
          .select("id")
          .eq("paciente_terapia_id", sesion.paciente_terapia_id)
          .eq("empresa_id", empresaId)
          .neq("id", sesion.id)
          .lt("fecha", sesion.fecha);
        const idsAnteriores = (sesionesAnteriores || []).map((s) => s.id);
        if (idsAnteriores.length) {
          await supabase.schema("erp_montekido").from("sesiones")
            .delete()
            .in("id", idsAnteriores)
            .eq("empresa_id", empresaId);
        }
      }
    }

    const cicloId = sesion.metadata?.ciclo_id;

    if (cicloId) {
      const ciclo = planesPaciente.find((c) => c.id === cicloId);
      const cicloTotal = Number(ciclo?.sesiones_totales || 0);
      // Capear consumidas al total del ciclo. Sin esto, sesiones de planes anteriores
      // (que comparten ciclo_id por cómo asegurarSemana crea renovaciones) siguen
      // acumulando sobre el ciclo activo → disponibles cae a 0 → renovación inmediata
      // en cada nueva sesión aunque el plan todavía tenga sesiones disponibles.
      const consumidasActuales = Number(ciclo?.sesiones_consumidas || 0);
      const nuevasConsumidas = cicloTotal > 0
        ? Math.min(cicloTotal, Math.max(0, consumidasActuales + deltaConsume))
        : Math.max(0, consumidasActuales + deltaConsume);
      const nuevasProrrogas = Math.max(0, Number(ciclo?.sesiones_prorrogadas || 0) + deltaProrroga);

      await supabase.schema("erp_montekido").from("paciente_terapia_planes").update({
        sesiones_consumidas: nuevasConsumidas,
        sesiones_prorrogadas: nuevasProrrogas,
        estado: nuevasProrrogas > 0 ? "prorrogado" : "activo",
      }).eq("id", cicloId).eq("empresa_id", empresaId);

      if (asignacion) {
        await supabase.schema("erp_montekido").from("paciente_terapias").update({
          sesiones_consumidas: Math.max(0, Number(asignacion.sesiones_consumidas || 0) + deltaConsume),
          sesiones_prorrogadas_pendientes: Math.max(0, Number(asignacion.sesiones_prorrogadas_pendientes || 0) + deltaProrroga),
        }).eq("id", asignacion.id).eq("empresa_id", empresaId);
      }
    }

    setSesionActiva(null);
    setComentarioEstado("");
    await iniciar();
  };

  const solicitarCobroYDesbloquearSesion = async (sesion) => {
    if (!sesion?.id || !empresaId) return;

    await crearSolicitudCobroAuto(
      { ...sesion, metadata: { ...(sesion.metadata || {}), desbloqueada_sin_pago: true } },
      "sesion_individual"
    );

    const { error } = await supabase
      .schema("erp_montekido")
      .from("sesiones")
      .update({
        estado_codigo: "borrador",
        estado_nombre: "Borrador",
        estado_color: "#3b82f6",
        cobro_requerido: true,
        renovacion_estado: "enviado",
        metadata: {
          ...(sesion.metadata || {}),
          desbloqueada_sin_pago: true,
          bloqueada_por_cobro_anterior: false,
          cobro_solicitado_sin_pago: true,
          aviso: "Sesión desbloqueada con cobro solicitado, pero pago pendiente.",
        },
        updated_at: new Date().toISOString(),
      })
      .eq("id", sesion.id)
      .eq("empresa_id", empresaId);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo desbloquear la sesión.");
      return;
    }

    setSesionActiva(null);
    await iniciar();
  };

  const continuarSesionConCobroAnterior = async (sesion) => {
    if (!sesion?.id || !empresaId) return;

    const ok = confirm("La sesión anterior está pendiente de pago. ¿Aún querés continuar y cambiar estados en esta sesión?");
    if (!ok) return;

    const metadata = {
      ...(sesion.metadata || {}),
      desbloqueada_sin_pago: true,
      bloqueada_por_cobro_anterior: false,
      advertencia_cobro_anterior: true,
      aviso: "Sesión habilitada con advertencia: la sesión anterior sigue pendiente de pago.",
    };

    const { error } = await supabase
      .schema("erp_montekido")
      .from("sesiones")
      .update({
        metadata,
        updated_at: new Date().toISOString(),
      })
      .eq("id", sesion.id)
      .eq("empresa_id", empresaId);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo continuar con la sesión.");
      return;
    }

    setSesionActiva({ ...sesion, metadata });
    await iniciar();
  };

  const convertirSesionAEvaluacionInicial = async (sesion) => {
    if (!sesion?.id || !empresaId) return;

    const { error } = await supabase
      .schema("erp_montekido")
      .from("sesiones")
      .update({
        estado_codigo: "cobro_evaluacion",
        estado_nombre: "Cobro evaluación",
        estado_color: "#f97316",
        cobro_requerido: true,
        renovacion_estado: "pendiente",
        numero_sesion: null,
        consume_sesion: false,
        prorrogable: false,
        requiere_reposicion: false,
        cobra_sesion: false,
        cuenta_asistencia: false,
        genera_reposicion: false,
        plan_no_renovado: false,
        es_renovacion: false,
        es_evaluacion_inicial: true,
        metadata: {
          ...(sesion.metadata || {}),
          es_evaluacion_inicial: true,
          evaluacion_inicial: true,
          cobro_evaluacion_estado: "pendiente",
          convertida_desde_sesion_bloqueada: true,
          sesion_original_fecha: sesion.fecha || null,
          bloqueada_por_evaluacion_pendiente: false,
        },
        updated_at: new Date().toISOString(),
      })
      .eq("id", sesion.id)
      .eq("empresa_id", empresaId);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo convertir esta sesión en evaluación inicial.");
      return;
    }

    setSesionActiva(null);
    await iniciar();
  };

  const solicitarCobro = async (sesion) => {
    const asignacion = maps.asignaciones[sesion.paciente_terapia_id];
    const precioSesion = maps.precios[sesion.terapia_plan_precio_id || asignacion?.terapia_plan_precio_id];
    const planSesion = maps.planes[sesion.plan_base_id || asignacion?.plan_base_id || precioSesion?.plan_base_id];
    const reglasSesion = reglasTipoPlan(tiposPlan, asignacion, precioSesion, planSesion);

    const tipoCobro = evaluacionConCobroPendiente(sesion)
      ? "evaluacion_inicial"
      : tipoCobroPorConfig(reglasSesion, sesion);

    const existente = solicitudes.find((s) => {
      const meta = getMeta(s);
      // Solo bloquear si hay una solicitud ACTIVA para ESTA misma sesión.
      // "habilitado"/"cobrado" de períodos anteriores no deben bloquear crear un cobro nuevo.
      const estadosBloqueantes = ["pendiente", "enviado", "convertido_cxc"];
      if (!estadosBloqueantes.includes(s.estado)) return false;
      // Coincidir por sesion_id exacto — así la solicitud de Quincena #2 (sesion_id distinto)
      // no bloquea "Enviar requerimiento" en la renovación de Quincena #3.
      if (s.sesion_id === sesion.id || meta.sesion_id === sesion.id) return true;
      // Para evaluación inicial: match adicional por tipo (no hay sesion_id previo en ese flujo)
      if (tipoCobro === "evaluacion_inicial") {
        return s.paciente_terapia_id === sesion.paciente_terapia_id
          && (meta.tipo_cobro === "evaluacion_inicial" || s.tipo_solicitud === "evaluacion_inicial");
      }
      return false;
    });

    if (existente) {
      // Si ya existe una solicitud enviada para esta sesión específica, reconectarla
      // en vez de bloquear con error. Actualiza el estado de la sesión para reflejar
      // que el cobro ya fue solicitado (útil si el usuario navega y vuelve).
      if (existente.sesion_id === sesion.id || getMeta(existente).sesion_id === sesion.id) {
        await supabase.schema("erp_montekido").from("sesiones").update({
          renovacion_estado: existente.estado,
          cobro_requerido: true,
          estado_codigo: tipoCobro === "evaluacion_inicial" ? "cobro_evaluacion" : "cobro_solicitado",
          estado_nombre: tipoCobro === "evaluacion_inicial" ? "Cobro evaluación" : "Cobro solicitado",
          estado_color: tipoCobro === "evaluacion_inicial" ? "#f97316" : "#3b82f6",
          metadata: { ...(sesion.metadata || {}), solicitud_id: existente.id, sesion_id: sesion.id },
        }).eq("id", sesion.id).eq("empresa_id", empresaId);
        setSesionActiva(null);
        await iniciar();
        return;
      }
      setMensaje("Este plan ya tiene una solicitud de cobro pendiente/enviada.");
      setSesionActiva(null);
      return;
    }

    const precio = maps.precios[sesion.terapia_plan_precio_id];

    let { data, error } = await supabase
      .schema("erp_montekido")
      .from("solicitudes_cobro_plan")
      .insert({
        empresa_id: empresaId,
        paciente_terapia_id: sesion.paciente_terapia_id,
        paciente_id: sesion.paciente_id,
        terapia_id: sesion.terapia_id,
        plan_base_id: sesion.plan_base_id,
        terapia_plan_precio_id: sesion.terapia_plan_precio_id,
        sesion_id: sesion.id,
        tipo_solicitud: tipoCobro,
        plan_actual: Number(sesion.plan_numero || 1),
        plan_siguiente: Number(sesion.plan_numero || 1) + 1,
        estado: "enviado",
        monto: precio?.precio || sesion.precio_base || null,
        observaciones: tipoCobro === "evaluacion_inicial"
          ? "Solicitud generada por evaluación inicial desde agenda semanal."
          : "Solicitud generada por renovación desde agenda semanal.",
        metadata: { sesion_id: sesion.id, tipo_cobro: tipoCobro },
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        // Duplicate - la solicitud ya existe, buscarla y usarla
        const { data: existenteSolicitud } = await supabase
          .schema("erp_montekido").from("solicitudes_cobro_plan")
          .select("*")
          .eq("paciente_terapia_id", sesion.paciente_terapia_id)
          .eq("empresa_id", empresaId)
          .eq("tipo_solicitud", tipoCobro)
          .in("estado", ["pendiente","enviado","cobrado","pagado","habilitado"])
          .order("created_at", { ascending: false })
          .limit(1)
          .single();
        if (!existenteSolicitud) {
          setMensaje("Ya existe una solicitud activa para este cobro.");
          setSesionActiva(null);
          await iniciar();
          return;
        }
        // Usar la solicitud existente para el update que sigue
        data = existenteSolicitud;
      } else {
        console.error(error);
        setMensaje(error.message || "No se pudo generar solicitud de cobro.");
        return;
      }
    }

    await supabase.schema("erp_montekido").from("sesiones").update({
      renovacion_estado: "enviado",
      cobro_requerido: true,
      cobro_solicitado_at: new Date().toISOString(),
      estado_codigo: tipoCobro === "evaluacion_inicial" ? "cobro_evaluacion" : "cobro_solicitado",
      estado_nombre: tipoCobro === "evaluacion_inicial" ? "Cobro evaluación" : "Cobro solicitado",
      estado_color: tipoCobro === "evaluacion_inicial" ? "#f97316" : "#3b82f6",
      plan_numero: Number(sesion.plan_numero_siguiente || sesion.metadata?.plan_numero_siguiente || sesion.plan_numero || 1),
      numero_sesion: 1,
      metadata: {
        ...(sesion.metadata || {}),
        solicitud_id: data.id,
        monto_cobro: precio?.precio || sesion.precio_base || null,
        plan_numero_siguiente: Number(sesion.plan_numero_siguiente || sesion.metadata?.plan_numero_siguiente || sesion.plan_numero || 1),
        estado_color_real: "#3b82f6",
      },
    }).eq("id", sesion.id).eq("empresa_id", empresaId);

    setSesionActiva(null);
    await iniciar();
  };

  const crearSolicitudCobroAuto = async (sesion, tipoCobro = "renovacion_plan") => {
    if (!sesion?.id || !empresaId) return null;

    const key = `${tipoCobro}:${sesion.id}`;
    if (cobrosAutoRef.current.has(key)) return null;
    cobrosAutoRef.current.add(key);

    const yaExiste = solicitudes.find((s) => {
      const meta = getMeta(s);
      if (meta.sesion_id === sesion.id && ["pendiente", "enviado", "cobrado", "pagado", "habilitado"].includes(s.estado)) return true;

      if (tipoCobro === "evaluacion_inicial") {
        return s.paciente_terapia_id === sesion.paciente_terapia_id
          && ["pendiente", "enviado", "cobrado", "pagado", "habilitado"].includes(s.estado)
          && meta.tipo_cobro === "evaluacion_inicial";
      }

      if (tipoCobro === "renovacion_plan" || tipoCobro === "renovacion_mensual") {
        return s.paciente_terapia_id === sesion.paciente_terapia_id
          && ["pendiente", "enviado", "cobrado", "pagado", "habilitado"].includes(s.estado)
          && ["renovacion_plan", "renovacion_mensual", undefined, null].includes(meta.tipo_cobro);
      }

      if (tipoCobro === "sesion_individual") {
        return s.paciente_terapia_id === sesion.paciente_terapia_id
          && meta.sesion_id === sesion.id
          && ["pendiente", "enviado", "cobrado", "pagado", "habilitado"].includes(s.estado)
          && meta.tipo_cobro === "sesion_individual";
      }

      return false;
    });

    if (yaExiste) return yaExiste;

    const precio = maps.precios[sesion.terapia_plan_precio_id];
    const planActual = Number(sesion.plan_numero || 1);
    const esRenovacion = tipoCobro === "renovacion_plan" || tipoCobro === "renovacion_mensual";
    const planSiguiente = esRenovacion
      ? Number(sesion.plan_numero_siguiente || sesion.metadata?.plan_numero_siguiente || sesion.plan_numero || 1)
      : planActual;

    let { data, error } = await supabase
      .schema("erp_montekido")
      .from("solicitudes_cobro_plan")
      .insert({
        empresa_id: empresaId,
        paciente_terapia_id: sesion.paciente_terapia_id,
        paciente_id: sesion.paciente_id,
        terapia_id: sesion.terapia_id,
        plan_base_id: sesion.plan_base_id,
        terapia_plan_precio_id: sesion.terapia_plan_precio_id,
        tipo_solicitud: tipoCobro,
        plan_actual: planActual,
        plan_siguiente: planSiguiente,
        estado: "enviado",
        monto: precio?.precio || sesion.precio_base || null,
        observaciones:
          tipoCobro === "evaluacion_inicial"
            ? "Cobro automático por evaluación inicial."
            : tipoCobro === "sesion_individual"
              ? "Cobro automático por sesión individual."
              : tipoCobro === "renovacion_mensual"
              ? "Cobro automático por renovación mensual."
              : "Cobro automático por renovación de plan.",
        metadata: {
          sesion_id: sesion.id,
          tipo_cobro: tipoCobro,
          generado_automaticamente: true,
          fecha_sesion: sesion.fecha,
          monto_cobro: precio?.precio || sesion.precio_base || null,
        },
      })
      .select("*")
      .single();

    if (error) {
      console.error(error);
      return null;
    }

    await supabase.schema("erp_montekido").from("sesiones").update({
      renovacion_estado: "enviado",
      cobro_requerido: true,
      cobro_solicitado_at: new Date().toISOString(),
      estado_codigo: tipoCobro === "evaluacion_inicial" ? "cobro_evaluacion" : sesion.estado_codigo,
      estado_nombre: tipoCobro === "evaluacion_inicial" ? "Cobro evaluación" : esRenovacion ? "Cobro solicitado" : sesion.estado_nombre,
      estado_color: tipoCobro === "evaluacion_inicial" ? "#f97316" : esRenovacion ? "#3b82f6" : sesion.estado_color,
      metadata: {
        ...(sesion.metadata || {}),
        solicitud_id: data.id,
        cobro_auto_tipo: tipoCobro,
        monto_cobro: precio?.precio || sesion.precio_base || null,
        plan_numero_siguiente: esRenovacion ? planSiguiente : sesion.metadata?.plan_numero_siguiente,
        estado_color_real: "#3b82f6",
      },
    }).eq("id", sesion.id).eq("empresa_id", empresaId);

    setSolicitudes((prev) => [data, ...prev.filter((x) => x.id !== data.id)]);
    return data;
  };

  const abrirNuevoPlanModal = (sesion) => {
    const asignacion = maps.asignaciones[sesion.paciente_terapia_id];
    setHabilitarModal(null);
    setNuevoPlanModal({
      sesion,
      paciente_id: sesion.paciente_id,
      terapia_id: sesion.terapia_id || asignacion?.terapia_id || "",
      terapia_plan_precio_id: "",
      fecha_inicio: sesion.fecha || dateKey(new Date()),
      dias_autorizados: normalizarArray(asignacion?.dias_autorizados),
      hora_preferida: asignacion?.hora_preferida || "",
      comentario: "",
    });
  };

  const cancelarPlanYCrearNuevo = async (modal) => {
    const sesion = modal.sesion;
    const cicloId = sesion.metadata?.ciclo_id;
    const asignacion = maps.asignaciones[sesion.paciente_terapia_id];
    const precioNuevo = maps.precios[modal.terapia_plan_precio_id];
    const planNuevo = maps.planes[precioNuevo?.plan_base_id];

    if (!modal.terapia_plan_precio_id || !precioNuevo) {
      setMensaje("Seleccioná el nuevo plan/precio.");
      return;
    }

    const solicitud = solicitudes.find((s) => s.id === sesion.metadata?.solicitud_id || s.paciente_terapia_id === sesion.paciente_terapia_id);

    if (cicloId) {
      await supabase.schema("erp_montekido").from("paciente_terapia_planes").update({
        estado: "cancelado",
        fecha_fin: sesion.fecha,
        metadata: {
          ...(planesPaciente.find((c) => c.id === cicloId)?.metadata || {}),
          cancelado_desde_agenda: true,
          reemplazado_por_plan_nuevo: true,
        },
      }).eq("id", cicloId).eq("empresa_id", empresaId);
    }

    if (asignacion) {
      await supabase.schema("erp_montekido").from("paciente_terapias").update({
        activo: false,
        plan_estado: "cancelado",
        fecha_fin: sesion.fecha,
        cobro_pendiente: false,
        metadata: {
          ...(asignacion.metadata || {}),
          cancelado_desde_agenda: true,
          reemplazado_por_plan_nuevo: true,
        },
      }).eq("id", asignacion.id).eq("empresa_id", empresaId);
    }

    if (solicitud) {
      await supabase.schema("erp_montekido").from("solicitudes_cobro_plan").update({
        estado: "cancelado",
        metadata: {
          ...(solicitud.metadata || {}),
          cancelado_por_cambio_plan: true,
        },
      }).eq("id", solicitud.id).eq("empresa_id", empresaId);
    }

    const nuevaAsignacion = {
      empresa_id: empresaId,
      paciente_id: sesion.paciente_id,
      terapia_id: precioNuevo.terapia_id || modal.terapia_id || sesion.terapia_id,
      plan_base_id: precioNuevo.plan_base_id,
      terapia_plan_precio_id: precioNuevo.id,
      fecha_inicio: modal.fecha_inicio || sesion.fecha,
      dias_autorizados: modal.dias_autorizados || [],
      hora_preferida: modal.hora_preferida || null,
      activo: true,
      plan_numero_actual: 1,
      proxima_sesion_numero: 1,
      sesiones_consumidas: 0,
      sesiones_prorrogadas_pendientes: 0,
      plan_estado: "activo",
      metadata: {
        creado_desde_agenda: true,
        asignacion_anterior_id: asignacion?.id || null,
        sesion_renovacion_id: sesion.id,
        comentario: modal.comentario || null,
      },
    };

    const { data: nueva, error: asignacionError } = await supabase
      .schema("erp_montekido")
      .from("paciente_terapias")
      .insert(nuevaAsignacion)
      .select("*")
      .single();

    if (asignacionError) {
      console.error(asignacionError);
      setMensaje(asignacionError.message || "No se pudo crear el nuevo plan.");
      return;
    }

    await supabase.schema("erp_montekido").from("paciente_terapia_planes").insert({
      empresa_id: empresaId,
      paciente_terapia_id: nueva.id,
      paciente_id: nueva.paciente_id,
      terapia_id: nueva.terapia_id,
      plan_base_id: nueva.plan_base_id,
      terapia_plan_precio_id: nueva.terapia_plan_precio_id,
      numero_plan: 1,
      sesiones_totales: totalSesiones(planNuevo, nueva),
      sesiones_consumidas: 0,
      sesiones_prorrogadas: 0,
      estado: "activo",
      fecha_inicio: nueva.fecha_inicio,
      metadata: {
        creado_desde_agenda: true,
        plan_anterior_cancelado: asignacion?.id || null,
      },
    });

    await supabase.schema("erp_montekido").from("sesiones").update({
      estado_codigo: "plan_cancelado",
      estado_nombre: "Plan cancelado",
      estado_color: "#64748b",
      es_renovacion: false,
      plan_no_renovado: false,
      cobro_requerido: false,
      renovacion_estado: "cancelado",
      metadata: {
        ...(sesion.metadata || {}),
        plan_anterior_cancelado: true,
        nueva_asignacion_id: nueva.id,
      },
    }).eq("id", sesion.id).eq("empresa_id", empresaId);

    setSesionActiva(null);
    setNuevoPlanModal(null);
    await iniciar();
  };

  // Auto-habilita sesiones de renovacion de planes por dias (mensual/quincenal/semanal)
  // cuando ya existe una solicitud de cobro pagada para esa asignacion.
  const autoHabilitarPlanesPagados = async (base) => {
    const sesionesRenovacion = (base.sesiones || []).filter((s) =>
      (s.es_renovacion || s.plan_no_renovado) &&
      ["renovar_mensual", "renovar_plan", "cobro_solicitado"].includes(String(s.estado_codigo || "").toLowerCase())
    );
    console.log("[autoHabilitarPlanesPagados] sesiones de renovación detectadas:", sesionesRenovacion.length, sesionesRenovacion);
    for (const sesion of sesionesRenovacion) {
      try {
        const asig = (base.asignaciones || []).find((a) => a.id === sesion.paciente_terapia_id);
        const precio = (base.precios || []).find((p) => p.id === (sesion.terapia_plan_precio_id || asig?.terapia_plan_precio_id));
        const plan = (base.planes || []).find((p) => p.id === (sesion.plan_base_id || asig?.plan_base_id || precio?.plan_base_id));
        const reglas = reglasTipoPlan(base.tiposPlan || tiposPlan, asig, precio, plan);
        const cicloCobro = String(reglas?.cicloCobro || "").toLowerCase();
        const tieneRenovacionPeriodica = esPlanPorDiasConfig(reglas) ||
          (esPlanPorSesionesConfig(reglas) && ["quincenal", "semanal", "mensual", "renovacion"].includes(cicloCobro));
        if (!tieneRenovacionPeriodica) {
          console.log("[autoHabilitarPlanesPagados] skip — no es plan periódico:", sesion.id, reglas);
          continue;
        }

        // Buscar TODAS las solicitudes de este paciente_terapia_id, sin filtrar aún por estado,
        // para poder loguear qué estados existen realmente si ninguno matchea.
        const solicitudesDelPaciente = (base.solicitudes || []).filter((s) => s.paciente_terapia_id === sesion.paciente_terapia_id);
        // Vincular el cobro a la sesión de renovación exacta que lo generó.
        // Sin este vínculo, el pago de Quincena #2 también dispara auto-habilitar de Quincena #3
        // porque comparten paciente_terapia_id y ambos están en estados "cobrado"/"habilitado".
        // sesion_id en la solicitud es el id de la sesión de renovación que generó el cobro —
        // ese es el vínculo correcto. Solo "cobrado/pagado/facturado" disparan (no "habilitado").
        const solicitudPagada = solicitudesDelPaciente.find((s) =>
          s.sesion_id === sesion.id &&
          ["cobrado", "pagado", "facturado"].includes(String(s.estado || "").toLowerCase())
        );

        if (!solicitudPagada) {
          console.log(
            "[autoHabilitarPlanesPagados] sin solicitud pagada para sesión", sesion.id,
            "— estados encontrados:", solicitudesDelPaciente.map((s) => s.estado)
          );
          continue;
        }

        console.log("[autoHabilitarPlanesPagados] habilitando automáticamente sesión", sesion.id, "por solicitud", solicitudPagada.id, solicitudPagada.estado);

        const { data: maxCicloAuto, error: errMaxCiclo } = await supabase
          .schema("erp_montekido")
          .from("paciente_terapia_planes")
          .select("numero_plan")
          .eq("paciente_terapia_id", sesion.paciente_terapia_id)
          .eq("empresa_id", empresaId)
          .order("numero_plan", { ascending: false })
          .limit(1)
          .single();
        if (errMaxCiclo) console.error("[autoHabilitarPlanesPagados] error leyendo max ciclo:", errMaxCiclo);

        const siguiente = (maxCicloAuto?.numero_plan || 0) + 1;
        const cicloIdAnterior = sesion.metadata?.ciclo_id;

        if (cicloIdAnterior) {
          const { error: errFinalizar } = await supabase.schema("erp_montekido").from("paciente_terapia_planes").update({
            estado: "finalizado", fecha_fin: sesion.fecha,
          }).eq("id", cicloIdAnterior).eq("empresa_id", empresaId);
          if (errFinalizar) console.error("[autoHabilitarPlanesPagados] error finalizando ciclo anterior:", errFinalizar);
        }

        const { data: nuevoCicloData, error: errInsertCiclo } = await supabase
          .schema("erp_montekido").from("paciente_terapia_planes").insert({
            empresa_id: empresaId, paciente_terapia_id: sesion.paciente_terapia_id,
            paciente_id: sesion.paciente_id, terapia_id: sesion.terapia_id,
            plan_base_id: sesion.plan_base_id, terapia_plan_precio_id: sesion.terapia_plan_precio_id,
            numero_plan: siguiente, sesiones_totales: sesion.total_sesiones,
            sesiones_consumidas: 0, sesiones_prorrogadas: 0,
            estado: "activo", fecha_inicio: sesion.fecha,
            plan_habilitado_at: new Date().toISOString(),
          })
          .select("*")
          .single();

        if (errInsertCiclo) {
          console.error("[autoHabilitarPlanesPagados] ERROR creando nuevo ciclo — abortando para esta sesión:", errInsertCiclo);
          continue;
        }

        const { error: errAsignacion } = await supabase.schema("erp_montekido").from("paciente_terapias").update({
          plan_numero_actual: siguiente, sesiones_consumidas: 0,
          proxima_sesion_numero: 1,
        }).eq("id", sesion.paciente_terapia_id).eq("empresa_id", empresaId);
        if (errAsignacion) console.error("[autoHabilitarPlanesPagados] error actualizando asignación:", errAsignacion);

        // Marcar la solicitud como habilitada para que no vuelva a disparar este flujo
        const { error: errSolicitud } = await supabase.schema("erp_montekido").from("solicitudes_cobro_plan").update({
          estado: "habilitado",
          habilitado_at: new Date().toISOString(),
        }).eq("id", solicitudPagada.id).eq("empresa_id", empresaId);
        if (errSolicitud) console.error("[autoHabilitarPlanesPagados] error actualizando solicitud:", errSolicitud);

        // FIX: usar el ID del NUEVO ciclo recién creado, no el del ciclo anterior (finalizado).
        // También limpiar metadata.solicitud_id para que la nueva sesión no quede marcada
        // como "Pendiente por cobrar" para siempre.
        const { solicitud_id: _solicitudIdAnteriorAuto, ...metadataLimpiaAuto } = sesion.metadata || {};
        const { error: errSesion } = await supabase.schema("erp_montekido").from("sesiones").update({
          es_renovacion: false, plan_no_renovado: false, cobro_requerido: false,
          renovacion_estado: "habilitado",
          estado_codigo: "borrador", estado_nombre: estadoDefault(estados).nombre || "Borrador",
          estado_color: estadoDefault(estados).color || "#3b82f6",
          plan_numero: siguiente, numero_sesion: 1,
          metadata: {
            ...metadataLimpiaAuto,
            ciclo_id: nuevoCicloData.id,
            habilitado_auto_por_pago: true,
            // Limpiar el flag de cobro pendiente — el pago ya se recibió
            cobro_solicitado_sin_pago: false,
            solicitud_pendiente_id: null,
          },
        }).eq("id", sesion.id).eq("empresa_id", empresaId);
        if (errSesion) console.error("[autoHabilitarPlanesPagados] error actualizando sesión:", errSesion);

        // Limpiar TODAS las sesiones de renovación obsoletas para este paciente-terapia
        // (mismo paso que en habilitarPlanConCiclo — si una corrida anterior dejó una
        // renovación duplicada para otro día, hay que neutralizarla acá también).
        const { data: renovacionesObsoletasAuto } = await supabase
          .schema("erp_montekido")
          .from("sesiones")
          .select("id")
          .eq("paciente_terapia_id", sesion.paciente_terapia_id)
          .eq("empresa_id", empresaId)
          .eq("es_renovacion", true)
          .neq("id", sesion.id);

        if (renovacionesObsoletasAuto?.length) {
          console.log("[autoHabilitarPlanesPagados] limpiando renovaciones obsoletas:", renovacionesObsoletasAuto);
          await supabase.schema("erp_montekido").from("sesiones").update({
            es_renovacion: false,
            plan_no_renovado: false,
            cobro_requerido: false,
            renovacion_estado: "no_aplica",
            estado_codigo: "borrador",
            estado_nombre: estadoDefault(estados).nombre || "Borrador",
            estado_color: estadoDefault(estados).color || "#3b82f6",
            metadata: { habilitado_desde_renovacion: true },
          }).in("id", renovacionesObsoletasAuto.map((s) => s.id)).eq("empresa_id", empresaId);
        }

        console.log("[autoHabilitarPlanesPagados] ✓ habilitado completo para sesión", sesion.id);

        // Disparar un nuevo iniciar() para que asegurarSemana corra con el nuevo ciclo
        // (ciclo 2, fecha_inicio=sesion.fecha). Sin esto, la siguiente ejecución de
        // asegurarSemana todavía ve el ciclo 1 (fecha_inicio antigua), calcula la misma
        // fecha de renovación y hace `continue` en todos los días del nuevo período
        // sin crear los borradores de la nueva quincena.
        // La cola de serialización garantiza que este iniciar() corre DESPUÉS de que
        // este bloque termine y todos los cambios en DB estén confirmados.
        await iniciar();
      } catch (e) {
        console.error("[autoHabilitarPlanesPagados] excepción no controlada para sesión", sesion.id, e);
      }
    }
  };

  const habilitarPlan = async ({ sesion, conservarPlan = true }) => {
    // Buscar el ciclo activo — primero por metadata.ciclo_id, con fallback por paciente_terapia_id
    const cicloId = sesion.metadata?.ciclo_id;
    const cicloActivoActual =
      planesPaciente.find((c) => c.id === cicloId && ["activo", "prorrogado", "no_renovado"].includes(c.estado)) ||
      planesPaciente.find((c) => c.paciente_terapia_id === sesion.paciente_terapia_id && ["activo", "prorrogado", "no_renovado"].includes(c.estado));

    if (!cicloActivoActual) {
      // Intentar leer el ciclo directamente desde la DB si el estado local está desincronizado
      const { data: cicloEnDB } = await supabase
        .schema("erp_montekido")
        .from("paciente_terapia_planes")
        .select("*")
        .eq("paciente_terapia_id", sesion.paciente_terapia_id)
        .eq("empresa_id", empresaId)
        .in("estado", ["activo", "prorrogado", "no_renovado"])
        .order("created_at", { ascending: false })
        .limit(1)
        .single();
      if (!cicloEnDB) {
        setMensaje("No se encontró el ciclo activo para este paciente. Recargá la página y volvé a intentarlo.");
        return;
      }
      // Continuar con el ciclo leído directamente
      return habilitarPlanConCiclo({ sesion, conservarPlan, cicloActivo: cicloEnDB });
    }

    return habilitarPlanConCiclo({ sesion, conservarPlan, cicloActivo: cicloActivoActual });
  };

  const habilitarPlanConCiclo = async ({ sesion, conservarPlan, cicloActivo }) => {
   try {
    console.log("[habilitarPlan] iniciando para sesión", sesion.id, "ciclo activo:", cicloActivo?.id);
    const asignacion = maps.asignaciones[sesion.paciente_terapia_id];
    const solicitud = solicitudes.find((s) =>
      s.sesion_id === sesion.id &&
      estadoCobroPagado(s.estado)
    );

    // siguiente: SIEMPRE calcular desde el máximo numero_plan en DB + 1.
    // NO usar sesion.plan_numero — puede ser obsoleto si la sesión de renovación
    // fue generada en un ciclo anterior y el numero_plan no coincide con el estado actual.
    const { data: maxCicloData } = await supabase
      .schema("erp_montekido")
      .from("paciente_terapia_planes")
      .select("numero_plan")
      .eq("paciente_terapia_id", sesion.paciente_terapia_id)
      .eq("empresa_id", empresaId)
      .order("numero_plan", { ascending: false })
      .limit(1)
      .single();

    const siguiente = (maxCicloData?.numero_plan || 0) + 1;

    // 1. Finalizar el ciclo activo (si existe — puede no existir por estado inconsistente)
    if (cicloActivo) {
      await supabase.schema("erp_montekido").from("paciente_terapia_planes").update({
        estado: "finalizado",
        fecha_fin: sesion.fecha,
      }).eq("id", cicloActivo.id).eq("empresa_id", empresaId);
    }

    // 2. Crear el nuevo ciclo con el número correcto
    const nuevoCiclo = {
      empresa_id: empresaId,
      paciente_terapia_id: sesion.paciente_terapia_id,
      paciente_id: sesion.paciente_id,
      terapia_id: sesion.terapia_id,
      plan_base_id: sesion.plan_base_id,
      terapia_plan_precio_id: sesion.terapia_plan_precio_id,
      numero_plan: siguiente,
      sesiones_totales: sesion.total_sesiones,
      sesiones_consumidas: 0,
      sesiones_prorrogadas: 0,
      estado: "activo",
      fecha_inicio: sesion.fecha,
      plan_habilitado_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("paciente_terapia_planes")
      .insert(nuevoCiclo)
      .select("*")
      .single();

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo habilitar el plan.");
      return;
    }

    // 3. Actualizar la asignación
    if (asignacion) {
      await supabase.schema("erp_montekido").from("paciente_terapias").update({
        plan_numero_actual: siguiente,
        sesiones_consumidas: 0,
        proxima_sesion_numero: 1,
        sesiones_prorrogadas_pendientes: 0,
        cobro_pendiente: false,
        plan_estado: "activo",
        metadata: {
          ...(asignacion.metadata || {}),
          plan_numero_actual: siguiente,
          proxima_sesion_numero: 1,
          sesiones_consumidas: 0,
          // NO poner arranque_manual:true — asegurarCicloActivo usa esa flag para
          // sobreescribir fecha_inicio del ciclo con asignacion.fecha_inicio (la fecha
          // ORIGINAL). Si se deja, el nuevo ciclo (fecha_inicio=sesion.fecha) queda
          // en memoria con la fecha inicial incorrecta → renovación recalcula mal.
          arranque_manual: false,
        },
      }).eq("id", asignacion.id).eq("empresa_id", empresaId);
    }

    // 4. Marcar la solicitud como habilitada (solo si ya fue cobrada)
    if (solicitud) {
      await supabase.schema("erp_montekido").from("solicitudes_cobro_plan").update({
        estado: "habilitado",
        habilitado_at: new Date().toISOString(),
      }).eq("id", solicitud.id).eq("empresa_id", empresaId);
    }

    // 5. Convertir la sesión de renovación a borrador del nuevo período.
    // IMPORTANTE: limpiar metadata.solicitud_id — si se arrastra, la nueva sesión sigue
    // matcheando como "Pendiente por cobrar" (cobroPendienteModal) para siempre, aunque
    // ya esté habilitada. ciclo_id se sobrescribe abajo con el del NUEVO ciclo.
    const { solicitud_id: _solicitudIdAnterior, ...metadataLimpia } = sesion.metadata || {};
    const { error: errSesionUpdate } = await supabase.schema("erp_montekido").from("sesiones").update({
      es_renovacion: false,
      plan_no_renovado: false,
      cobro_requerido: false,
      renovacion_estado: "habilitado",
      estado_codigo: "borrador",
      estado_nombre: estadoDefault(estados).nombre || "Borrador",
      estado_color: estadoDefault(estados).color || "#3b82f6",
      plan_numero: siguiente,
      numero_sesion: 1,
      total_sesiones: data.sesiones_totales || sesion.total_sesiones,
      metadata: {
        ...metadataLimpia,
        ciclo_id: data.id,
        habilitado_desde_renovacion: true,
        // Si se habilitó sin cobro pagado, marcar la sesión para mostrar badge "Pendiente por cobrar"
        // en el modal. Se limpia cuando el cobro se procese (renovacion_estado → "habilitado" por auto-habilitar).
        cobro_solicitado_sin_pago: !solicitud,
        solicitud_pendiente_id: !solicitud ? (sesion.metadata?.solicitud_id || null) : null,
      },
    }).eq("id", sesion.id).eq("empresa_id", empresaId);
    if (errSesionUpdate) {
      console.error("[habilitarPlan] error actualizando sesión:", errSesionUpdate);
      setMensaje(errSesionUpdate.message || "No se pudo actualizar la sesión al habilitar el plan.");
      return;
    }

    // 6. Limpiar TODAS las sesiones de renovación obsoletas para este paciente-terapia
    const { data: renovacionesObsoletas, error: errBuscarObsoletas } = await supabase
      .schema("erp_montekido")
      .from("sesiones")
      .select("id, fecha, plan_numero, numero_sesion, estado_codigo")
      .eq("paciente_terapia_id", sesion.paciente_terapia_id)
      .eq("empresa_id", empresaId)
      .eq("es_renovacion", true)
      .neq("id", sesion.id);

    console.log("[habilitarPlan] limpieza de renovaciones obsoletas — encontradas:", renovacionesObsoletas, "error:", errBuscarObsoletas);

    if (renovacionesObsoletas?.length) {
      const { error: errLimpieza } = await supabase.schema("erp_montekido").from("sesiones").update({
        es_renovacion: false,
        plan_no_renovado: false,
        cobro_requerido: false,
        renovacion_estado: "no_aplica",
        estado_codigo: "borrador",
        estado_nombre: estadoDefault(estados).nombre || "Borrador",
        estado_color: estadoDefault(estados).color || "#3b82f6",
        metadata: { habilitado_desde_renovacion: true },
      }).in("id", renovacionesObsoletas.map((s) => s.id)).eq("empresa_id", empresaId);
      console.log("[habilitarPlan] limpieza aplicada, error:", errLimpieza);
    }

    console.log("[habilitarPlan] ✓ completo. Nuevo período:", siguiente);
    setSesionActiva(null);
    setHabilitarModal(null);
    await iniciar();
   } catch (e) {
     console.error("[habilitarPlan] excepción no controlada:", e);
     setMensaje("Ocurrió un error al habilitar el plan. Revisá la consola para más detalles.");
   }
  };

  return (
    <div className="space-y-1.5">
      <section className="rounded-lg border border-slate-200 bg-white px-3 py-1 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-black">Agenda semanal</h1>
            <button
              type="button"
              onClick={() => {
                setMesSelectorSemana(monthStartISO(semanaInicio));
                setSelectorSemanaAbierto(true);
              }}
              className="rounded-md px-1.5 py-0.5 text-[11px] font-black text-cyan-800 hover:bg-cyan-50"
              title="Elegir semana"
            >
              {fmtRange(semanaInicio)} · {semanaInicio.getFullYear()}
            </button>
          </div>
          <div className="flex flex-shrink-0 items-center gap-2">
            <button type="button" onClick={() => moverSemana(-1)} className="h-8 rounded-md px-2 text-[10px] font-black text-slate-700 hover:bg-slate-100">← Anterior</button>
            <button type="button" onClick={() => setSemanaInicio(startOfWeek(new Date()))} className="h-8 rounded-md px-2 text-[10px] font-black text-slate-700 hover:bg-slate-100">Actual</button>
            <button type="button" onClick={() => moverSemana(1)} className="h-8 min-w-[110px] rounded-md bg-slate-950 px-2 text-[11px] font-black text-white">Siguiente →</button>
          </div>
        </div>
        {mensaje && <div className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">{mensaje}</div>}
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        {cargando ? (
          <div className="p-8 text-center text-sm font-black text-slate-500">Cargando agenda...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1240px] table-fixed border-collapse text-[9px]">
              <thead>
                <tr className="bg-slate-950 text-white">
                  <th className="w-[120px] px-1.5 py-1 text-left font-black">Terapeuta</th>
                  <th className="w-[105px] px-1.5 py-1 text-left font-black">Servicio</th>
                  <th className="w-[115px] px-1.5 py-1 text-left font-black">Paciente</th>
                  {diasSemana.map((d) => (
                    <th key={d.key} className="w-[128px] px-1 py-1 text-center font-black">
                      {d.label}<span className="ml-0.5 text-[8px] text-slate-300">{fmtDia(d.date)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grupos.map((g) => (
                  <tr key={g.key} className="h-[42px] border-t border-slate-100 align-middle hover:bg-slate-50">
                    <td className="px-1.5 py-1">
                      <button
                        type="button"
                        title={(g.terapeutasAsignados?.length ? g.terapeutasAsignados.map((t) => t.nombre).join(" + ") : g.terapeuta?.nombre) || "Sin terapeuta"}
                        onClick={() => navegar("terapeutas", g.terapeuta?.id)}
                        className="block max-w-[104px] text-left leading-[1.05]"
                      >
                        <span className="block truncate text-[9px] font-black text-slate-900">
                          {nombreCorto((g.terapeutasAsignados?.[0] || g.terapeuta)?.nombre || "Sin terapeuta")}
                        </span>
                        {g.terapeutasAsignados?.length > 1 && (
                          <span className="mt-0.5 block truncate text-[8px] font-black text-cyan-700">
                            + {g.terapeutasAsignados.slice(1).map((t) => nombreCorto(t.nombre || "Terapeuta")).join(" + ")}
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="px-1.5 py-1">
                      <button type="button" title={g.terapia?.nombre || "Sin terapia"} onClick={() => navegar("terapias", g.terapia?.id)} className="max-w-[98px] truncate font-black text-slate-900">
                        {g.terapia?.nombre || "Sin terapia"}
                      </button>
                    </td>
                    <td className="px-1.5 py-1">
                      <button type="button" title={g.paciente?.nombre || "Sin paciente"} onClick={() => navegar("pacientes", g.paciente?.id)} className="max-w-[108px] truncate text-left font-black leading-none text-slate-900">
                        {nombreCorto(g.paciente?.nombre || "Sin paciente")}
                      </button>
                    </td>
                    {diasSemana.map((d) => (
                      <td key={d.key} className="px-1 py-1">
                        {g.dias[d.key] ? (
                          <SesionMini sesion={g.dias[d.key]} plan={g.plan} terapia={g.terapia} estados={estados} onClick={() => setSesionActiva(g.dias[d.key])} />
                        ) : (
                          <div className="h-9 rounded border border-dashed border-slate-200 bg-slate-50" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                {grupos.length === 0 && (
                  <tr><td colSpan={10} className="px-4 py-10 text-center text-sm font-black text-slate-400">No hay sesiones generadas para esta semana.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {sesionActiva && (
        <SesionModal
          sesion={sesionActiva}
          paciente={maps.pacientes[sesionActiva.paciente_id]}
          terapeuta={maps.terapeutas[sesionActiva.terapeuta_id]}
          terapeutasAsignados={sesionActiva.terapeutas_asignados || []}
          terapia={maps.terapias[sesionActiva.terapia_id]}
          plan={(() => {
            const asignacion = maps.asignaciones[sesionActiva.paciente_terapia_id];
            const precio = maps.precios[sesionActiva.terapia_plan_precio_id || asignacion?.terapia_plan_precio_id];
            return maps.planes[sesionActiva.plan_base_id || asignacion?.plan_base_id || precio?.plan_base_id];
          })()}
          estados={estados}
          solicitudes={solicitudes}
          comentario={comentarioEstado}
          setComentario={setComentarioEstado}
          esPlanMensualQuincenalSemanal={(() => {
            const asig = maps.asignaciones[sesionActiva.paciente_terapia_id];
            const precio = maps.precios[sesionActiva.terapia_plan_precio_id || asig?.terapia_plan_precio_id];
            const plan = maps.planes[sesionActiva.plan_base_id || asig?.plan_base_id || precio?.plan_base_id];
            const reglas = reglasTipoPlan(tiposPlan, asig, precio, plan);
            return esPlanPorDiasConfig(reglas);
          })()}
          cobradoSinPagar={(() => {
            const sol = solicitudes.find((s) =>
              s.sesion_id === sesionActiva.id
              && ["enviado","convertido_cxc","pendiente"].includes(s.estado)
            );
            return Boolean(sol);
          })()}
          onClose={() => {
            setSesionActiva(null);
            setComentarioEstado("");
            if (contextoNavegacion?.id || contextoNavegacion?.raw?.sesion_id) {
              iniciar();
            }
          }}
          onEstado={(estado) => cambiarEstado(sesionActiva, estado)}
          onReprogramar={async (estado) => {
            // Recargar tipos de plan justo antes de decidir.
            // Así Agenda respeta cambios hechos en Configuración sin tener que recargar toda la página.
            const tiposActualesRes = await supabase
              .schema("erp_montekido")
              .from("catalogos")
              .select("*")
              .eq("empresa_id", empresaId)
              .eq("tipo", "tipo_plan")
              .eq("activo", true)
              .order("orden", { ascending: true });

            const tiposActuales = tiposActualesRes.error ? tiposPlan : (tiposActualesRes.data || []);
            if (!tiposActualesRes.error) setTiposPlan(tiposActuales);

            const asignacion = maps.asignaciones[sesionActiva.paciente_terapia_id];
            const precio = maps.precios[sesionActiva.terapia_plan_precio_id || asignacion?.terapia_plan_precio_id];
            const plan = maps.planes[sesionActiva.plan_base_id || asignacion?.plan_base_id || precio?.plan_base_id];
            const reglas = reglasTipoPlanDesdeSesion(tiposActuales, asignacion, precio, plan, sesionActiva);
            const permite = reglas.permiteProrroga;

            if (permite) {
              setDecisionProrroga({ sesion: sesionActiva, estado, reglas, comentario: comentarioEstado });
            } else if (reglas.requiereOwnerProrroga) {
              setProrrogaEspecial({
                sesion: sesionActiva,
                estado,
                reglas,
                fecha: "",
                fechaDesde: sesionActiva.fecha || "",
                fechaHasta: sesionActiva.fecha || "",
                hora: "",
                comentario: comentarioEstado,
                modo: "dia",
              });
            } else {
              setMensaje("Revisá la configuración del tipo de plan: el estado permite prórroga, pero este tipo de plan no tiene activada prórroga/reposición ni autorización de owner.");
            }
          }}
          onSolicitarCobro={() => solicitarCobro(sesionActiva)}
          onConvertirEvaluacion={() => convertirSesionAEvaluacionInicial(sesionActiva)}
          onSolicitarCobroDesbloquear={() => solicitarCobroYDesbloquearSesion(sesionActiva)}
          onContinuarSinCobrarAnterior={() => continuarSesionConCobroAnterior(sesionActiva)}
          onHabilitar={() => {
            // Para planes por dias: habilitar directamente sin modal de "cambiar plan"
            const asig = maps.asignaciones[sesionActiva.paciente_terapia_id];
            const precio = maps.precios[sesionActiva.terapia_plan_precio_id || asig?.terapia_plan_precio_id];
            const plan = maps.planes[sesionActiva.plan_base_id || asig?.plan_base_id || precio?.plan_base_id];
            const reglas = reglasTipoPlan(tiposPlan, asig, precio, plan);
            if (esPlanPorDiasConfig(reglas)) {
              habilitarPlan({ sesion: sesionActiva, conservarPlan: true });
            } else {
              setHabilitarModal(sesionActiva);
            }
          }}
        />
      )}

      {decisionProrroga && (
        <DecisionProrrogaModal
          sesion={decisionProrroga.sesion}
          estado={decisionProrroga.estado}
          comentario={decisionProrroga.comentario || ""}
          setComentario={(value) => setDecisionProrroga((prev) => ({ ...prev, comentario: value }))}
          paciente={maps.pacientes[decisionProrroga.sesion.paciente_id]}
          terapia={maps.terapias[decisionProrroga.sesion.terapia_id]}
          onClose={() => setDecisionProrroga(null)}
          onSiguienteDia={(comentario) => {
            const siguienteDia = addDays(new Date(`${decisionProrroga.sesion.fecha}T12:00:00`), 1).toISOString().slice(0, 10);

            cambiarEstado(decisionProrroga.sesion, decisionProrroga.estado, {
              fechaReprogramacion: siguienteDia,
              horaReprogramacion: decisionProrroga.sesion.hora || null,
              comentario,
              modoProrroga: "dia",
            });

            setDecisionProrroga(null);
          }}
          onReprogramar={() => {
            setReprogramarModal({
              sesion: decisionProrroga.sesion,
              estado: decisionProrroga.estado,
              fecha: "",
              hora: "",
              comentario: decisionProrroga.comentario || comentarioEstado,
            });
            setDecisionProrroga(null);
          }}
        />
      )}

      {prorrogaEspecial && (
        <ProrrogaEspecialModal
          data={prorrogaEspecial}
          setData={setProrrogaEspecial}
          paciente={maps.pacientes[prorrogaEspecial.sesion.paciente_id]}
          terapia={maps.terapias[prorrogaEspecial.sesion.terapia_id]}
          esOwner={esOwner}
          onClose={() => setProrrogaEspecial(null)}
          onRegistrarSinProrroga={() => {
            cambiarEstado(prorrogaEspecial.sesion, prorrogaEspecial.estado, {
              comentario: prorrogaEspecial.comentario || "Ausencia mensual justificada sin reposición.",
              autorizacionEspecial: false,
            });
            setProrrogaEspecial(null);
          }}
          onIrAProrrogas={() => {
            setProrrogaEspecial(null);
            // Usar siempre el evento global para que el router lo capture correctamente
            window.dispatchEvent(new CustomEvent("montekido:navigate", { detail: { pantalla: "montekido_prorrogas_suspensiones" } }));
          }}
          onAutorizarEspecial={() => {
            cambiarEstado(prorrogaEspecial.sesion, prorrogaEspecial.estado, {
              fechaReprogramacion: prorrogaEspecial.modo === "dia" ? (prorrogaEspecial.fecha || addDays(new Date(`${prorrogaEspecial.sesion.fecha}T12:00:00`), 1).toISOString().slice(0, 10)) : null,
              fechaDesdeReprogramacion: prorrogaEspecial.modo === "intervalo" ? (prorrogaEspecial.fechaDesde || null) : null,
              fechaHastaReprogramacion: prorrogaEspecial.modo === "intervalo" ? (prorrogaEspecial.fechaHasta || null) : null,
              horaReprogramacion: prorrogaEspecial.hora || null,
              comentario: prorrogaEspecial.comentario || "Prórroga especial autorizada.",
              autorizacionEspecial: true,
              modoProrroga: prorrogaEspecial.modo,
              usarTablaProrrogas: true,
            });
            setProrrogaEspecial(null);
          }}
        />
      )}

      {reprogramarModal && (
        <ReprogramarSesionModal
          data={reprogramarModal}
          setData={setReprogramarModal}
          paciente={maps.pacientes[reprogramarModal.sesion.paciente_id]}
          terapia={maps.terapias[reprogramarModal.sesion.terapia_id]}
          sesionesHistoricas={sesionesHistoricas}
          onClose={() => setReprogramarModal(null)}
          onGuardar={() => {
            cambiarEstado(reprogramarModal.sesion, reprogramarModal.estado, {
              fechaReprogramacion: reprogramarModal.fecha,
              horaReprogramacion: reprogramarModal.hora,
              comentario: reprogramarModal.comentario,
            });
            setReprogramarModal(null);
          }}
        />
      )}

      {selectorSemanaAbierto && (
        <SemanaSelectorModal
          semanaActual={semanaInicio}
          mes={mesSelectorSemana}
          setMes={setMesSelectorSemana}
          onClose={() => setSelectorSemanaAbierto(false)}
          onSelect={(iso) => {
            setSemanaInicio(parseISODate(iso));
            setSelectorSemanaAbierto(false);
          }}
        />
      )}

      {nuevoPlanModal && (
        <NuevoPlanModal
          data={nuevoPlanModal}
          setData={setNuevoPlanModal}
          paciente={maps.pacientes[nuevoPlanModal.paciente_id]}
          precios={precios}
          terapias={maps.terapias}
          planes={maps.planes}
          onClose={() => setNuevoPlanModal(null)}
          onGuardar={() => cancelarPlanYCrearNuevo(nuevoPlanModal)}
        />
      )}

      {habilitarModal && (
        <HabilitarPlanModal
          sesion={habilitarModal}
          paciente={maps.pacientes[habilitarModal.paciente_id]}
          terapia={maps.terapias[habilitarModal.terapia_id]}
          plan={maps.planes[habilitarModal.plan_base_id]}
          onClose={() => setHabilitarModal(null)}
          onMismoPlan={() => habilitarPlan({ sesion: habilitarModal, conservarPlan: true })}
          onNuevoPlan={() => abrirNuevoPlanModal(habilitarModal)}
        />
      )}
    </div>
  );
}

function etiquetaAgenda(sesion, plan, esCobro = false) {
  if (sesionBloqueadaPorNoContinuada(sesion)) return "🔒 Ses. ant.";
  if (sesionBloqueadaPorCobroAnterior(sesion)) return "🔒 Cobro ant.";
  if (sesionBloqueadaPorEvaluacion(sesion)) return "🔒 Eval. pend.";
  if (evaluacionConCobroPendiente(sesion)) return "Cobrar evaluación";
  if (esCobro) return `${sesionCodigo(plan, sesion)} · Pend. cobro`;
  if (esEvaluacionInicialSesion(sesion)) return evaluacionPagadaSesion([], sesion) ? "Evaluación pagada" : "Evaluación";
  if (sesion?.metadata?.reposicion_programada) {
    const tipoRep = tipoAgendaDesdeSesion(plan, {
      ...sesion,
      metadata: { ...(sesion?.metadata || {}), reposicion_programada: false },
    });
    if (tipoRep === "mensual") return `${labelPeriodo(sesion)} #${sesion?.plan_numero || sesion?.metadata?.plan_origen || 1}`;
    return "Reposición";
  }
  if (sesion?.bloqueada_por_prorroga || sesion?.metadata?.bloqueada_por_prorroga) return "Suspensión";
  if (sesion?.es_renovacion || sesion?.plan_no_renovado || sesion?.metadata?.renovar_mensual) return `${sesionCodigo(plan, sesion)} · Renovar`;

  const codigo = sesionCodigo(plan, sesion);
  const estado = estadoCorto(sesion);

  const estadoMap = {
    Borrador: "Bor.",
    Confirmada: "Conf.",
    Realizada: "Real.",
    Justificada: "Just.",
    Ausente: "Aus.",
    Prórroga: "Prór.",
    Suspendido: "Susp.",
  };

  return `${codigo} · ${estadoMap[estado] || estado}`;
}

function SesionMini({ sesion, plan, terapia, estados = [], onClick }) {
  const bloqueadaEvaluacion = sesionBloqueadaPorEvaluacion(sesion);
  const bloqueadaCobroAnterior = sesionBloqueadaPorCobroAnterior(sesion);
  const bloqueadaNoContinuada = sesionBloqueadaPorNoContinuada(sesion);

  const cobroHeredadoLimpiado = Boolean(sesion?.metadata?.cobro_heredado_limpiado);
  const cobroPagado = Boolean(
    !bloqueadaCobroAnterior &&
    !bloqueadaNoContinuada &&
    (
      estadoCobroPagado(sesion?.renovacion_estado) ||
      sesion?.metadata?.cobro_pagado ||
      sesion?.metadata?.pago_aplicado ||
      sesion?.metadata?.evaluacion_cobro_pagado
    )
  );

  const esCobro = Boolean(
    !cobroPagado &&
    !bloqueadaEvaluacion &&
    !bloqueadaCobroAnterior &&
    !bloqueadaNoContinuada &&
    !cobroHeredadoLimpiado &&
    (evaluacionConCobroPendiente(sesion) ||
    sesion?.cobro_requerido ||
    ["enviado", "pendiente"].includes(String(sesion?.renovacion_estado || "").toLowerCase()) ||
    ["cobro_solicitado", "renovar_plan", "renovar_mensual", "cobro_evaluacion"].includes(String(sesion?.estado_codigo || "").toLowerCase()))
  );

  const colorConfigurado = colorSesionDesdeCatalogo(sesion, estados, sesion.estado_color || "#3b82f6");

  const colorBase = (bloqueadaEvaluacion || bloqueadaCobroAnterior || bloqueadaNoContinuada)
    ? "#94a3b8"
    : colorConfigurado;

  const estiloSesion = estiloAgendaSesion(colorBase, {
    cobro: !cobroPagado && (esCobro || evaluacionConCobroPendiente(sesion)),
    bloqueada: bloqueadaEvaluacion || bloqueadaCobroAnterior || bloqueadaNoContinuada,
  });

  const text = estiloSesion.color;
  const label = `${iconoCobroAgenda(sesion, !cobroPagado && (esCobro || evaluacionConCobroPendiente(sesion)))}${etiquetaAgenda(sesion, plan, esCobro)}`;
  const estado = bloqueadaNoContinuada ? "Sesión anterior no continuada" : bloqueadaCobroAnterior ? "Bloqueada por cobro anterior pendiente" : bloqueadaEvaluacion ? "Bloqueada por evaluación inicial pendiente" : cobroPagado ? "Cobrada" : evaluacionConCobroPendiente(sesion) ? "Cobro evaluación pendiente" : esEvaluacionInicialSesion(sesion) && sesion?.metadata?.evaluacion_cobro_pagado ? "Evaluación pagada" : esCobro ? "Pendiente por cobrar" : (estadoCorto(sesion) || "—");
  const monto = sesion.metadata?.monto_cobro || sesion.metadata?.precio || sesion.precio_base || null;
  const detallePlan = etiquetaPlanSesion(sesion, plan);
  const rango = rangoHoraSesion(sesion, terapia);
  const terapeutasTexto = sesion.terapeutas_nombres?.length
    ? sesion.terapeutas_nombres.join(" + ")
    : sesion.metadata?.terapeutas_nombres?.length
      ? sesion.metadata.terapeutas_nombres.join(" + ")
      : "";

  const afectado = detalleAfectadoTooltip(sesion, plan);
  const metaTooltip = getMeta(sesion);

  const tooltip = [
    `${detallePlan} · ${sesion.estado_nombre || estado}`,
    "",
    afectado && (sesion?.bloqueada_por_prorroga || metaTooltip.bloqueada_por_prorroga || metaTooltip.reposicion_programada)
      ? `Afecta: ${afectado}`
      : null,
    `Fecha: ${sesion.fecha || "-"}`,
    rango ? `Horario: ${rango}` : sesion.hora ? `Hora: ${sesion.hora}` : null,
    terapeutasTexto ? `Terapeutas: ${terapeutasTexto}` : null,
    `Estado: ${sesion.estado_nombre || estado}`,
    (metaTooltip.prorroga_motivo || metaTooltip.motivo) ? `Motivo: ${metaTooltip.prorroga_motivo || metaTooltip.motivo}` : null,
    bloqueadaNoContinuada ? "Hay una sesión anterior pendiente de operar o reprogramar. Resolvé esa sesión antes de avanzar." : null,
    bloqueadaCobroAnterior ? "La sesión anterior sigue pendiente de pago." : null,
    bloqueadaEvaluacion ? "No se puede cambiar estado hasta completar la evaluación inicial." : null,
    evaluacionConCobroPendiente(sesion) ? "Antes de iniciar debe enviarse/cobrarse la evaluación." : null,
    cobroPagado ? "Cobro: pagado/cobrado" : null,
    esCobro ? "Pendiente de pago" : null,
    esCobro && monto ? `Monto: $${Number(monto || 0).toFixed(2)}` : null,
    esCobro ? "Solicitud enviada: Sí" : null,
    metaTooltip.renovado_manualmente && !metaTooltip.cobro_pagado ? "Sesión renovada manualmente, cobro pendiente." : null,
  ].filter(Boolean).join("\n");

  return (
    <button
      type="button"
      title={tooltip}
      onClick={onClick}
      className="flex h-9 w-full flex-col items-center justify-center overflow-hidden rounded-lg border border-black/5 px-1.5 text-center shadow-sm transition hover:scale-[1.01] hover:shadow-md"
      style={estiloSesion}
    >
      <span className="block w-full truncate text-[8.5px] font-black leading-none">
        {label}
      </span>
      <span className="mt-0.5 block w-full truncate text-[8px] font-black leading-none opacity-95">
        {rango || "Sin hora"}
      </span>
    </button>
  );
}


function tipoPlanModal(plan, sesion = {}) {
  return tipoAgendaDesdeSesion(plan, sesion);
}

function textoPlanSesionModal(plan, sesion = {}) {
  if (esEvaluacionInicialSesion(sesion)) {
    // Si fue reprogramada, mostrar la fecha nueva
    const fechaReprog = sesion?.metadata?.fecha_reprogramacion || sesion?.metadata?.fecha_nueva;
    if (fechaReprog) return `Evaluación reprogramada al ${formatearFechaCortaFlexible(fechaReprog)}`;
    return "Evaluación inicial";
  }

  if (sesion?.metadata?.reposicion_programada) {
    // Para planes mensuales/quincenales, mostrar 'Reposicion - Mes #X - Sesion Y'
    const tipoRep = tipoAgendaDesdeSesion(plan, {
      ...sesion,
      metadata: { ...(sesion?.metadata || {}), reposicion_programada: false },
    });
    if (tipoRep === "mensual") {
      const lblPeriodo = labelPeriodo(sesion);
      const planNum = sesion?.plan_numero || sesion?.metadata?.plan_origen || 1;
      const sesNum = sesion?.numero_sesion || sesion?.metadata?.numero_sesion_origen || sesion?.metadata?.sesion_origen || "";
      return `Reposición - ${lblPeriodo} #${planNum}${sesNum ? ` · Sesión ${sesNum}` : ""}`;
    }
    return textoTipoSesion(plan, sesion, "Reposición");
  }

  if (sesion?.bloqueada_por_prorroga || sesion?.metadata?.bloqueada_por_prorroga) {
    const prefijo = sesion?.metadata?.prorroga_tipo === "suspension" ? "Suspensión" : "Prórroga";
    return textoTipoSesion(plan, sesion, prefijo);
  }

  return textoTipoSesion(plan, sesion);
}


function SesionModal({ sesion, paciente, terapeuta, terapeutasAsignados = [], terapia, plan, estados, solicitudes = [], comentario, setComentario, onClose, onEstado, onReprogramar, onSolicitarCobro, onConvertirEvaluacion, onSolicitarCobroDesbloquear, onContinuarSinCobrarAnterior, onHabilitar, esPlanMensualQuincenalSemanal = false, cobradoSinPagar = false }) {
  const renovacion = sesion.es_renovacion || sesion.plan_no_renovado;
  const terapeutasTexto = terapeutasAsignados.length
    ? terapeutasAsignados.map((t) => t.nombre).join(" + ")
    : sesion.terapeutas_nombres?.length
      ? sesion.terapeutas_nombres.join(" + ")
      : terapeuta?.nombre || "Sin terapeuta";
  const rango = rangoHoraSesion(sesion, terapia);
  const reglaActual = reglaSesionDesdeEstados(sesion, estados);
  const bloqueadaEvaluacion = sesionBloqueadaPorEvaluacion(sesion);
  const bloqueadaCobroAnterior = sesionBloqueadaPorCobroAnterior(sesion);
  const bloqueadaNoContinuada = sesionBloqueadaPorNoContinuada(sesion);
  const estadoBloqueado = reglaActual.bloquea && !renovacion && !evaluacionConCobroPendiente(sesion);
  const [mostrarContactos, setMostrarContactos] = useState(false);
  const contactosWhatsapp = contactosWhatsAppPaciente(paciente);
  const mensajeWhatsApp = encodeURIComponent(`Hola, le escribimos de Montekido para recordarle que la evaluación inicial de ${paciente?.nombre || "su hijo/a"} está pendiente. Por favor comunicarse con administración para coordinarla.`);
  // Usar solicitudes reales para detectar si el pago ya fue procesado
  const evaluacionPagada = evaluacionPagadaSesion(solicitudes, sesion) || Boolean(sesion.metadata?.evaluacion_inicial_pagada) || Boolean(sesion.metadata?.evaluacion_cobro_pagado);
  const evaluacionPagadaPasada = evaluacionPagadaEnFechaPasada(solicitudes, sesion) || Boolean(sesionBloqueadaPorEvaluacion(sesion) && (sesion.metadata?.evaluacion_inicial_pagada || sesion.metadata?.evaluacion_cobro_pagado));
  const fechaPagoEvaluacion = fechaPagoEvaluacionSesion(solicitudes, sesion) || sesion.metadata?.fecha_pago_evaluacion;
  const estadoCatalogo = buscarEstadoCatalogoPorSesion(estados, sesion);
  const colorEstadoFinal = colorEstadoCatalogo(estadoCatalogo, sesion.estado_color || "#22c55e");
  const detallePlanSesionModal = textoPlanSesionModal(plan, sesion);
  // El badge "Cobrada"/"Pendiente por cobrar" solo es relevante para sesiones de renovación
  // o de evaluación inicial — sesiones donde el cobro determina si se puede avanzar.
  // Para sesiones normales (borrador/confirmada/etc. dentro de un período ya activo), NO debe
  // buscarse por paciente_terapia_id en bruto, porque cualquier solicitud histórica ya
  // "habilitada" quedaría marcando como Cobrada todas las sesiones futuras del paciente.
  const esRelevanteParaBadgeCobro = renovacion || esEvaluacionInicialSesion(sesion) || Boolean(sesion?.es_evaluacion_inicial);
  const cobroPagadoModal = Boolean(
    esRelevanteParaBadgeCobro &&
    !bloqueadaCobroAnterior &&
    !bloqueadaNoContinuada &&
    (
      // "habilitado" significa que el plan fue habilitado manualmente, NO que fue cobrado/pagado.
      // Solo usar como "cobrada" los estados de pago real.
      ["cobrado", "pagado", "facturado"].includes(String(sesion?.renovacion_estado || "").toLowerCase()) ||
      sesion?.metadata?.cobro_pagado ||
      sesion?.metadata?.pago_aplicado ||
      sesion?.metadata?.evaluacion_cobro_pagado ||
      // Solo solicitudes ligadas a ESTA sesión de renovación específica, con pago nuevo.
      // Sin sesion_id, el pago de la quincena anterior (estado="habilitado" o aún "cobrado")
      // matchearía en la próxima renovación porque comparten paciente_terapia_id.
      solicitudes.some((s) =>
        (s.sesion_id === sesion.id || s.paciente_terapia_id === sesion.paciente_terapia_id && s.sesion_id === sesion.id) &&
        ["cobrado", "pagado", "facturado"].includes(String(s.estado || "").toLowerCase())
      )
    )
  );
  // Para evaluaciones iniciales: la viñeta “Pendiente por cobrar” solo aparece si ya existe
  // una solicitud de cobro enviada. cobro_requerido=true solo indica que SE PUEDE solicitar,
  // no que ya se solicitó. El bot�n "Enviar requerimiento" debe presionarse primero.
  const esEvaluacionSinSolicitudEnviada =
    (esEvaluacionInicialSesion(sesion) || Boolean(sesion?.metadata?.bloqueada_por_evaluacion_pendiente)) &&
    !sesion?.metadata?.solicitud_id &&
    // 'pendiente' por si solo no cuenta como solicitud enviada
    !["enviado","convertido_cxc","cobrado","pagado","habilitado"].includes(String(sesion?.renovacion_estado||"").toLowerCase());

  const cobroPendienteModal = Boolean(
    !cobroPagadoModal &&
    !bloqueadaCobroAnterior &&
    !bloqueadaNoContinuada &&
    !esEvaluacionSinSolicitudEnviada &&
    (
      sesion?.cobro_requerido ||
      // estadoCobroActivo y solicitud_id solo aplican para renovaciones o evaluaciones.
      // Una sesión normal puede tener renovacion_estado="enviado" residual de cuando era
      // renovación y fue convertida a borrador — sin esta guardia muestra "Pendiente por cobrar"
      // incorrectamente en sesiones normales.
      ((renovacion || esEvaluacionInicialSesion(sesion) || sesion?.metadata?.cobro_solicitado_sin_pago === true) && (
        estadoCobroActivo(sesion?.renovacion_estado) ||
        sesion?.metadata?.solicitud_id ||
        sesion?.metadata?.cobro_solicitado_sin_pago
      ))
    )
  );

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-slate-950/50 px-3 py-4 backdrop-blur-sm sm:items-center">
      <div className="my-auto w-full max-w-3xl overflow-hidden rounded-[1.4rem] bg-white shadow-2xl">
        <div className="relative overflow-hidden bg-slate-950 px-5 py-4 text-white">
          <div
            className="absolute inset-y-0 left-0 w-1.5"
            style={{ backgroundColor: colorEstadoFinal }}
          />

          <div className="flex items-start justify-between gap-3 pl-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-300">
                  {renovacion ? "Renovación" : "Sesión"}
                </p>
                <span
                  className="rounded-full px-2.5 py-1 text-[10px] font-black"
                  style={{ backgroundColor: colorEstadoFinal, color: colorTexto(colorEstadoFinal) }}
                >
                  {sesion.estado_nombre || "Sin estado"}
                </span>
              </div>

              <h2 className="mt-1 truncate text-2xl font-black leading-tight">
                {paciente?.nombre || "Paciente"}
              </h2>

              <p className="mt-1 truncate text-sm font-semibold text-slate-300">
                {terapia?.nombre || "Terapia"} · {terapeutasTexto}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-xl bg-white/10 px-3 py-2 text-xs font-black hover:bg-white/20"
            >
              Cerrar
            </button>
          </div>
        </div>

        <div className="max-h-[calc(100vh-145px)] space-y-3 overflow-y-auto bg-slate-100 p-3">
          <div className="rounded-[1.2rem] border border-slate-200 bg-white p-3 shadow-sm">
            <div className="flex justify-center">
              <div className="rounded-2xl bg-slate-950 px-4 py-2 text-center text-white shadow-lg">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
                  Plan / sesión
                </p>
                <p className="mt-1 text-base font-black">
                  {detallePlanSesionModal}
                </p>
              </div>
            </div>

            {(cobroPendienteModal || cobroPagadoModal) && (
              <div className={`mx-auto mt-3 w-fit rounded-full px-3 py-1.5 text-xs font-black ${
                cobroPagadoModal
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                  : "bg-orange-50 text-orange-700 ring-1 ring-orange-200"
              }`}>
                {cobroPagadoModal ? "Cobrada" : "Pendiente por cobrar"}
              </div>
            )}

            <h3 className="mt-3 text-center text-xl font-black text-slate-950">
              {formatearFechaLarga(sesion.fecha)}
            </h3>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <InfoVisual
                icono="🧒"
                label="Terapia"
                value={terapia?.nombre || "-"}
              />
              <InfoVisual
                icono="🧑‍⚕️"
                label="Terapeuta(s)"
                value={terapeutasTexto || "-"}
              />
              <InfoVisual
                icono="📅"
                label="Sesión"
                value={`${formatearFechaLarga(sesion.fecha)}\n${rango || "Sin horario"}`}
              />
              <InfoVisual
                icono="✅"
                label="Estado / fecha"
                value={`${sesion.estado_nombre || "-"}\nInicio del plan\n${formatearFechaLarga(sesion.metadata?.fecha_inicio_asignacion)}`}
                alerta={estadoBloqueado}
                color={colorEstadoFinal}
              />
            </div>
          </div>

          {(sesion.bloqueada_por_prorroga || sesion.metadata?.bloqueada_por_prorroga) && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm font-black text-amber-800">
              Cubierta por Prórroga/Suspensión activa: {sesion.metadata?.prorroga_motivo || "Sin motivo"} · {sesion.metadata?.prorroga_desde} → {sesion.metadata?.prorroga_hasta}
            </div>
          )}

          {!bloqueadaCobroAnterior && sesion.metadata?.advertencia_cobro_anterior && !sesion.metadata?.cobro_anterior_pagado && (
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-3 text-sm font-black text-orange-800">
              La sesión anterior sigue pendiente de pago. Podés continuar, pero esta advertencia queda visible hasta que se cobre.
            </div>
          )}

          {bloqueadaNoContinuada ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-500">Sesión anterior no continuada</p>
              <h3 className="mt-1 text-2xl font-black text-slate-900">Sesión bloqueada</h3>
              <p className="mt-3 text-sm font-bold text-slate-600">
                Hay una sesión anterior pendiente de operar o reprogramar. Primero resolvé esa sesión antes de avanzar.
              </p>
            </div>
          ) : bloqueadaCobroAnterior ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-500">Cobro anterior pendiente</p>
              <h3 className="mt-1 text-2xl font-black text-slate-900">Sesión bloqueada</h3>
              <p className="mt-3 text-sm font-bold text-slate-600">
                Hay una sesión anterior con cobro pendiente. Esta sesión no debería trabajarse hasta resolver el pago o solicitar autorización de cobro para continuar.
              </p>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={onContinuarSinCobrarAnterior}
                  className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white"
                >
                  Sí, continuar y cambiar estados
                </button>
              </div>

              <p className="mt-3 rounded-xl bg-white p-3 text-xs font-bold text-slate-500">
                No se crea otro requerimiento. Solo se permite operar esta sesión con la advertencia visible.
              </p>
            </div>
          ) : bloqueadaEvaluacion ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-500">{evaluacionPagada ? "Evaluación inicial pagada" : "Evaluación inicial pendiente"}</p>
              <h3 className="mt-1 text-2xl font-black text-slate-900">{evaluacionPagada ? `Pagada el ${formatearFechaCortaFlexible(fechaPagoEvaluacion)}` : "Sesión bloqueada"}</h3>
              <p className="mt-3 text-sm font-bold text-slate-600">
                {evaluacionPagada
                  ? "La evaluación ya está pagada, pero todavía no está marcada como realizada. Podés usar esta casilla para iniciarla o reprogramarla para hoy/fecha futura."
                  : "Este paciente todavía no tiene marcada la evaluación inicial como realizada. No se puede cambiar estado ni consumir sesión hasta resolverla."}
              </p>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setMostrarContactos(!mostrarContactos)}
                  className="rounded-xl bg-emerald-600 px-4 py-3 text-center text-sm font-black text-white"
                >
                  Contactar por WhatsApp
                </button>

                <button
                  type="button"
                  onClick={onConvertirEvaluacion}
                  className="rounded-xl bg-orange-500 px-4 py-3 text-sm font-black text-white"
                >
                  {evaluacionPagada ? "Iniciar evaluación en esta casilla" : "Usar esta casilla como evaluación"}
                </button>

                {evaluacionPagada && (
                  <button
                    type="button"
                    onClick={() => onReprogramar({
                      id: "evaluacion_reprogramada",
                      nombre: "Evaluación reprogramada",
                      codigo: "evaluacion_reprogramada",
                      color: "#22c55e",
                      metadata: { cobra: false, consume_sesion: false, prorrogable: true, requiere_comentario: false },
                    })}
                    className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white sm:col-span-2"
                  >
                    Reprogramar evaluación
                  </button>
                )}
              </div>

              {mostrarContactos && (
                <div className="mt-3 rounded-xl bg-white p-3">
                  {contactosWhatsapp.length ? (
                    <div className="grid gap-2">
                      {contactosWhatsapp.map((c) => (
                        <a
                          key={`${c.rol}-${c.telefonoNormalizado}`}
                          href={`https://wa.me/${c.telefonoNormalizado}?text=${mensajeWhatsApp}`}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-black text-emerald-700"
                        >
                          {c.rol}: {c.nombre} · {c.telefono}
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm font-black text-slate-500">Sin número guardado para responsables.</p>
                  )}
                </div>
              )}

              <p className="mt-3 rounded-xl bg-white p-3 text-xs font-bold text-slate-500">
                {evaluacionPagada ? "No se habilitarán sesiones normales hasta marcar la evaluación como realizada." : "Si la evaluación original ya pasó y ahora vendrá otro día, usa “Usar esta casilla como evaluación”. No se habilitarán sesiones anteriores."}
              </p>
            </div>
          ) : evaluacionPagadaPasada ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              {sesion?.metadata?.fecha_reprogramacion || String(sesion?.estado_codigo||"").toLowerCase() === "evaluacion_reprogramada" ? (
                <>
                  <p className="text-[10px] font-black uppercase tracking-[0.25em] text-emerald-700">Evaluación reprogramada</p>
                  <h3 className="mt-1 text-2xl font-black text-slate-900">Reprogramada al {formatearFechaCortaFlexible(sesion.metadata.fecha_reprogramacion)}</h3>
                  <p className="mt-3 text-sm font-bold text-slate-600">La evaluación ya fue reagendada. Las sesiones del plan empezarán después de que se complete.</p>
                </>
              ) : (
              <>
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-emerald-700">Evaluación inicial pagada</p>
              <h3 className="mt-1 text-2xl font-black text-slate-900">Pagada el {formatearFechaCortaFlexible(fechaPagoEvaluacion)}</h3>
              <p className="mt-3 text-sm font-bold text-slate-600">
                La fecha original de esta evaluación ya pasó. No conviene marcarla como realizada en una semana anterior; usá una casilla de hoy o una fecha futura.
              </p>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={onConvertirEvaluacion}
                  className="rounded-xl bg-emerald-600 px-4 py-3 text-sm font-black text-white"
                >
                  Iniciar evaluación en esta casilla
                </button>

                <button
                  type="button"
                  onClick={() => onReprogramar({
                    id: "evaluacion_reprogramada",
                    nombre: "Evaluación reprogramada",
                    codigo: "evaluacion_reprogramada",
                    color: "#22c55e",
                    metadata: { cobra: false, consume_sesion: false, prorrogable: true, requiere_comentario: false },
                  })}
                  className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white"
                >
                  Reprogramar evaluación
                </button>
              </div>

              <p className="mt-3 rounded-xl bg-white p-3 text-xs font-bold text-slate-500">
                Las sesiones normales seguirán bloqueadas hasta que la evaluación se marque como realizada.
              </p>
              </>
              )}
            </div>
          ) : estadoBloqueado ? (
            <div className="rounded-2xl border border-emerald-200 p-4" style={{ backgroundColor: colorEstadoFinal, color: colorTexto(colorEstadoFinal) }}>
              <p className="text-[10px] font-black uppercase tracking-[0.25em] opacity-80">Estado final</p>
              <h3 className="mt-1 text-2xl font-black">{sesion.estado_nombre || "Sesión cerrada"}</h3>
              <p className="mt-3 text-sm font-black">
                {planTexto(plan, sesion)} · {sesionTexto(plan, sesion) || "Sesión"} cambió a este estado el {fechaHoraCierreSesion(sesion)}{rango ? ` · Horario de sesión ${rango}` : ""}.
              </p>
              <p className="mt-4 rounded-xl bg-white/20 p-3 text-sm font-bold">
                Para cambiar este estado, debés comunicarte con el propietario o administrador autorizado.
              </p>
            </div>
          ) : evaluacionConCobroPendiente(sesion) ? (
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4">
              {(sesion?.metadata?.solicitud_id || ["enviado","convertido_cxc","cobrado","pagado","habilitado"].includes(String(sesion?.renovacion_estado||"").toLowerCase())) ? (
                <>
                  <p className="text-[10px] font-black uppercase tracking-[0.25em] text-orange-700">Requerimiento enviado</p>
                  <h3 className="mt-1 text-lg font-black text-slate-900">Pendiente de cobro</h3>
                  <p className="mt-2 text-sm font-bold text-orange-800">
                    El requerimiento ya fue enviado. Coordiná el pago con la familia antes de iniciar la evaluación.
                  </p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setMostrarContactos(!mostrarContactos)}
                      className="rounded-xl bg-emerald-600 px-4 py-3 text-sm font-black text-white"
                    >
                      Contactar familia
                    </button>
                    <button
                      type="button"
                      onClick={() => { onClose(); window.dispatchEvent(new CustomEvent("montekido:navigate", { detail: { pantalla: "montekido_cobros" } })); }}
                      className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white"
                    >
                      Ir a cobros
                    </button>
                  </div>
                  {mostrarContactos && (
                    <div className="mt-3 rounded-xl bg-white p-3">
                      {contactosWhatsapp.length ? (
                        <div className="grid gap-2">
                          {contactosWhatsapp.map((c) => (
                            <a
                              key={`${c.rol}-${c.telefonoNormalizado}`}
                              href={`https://wa.me/${c.telefonoNormalizado}?text=${mensajeWhatsApp}`}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-black text-emerald-700"
                            >
                              {c.rol}: {c.nombre} · {c.telefono}
                            </a>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm font-black text-slate-500">Sin número guardado para responsables.</p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="text-sm font-black text-orange-800">
                    Antes de iniciar la evaluación se debe enviar el requerimiento de cobro.
                  </p>
                  <button type="button" onClick={onSolicitarCobro} className="mt-4 h-10 rounded-xl bg-orange-500 px-4 text-xs font-black text-white">
                    Enviar requerimiento de cobro
                  </button>
                </>
              )}
            </div>
          ) : renovacion ? (
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4">
              {esPlanMensualQuincenalSemanal ? (
                <>
                  <div className="mb-3 flex items-center gap-2">
                    <p className="text-sm font-black text-orange-800">
                      {cobroPagadoModal
                        ? "El cobro ya fue procesado. Habilitá el siguiente período."
                        : cobradoSinPagar
                          ? "Requerimiento enviado. Podés habilitar el plan aunque aún no se haya cobrado."
                          : "Al final del período. Enviá el requerimiento de cobro y después habilitá el siguiente período."}
                    </p>
                    {cobradoSinPagar && !cobroPagadoModal && (
                      <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-700">Sin pagar aún</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!cobradoSinPagar && !cobroPagadoModal && (
                      <button type="button" onClick={onSolicitarCobro} className="h-10 rounded-xl bg-orange-500 px-4 text-xs font-black text-white">
                        Enviar requerimiento de cobro
                      </button>
                    )}
                    {(cobradoSinPagar || cobroPagadoModal) && (
                      <button type="button" onClick={onHabilitar} className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white">
                        Habilitar siguiente período
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm font-black text-orange-800">
                    Este paciente ya llegó al final del plan. Primero solicitá cobro y después habilitá el nuevo plan.
                  </p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <button type="button" onClick={onSolicitarCobro} className="h-10 rounded-xl bg-orange-500 px-4 text-xs font-black text-white">
                      Enviar requerimiento de cobro
                    </button>
                    <button type="button" onClick={onHabilitar} className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white">
                      Habilitar plan
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (sesion.bloqueada_por_prorroga || sesion.metadata?.bloqueada_por_prorroga) ? (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-600">
              <p>Esta sesión está cubierta por una Prórroga/Suspensión activa.</p>
              {sesion.prorrogable && (
                <button
                  type="button"
                  onClick={() => onReprogramar({
                    id: "prorroga_suspension",
                    nombre: "Reposición autorizada",
                    codigo: "reposicion_autorizada",
                    color: "#0ea5e9",
                    metadata: {
                      cobra: false,
                      consume_sesion: false,
                      prorrogable: true,
                      requiere_comentario: false,
                    },
                  })}
                  className="h-10 rounded-xl bg-cyan-600 px-4 text-xs font-black text-white hover:bg-cyan-700"
                >
                  Reagendar reposición
                </button>
              )}
              <p className="text-xs">Para cambiar todo el rango, abrí Configuración → Prórrogas / suspensiones.</p>
            </div>
          ) : (
            <>
              <textarea
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
                placeholder="Comentario opcional del cambio de estado..."
                className="min-h-14 w-full resize-none rounded-2xl border border-slate-200 bg-white p-3 text-xs font-semibold outline-none focus:border-cyan-500"
              />

              <div className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-black uppercase tracking-wide text-slate-500">Cambiar estado</p>
                  <p className="text-[10px] font-bold text-slate-400">Poné el mouse encima para ver la configuración</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {estados.map((estado) => {
                    const regla = estadoRegla(estado);
                    const codigo = codigoEstado(estado);
                    const actual = codigo === sesion.estado_codigo;
                    const color = colorEstadoCatalogo(estado, estado.color || "#3b82f6");
                    const tooltip = [
                      estado.nombre,
                      regla.cobra ? "Cobra sesión" : "No cobra",
                      regla.consume ? "Consume sesión" : "No consume",
                      regla.prorroga ? "Puede gestionar prórroga" : "No prorroga",
                      regla.bloquea ? "Bloquea cambio posterior" : "No bloquea cambio",
                      regla.requiereAutorizacion ? "Requiere autorización" : "No requiere autorización",
                    ].join(" • ");

                    return (
                      <button
                        key={estado.id}
                        type="button"
                        title={tooltip}
                        onClick={() => regla.prorroga ? onReprogramar(estado) : onEstado(estado)}
                        className={`group relative inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-black transition hover:-translate-y-0.5 hover:shadow-md ${
                          actual
                            ? "border-cyan-300 bg-cyan-50 text-cyan-800"
                            : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-white"
                        }`}
                      >
                        <span className="h-3 w-3 rounded-full shadow-sm" style={{ backgroundColor: color }} />
                        <span>{estado.nombre}</span>
                        {actual && <span className="rounded-full bg-cyan-600 px-1.5 py-0.5 text-[9px] text-white">Actual</span>}

                        <span className="pointer-events-none absolute bottom-full left-0 z-50 mb-2 hidden w-60 rounded-xl bg-slate-950 p-3 text-left text-[11px] font-bold leading-relaxed text-white shadow-xl group-hover:block">
                          <span className="mb-1 block text-xs font-black">{estado.nombre}</span>
                          <span className="block">{regla.cobra ? "✓ Cobra sesión" : "✕ No cobra"}</span>
                          <span className="block">{regla.consume ? "✓ Consume sesión" : "✕ No consume"}</span>
                          <span className="block">{regla.prorroga ? "✓ Gestiona prórroga" : "✕ No prorroga"}</span>
                          <span className="block">{regla.bloquea ? "✓ Bloquea cambio posterior" : "✕ No bloquea"}</span>
                          <span className="block">{regla.requiereAutorizacion ? "✓ Requiere autorización" : "✕ Sin autorización especial"}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ProrrogaEspecialModal({
  data,
  setData,
  paciente,
  terapia,
  esOwner = false,
  onClose,
  onRegistrarSinProrroga,
  onAutorizarEspecial,
  onIrAProrrogas,
}) {
  const fechaMin = data?.sesion?.fecha || "";
  const modelo = String(data?.reglas?.modeloLimite || "").toLowerCase();
  const esMensualEspecial = modelo === "dias";
  const tituloTipo = esMensualEspecial
    ? "Plan mensual"
    : modelo === "sin_saldo"
      ? "Sesión individual"
      : "Plan por sesiones";
  const aviso = esMensualEspecial
    ? "Este plan es mensual: por regla general no acumula ni prorroga días, aunque la ausencia sea justificada. Solo un owner/admin debe autorizar una reposición especial."
    : modelo === "sin_saldo"
      ? "Esta terapia es por sesiones individuales. Según configuración, la prórroga/reposición debe ser autorizada por owner/admin."
      : "Este plan no permite prórroga automática según configuración. Solo un owner/admin debe autorizar una reposición especial.";

  return (
    <div className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-slate-950/50 px-3 py-4 backdrop-blur-sm sm:items-center">
      <div className="my-auto w-full max-w-xl overflow-hidden rounded-[1.25rem] bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-5 py-4">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-orange-600">{tituloTipo}</p>
          <h2 className="text-xl font-black text-slate-950">{paciente?.nombre || "Paciente"}</h2>
          <p className="text-sm font-bold text-slate-500">
            {terapia?.nombre || "Terapia"} · Ausencia justificada
          </p>
        </div>

        <div className="max-h-[calc(100vh-150px)] space-y-4 overflow-y-auto p-4 sm:p-5">
          <div className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm font-bold text-orange-800">
            {aviso}
          </div>

          <div>
            <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
              Comentario / motivo
            </label>
            <textarea
              value={data.comentario || ""}
              onChange={(e) => setData((prev) => ({ ...prev, comentario: e.target.value }))}
              placeholder="Ej. No vino toda la semana por emergencia familiar..."
              className="min-h-24 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm font-semibold outline-none focus:border-cyan-500"
            />
          </div>

          {esOwner && (
            <>
              <div>
                <p className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500">Tipo de reposición especial</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setData((prev) => ({ ...prev, modo: "dia" }))}
                    className={`rounded-xl border px-3 py-2 text-xs font-black ${
                      data.modo === "dia" ? "border-cyan-500 bg-cyan-50 text-cyan-700" : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    1 día
                  </button>
                  <button
                    type="button"
                    onClick={() => setData((prev) => ({ ...prev, modo: "intervalo" }))}
                    className={`rounded-xl border px-3 py-2 text-xs font-black ${
                      data.modo === "intervalo" ? "border-orange-500 bg-orange-50 text-orange-700" : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    Intervalo de tiempo
                  </button>
                </div>
              </div>

              {data.modo === "dia" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <InputModal
                    label="Fecha especial opcional / vacío = siguiente día"
                    type="date"
                    min={fechaMin}
                    value={data.fecha}
                    onChange={(value) => setData((prev) => ({ ...prev, fecha: value }))}
                  />
                  <InputModal
                    label="Hora opcional"
                    type="time"
                    value={data.hora}
                    onChange={(value) => setData((prev) => ({ ...prev, hora: value }))}
                  />
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  <InputModal
                    label="Desde"
                    type="date"
                    min={fechaMin}
                    value={data.fechaDesde}
                    onChange={(value) => setData((prev) => ({ ...prev, fechaDesde: value }))}
                  />
                  <InputModal
                    label="Hasta"
                    type="date"
                    min={data.fechaDesde || fechaMin}
                    value={data.fechaHasta}
                    onChange={(value) => setData((prev) => ({ ...prev, fechaHasta: value }))}
                  />
                  <InputModal
                    label="Hora opcional"
                    type="time"
                    value={data.hora}
                    onChange={(value) => setData((prev) => ({ ...prev, hora: value }))}
                  />
                </div>
              )}
            </>
          )}

          <button
            type="button"
            onClick={onRegistrarSinProrroga}
            className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:bg-slate-50"
          >
            <p className="text-sm font-black text-slate-950">Registrar ausencia sin reposición</p>
            <p className="mt-1 text-xs font-bold text-slate-500">
              No cobra sesión individual, pero el mes sigue cobrado y no se acumula día.
            </p>
          </button>

          {esOwner ? (
            <button
              type="button"
              onClick={onAutorizarEspecial}
              className="w-full rounded-2xl bg-orange-500 p-4 text-left text-white transition hover:bg-orange-600"
            >
              <p className="text-sm font-black">Autorizar y reagendar</p>
              <p className="mt-1 text-xs font-bold text-orange-50">
                Si dejás fecha vacía, se repondrá el día siguiente. También podés elegir una fecha específica o intervalo.
              </p>
            </button>
          ) : (
            <button
              type="button"
              onClick={onIrAProrrogas}
              className="w-full rounded-2xl bg-orange-500 p-4 text-left text-white transition hover:bg-orange-600"
            >
              <p className="text-sm font-black">Ir a Prórrogas / Suspensiones</p>
              <p className="mt-1 text-xs font-bold text-orange-50">
                Solo un owner puede autorizar una reposición especial. Esta acción se gestiona desde Configuración → Prórrogas / Suspensiones.
              </p>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="h-10 w-full rounded-xl bg-slate-100 text-xs font-black text-slate-600 hover:bg-slate-200"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

function DecisionProrrogaModal({ sesion, estado, comentario = "", setComentario, paciente, terapia, onClose, onSiguienteDia, onReprogramar }) {
  const regla = estadoRegla(estado);
  const requiereComentario = Boolean(regla.requiereComentario);
  const comentarioLimpio = String(comentario || "").trim();
  const puedeContinuar = !requiereComentario || comentarioLimpio.length > 0;

  const handleSiguienteDia = () => {
    if (!puedeContinuar) return;
    onSiguienteDia(comentarioLimpio);
  };

  const handleReprogramar = () => {
    if (requiereComentario && !comentarioLimpio) return;
    onReprogramar(comentarioLimpio);
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-slate-950/50 px-3 py-4 backdrop-blur-sm sm:items-center">
      <div className="my-auto w-full max-w-lg overflow-hidden rounded-[1.25rem] bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-5 py-4">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Prórroga de sesión</p>
          <h2 className="text-xl font-black text-slate-950">{paciente?.nombre || "Paciente"}</h2>
          <p className="text-sm font-bold text-slate-500">
            {terapia?.nombre || "Terapia"} · Sesión {sesion?.numero_sesion || ""}
          </p>
        </div>

        <div className="space-y-3 p-4 sm:p-5">
          <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-3 text-xs font-bold text-cyan-800 sm:text-sm">
            Esta ausencia es prorrogable. Elegí si querés que el sistema la mueva automáticamente al siguiente día del plan o si querés escoger una fecha libre manualmente.
          </div>

          {requiereComentario && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-amber-700">
                Comentario requerido
              </p>
              <p className="mt-1 text-xs font-bold text-amber-700">
                La configuración de este estado exige comentario/autorización antes de reprogramar.
              </p>
              <textarea
                value={comentario}
                onChange={(e) => setComentario?.(e.target.value)}
                placeholder="Escribí el motivo o autorización..."
                className="mt-3 min-h-24 w-full resize-none rounded-2xl border border-amber-200 bg-white p-3 text-sm font-semibold text-slate-800 outline-none focus:border-amber-500"
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleSiguienteDia}
            disabled={!puedeContinuar}
            className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <p className="text-sm font-black text-slate-950">Usar siguiente día del plan</p>
            <p className="mt-1 text-xs font-bold text-slate-500">
              Crea la reposición automáticamente para el día siguiente calendario.
            </p>
          </button>

          <button
            type="button"
            onClick={handleReprogramar}
            disabled={!puedeContinuar}
            className="w-full rounded-2xl bg-cyan-600 p-4 text-left text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <p className="text-sm font-black">Reprogramar en un día libre</p>
            <p className="mt-1 text-xs font-bold text-cyan-50">
              Elegís una fecha libre, por ejemplo viernes, y se crea una sesión de reposición.
            </p>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-10 w-full rounded-xl bg-slate-100 text-xs font-black text-slate-600 hover:bg-slate-200"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

function ReprogramarSesionModal({ data, setData, paciente, terapia, sesionesHistoricas = [], onClose, onGuardar }) {
  const fechaMin = data?.sesion?.fecha || "";

  const diasLibres = useMemo(() => {
    if (!data?.sesion?.fecha) return [];

    const ocupadas = new Set(
      sesionesHistoricas
        .filter((s) => s.paciente_terapia_id === data.sesion.paciente_terapia_id && s.id !== data.sesion.id)
        .map((s) => s.fecha)
    );

    const base = new Date(`${data.sesion.fecha}T12:00:00`);
    const libres = [];

    for (let i = 1; i <= 21; i += 1) {
      const d = addDays(base, i);
      const iso = dateKey(d);

      if (!ocupadas.has(iso)) {
        libres.push({
          iso,
          label: new Intl.DateTimeFormat("es-SV", {
            weekday: "short",
            day: "2-digit",
            month: "short",
          }).format(d),
        });
      }

      if (libres.length >= 8) break;
    }

    return libres;
  }, [data?.sesion, sesionesHistoricas]);

  const elegirDiaLibre = (iso) => {
    setData((prev) => ({ ...prev, fecha: iso }));
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-slate-950/50 px-3 py-4 backdrop-blur-sm sm:items-center">
      <div className="my-auto w-full max-w-2xl overflow-hidden rounded-[1.25rem] bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-5 py-4">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Reprogramar sesión</p>
          <h2 className="text-xl font-black text-slate-950">{paciente?.nombre || "Paciente"}</h2>
          <p className="text-sm font-bold text-slate-500">{terapia?.nombre || "Terapia"} · Sesión {data?.sesion?.numero_sesion || ""}</p>
        </div>

        <div className="max-h-[calc(100vh-150px)] space-y-3 overflow-y-auto p-4 sm:p-5">
          <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-3 text-xs font-bold text-cyan-800 sm:text-sm">
            Elegí uno de los días libres o escribí una fecha manual. La reposición queda como borrador y no consume otra sesión.
          </div>

          <div>
            <p className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500">Días libres sugeridos</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {diasLibres.map((dia) => (
                <button
                  key={dia.iso}
                  type="button"
                  onClick={() => elegirDiaLibre(dia.iso)}
                  className={`rounded-xl border px-2 py-1.5 text-[11px] font-black transition ${
                    data.fecha === dia.iso
                      ? "border-cyan-500 bg-cyan-50 text-cyan-700"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="block capitalize">{dia.label}</span>
                  <span className="block text-[10px] font-bold text-slate-400">{dia.iso}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <InputModal
              label="Fecha de reposición"
              type="date"
              min={fechaMin}
              value={data.fecha}
              onChange={(value) => setData((prev) => ({ ...prev, fecha: value }))}
            />

            <InputModal
              label="Hora opcional"
              type="time"
              value={data.hora}
              onChange={(value) => setData((prev) => ({ ...prev, hora: value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Comentario</label>
            <textarea
              value={data.comentario || ""}
              onChange={(e) => setData((prev) => ({ ...prev, comentario: e.target.value }))}
              placeholder="Motivo o autorización..."
              className="min-h-24 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm font-semibold outline-none focus:border-cyan-500"
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={!data.fecha}
              onClick={onGuardar}
              className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white disabled:opacity-40"
            >
              Crear reposición
            </button>
            <button type="button" onClick={onClose} className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700">
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function InputModal({ label, value, onChange, type = "text", min }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>
      <input
        type={type}
        min={min}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-cyan-500"
      />
    </div>
  );
}

function SemanaSelectorModal({ semanaActual, mes, setMes, onSelect, onClose }) {
  const semanas = useMemo(() => semanasDelMes(mes), [mes]);
  const actualISO = dateKey(semanaActual);

  const cambiarMes = (delta) => {
    const d = parseISODate(mes);
    d.setMonth(d.getMonth() + delta);
    d.setDate(1);
    setMes(dateKey(d));
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-slate-950/50 px-3 py-3 backdrop-blur-sm sm:items-center">
      <div className="my-auto flex max-h-[calc(100vh-24px)] w-full max-w-xl flex-col overflow-hidden rounded-[1.25rem] bg-white shadow-2xl">
        <div className="shrink-0 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Buscar semana</p>
              <h2 className="text-lg font-black text-slate-950 sm:text-xl">Elegir semana de agenda</h2>
              <p className="text-xs font-bold text-slate-500 sm:text-sm">Seleccioná mes/año y luego la semana.</p>
            </div>
            <button type="button" onClick={onClose} className="h-8 rounded-xl bg-slate-100 px-3 text-xs font-black text-slate-600 hover:bg-slate-200">
              Cerrar
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          <div className="grid grid-cols-[auto_1fr_auto] items-end gap-2">
            <button type="button" onClick={() => cambiarMes(-1)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-700 hover:bg-slate-50">
              ← Mes
            </button>

            <InputModal
              label="Mes / año"
              type="month"
              value={String(mes || "").slice(0, 7)}
              onChange={(value) => setMes(`${value}-01`)}
            />

            <button type="button" onClick={() => cambiarMes(1)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-700 hover:bg-slate-50">
              Mes →
            </button>
          </div>

          <div className="grid gap-2">
            {semanas.map((semana) => (
              <button
                key={semana.iso}
                type="button"
                onClick={() => onSelect(semana.iso)}
                className={`rounded-2xl border p-3 text-left transition ${
                  semana.iso === actualISO
                    ? "border-cyan-400 bg-cyan-50 text-cyan-900"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <p className="text-sm font-black">{semana.label}</p>
                <p className="mt-1 text-xs font-bold text-slate-500">
                  Lunes {semana.iso} → Domingo {dateKey(semana.fin)}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function NuevoPlanModal({ data, setData, paciente, precios, terapias, planes, onClose, onGuardar }) {
  const preciosActivos = (precios || []).filter((p) => p.activo !== false);
  const diasSeleccionados = normalizarArray(data.dias_autorizados);

  const toggleDia = (dia) => {
    setData((prev) => {
      const actual = normalizarArray(prev.dias_autorizados);
      const existe = actual.includes(dia);
      return {
        ...prev,
        dias_autorizados: existe ? actual.filter((x) => x !== dia) : [...actual, dia],
      };
    });
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-slate-950/50 px-3 py-3 backdrop-blur-sm sm:items-center">
      <div className="my-auto flex max-h-[calc(100vh-24px)] w-full max-w-2xl flex-col overflow-hidden rounded-[1.25rem] bg-white shadow-2xl">
        <div className="shrink-0 border-b border-slate-200 px-5 py-4">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Habilitar plan nuevo</p>
          <h2 className="text-xl font-black text-slate-950">{paciente?.nombre || "Paciente"}</h2>
          <p className="text-sm font-bold text-slate-500">
            Se cancelará el plan anterior y se creará una nueva asignación.
          </p>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <div>
            <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Nuevo plan / precio</label>
            <select
              value={data.terapia_plan_precio_id || ""}
              onChange={(e) => {
                const precio = preciosActivos.find((p) => p.id === e.target.value);
                setData((prev) => ({
                  ...prev,
                  terapia_plan_precio_id: e.target.value,
                  terapia_id: precio?.terapia_id || prev.terapia_id,
                }));
              }}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-cyan-500"
            >
              <option value="">Seleccionar plan...</option>
              {preciosActivos.map((precio) => {
                const terapia = terapias[precio.terapia_id];
                const plan = planes[precio.plan_base_id];
                return (
                  <option key={precio.id} value={precio.id}>
                    {terapia?.nombre || "Terapia"} · {plan?.nombre || "Plan"} · ${Number(precio.precio || 0).toFixed(2)}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <InputModal
              label="Fecha inicio"
              type="date"
              value={data.fecha_inicio}
              onChange={(value) => setData((prev) => ({ ...prev, fecha_inicio: value }))}
            />

            <InputModal
              label="Hora preferida"
              type="time"
              value={data.hora_preferida}
              onChange={(value) => setData((prev) => ({ ...prev, hora_preferida: value }))}
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500">Días autorizados</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DIAS.map((dia) => (
                <button
                  key={dia.key}
                  type="button"
                  onClick={() => toggleDia(dia.key)}
                  className={`rounded-xl border px-3 py-2 text-xs font-black ${
                    diasSeleccionados.includes(dia.key)
                      ? "border-cyan-500 bg-cyan-50 text-cyan-800"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {dia.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Comentario</label>
            <textarea
              value={data.comentario || ""}
              onChange={(e) => setData((prev) => ({ ...prev, comentario: e.target.value }))}
              placeholder="Motivo del cambio de plan..."
              className="min-h-20 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm font-semibold outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        <div className="shrink-0 grid gap-2 border-t border-slate-200 p-4 sm:grid-cols-2">
          <button type="button" onClick={onGuardar} className="h-11 rounded-xl bg-slate-950 px-4 text-xs font-black text-white">
            Guardar plan nuevo
          </button>
          <button type="button" onClick={onClose} className="h-11 rounded-xl bg-slate-100 px-4 text-xs font-black text-slate-600 hover:bg-slate-200">
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

function HabilitarPlanModal({ sesion, paciente, terapia, plan, onClose, onMismoPlan, onNuevoPlan }) {
  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-5 py-4">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Habilitar plan</p>
          <h2 className="text-xl font-black text-slate-950">{paciente?.nombre || "Paciente"}</h2>
          <p className="text-sm font-bold text-slate-500">{terapia?.nombre || "Terapia"} · {plan?.nombre || "Plan actual"}</p>
        </div>

        <div className="space-y-3 p-5">
          <button type="button" onClick={onMismoPlan} className="h-11 w-full rounded-xl bg-slate-950 text-xs font-black text-white">
            Seguir con el mismo plan
          </button>

          <button type="button" onClick={onNuevoPlan} className="h-11 w-full rounded-xl border border-cyan-200 bg-cyan-50 text-xs font-black text-cyan-800 hover:bg-cyan-100">
            Habilitar plan nuevo / cambiar configuración
          </button>

          <button type="button" onClick={onClose} className="h-10 w-full rounded-xl bg-white text-xs font-black text-slate-600">
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

function formatearFechaLarga(value) {
  if (!value) return "-";
  const raw = String(value).slice(0, 10);
  const d = new Date(`${raw}T12:00:00`);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("es-SV", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function InfoVisual({ icono, label, value, alerta = false, color = null }) {
  const lineas = String(value || "-").split("\n");

  return (
    <div className={`min-h-[96px] rounded-2xl border bg-white p-3 text-center shadow-sm ${alerta ? "border-orange-200" : "border-slate-200"}`}>
      <div className="text-3xl leading-none">{icono}</div>
      <p className="mt-2 text-[10px] font-black uppercase tracking-wide text-slate-600">
        {label}
      </p>

      <div className="mt-1 space-y-0.5">
        {lineas.map((linea, index) => (
          <p
            key={`${label}-${index}`}
            className={`${index === 0 ? "text-sm" : "text-[11px]"} font-black leading-tight ${alerta ? "text-orange-700" : "text-slate-950"}`}
            style={color && index === 0 ? { color } : undefined}
          >
            {linea || "-"}
          </p>
        ))}
      </div>
    </div>
  );
}

function InfoLine({ label, value, alerta = false }) {
  return (
    <div className={`grid gap-1 px-3 py-2.5 sm:grid-cols-[150px_1fr] ${alerta ? "bg-orange-50" : "bg-white"}`}>
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`break-words text-sm font-black ${alerta ? "text-orange-700" : "text-slate-900"}`}>
        {value || "-"}
      </p>
    </div>
  );
}

function Info({ label, value, alerta = false }) {
  return (
    <div className={`rounded-2xl border p-3 ${alerta ? "border-orange-200 bg-orange-50" : "border-slate-200 bg-slate-50"}`}>
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 truncate text-sm font-black ${alerta ? "text-orange-700" : "text-slate-900"}`}>{value || "-"}</p>
    </div>
  );
}
