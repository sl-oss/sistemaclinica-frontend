import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";
import * as XLSX from "xlsx";

function getEmpresaId() {
  const empresa = JSON.parse(localStorage.getItem("empresa") || "null");
  return empresa?.id || null;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysISO(fecha, days) {
  const d = new Date(`${fecha}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function fmtFecha(value) {
  if (!value) return "-";
  const d = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return new Intl.DateTimeFormat("es-SV", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

function getMeta(item) {
  const meta = item?.metadata || {};
  if (typeof meta === "string") {
    try {
      return JSON.parse(meta);
    } catch {
      return {};
    }
  }
  return meta || {};
}

function codigoEstado(estado) {
  return estado?.codigo || estado?.nombre?.toLowerCase()?.replaceAll(" ", "_") || "";
}

function pickBool(meta, keys, fallback = false) {
  for (const key of keys) {
    if (typeof meta?.[key] === "boolean") return meta[key];
    if (meta?.[key] === "true") return true;
    if (meta?.[key] === "false") return false;
  }
  return fallback;
}

function estadoReglaDesdeCatalogo(estado) {
  const codigo = codigoEstado(estado);
  const meta = getMeta(estado);

  const fallback =
    ["realizada", "asistio", "asistió", "terapia_tomada", "sesion_terminada", "terapia_terminada"].includes(codigo)
      ? { tipoAsistencia: "presente", asistencia: true, cobra: true, consume: true, finaliza: true }
      : ["ausente_justificada", "cancelada_justificada", "prorroga_autorizada"].includes(codigo)
        ? { tipoAsistencia: "ausencia_justificada", asistencia: true, cobra: false, consume: false, finaliza: true }
        : ["ausente_sin_justificar", "no_confirmo", "no_asistio"].includes(codigo)
          ? { tipoAsistencia: "ausencia_sin_justificar", asistencia: true, cobra: true, consume: true, finaliza: true }
          : { tipoAsistencia: "ninguna", asistencia: false, cobra: false, consume: false, finaliza: false };

  // Si el codigo del estado ya clasifico el tipo, usarlo directamente.
  // Solo recurrir a meta si no hay clasificacion por codigo.
  const tipoAsistencia =
    meta.tipo_asistencia ||
    meta.asistencia_tipo ||
    (fallback.tipoAsistencia !== "ninguna"
      ? fallback.tipoAsistencia
      : pickBool(meta, ["cuenta_asistencia", "asistencia", "llego"], false)
        ? "presente"
        : "ninguna");

  return {
    tipoAsistencia,
    asistencia: tipoAsistencia !== "ninguna" || pickBool(meta, ["cuenta_asistencia", "asistencia", "llego"], fallback.asistencia),
    cobra: pickBool(meta, ["cobra_sesion", "cobra", "se_cobra"], fallback.cobra),
    consume: pickBool(meta, ["consume_sesion", "consume"], fallback.consume),
    finaliza: pickBool(meta, ["finaliza_sesion", "estado_final"], fallback.finaliza),
    bloquearCambios: pickBool(meta, ["bloquear_cambios", "estado_final"], fallback.finaliza),
  };
}

function estadoReglaSesion(sesion, estados = []) {
  const meta = getMeta(sesion);
  const estado = estados.find((e) => codigoEstado(e) === String(sesion.estado_codigo || "").toLowerCase())
    || estados.find((e) => String(e.nombre || "").toLowerCase() === String(sesion.estado_nombre || "").toLowerCase());

  const regla = estado ? estadoReglaDesdeCatalogo(estado) : estadoReglaDesdeCatalogo({
    codigo: sesion.estado_codigo,
    nombre: sesion.estado_nombre,
    metadata: meta,
  });

  const tipoAsistencia = meta.tipo_asistencia || meta.asistencia_tipo || regla.tipoAsistencia || "ninguna";

  return {
    ...regla,
    tipoAsistencia,
    asistencia: tipoAsistencia !== "ninguna" || meta.cuenta_asistencia === true || regla.asistencia === true,
    cobra: meta.cobra_sesion ?? meta.cobra ?? regla.cobra,
    consume: sesion.consume_sesion ?? meta.consume_sesion ?? regla.consume,
    finaliza: meta.finaliza_sesion ?? meta.estado_final ?? regla.finaliza,
    bloquearCambios: meta.bloquear_cambios ?? meta.estado_final ?? regla.bloquearCambios,
  };
}

function tipoLabel(tipo) {
  if (tipo === "presente") return "Asistencia";
  if (tipo === "ausencia_justificada") return "Ausencia justificada";
  if (tipo === "ausencia_sin_justificar") return "Ausencia sin justificar";
  return "No asistencia";
}

function tipoClase(tipo) {
  if (tipo === "presente") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (tipo === "ausencia_justificada") return "bg-amber-50 text-amber-700 border-amber-200";
  if (tipo === "ausencia_sin_justificar") return "bg-rose-50 text-rose-700 border-rose-200";
  return "bg-slate-100 text-slate-500 border-slate-200";
}

function sesionCodigo(sesion, plan) {
  const tipoPlan = String(plan?.tipo_plan || "").toLowerCase();

  if (sesion?.metadata?.es_evaluacion_inicial || sesion?.metadata?.tipo_cobro === "evaluacion_inicial") {
    return "EVAL";
  }

  if (tipoPlan === "mensual") return `M${sesion?.plan_numero || 1}-${sesion?.numero_sesion || 1}`;
  if (tipoPlan === "individual") return `S${sesion?.numero_sesion || 1}`;

  const total = sesion?.total_sesiones || plan?.cantidad_sesiones || 0;
  return `P${sesion?.plan_numero || 1}-${sesion?.numero_sesion || 1}/${total || "-"}`;
}


function CobroBadge({ label, color }) {
  const styles = {
    green: "bg-emerald-100 text-emerald-700",
    orange: "bg-amber-100 text-amber-700",
    blue: "bg-cyan-100 text-cyan-700",
    slate: "bg-slate-100 text-slate-500",
  };
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-black ${styles[color] || styles.slate}`}>
      {label}
    </span>
  );
}

export default function MontekidoAsistenciasPage({ contextoNavegacion }) {
  const empresaId = getEmpresaId();

  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState("");
  const [sesiones, setSesiones] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [terapias, setTerapias] = useState([]);
  const [terapeutas, setTerapeutas] = useState([]);
  const [planes, setPlanes] = useState([]);
  const [estados, setEstados] = useState([]);

  const [tab, setTab] = useState("presentes");
  const [fechaDesde, setFechaDesde] = useState(addDaysISO(todayISO(), -7));
  const [fechaHasta, setFechaHasta] = useState(todayISO());
  const [busqueda, setBusqueda] = useState("");
  const [terapeutaFiltro, setTerapeutaFiltro] = useState("todos");
  const [terapiaFiltro, setTerapiaFiltro] = useState("todos");
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [dropTerapeuta, setDropTerapeuta] = useState(false);
  const [dropTerapia, setDropTerapia] = useState(false);

  const cargar = async () => {
    if (!empresaId) return;

    setCargando(true);
    setMensaje("");

    const [
      sesionesRes,
      pacientesRes,
      terapiasRes,
      terapeutasRes,
      planesRes,
      estadosRes,
    ] = await Promise.all([
      supabase
        .schema("erp_montekido")
        .from("sesiones")
        .select("*")
        .eq("empresa_id", empresaId)
        .gte("fecha", fechaDesde)
        .lte("fecha", fechaHasta)
        .order("fecha", { ascending: false }),

      supabase
        .schema("erp_montekido")
        .from("pacientes")
        .select("*")
        .eq("empresa_id", empresaId),

      supabase
        .schema("erp_montekido")
        .from("terapias")
        .select("*")
        .eq("empresa_id", empresaId),

      supabase
        .schema("erp_montekido")
        .from("terapeutas")
        .select("*")
        .eq("empresa_id", empresaId),

      supabase
        .schema("erp_montekido")
        .from("planes_base")
        .select("*")
        .eq("empresa_id", empresaId),

      supabase
        .schema("erp_montekido")
        .from("catalogos")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("tipo", "estado_sesion")
        .eq("activo", true)
        .order("orden", { ascending: true }),
    ]);

    for (const res of [sesionesRes, pacientesRes, terapiasRes, terapeutasRes, planesRes, estadosRes]) {
      if (res.error) console.error(res.error);
    }

    if (sesionesRes.error) {
      setMensaje(sesionesRes.error.message || "No se pudieron cargar asistencias.");
      setSesiones([]);
    } else {
      setSesiones(sesionesRes.data || []);
    }

    setPacientes(pacientesRes.data || []);
    setTerapias(terapiasRes.data || []);
    setTerapeutas(terapeutasRes.data || []);
    setPlanes(planesRes.data || []);
    setEstados(estadosRes.data || []);

    setCargando(false);
  };



  // Determina el estado de cobro de una sesion para mostrarlo en la tabla
  const estadoCobroSesion = (sesion, regla) => {
    const ciclo = String(sesion.metadata?.ciclo_cobro || "").toLowerCase();
    const renovacion = String(sesion.renovacion_estado || sesion.metadata?.cobro_evaluacion_estado || "").toLowerCase();
    const pagados = ["cobrado", "pagado", "habilitado", "facturado"];
    const pendientes = ["pendiente", "enviado", "convertido_cxc"];

    // No cobra (ausencias sin reposicion, estados que no cobran)
    if (!regla.cobra && !sesion.cobro_requerido && !sesion.metadata?.solicitud_id) {
      return { label: "Sin cobro", color: "slate" };
    }

    // Ya fue cobrada
    if (pagados.includes(renovacion) || sesion.metadata?.pago_aplicado || sesion.metadata?.evaluacion_cobro_pagado) {
      return { label: "Cobrada", color: "green" };
    }

    // Pendiente de cobro (solicitud enviada pero no pagada)
    if (pendientes.includes(renovacion) || sesion.metadata?.solicitud_id || sesion.metadata?.cobro_solicitado_sin_pago) {
      return { label: "Pendiente", color: "orange" };
    }

    // Plan por sesiones activo (se cobra al renovar)
    if (ciclo === "renovacion" || sesion.metadata?.modelo_limite === "sesiones") {
      return { label: "Plan activo", color: "blue" };
    }

    // Plan mensual/quincenal/semanal activo
    if (["mensual", "quincenal", "semanal"].includes(ciclo)) {
      const labels = { mensual: "Mes activo", quincenal: "Quincena activa", semanal: "Semana activa" };
      return { label: labels[ciclo] || "Activo", color: "blue" };
    }

    // Por sesion individual - cobra pero no se ha solicitado
    if (regla.cobra) {
      return { label: "Pendiente", color: "orange" };
    }

    return { label: "Sin cobro", color: "slate" };
  };

  const exportarExcel = () => {
    const datos = filtradas.map((s) => ({
      "Fecha": s.fecha || "",
      "Paciente": s.paciente?.nombre || "-",
      "Terapia": s.terapia?.nombre || "-",
      "Terapeuta": s.terapeuta?.nombre || "-",
      "Sesion": s.codigoSesion || "-",
      "Estado": s.estado_nombre || "-",
      "Clasificacion": tipoLabel(s.regla.tipoAsistencia),
      "Hora": s.hora || "-",
      "Observaciones": s.observaciones || "",
    }));
    const ws = XLSX.utils.json_to_sheet(datos);
    ws["!cols"] = [{ wch: 14 }, { wch: 24 }, { wch: 22 }, { wch: 22 }, { wch: 12 }, { wch: 22 }, { wch: 22 }, { wch: 10 }, { wch: 30 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Asistencias");
    XLSX.writeFile(wb, `Asistencias_${fechaDesde}_${fechaHasta}.xlsx`);
  };

  const exportarPDF = () => {
    const filas = filtradas.map((s) => `
      <tr>
        <td>${s.fecha || ""}</td>
        <td>${s.paciente?.nombre || "-"}</td>
        <td>${s.terapia?.nombre || "-"}</td>
        <td>${s.terapeuta?.nombre || "-"}</td>
        <td>${s.codigoSesion || "-"}</td>
        <td>${s.estado_nombre || "-"}</td>
        <td>${tipoLabel(s.regla.tipoAsistencia)}</td>
      </tr>`).join("");
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Asistencias Montekido</title>
      <style>body{font-family:Arial,sans-serif;font-size:11px;margin:20px}h1{font-size:16px;margin-bottom:4px}
      p{font-size:11px;color:#555;margin:0 0 12px}table{width:100%;border-collapse:collapse}
      th{background:#0f172a;color:white;padding:6px 8px;text-align:left;font-size:10px}
      td{padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px}
      tr:nth-child(even) td{background:#f8fafc}</style></head>
      <body><h1>Reporte de Asistencias</h1>
      <p>Montekido &middot; Del ${fechaDesde} al ${fechaHasta} &middot; Presentes: ${resumen.presentes} | Justificadas: ${resumen.justificadas} | Sin justificar: ${resumen.sinJustificar}</p>
      <table><thead><tr><th>Fecha</th><th>Paciente</th><th>Terapia</th><th>Terapeuta</th><th>Sesion</th><th>Estado</th><th>Clasificacion</th></tr></thead>
      <tbody>${filas}</tbody></table></body></html>`;
    const v = window.open("", "_blank");
    v.document.write(html);
    v.document.close();
    v.focus();
    setTimeout(() => v.print(), 400);
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId, fechaDesde, fechaHasta]);

  useEffect(() => {
    const filtros = contextoNavegacion?.filtros || {};
    if (filtros.tab) setTab(filtros.tab);
    if (filtros.fecha_desde) setFechaDesde(filtros.fecha_desde);
    if (filtros.fecha_hasta) setFechaHasta(filtros.fecha_hasta);
  }, [contextoNavegacion?.ts]);

  const maps = useMemo(() => ({
    pacientes: Object.fromEntries(pacientes.map((x) => [x.id, x])),
    terapias: Object.fromEntries(terapias.map((x) => [x.id, x])),
    terapeutas: Object.fromEntries(terapeutas.map((x) => [x.id, x])),
    planes: Object.fromEntries(planes.map((x) => [x.id, x])),
  }), [pacientes, terapias, terapeutas, planes]);

  const filas = useMemo(() => {
    return sesiones
      .map((sesion) => {
        const paciente = maps.pacientes[sesion.paciente_id];
        const terapia = maps.terapias[sesion.terapia_id];
        const terapeuta = maps.terapeutas[sesion.terapeuta_id];
        const plan = maps.planes[sesion.plan_base_id];
        const regla = estadoReglaSesion(sesion, estados);
        const meta = getMeta(sesion);

        return {
          ...sesion,
          paciente,
          terapia,
          terapeuta,
          plan,
          regla,
          meta,
          codigoSesion: sesionCodigo(sesion, plan),
        };
      })
      .filter((sesion) => sesion.regla.asistencia || sesion.regla.finaliza || sesion.regla.tipoAsistencia !== "ninguna");
  }, [sesiones, maps, estados]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return filas.filter((sesion) => {
      const tipo = sesion.regla.tipoAsistencia;

      const pasaTab =
        tab === "todos" ||
        (tab === "presentes" && tipo === "presente") ||
        (tab === "ausencias" && ["ausencia_justificada", "ausencia_sin_justificar"].includes(tipo)) ||
        (tab === "justificadas" && tipo === "ausencia_justificada") ||
        (tab === "sin_justificar" && tipo === "ausencia_sin_justificar");

      const pasaTerapeuta = terapeutaFiltro === "todos" || sesion.terapeuta_id === terapeutaFiltro;
      const pasaTerapia = terapiaFiltro === "todos" || sesion.terapia_id === terapiaFiltro;

      const texto = [
        sesion.paciente?.nombre,
        sesion.terapia?.nombre,
        sesion.terapeuta?.nombre,
        sesion.estado_nombre,
        sesion.codigoSesion,
        sesion.observaciones,
      ].join(" ").toLowerCase();

      return pasaTab && pasaTerapeuta && pasaTerapia && (!q || texto.includes(q));
    });
  }, [filas, tab, busqueda, terapeutaFiltro, terapiaFiltro]);

  const resumen = useMemo(() => {
    const presentes = filas.filter((s) => s.regla.tipoAsistencia === "presente").length;
    const justificadas = filas.filter((s) => s.regla.tipoAsistencia === "ausencia_justificada").length;
    const sinJustificar = filas.filter((s) => s.regla.tipoAsistencia === "ausencia_sin_justificar").length;

    return {
      presentes,
      justificadas,
      sinJustificar,
      total: presentes + justificadas + sinJustificar,
    };
  }, [filas]);

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="shrink-0">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Montekido</p>
            <h1 className="text-xl font-black text-slate-950">Asistencias</h1>
          </div>

          {/* Searchbar estilo Odoo */}
          <div className="relative flex min-w-0 w-[420px] items-center border-b-2 border-slate-200 focus-within:border-cyan-500 transition-colors">
            <div className="flex flex-1 flex-wrap items-center gap-1 px-1 py-1">
              {tab !== "todos" && (
                <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-black text-cyan-700">
                  {tab === "presentes" ? "Presentes" : tab === "justificadas" ? "Justificadas" : "Sin justificar"}
                  <button type="button" onClick={() => setTab("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                </span>
              )}
              {terapeutaFiltro !== "todos" && (
                <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-black text-slate-700">
                  {terapeutas.find((t) => t.id === terapeutaFiltro)?.nombre || "Terapeuta"}
                  <button type="button" onClick={() => setTerapeutaFiltro("todos")} className="ml-0.5 text-slate-400 hover:text-slate-900">&times;</button>
                </span>
              )}
              {terapiaFiltro !== "todos" && (
                <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-black text-slate-700">
                  {terapias.find((t) => t.id === terapiaFiltro)?.nombre || "Terapia"}
                  <button type="button" onClick={() => setTerapiaFiltro("todos")} className="ml-0.5 text-slate-400 hover:text-slate-900">&times;</button>
                </span>
              )}
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onFocus={() => setDropdownAbierto(true)}
                placeholder="Buscar paciente, terapia, terapeuta..."
                className="flex-1 bg-transparent text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400 min-w-[160px] py-0.5"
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
                <div className="absolute left-0 top-full z-20 mt-1 min-w-[500px] rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="grid grid-cols-3 divide-x divide-slate-100">
                    <div className="p-4">
                      <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">Filtros</p>
                      {[
                        { label: "Presentes", value: "presentes" },
                        { label: "Aus. justificadas", value: "justificadas" },
                        { label: "Sin justificar", value: "sin_justificar" },
                        { label: "Todos", value: "todos" },
                      ].map((opt) => (
                        <button key={opt.value} type="button"
                          onClick={() => { setTab(opt.value); setDropdownAbierto(false); }}
                          className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-semibold transition ${tab === opt.value ? "bg-cyan-50 font-black text-cyan-700" : "text-slate-700 hover:bg-slate-50"}`}>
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
                    <div className="p-4">
                      <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">Por</p>

                      {/* Custom dropdown Terapeuta */}
                      <p className="mb-1 text-xs font-bold text-slate-400">Terapeuta</p>
                      <div className="relative mb-3">
                        <button type="button" onClick={(e) => { e.stopPropagation(); setDropTerapeuta((v) => !v); setDropTerapia(false); }}
                          className="flex h-8 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-400">
                          <span>{terapeutaFiltro === "todos" ? "Todos los terapeutas" : terapeutas.find((t) => t.id === terapeutaFiltro)?.nombre || "Todos"}</span>
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                        </button>
                        {dropTerapeuta && (
                          <div className="absolute left-0 top-full z-30 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg">
                            <button type="button" onClick={() => { setTerapeutaFiltro("todos"); setDropTerapeuta(false); }}
                              className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${terapeutaFiltro === "todos" ? "font-black text-cyan-700" : "text-slate-700"}`}>
                              Todos
                            </button>
                            {terapeutas.map((t) => (
                              <button key={t.id} type="button" onClick={() => { setTerapeutaFiltro(t.id); setDropTerapeuta(false); }}
                                className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${terapeutaFiltro === t.id ? "font-black text-cyan-700" : "text-slate-700"}`}>
                                {t.nombre}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Custom dropdown Terapia */}
                      <p className="mb-1 text-xs font-bold text-slate-400">Terapia</p>
                      <div className="relative">
                        <button type="button" onClick={(e) => { e.stopPropagation(); setDropTerapia((v) => !v); setDropTerapeuta(false); }}
                          className="flex h-8 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-400">
                          <span>{terapiaFiltro === "todos" ? "Todas las terapias" : terapias.find((t) => t.id === terapiaFiltro)?.nombre || "Todas"}</span>
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                        </button>
                        {dropTerapia && (
                          <div className="absolute left-0 top-full z-30 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg">
                            <button type="button" onClick={() => { setTerapiaFiltro("todos"); setDropTerapia(false); }}
                              className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${terapiaFiltro === "todos" ? "font-black text-cyan-700" : "text-slate-700"}`}>
                              Todas
                            </button>
                            {terapias.map((t) => (
                              <button key={t.id} type="button" onClick={() => { setTerapiaFiltro(t.id); setDropTerapia(false); }}
                                className={`block w-full px-3 py-2 text-left text-xs font-semibold transition hover:bg-slate-50 ${terapiaFiltro === t.id ? "font-black text-cyan-700" : "text-slate-700"}`}>
                                {t.nombre}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-3">
            <div className="flex gap-4 text-sm font-semibold text-slate-600">
              <span>Presentes: <strong className="text-emerald-700">{resumen.presentes}</strong></span>
              <span>Justificadas: <strong className="text-amber-600">{resumen.justificadas}</strong></span>
              <span>Sin justificar: <strong className="text-rose-600">{resumen.sinJustificar}</strong></span>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={exportarExcel} className="h-9 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 hover:bg-emerald-100">Excel</button>
              <button type="button" onClick={exportarPDF} className="h-9 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 hover:bg-rose-100">PDF</button>
              <button type="button" onClick={cargar} className="h-9 rounded-xl bg-slate-950 px-4 text-sm font-black text-white hover:bg-slate-800">Recargar</button>
            </div>
          </div>
        </div>
        {mensaje && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800">
            {mensaje}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {cargando ? (
          <div className="p-10 text-center text-sm font-black text-slate-500">
            Cargando asistencias...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-950 text-left text-white">
                  <th className="px-4 py-3 text-xs font-black">Fecha</th>
                  <th className="px-4 py-3 text-xs font-black">Paciente</th>
                  <th className="px-4 py-3 text-xs font-black">Terapia</th>
                  <th className="px-4 py-3 text-xs font-black">Terapeuta</th>
                  <th className="px-4 py-3 text-xs font-black">Sesión</th>
                  <th className="px-4 py-3 text-xs font-black">Estado agenda</th>
                  <th className="px-4 py-3 text-xs font-black">Clasificación</th>
                  <th className="px-4 py-3 text-xs font-black">Cobro</th>
                </tr>
              </thead>

              <tbody>
                {filtradas.map((sesion) => (
                  <tr key={sesion.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-600">
                      {fmtFecha(sesion.fecha)}
                    </td>

                    <td className="px-4 py-3">
                      <p className="font-black text-slate-950">
                        {sesion.paciente?.nombre || "Sin paciente"}
                      </p>
                    </td>

                    <td className="px-4 py-3">
                      <p className="font-black text-slate-800">
                        {sesion.terapia?.nombre || "-"}
                      </p>
                      {sesion.plan?.nombre && (
                        <p className="text-xs font-bold text-slate-500">{sesion.plan.nombre}</p>
                      )}
                    </td>

                    <td className="px-4 py-3 font-bold text-slate-600">
                      {sesion.terapeuta?.nombre || "-"}
                    </td>

                    <td className="px-4 py-3">
                      <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-black text-blue-700">
                        {sesion.codigoSesion}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className="inline-flex rounded-full px-2 py-1 text-xs font-black text-white"
                        style={{ backgroundColor: sesion.estado_color || "#3b82f6" }}
                      >
                        {sesion.estado_nombre || sesion.estado_codigo || "-"}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-black ${tipoClase(sesion.regla.tipoAsistencia)}`}>
                        {tipoLabel(sesion.regla.tipoAsistencia)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {(() => { const c = estadoCobroSesion(sesion, sesion.regla); return <CobroBadge label={c.label} color={c.color} />; })()}
                    </td>


                  </tr>
                ))}

                {filtradas.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                      No hay asistencias/ausencias con estos filtros.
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

function ResumenCard({ titulo, valor }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white px-3 py-2 shadow-sm">
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{titulo}</p>
      <p className="mt-1 text-xl font-black text-slate-950">{valor}</p>
    </div>
  );
}

function TabButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 rounded-xl px-3 text-xs font-black transition ${
        active
          ? "bg-slate-950 text-white"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      }`}
    >
      {children}
    </button>
  );
}

function MiniBadge({ text }) {
  return (
    <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-600">
      {text}
    </span>
  );
}
