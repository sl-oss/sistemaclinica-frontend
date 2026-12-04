import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";
import * as XLSX from "xlsx";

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
    return buscarUuidEmpresaEnValor(safeJson(value));
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const id = buscarUuidEmpresaEnValor(item);
      if (id) return id;
    }
    return null;
  }

  if (typeof value === "object") {
    const posibles = [
      value.id,
      value.empresa_id,
      value.empresaId,
      value.empresa_activa_id,
      value?.empresa?.id,
      value?.empresaActiva?.id,
      value?.empresa_activa?.id,
    ];

    for (const id of posibles) {
      if (esUuid(id)) return String(id).trim();
    }
  }

  return null;
}

function getEmpresaId() {
  const llaves = [
    "empresaActiva",
    "empresa_activa",
    "empresaActual",
    "empresa_actual",
    "empresaSeleccionada",
    "empresa_seleccionada",
    "selectedEmpresa",
    "activeEmpresa",
    "empresa",
  ];

  for (const key of llaves) {
    const id = buscarUuidEmpresaEnValor(localStorage.getItem(key));
    if (id) return id;
  }

  const ids = [
    "empresa_id",
    "empresaId",
    "empresa_activa_id",
    "empresaActualId",
    "selectedEmpresaId",
    "activeEmpresaId",
  ];

  for (const key of ids) {
    const value = localStorage.getItem(key);
    if (esUuid(value)) return value.trim();
  }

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

function money(value) {
  return Number(value || 0).toLocaleString("es-SV", {
    style: "currency",
    currency: "USD",
  });
}

function fecha(value) {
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

function makeMap(rows = []) {
  return Object.fromEntries((rows || []).filter((x) => x?.id).map((x) => [x.id, x]));
}

function nombrePaciente(paciente) {
  if (!paciente) return "Sin paciente";
  return (
    paciente.nombre ||
    paciente.nombre_completo ||
    [paciente.primer_nombre, paciente.segundo_nombre, paciente.primer_apellido, paciente.segundo_apellido]
      .filter(Boolean)
      .join(" ") ||
    "Sin paciente"
  );
}

function tipoLabel(tipo) {
  return {
    evaluacion_inicial: "Evaluación inicial",
    sesion_individual: "Sesión individual",
    renovacion_plan: "Renovación de plan",
    renovacion_mensual: "Mensualidad",
    renovacion_semanal: "Semanalidad",
    renovacion_quincenal: "Quincena",
    reposicion: "Reposición",
    otro: "Otro",
  }[tipo] || tipo || "-";
}

function estadoLabel(estado) {
  return {
    pendiente: "Pendiente",
    enviado: "Enviado",
    convertido_cxc: "En CxC",
    cobrado: "Cobrado",
    facturado: "Facturado",
    habilitado: "Habilitado",
    cancelado: "Cancelado",
  }[estado] || estado || "-";
}

function estadoClase(estado) {
  if (["cobrado", "facturado", "habilitado"].includes(estado)) {
    return "bg-emerald-50 text-emerald-700";
  }

  if (estado === "convertido_cxc") {
    return "bg-blue-50 text-blue-700";
  }

  if (estado === "cancelado") {
    return "bg-slate-100 text-slate-500";
  }

  if (estado === "enviado") {
    return "bg-cyan-50 text-cyan-700";
  }

  return "bg-orange-50 text-orange-700";
}

function valorNumerico(...values) {
  for (const value of values) {
    if (value === null || value === undefined || value === "") continue;
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function getResumenPago(solicitud, cuentasMap, pagosMap) {
  const cuenta = cuentasMap[solicitud.cuenta_por_cobrar_id] || null;
  const pagos = pagosMap[solicitud.cuenta_por_cobrar_id] || [];
  const total = valorNumerico(
    cuenta?.monto_total,
    cuenta?.monto_original,
    cuenta?.monto,
    cuenta?.total,
    solicitud.monto
  );
  const pagadoPorPagos = pagos.reduce((sum, p) => sum + Number(p.monto || 0), 0);
  const pagado = valorNumerico(cuenta?.monto_pagado, cuenta?.pagado, pagadoPorPagos);
  const saldo = Math.max(
    0,
    valorNumerico(cuenta?.saldo, cuenta?.saldo_pendiente, cuenta?.monto_pendiente, total - pagado)
  );

  let estadoVisual = solicitud.estado;
  if (!["cancelado"].includes(solicitud.estado)) {
    if (total > 0 && saldo <= 0.009 && pagado > 0) estadoVisual = "cobrado";
    else if (pagado > 0 && saldo > 0.009) estadoVisual = "parcial";
  }

  return { cuenta, pagos, total, pagado, saldo, estadoVisual };
}

function estadoPagoLabel(estado) {
  if (estado === "parcial") return "Parcial";
  return estadoLabel(estado);
}

function estadoPagoClase(estado) {
  if (estado === "parcial") return "bg-violet-50 text-violet-700";
  return estadoClase(estado);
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

function getDetalle(solicitud, mapas) {
  const meta = getMeta(solicitud);
  const sesion = mapas.sesiones[solicitud.sesion_id || meta.sesion_id] || {};
  const paciente = mapas.pacientes[solicitud.paciente_id || sesion.paciente_id || meta.paciente_id];
  const terapia = mapas.terapias[solicitud.terapia_id || sesion.terapia_id || meta.terapia_id];
  const plan = mapas.planes[solicitud.plan_base_id || sesion.plan_base_id || meta.plan_base_id];

  const planActual =
    solicitud.plan_actual ??
    meta.plan_actual ??
    sesion.plan_numero ??
    meta.plan_numero ??
    null;

  const planSiguiente =
    solicitud.plan_siguiente ??
    meta.plan_siguiente ??
    getMeta(sesion).plan_numero_siguiente ??
    null;

  const numeroSesion =
    sesion.numero_sesion ??
    solicitud.numero_sesion ??
    meta.numero_sesion ??
    null;

  const totalSesiones =
    sesion.total_sesiones ??
    meta.total_sesiones ??
    plan?.cantidad_sesiones ??
    null;

  const tipo = solicitud.tipo_solicitud || meta.tipo_solicitud || "otro";

  let planTexto = planActual ? `Plan ${planActual}` : "Sin plan";
  if (String(tipo).includes("renovacion") && planSiguiente) {
    planTexto = `Plan ${planActual || "-"}`;
  }

  const sesionTexto =
    tipo === "evaluacion_inicial"
      ? "Evaluación inicial"
      : numeroSesion
        ? `Sesión ${numeroSesion}${totalSesiones ? `/${totalSesiones}` : ""}`
        : "Sin sesión";

  const fechaSesion = sesion.fecha || meta.fecha_sesion || meta.sesion_fecha || null;
  const horaSesion = sesion.hora || meta.hora || null;

  return {
    pacienteId: solicitud.paciente_id || paciente?.id || null,
    sesionId: solicitud.sesion_id || sesion?.id || null,
    pacienteNombre: nombrePaciente(paciente),
    terapiaNombre: terapia?.nombre || terapia?.servicio || "Sin terapia",
    planTexto,
    sesionTexto,
    fechaSesion,
    horaSesion,
    planNombre: plan?.nombre || plan?.descripcion || "",
    concepto:
      solicitud.concepto ||
      solicitud.descripcion ||
      solicitud.observaciones ||
      tipoLabel(tipo),
  };
}

function Card({ title, value, subtitle, tone = "slate" }) {
  const tones = {
    amber: "border-amber-200 bg-amber-50/60 text-amber-700",
    emerald: "border-emerald-200 bg-emerald-50/60 text-emerald-700",
    sky: "border-sky-200 bg-sky-50/60 text-sky-700",
    violet: "border-violet-200 bg-violet-50/60 text-violet-700",
    slate: "border-slate-200 bg-slate-50 text-slate-700",
  };

  return (
    <div
      title={`${title}: ${value} · ${subtitle}`}
      className={`group inline-flex h-7 min-w-[128px] items-center justify-between gap-2 rounded-lg border px-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition hover:-translate-y-px hover:shadow-md ${tones[tone] || tones.slate}`}
    >
      <span className="truncate text-[9px] font-black uppercase tracking-wide">
        {title}
      </span>
      <span className="shrink-0 text-[13px] font-black text-slate-950">
        {value}
      </span>
      <span className="hidden max-w-[58px] truncate text-[9px] font-bold opacity-75 xl:inline">
        {subtitle}
      </span>
    </div>
  );
}

function ModalPago({ solicitud, resumen, metodos, onClose, onConfirm, guardando }) {
  const saldoPendiente = Number(resumen?.saldo ?? solicitud?.monto ?? 0);
  const total = Number(resumen?.total ?? solicitud?.monto ?? 0);
  const pagado = Number(resumen?.pagado ?? 0);
  const [form, setForm] = useState({
    monto: saldoPendiente > 0 ? saldoPendiente.toFixed(2) : "",
    metodoId: "",
    referencia: "",
    comentario: "",
  });

  const metodo = metodos.find((m) => m.id === form.metodoId);
  const requiereReferencia = !!metodo?.requiere_referencia;
  const montoActual = Number(form.monto || 0);
  const esParcial = montoActual > 0 && montoActual < saldoPendiente - 0.009;

  const cambiarMetodo = (metodoId) => {
    const nuevoMetodo = metodos.find((m) => m.id === metodoId);
    setForm((prev) => ({
      ...prev,
      metodoId,
      referencia: nuevoMetodo?.requiere_referencia ? prev.referencia : "",
    }));
  };

  const confirmar = () => {
    const monto = Number(form.monto || 0);

    if (!monto || monto <= 0) {
      alert("Ingresá un monto válido.");
      return;
    }

    if (saldoPendiente > 0 && monto > saldoPendiente + 0.009) {
      alert(`El abono no puede ser mayor al saldo pendiente (${money(saldoPendiente)}).`);
      return;
    }

    if (requiereReferencia && !String(form.referencia || "").trim()) {
      alert("Este método de cobro requiere referencia.");
      return;
    }

    onConfirm({
      monto,
      metodoId: form.metodoId || null,
      metodoNombre: metodo?.nombre || metodo?.codigo || null,
      referencia: requiereReferencia ? (form.referencia || null) : null,
      comentario: form.comentario || null,
    });
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-4 py-3">
          <p className="text-[9px] font-black uppercase tracking-[0.25em] text-cyan-600">Montekido</p>
          <h2 className="text-lg font-black text-slate-950">Registrar abono / pago</h2>
          <p className="text-[11px] font-bold text-slate-500">
            {solicitud?.concepto || tipoLabel(solicitud?.tipo_solicitud)}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 border-b border-slate-100 p-4 pb-3">
          <div className="rounded-xl bg-slate-50 p-2">
            <p className="text-[9px] font-black uppercase text-slate-400">Total</p>
            <p className="text-[11px] font-black text-slate-950">{money(total)}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-2">
            <p className="text-[9px] font-black uppercase text-emerald-600">Pagado</p>
            <p className="text-[11px] font-black text-emerald-700">{money(pagado)}</p>
          </div>
          <div className="rounded-xl bg-orange-50 p-2">
            <p className="text-[9px] font-black uppercase text-orange-600">Saldo</p>
            <p className="text-[11px] font-black text-orange-700">{money(saldoPendiente)}</p>
          </div>
        </div>

        <div className="space-y-2.5 p-4">
          <label className="block">
            <span className="mb-1 block text-[9px] font-black uppercase text-slate-500">Monto a abonar</span>
            <input
              type="number"
              min="0"
              max={saldoPendiente || undefined}
              step="0.01"
              value={form.monto}
              onChange={(e) => setForm((p) => ({ ...p, monto: e.target.value }))}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-[11px] font-bold outline-none focus:border-cyan-500"
            />
            {esParcial && (
              <span className="mt-1 block text-[9px] font-black text-violet-600">
                Este pago quedará como parcial. Saldo restante: {money(saldoPendiente - montoActual)}
              </span>
            )}
          </label>

          <label className="block">
            <span className="mb-1 block text-[9px] font-black uppercase text-slate-500">Método de cobro</span>
            <select
              value={form.metodoId}
              onChange={(e) => cambiarMetodo(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-bold outline-none focus:border-cyan-500"
            >
              <option value="">Seleccionar</option>
              {metodos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre || m.codigo}
                  {m.requiere_referencia ? " · requiere referencia" : ""}
                </option>
              ))}
            </select>
          </label>

          {requiereReferencia && (
            <label className="block">
              <span className="mb-1 block text-[9px] font-black uppercase text-slate-500">Referencia</span>
              <input
                value={form.referencia}
                onChange={(e) => setForm((p) => ({ ...p, referencia: e.target.value }))}
                placeholder="Transferencia, voucher, cheque..."
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-[11px] font-bold outline-none focus:border-cyan-500"
              />
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-[9px] font-black uppercase text-slate-500">Comentario</span>
            <textarea
              value={form.comentario}
              onChange={(e) => setForm((p) => ({ ...p, comentario: e.target.value }))}
              className="min-h-16 w-full resize-none rounded-xl border border-slate-200 p-3 text-[11px] font-bold outline-none focus:border-cyan-500"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={onClose}
            disabled={guardando}
            className="h-10 rounded-xl bg-slate-100 text-[11px] font-black text-slate-600 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirmar}
            disabled={guardando}
            className="h-10 rounded-xl bg-slate-950 text-[11px] font-black text-white disabled:opacity-50"
          >
            {guardando ? "Guardando..." : esParcial ? "Registrar abono" : "Pagar completo"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MontekidoCobrosCxCPage() {
  const empresaId = getEmpresaId();

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [filtro, setFiltro] = useState("activos");
  const [busqueda, setBusqueda] = useState("");
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [dropPaciente, setDropPaciente] = useState(false);
  const [dropTipo, setDropTipo] = useState(false);
  const [dropTerapia, setDropTerapia] = useState(false);
  const [dropSaldo, setDropSaldo] = useState(false);
  const [filtroPacienteId, setFiltroPacienteId] = useState("todos");
  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [filtroTerapiaId, setFiltroTerapiaId] = useState("todos");
  const [filtroSaldo, setFiltroSaldo] = useState("todos");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [solicitudes, setSolicitudes] = useState([]);
  const [metodos, setMetodos] = useState([]);
  const [cuentasMap, setCuentasMap] = useState({});
  const [pagosMap, setPagosMap] = useState({});
  const [mapas, setMapas] = useState({
    pacientes: {},
    sesiones: {},
    terapias: {},
    planes: {},
  });
  const [accionAbierta, setAccionAbierta] = useState(null);
  const [modalPago, setModalPago] = useState(null);

  const cargar = async () => {
    if (!empresaId) {
      setMensaje("No encontré un UUID válido de empresa activa.");
      setCargando(false);
      return;
    }

    setCargando(true);
    setMensaje("");

    const [solRes, metRes, pacientesRes, sesionesRes, terapiasRes, planesRes] = await Promise.all([
      supabase
        .schema("erp_montekido")
        .from("solicitudes_cobro_plan")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("solicitado_at", { ascending: false }),

      supabase
        .schema("erp_core")
        .from("metodos_cobro")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("orden", { ascending: true })
        .order("nombre", { ascending: true }),

      supabase.schema("erp_montekido").from("pacientes").select("*").eq("empresa_id", empresaId),
      supabase.schema("erp_montekido").from("sesiones").select("*").eq("empresa_id", empresaId),
      supabase.schema("erp_montekido").from("terapias").select("*").eq("empresa_id", empresaId),
      supabase.schema("erp_montekido").from("planes_base").select("*").eq("empresa_id", empresaId),
    ]);

    for (const res of [solRes, metRes, pacientesRes, sesionesRes, terapiasRes, planesRes]) {
      if (res.error) console.error(res.error);
    }

    if (solRes.error || metRes.error) {
      setMensaje(solRes.error?.message || metRes.error?.message || "No se pudieron cargar cobros.");
    }

    const solicitudesData = solRes.data || [];
    const cxcIds = [...new Set(solicitudesData.map((s) => s.cuenta_por_cobrar_id).filter(Boolean))];
    let cuentasData = [];
    let pagosData = [];

    if (cxcIds.length) {
      const [cuentasRes, pagosRes] = await Promise.all([
        supabase
          .schema("erp_core")
          .from("cuentas_por_cobrar")
          .select("*")
          .eq("empresa_id", empresaId)
          .in("id", cxcIds),
        supabase
          .schema("erp_core")
          .from("pagos_cxc")
          .select("*")
          .eq("empresa_id", empresaId)
          .in("cuenta_por_cobrar_id", cxcIds)
          .eq("estado", "aplicado")
          .order("fecha_pago", { ascending: true })
          .order("created_at", { ascending: true }),
      ]);

      if (cuentasRes.error) console.error(cuentasRes.error);
      if (pagosRes.error) console.error(pagosRes.error);
      cuentasData = cuentasRes.data || [];
      pagosData = pagosRes.data || [];
    }

    const pagosAgrupados = pagosData.reduce((acc, pago) => {
      const key = pago.cuenta_por_cobrar_id;
      if (!acc[key]) acc[key] = [];
      acc[key].push(pago);
      return acc;
    }, {});

    setSolicitudes(solicitudesData);
    setMetodos(metRes.data || []);
    setCuentasMap(makeMap(cuentasData));
    setPagosMap(pagosAgrupados);
    setMapas({
      pacientes: makeMap(pacientesRes.data || []),
      sesiones: makeMap(sesionesRes.data || []),
      terapias: makeMap(terapiasRes.data || []),
      planes: makeMap(planesRes.data || []),
    });

    setCargando(false);
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId]);

  const totales = useMemo(() => {
    const activos = solicitudes.filter((s) => ["pendiente", "enviado", "convertido_cxc"].includes(s.estado));
    const cobrados = solicitudes.filter((s) => ["cobrado", "facturado", "habilitado"].includes(s.estado));

    return {
      activos: activos.length,
      montoActivo: activos.reduce((sum, s) => sum + Number(s.monto || 0), 0),
      cobrados: cobrados.length,
      montoCobrado: cobrados.reduce((sum, s) => sum + Number(s.monto || 0), 0),
      total: solicitudes.length,
      metodos: metodos.length,
    };
  }, [solicitudes, metodos.length]);

  const opcionesPacientes = useMemo(() => {
    return Object.values(mapas.pacientes)
      .filter((p) => p?.id)
      .sort((a, b) => nombrePaciente(a).localeCompare(nombrePaciente(b)));
  }, [mapas.pacientes]);

  const opcionesTerapias = useMemo(() => {
    return Object.values(mapas.terapias)
      .filter((t) => t?.id)
      .sort((a, b) => String(a.nombre || a.servicio || "").localeCompare(String(b.nombre || b.servicio || "")));
  }, [mapas.terapias]);

  const tiposSolicitud = useMemo(() => {
    const tipos = [...new Set(solicitudes.map((s) => s.tipo_solicitud || getMeta(s).tipo_solicitud || "otro"))];
    return tipos.sort((a, b) => tipoLabel(a).localeCompare(tipoLabel(b)));
  }, [solicitudes]);

  const filtrosActivos = useMemo(() => {
    const activos = [];
    if (filtro !== "activos") activos.push("estado");
    if (filtroPacienteId !== "todos") activos.push("paciente");
    if (filtroTipo !== "todos") activos.push("tipo");
    if (filtroTerapiaId !== "todos") activos.push("terapia");
    if (filtroSaldo !== "todos") activos.push("saldo");
    if (fechaDesde || fechaHasta) activos.push("fecha");
    return activos.length;
  }, [filtro, filtroPacienteId, filtroTipo, filtroTerapiaId, filtroSaldo, fechaDesde, fechaHasta]);

  const limpiarFiltros = () => {
    setFiltro("activos");
    setFiltroPacienteId("todos");
    setFiltroTipo("todos");
    setFiltroTerapiaId("todos");
    setFiltroSaldo("todos");
    setFechaDesde("");
    setFechaHasta("");
    setBusqueda("");
  };

  const filtradas = useMemo(() => {
    const q = String(busqueda || "").toLowerCase().trim();

    return solicitudes.filter((s) => {
      const resumen = getResumenPago(s, cuentasMap, pagosMap);
      const estadoVisual = resumen.estadoVisual;

      if (filtro === "activos" && !["pendiente", "enviado", "convertido_cxc", "parcial"].includes(estadoVisual)) return false;
      if (filtro === "parciales" && estadoVisual !== "parcial") return false;
      if (filtro === "cobrados" && !["cobrado", "facturado", "habilitado"].includes(estadoVisual)) return false;
      if (filtro === "cancelados" && s.estado !== "cancelado") return false;

      const d = getDetalle(s, mapas);

      if (filtroPacienteId !== "todos" && d.pacienteId !== filtroPacienteId) return false;
      if (filtroTipo !== "todos" && (s.tipo_solicitud || getMeta(s).tipo_solicitud || "otro") !== filtroTipo) return false;
      if (filtroTerapiaId !== "todos") {
        const meta = getMeta(s);
        const sesion = mapas.sesiones[s.sesion_id || meta.sesion_id] || {};
        const terapiaId = s.terapia_id || sesion.terapia_id || meta.terapia_id || null;
        if (terapiaId !== filtroTerapiaId) return false;
      }

      if (filtroSaldo === "con_saldo" && !(resumen.saldo > 0.009)) return false;
      if (filtroSaldo === "sin_saldo" && resumen.saldo > 0.009) return false;
      if (filtroSaldo === "con_abonos" && !(resumen.pagado > 0.009 && resumen.saldo > 0.009)) return false;

      const fechaSolicitud = String(s.solicitado_at || s.fecha || "").slice(0, 10);
      if (fechaDesde && fechaSolicitud && fechaSolicitud < fechaDesde) return false;
      if (fechaHasta && fechaSolicitud && fechaSolicitud > fechaHasta) return false;

      if (!q) return true;

      return [
        s.concepto,
        s.descripcion,
        s.observaciones,
        s.tipo_solicitud,
        s.estado,
        s.monto,
        d.pacienteNombre,
        d.terapiaNombre,
        d.planTexto,
        d.sesionTexto,
        d.concepto,
      ].some((value) => String(value || "").toLowerCase().includes(q));
    });
  }, [solicitudes, filtro, filtroPacienteId, filtroTipo, filtroTerapiaId, filtroSaldo, fechaDesde, fechaHasta, busqueda, mapas, cuentasMap, pagosMap]);

  const obtenerCuentaPorCobrar = async (solicitud) => {
    if (solicitud.cuenta_por_cobrar_id) {
      const { data, error } = await supabase
        .schema("erp_core")
        .from("cuentas_por_cobrar")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("id", solicitud.cuenta_por_cobrar_id)
        .maybeSingle();

      if (error) throw error;
      if (data) return data;
    }

    const { data: cxcId, error: rpcError } = await supabase
      .schema("erp_core")
      .rpc("convertir_solicitud_montekido_a_cxc", {
        p_solicitud_id: solicitud.id,
      });

    if (rpcError) throw rpcError;

    const { data, error } = await supabase
      .schema("erp_core")
      .from("cuentas_por_cobrar")
      .select("*")
      .eq("empresa_id", empresaId)
      .eq("id", cxcId)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("No se encontró la cuenta por cobrar creada.");

    return data;
  };

  const aplicarEfectosOperativos = async ({ solicitud, cuenta, pago, payload }) => {
    const detalle = getDetalle(solicitud, mapas);
    const meta = getMeta(solicitud);
    const ahora = new Date().toISOString();

    const { error: solError } = await supabase
      .schema("erp_montekido")
      .from("solicitudes_cobro_plan")
      .update({
        estado: "cobrado",
        cobrado_at: ahora,
        cuenta_por_cobrar_id: cuenta.id,
        pago_cxc_id: pago.id,
        metadata: {
          ...meta,
          pago_aplicado: true,
          cobrado_at: ahora,
          cuenta_por_cobrar_id: cuenta.id,
          pago_cxc_id: pago.id,
          metodo_cobro_id: payload.metodoId,
          metodo_nombre: payload.metodoNombre,
          monto_pagado: payload.monto,
          referencia_pago: payload.referencia,
        },
      })
      .eq("id", solicitud.id)
      .eq("empresa_id", empresaId);

    if (solError) throw solError;

    if (detalle.sesionId) {
      const sesionActual = mapas.sesiones[detalle.sesionId] || {};

      const { error: sesionError } = await supabase
        .schema("erp_montekido")
        .from("sesiones")
        .update({
          estado_pago: "pagado",
          cobro_requerido: false,
          genera_cuenta_por_cobrar: false,
          monto_cobro: 0,
          updated_at: ahora,
          metadata: {
            ...getMeta(sesionActual),
            pago_aplicado: true,
            cobrado_at: ahora,
            cuenta_por_cobrar_id: cuenta.id,
            pago_cxc_id: pago.id,
            solicitud_cobro_id: solicitud.id,
          },
        })
        .eq("id", detalle.sesionId)
        .eq("empresa_id", empresaId);

      if (sesionError) console.warn("No se pudo actualizar sesión tras cobro:", sesionError);
    }

    if (solicitud.tipo_solicitud === "evaluacion_inicial" && solicitud.paciente_terapia_id) {
      const { error: pacienteTerapiaError } = await supabase
        .schema("erp_montekido")
        .from("paciente_terapias")
        .update({
          evaluacion_inicial_completada: true,
          metadata: {
            pago_evaluacion_inicial_aplicado: true,
            pago_evaluacion_inicial_at: ahora,
            cuenta_por_cobrar_id: cuenta.id,
            pago_cxc_id: pago.id,
            solicitud_cobro_id: solicitud.id,
          },
        })
        .eq("id", solicitud.paciente_terapia_id)
        .eq("empresa_id", empresaId);

      if (pacienteTerapiaError) console.warn("No se pudo actualizar paciente_terapias:", pacienteTerapiaError);
    }
  };

  const cobrarSolicitud = async (payload) => {
    if (!modalPago || guardando) return;

    setGuardando(true);
    setMensaje("");

    try {
      const cuenta = await obtenerCuentaPorCobrar(modalPago);

      const { data: pago, error: pagoError } = await supabase
        .schema("erp_core")
        .from("pagos_cxc")
        .insert({
          empresa_id: empresaId,
          cuenta_por_cobrar_id: cuenta.id,
          metodo_cobro_id: payload.metodoId,
          metodo_nombre: payload.metodoNombre,
          monto: payload.monto,
          fecha_pago: new Date().toISOString().slice(0, 10),
          referencia: payload.referencia,
          comentario: payload.comentario,
          estado: "aplicado",
          metadata: {
            origen_pantalla: "MontekidoCobrosCxCPage",
            origen_modulo: "montekido",
            solicitud_cobro_id: modalPago.id,
            tipo_solicitud: modalPago.tipo_solicitud,
          },
        })
        .select("*")
        .single();

      if (pagoError) throw pagoError;

      const pagosPrevios = pagosMap[cuenta.id] || [];
      const pagadoPrevio = pagosPrevios.reduce((sum, p) => sum + Number(p.monto || 0), 0);
      const totalCuenta = valorNumerico(cuenta.monto_total, cuenta.monto_original, cuenta.monto, cuenta.total, modalPago.monto);
      const totalPagado = pagadoPrevio + Number(payload.monto || 0);
      const pagoCompleto = totalCuenta > 0 && totalPagado >= totalCuenta - 0.009;

      if (pagoCompleto) {
        await aplicarEfectosOperativos({
          solicitud: modalPago,
          cuenta,
          pago,
          payload,
        });
      } else {
        const meta = getMeta(modalPago);
        const { error: parcialError } = await supabase
          .schema("erp_montekido")
          .from("solicitudes_cobro_plan")
          .update({
            estado: modalPago.estado === "pendiente" || modalPago.estado === "enviado" ? "convertido_cxc" : modalPago.estado,
            cuenta_por_cobrar_id: cuenta.id,
            metadata: {
              ...meta,
              pago_parcial: true,
              cuenta_por_cobrar_id: cuenta.id,
              ultimo_pago_cxc_id: pago.id,
              ultimo_pago_at: new Date().toISOString(),
              ultimo_monto_pagado: payload.monto,
              monto_pagado_acumulado: totalPagado,
              saldo_pendiente: Math.max(0, totalCuenta - totalPagado),
            },
          })
          .eq("id", modalPago.id)
          .eq("empresa_id", empresaId);

        if (parcialError) throw parcialError;
      }

      setModalPago(null);
      setAccionAbierta(null);
      await cargar();
    } catch (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo cobrar la solicitud.");
    } finally {
      setGuardando(false);
    }
  };

  const getFilasReporte = () => {
    return filtradas.map((s) => {
      const d = getDetalle(s, mapas);
      const resumen = getResumenPago(s, cuentasMap, pagosMap);
      const pagosTexto = resumen.pagos.length
        ? resumen.pagos
            .map((p) => `${fecha(p.fecha_pago)} ${money(p.monto)}${p.metodo_nombre ? ` · ${p.metodo_nombre}` : ""}${p.referencia ? ` · Ref: ${p.referencia}` : ""}`)
            .join(" | ")
        : "Sin pagos";

      return {
        Fecha: fecha(s.solicitado_at || s.fecha),
        Paciente: d.pacienteNombre,
        Terapia: d.terapiaNombre,
        Tipo: tipoLabel(s.tipo_solicitud || getMeta(s).tipo_solicitud),
        Detalle: d.concepto,
        "Plan / Sesión": `${d.planTexto} · ${d.sesionTexto}`,
        "Fecha sesión": [d.fechaSesion ? fecha(d.fechaSesion) : null, d.horaSesion].filter(Boolean).join(" · "),
        Total: Number(resumen.total || 0),
        Pagado: Number(resumen.pagado || 0),
        Saldo: Number(resumen.saldo || 0),
        Estado: estadoPagoLabel(resumen.estadoVisual),
        Pagos: pagosTexto,
      };
    });
  };

  const exportarExcel = () => {
    const datos = getFilasReporte();

    if (!datos.length) {
      alert("No hay cobros para exportar con los filtros actuales.");
      return;
    }

    const ws = XLSX.utils.json_to_sheet(datos);
    ws["!cols"] = [
      { wch: 12 },
      { wch: 28 },
      { wch: 24 },
      { wch: 20 },
      { wch: 42 },
      { wch: 22 },
      { wch: 20 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 14 },
      { wch: 50 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "CxC Montekido");
    XLSX.writeFile(wb, `CxC_Montekido_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportarPDF = () => {
    const datos = getFilasReporte();

    if (!datos.length) {
      alert("No hay cobros para exportar con los filtros actuales.");
      return;
    }

    const totalGeneral = datos.reduce((sum, r) => sum + Number(r.Total || 0), 0);
    const totalPagado = datos.reduce((sum, r) => sum + Number(r.Pagado || 0), 0);
    const totalSaldo = datos.reduce((sum, r) => sum + Number(r.Saldo || 0), 0);

    const escapeHtml = (value) =>
      String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");

    const filas = datos
      .map((r) => `
        <tr>
          <td>${escapeHtml(r.Fecha)}</td>
          <td>${escapeHtml(r.Paciente)}<br><small>${escapeHtml(r.Terapia)}</small></td>
          <td>${escapeHtml(r.Tipo)}</td>
          <td>${escapeHtml(r.Detalle)}<br><small>${escapeHtml(r["Fecha sesión"])}</small></td>
          <td>${escapeHtml(r["Plan / Sesión"])}</td>
          <td class="num">${money(r.Total)}</td>
          <td class="num">${money(r.Pagado)}</td>
          <td class="num">${money(r.Saldo)}</td>
          <td>${escapeHtml(r.Estado)}</td>
        </tr>`)
      .join("");

    const rangoFechas = fechaDesde || fechaHasta ? ` · Del ${fechaDesde || "inicio"} al ${fechaHasta || "hoy"}` : "";
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Reporte CxC Montekido</title>
      <style>
        body{font-family:Arial,sans-serif;font-size:10px;margin:18px;color:#0f172a}
        h1{font-size:16px;margin:0 0 4px}
        p{font-size:10px;color:#475569;margin:0 0 12px}
        .totales{display:flex;gap:8px;margin:0 0 12px}
        .box{border:1px solid #e2e8f0;border-radius:8px;padding:6px 8px;background:#f8fafc}
        .box b{display:block;font-size:11px;color:#0f172a}
        table{width:100%;border-collapse:collapse;table-layout:fixed}
        th{background:#0f172a;color:white;padding:6px 5px;text-align:left;font-size:8px;text-transform:uppercase}
        td{padding:5px;border-bottom:1px solid #e2e8f0;font-size:9px;vertical-align:top;word-wrap:break-word}
        small{font-size:8px;color:#64748b;font-weight:bold}
        tr:nth-child(even) td{background:#f8fafc}
        .num{text-align:right;white-space:nowrap;font-weight:bold}
      </style></head>
      <body>
        <h1>Reporte de Cobros / CxC</h1>
        <p>Montekido &middot; ${datos.length} registros${rangoFechas}</p>
        <div class="totales">
          <div class="box">Total<b>${money(totalGeneral)}</b></div>
          <div class="box">Pagado<b>${money(totalPagado)}</b></div>
          <div class="box">Saldo<b>${money(totalSaldo)}</b></div>
        </div>
        <table>
          <thead><tr>
            <th style="width:8%">Fecha</th>
            <th style="width:17%">Paciente</th>
            <th style="width:12%">Tipo</th>
            <th style="width:25%">Detalle</th>
            <th style="width:13%">Plan / Sesión</th>
            <th style="width:8%">Total</th>
            <th style="width:8%">Pagado</th>
            <th style="width:8%">Saldo</th>
            <th style="width:9%">Estado</th>
          </tr></thead>
          <tbody>${filas}</tbody>
        </table>
      </body></html>`;

    const v = window.open("", "_blank");
    if (!v) {
      alert("El navegador bloqueó la ventana del PDF. Permití ventanas emergentes para exportar.");
      return;
    }
    v.document.write(html);
    v.document.close();
    v.focus();
    setTimeout(() => v.print(), 400);
  };

  const cancelarSolicitud = async (solicitud) => {
    const ok = confirm("¿Seguro que querés cancelar este cobro?");
    if (!ok) return;

    const { error } = await supabase
      .schema("erp_montekido")
      .from("solicitudes_cobro_plan")
      .update({ estado: "cancelado", cancelado_at: new Date().toISOString() })
      .eq("id", solicitud.id)
      .eq("empresa_id", empresaId);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo cancelar.");
      return;
    }

    setAccionAbierta(null);
    await cargar();
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-slate-100 px-2 py-1.5 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-2">
        <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <div className="shrink-0">
              <p className="text-[9px] font-black uppercase tracking-[0.28em] text-cyan-600">Montekido</p>
              <h1 className="text-xl font-black text-slate-950">Cobros</h1>
            </div>

            {/* Searchbar estilo Asistencias */}
            <div className="relative flex min-w-0 w-[520px] items-center border-b-2 border-slate-200 transition-colors focus-within:border-cyan-500">
              <div className="flex flex-1 flex-wrap items-center gap-1 px-1 py-1">
                {filtro !== "activos" && (
                  <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                    {filtro === "todos" ? "Todos" : filtro === "parciales" ? "Parciales" : filtro === "cobrados" ? "Cobrados" : "Cancelados"}
                    <button type="button" onClick={() => setFiltro("activos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                  </span>
                )}

                {filtroPacienteId !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                    Paciente: {nombrePaciente(mapas.pacientes[filtroPacienteId])}
                    <button type="button" onClick={() => setFiltroPacienteId("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                  </span>
                )}

                {filtroTipo !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                    Tipo: {tipoLabel(filtroTipo)}
                    <button type="button" onClick={() => setFiltroTipo("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                  </span>
                )}

                {filtroTerapiaId !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                    Terapia: {mapas.terapias[filtroTerapiaId]?.nombre || mapas.terapias[filtroTerapiaId]?.servicio || "Terapia"}
                    <button type="button" onClick={() => setFiltroTerapiaId("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                  </span>
                )}

                {filtroSaldo !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                    {filtroSaldo === "con_saldo" ? "Con saldo" : filtroSaldo === "sin_saldo" ? "Sin saldo" : "Con abonos"}
                    <button type="button" onClick={() => setFiltroSaldo("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                  </span>
                )}

                {(fechaDesde || fechaHasta) && (
                  <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                    Fecha: {fechaDesde || "..."} - {fechaHasta || "..."}
                    <button type="button" onClick={() => { setFechaDesde(""); setFechaHasta(""); }} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                  </span>
                )}

                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  onFocus={() => setDropdownAbierto(true)}
                  placeholder="Buscar paciente, detalle, terapia, plan o sesión..."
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
                  <div className="absolute left-0 top-full z-20 mt-1 min-w-[620px] rounded-xl border border-slate-200 bg-white shadow-xl">
                    <div className="grid grid-cols-3 divide-x divide-slate-100">
                      <div className="p-4">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Filtros</p>
                          {filtrosActivos > 0 && (
                            <button type="button" onClick={limpiarFiltros} className="text-[9px] font-black uppercase text-cyan-700 hover:underline">
                              Limpiar
                            </button>
                          )}
                        </div>
                        {[
                          { label: "Pendientes", value: "activos" },
                          { label: "Parciales", value: "parciales" },
                          { label: "Cobrados", value: "cobrados" },
                          { label: "Cancelados", value: "cancelados" },
                          { label: "Todos", value: "todos" },
                        ].map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => { setFiltro(opt.value); setDropdownAbierto(false); }}
                            className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-semibold transition ${filtro === opt.value ? "bg-cyan-50 font-black text-cyan-700" : "text-slate-700 hover:bg-slate-50"}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <div className="p-4">
                        <p className="mb-2 text-[11px] font-black uppercase tracking-widest text-slate-500">Fechas</p>
                        <label className="mb-1 block text-[11px] font-bold text-slate-500">Desde</label>
                        <input type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)}
                          className="mb-3 h-8 w-full rounded-lg border border-slate-200 px-2 text-[11px] font-bold outline-none focus:border-cyan-500" />
                        <label className="mb-1 block text-[11px] font-bold text-slate-500">Hasta</label>
                        <input type="date" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)}
                          className="h-8 w-full rounded-lg border border-slate-200 px-2 text-[11px] font-bold outline-none focus:border-cyan-500" />
                      </div>

                      <div className="p-4">
                        <p className="mb-2 text-[11px] font-black uppercase tracking-widest text-slate-500">Por</p>

                        <p className="mb-1 text-[11px] font-bold text-slate-400">Paciente</p>
                        <div className="relative mb-3">
                          <button type="button" onClick={(e) => { e.stopPropagation(); setDropPaciente((v) => !v); setDropTipo(false); setDropTerapia(false); setDropSaldo(false); }}
                            className="flex h-8 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-400">
                            <span className="truncate">{filtroPacienteId === "todos" ? "Todos los pacientes" : nombrePaciente(mapas.pacientes[filtroPacienteId])}</span>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                          </button>
                          {dropPaciente && (
                            <div className="absolute left-0 top-full z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                              <button type="button" onClick={() => { setFiltroPacienteId("todos"); setDropPaciente(false); }} className={`block w-full px-2 py-1.5 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroPacienteId === "todos" ? "font-black text-cyan-700" : "text-slate-700"}`}>Todos</button>
                              {opcionesPacientes.map((p) => (
                                <button key={p.id} type="button" onClick={() => { setFiltroPacienteId(p.id); setDropPaciente(false); }} className={`block w-full px-2 py-1.5 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroPacienteId === p.id ? "font-black text-cyan-700" : "text-slate-700"}`}>{nombrePaciente(p)}</button>
                              ))}
                            </div>
                          )}
                        </div>

                        <p className="mb-1 text-[11px] font-bold text-slate-400">Tipo de deuda</p>
                        <div className="relative mb-3">
                          <button type="button" onClick={(e) => { e.stopPropagation(); setDropTipo((v) => !v); setDropPaciente(false); setDropTerapia(false); setDropSaldo(false); }}
                            className="flex h-8 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-400">
                            <span>{filtroTipo === "todos" ? "Todos los tipos" : tipoLabel(filtroTipo)}</span>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                          </button>
                          {dropTipo && (
                            <div className="absolute left-0 top-full z-30 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg">
                              <button type="button" onClick={() => { setFiltroTipo("todos"); setDropTipo(false); }} className={`block w-full px-2 py-1.5 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroTipo === "todos" ? "font-black text-cyan-700" : "text-slate-700"}`}>Todos</button>
                              {tiposSolicitud.map((tipo) => (
                                <button key={tipo} type="button" onClick={() => { setFiltroTipo(tipo); setDropTipo(false); }} className={`block w-full px-2 py-1.5 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroTipo === tipo ? "font-black text-cyan-700" : "text-slate-700"}`}>{tipoLabel(tipo)}</button>
                              ))}
                            </div>
                          )}
                        </div>

                        <p className="mb-1 text-[11px] font-bold text-slate-400">Terapia</p>
                        <div className="relative mb-3">
                          <button type="button" onClick={(e) => { e.stopPropagation(); setDropTerapia((v) => !v); setDropPaciente(false); setDropTipo(false); setDropSaldo(false); }}
                            className="flex h-8 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-400">
                            <span className="truncate">{filtroTerapiaId === "todos" ? "Todas las terapias" : mapas.terapias[filtroTerapiaId]?.nombre || mapas.terapias[filtroTerapiaId]?.servicio || "Terapia"}</span>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                          </button>
                          {dropTerapia && (
                            <div className="absolute left-0 top-full z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                              <button type="button" onClick={() => { setFiltroTerapiaId("todos"); setDropTerapia(false); }} className={`block w-full px-2 py-1.5 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroTerapiaId === "todos" ? "font-black text-cyan-700" : "text-slate-700"}`}>Todas</button>
                              {opcionesTerapias.map((t) => (
                                <button key={t.id} type="button" onClick={() => { setFiltroTerapiaId(t.id); setDropTerapia(false); }} className={`block w-full px-2 py-1.5 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroTerapiaId === t.id ? "font-black text-cyan-700" : "text-slate-700"}`}>{t.nombre || t.servicio || "Sin nombre"}</button>
                              ))}
                            </div>
                          )}
                        </div>

                        <p className="mb-1 text-[11px] font-bold text-slate-400">Saldo</p>
                        <div className="relative">
                          <button type="button" onClick={(e) => { e.stopPropagation(); setDropSaldo((v) => !v); setDropPaciente(false); setDropTipo(false); setDropTerapia(false); }}
                            className="flex h-8 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-400">
                            <span>{filtroSaldo === "todos" ? "Todos" : filtroSaldo === "con_saldo" ? "Con saldo pendiente" : filtroSaldo === "con_abonos" ? "Con pagos parciales" : "Pagado completo"}</span>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                          </button>
                          {dropSaldo && (
                            <div className="absolute left-0 top-full z-30 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg">
                              {[
                                { value: "todos", label: "Todos" },
                                { value: "con_saldo", label: "Con saldo pendiente" },
                                { value: "con_abonos", label: "Con pagos parciales" },
                                { value: "sin_saldo", label: "Pagado completo" },
                              ].map((opt) => (
                                <button key={opt.value} type="button" onClick={() => { setFiltroSaldo(opt.value); setDropSaldo(false); }} className={`block w-full px-2 py-1.5 text-left text-xs font-semibold transition hover:bg-slate-50 ${filtroSaldo === opt.value ? "font-black text-cyan-700" : "text-slate-700"}`}>{opt.label}</button>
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
              <div className="text-sm font-semibold text-slate-600">
                {filtradas.length} cobros
              </div>
              <button
                type="button"
                onClick={exportarPDF}
                className="h-9 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 hover:bg-rose-100"
              >
                PDF
              </button>
              <button
                type="button"
                onClick={exportarExcel}
                className="h-9 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 hover:bg-emerald-100"
              >
                Excel
              </button>
              <button
                type="button"
                onClick={cargar}
                className="h-9 rounded-xl bg-slate-950 px-4 text-sm font-black text-white hover:bg-slate-800"
              >
                Recargar
              </button>
            </div>
          </div>
        </section>

        {mensaje && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-800">
            {mensaje}
          </div>
        )}

        <section className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-visible">
            <table className="w-full table-fixed text-left">
              <thead className="bg-slate-900 text-white">
                <tr>
                  <th className="w-[7%] px-2 py-2 text-[9px] font-black uppercase">Fecha</th>
                  <th className="w-[16%] px-2 py-2 text-[9px] font-black uppercase">Paciente</th>
                  <th className="w-[11%] px-2 py-2 text-[9px] font-black uppercase">Tipo</th>
                  <th className="w-[26%] px-2 py-2 text-[9px] font-black uppercase">Detalle</th>
                  <th className="w-[12%] px-2 py-2 text-[9px] font-black uppercase">Plan / sesión</th>
                  <th className="w-[7%] px-2 py-2 text-right text-[9px] font-black uppercase">Total</th>
                  <th className="w-[7%] px-2 py-2 text-right text-[9px] font-black uppercase">Pagado</th>
                  <th className="w-[7%] px-2 py-2 text-right text-[9px] font-black uppercase">Saldo</th>
                  <th className="w-[7%] px-2 py-2 text-[9px] font-black uppercase">Estado</th>
                  <th className="w-[7%] px-2 py-2 text-center text-[9px] font-black uppercase">Acción</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {cargando ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                      Cargando...
                    </td>
                  </tr>
                ) : filtradas.length ? (
                  filtradas.map((s) => {
                    const d = getDetalle(s, mapas);
                    const resumen = getResumenPago(s, cuentasMap, pagosMap);
                    const puedeCobrar = resumen.saldo > 0.009 && !["cancelado", "cobrado", "facturado", "habilitado"].includes(resumen.estadoVisual);

                    return (
                      <tr key={s.id} className="align-middle hover:bg-slate-50">
                        <td className="px-2 py-1.5 text-[11px] font-bold">{fecha(s.solicitado_at)}</td>

                        <td className="px-2 py-1.5">
                          <button
                            type="button"
                            onClick={() => d.pacienteId && window.dispatchEvent(new CustomEvent("montekido:navigate", {
                              detail: { modulo: "pacientes", id: d.pacienteId, action: "abrir_paciente", paciente_id: d.pacienteId },
                            }))}
                            className="text-left text-[11px] font-black text-slate-950 hover:text-cyan-700 hover:underline"
                          >
                            {d.pacienteNombre}
                          </button>
                          <div className="mt-0.5 text-[9px] font-bold text-slate-500">{d.terapiaNombre}</div>
                        </td>

                        <td className="px-2 py-1.5">
                          <span className="rounded-full bg-cyan-50 px-2 py-1 text-[9px] font-black text-cyan-700">
                            {tipoLabel(s.tipo_solicitud)}
                          </span>
                        </td>

                        <td className="px-2 py-1.5 align-top">
                          <div className="whitespace-normal break-words text-[11px] font-bold leading-snug text-slate-700">
                            {d.concepto}
                          </div>
                          {(d.fechaSesion || d.horaSesion) && (
                            <div className="mt-1 text-[9px] font-black text-slate-500">
                              {[d.fechaSesion ? fecha(d.fechaSesion) : null, d.horaSesion].filter(Boolean).join(" · ")}
                            </div>
                          )}
                        </td>

                        <td className="px-2 py-1.5">
                          <button
                            type="button"
                            onClick={() => d.sesionId && window.dispatchEvent(new CustomEvent("montekido:navigate", {
                              detail: { modulo: "agenda", id: d.sesionId, action: "abrir_sesion", sesion_id: d.sesionId },
                            }))}
                            className="text-left text-[11px] font-black text-slate-950 hover:text-cyan-700 hover:underline"
                          >
                            {d.planTexto}
                          </button>
                          <div className="mt-0.5 text-[9px] font-bold text-slate-500">{d.sesionTexto}</div>
                          {d.planNombre && (
                            <div className="mt-0.5 max-w-[160px] truncate text-[9px] font-bold text-slate-400">
                              {d.planNombre}
                            </div>
                          )}
                        </td>

                        <td className="px-2 py-1.5 text-right text-[11px] font-black">{money(resumen.total)}</td>
                        <td className="px-2 py-1.5 text-right text-[11px] font-black text-emerald-700">
                          {money(resumen.pagado)}
                          {resumen.pagos.length > 1 && (
                            <div className="text-[9px] font-black text-slate-400">{resumen.pagos.length} pagos</div>
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-right text-[11px] font-black text-orange-700">{money(resumen.saldo)}</td>

                        <td className="px-2 py-1.5">
                          <span className={`rounded-full px-2 py-1 text-[9px] font-black ${estadoPagoClase(resumen.estadoVisual)}`}>
                            {estadoPagoLabel(resumen.estadoVisual)}
                          </span>
                        </td>

                        <td className="relative px-2 py-1.5 text-center">
                          {puedeCobrar ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setAccionAbierta(accionAbierta === s.id ? null : s.id)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-lg font-black leading-none text-slate-800 shadow-sm hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700"
                                title="Acciones"
                              >
                                ⋮
                              </button>

                              {accionAbierta === s.id && (
                                <div className="absolute right-0 top-8 z-[999] w-32 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-2xl">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAccionAbierta(null);
                                      setModalPago(s);
                                    }}
                                    className="block w-full px-2 py-1.5 text-left text-[11px] font-black text-emerald-700 hover:bg-emerald-50"
                                  >
                                    Abonar / pagar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => cancelarSolicitud(s)}
                                    className="block w-full px-2 py-1.5 text-left text-[11px] font-black text-red-600 hover:bg-red-50"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              )}
                            </>
                          ) : (
                            <span className="text-[9px] font-black text-slate-400">Sin acción</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={10} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                      No hay cobros con estos filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {modalPago && (
          <ModalPago
            solicitud={modalPago}
            resumen={getResumenPago(modalPago, cuentasMap, pagosMap)}
            metodos={metodos}
            onClose={() => setModalPago(null)}
            onConfirm={cobrarSolicitud}
            guardando={guardando}
          />
        )}
      </div>
    </div>
  );
}
