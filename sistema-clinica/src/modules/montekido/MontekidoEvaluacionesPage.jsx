import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";

function getEmpresaId() {
  const empresa = JSON.parse(localStorage.getItem("empresa") || "null");
  return empresa?.id || null;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function money(value) {
  return new Intl.NumberFormat("es-SV", {
    style: "currency",
    currency: "USD",
  }).format(Number(value || 0));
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

const ESTADOS = [
  { id: "programada", label: "Programada" },
  { id: "realizada", label: "Realizada" },
  { id: "ausente", label: "Ausente" },
  { id: "cancelada", label: "Cancelada" },
];

const ESTADOS_PAGO = [
  { id: "pendiente", label: "Pendiente" },
  { id: "pagada", label: "Pagada" },
  { id: "no_aplica", label: "No aplica" },
];

function estadoClase(estado) {
  if (estado === "realizada") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (estado === "ausente") return "bg-amber-50 text-amber-700 border-amber-200";
  if (estado === "cancelada") return "bg-rose-50 text-rose-700 border-rose-200";
  return "bg-blue-50 text-blue-700 border-blue-200";
}

function pagoClase(estadoPago) {
  if (estadoPago === "pagada") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (estadoPago === "no_aplica") return "bg-slate-100 text-slate-500 border-slate-200";
  return "bg-orange-50 text-orange-700 border-orange-200";
}

export default function MontekidoEvaluacionesPage({ onNavigate }) {
  const empresaId = getEmpresaId();

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const [evaluaciones, setEvaluaciones] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [familias, setFamilias] = useState([]);
  const [terapias, setTerapias] = useState([]);
  const [terapeutas, setTerapeutas] = useState([]);
  const [planes, setPlanes] = useState([]);
  const [precios, setPrecios] = useState([]);

  const [tab, setTab] = useState("pendientes");
  const [busqueda, setBusqueda] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  const [modal, setModal] = useState(null);
  const [convertirModal, setConvertirModal] = useState(null);

  const cargar = async () => {
    if (!empresaId) return;

    setCargando(true);
    setMensaje("");

    const [
      evaluacionesRes,
      pacientesRes,
      familiasRes,
      terapiasRes,
      terapeutasRes,
      planesRes,
      preciosRes,
    ] = await Promise.all([
      supabase
        .schema("erp_montekido")
        .from("evaluaciones")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("fecha", { ascending: false })
        .order("created_at", { ascending: false }),

      supabase
        .schema("erp_montekido")
        .from("pacientes")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("familias")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("nombre_familia", { ascending: true }),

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
    ]);

    for (const res of [evaluacionesRes, pacientesRes, familiasRes, terapiasRes, terapeutasRes, planesRes, preciosRes]) {
      if (res.error) console.error(res.error);
    }

    if (evaluacionesRes.error) {
      setMensaje(evaluacionesRes.error.message || "No se pudieron cargar evaluaciones.");
      setEvaluaciones([]);
    } else {
      setEvaluaciones(evaluacionesRes.data || []);
    }

    setPacientes(pacientesRes.data || []);
    setFamilias(familiasRes.data || []);
    setTerapias(terapiasRes.data || []);
    setTerapeutas(terapeutasRes.data || []);
    setPlanes(planesRes.data || []);
    setPrecios(preciosRes.data || []);

    setCargando(false);
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId]);

  const maps = useMemo(() => ({
    pacientes: Object.fromEntries(pacientes.map((x) => [x.id, x])),
    familias: Object.fromEntries(familias.map((x) => [x.id, x])),
    terapias: Object.fromEntries(terapias.map((x) => [x.id, x])),
    terapeutas: Object.fromEntries(terapeutas.map((x) => [x.id, x])),
    planes: Object.fromEntries(planes.map((x) => [x.id, x])),
    precios: Object.fromEntries(precios.map((x) => [x.id, x])),
  }), [pacientes, familias, terapias, terapeutas, planes, precios]);

  const filas = useMemo(() => {
    return evaluaciones.map((eva) => {
      const paciente = maps.pacientes[eva.paciente_id];
      const familia = maps.familias[eva.familia_id || paciente?.familia_id];
      const terapia = maps.terapias[eva.terapia_id];
      const terapeuta = maps.terapeutas[eva.terapeuta_id];
      const meta = getMeta(eva);

      return {
        ...eva,
        paciente,
        familia,
        terapia,
        terapeuta,
        meta,
      };
    });
  }, [evaluaciones, maps]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return filas.filter((eva) => {
      const convertida = Boolean(eva.paciente_terapia_id || eva.convertido_at || eva.meta?.convertida_a_terapia);

      const pasaTab =
        tab === "todas" ||
        (tab === "pendientes" && eva.estado_pago === "pendiente" && eva.estado !== "cancelada") ||
        (tab === "listas" && eva.estado_pago === "pagada" && eva.estado === "programada") ||
        (tab === "realizadas" && eva.estado === "realizada" && !convertida) ||
        (tab === "convertidas" && convertida) ||
        (tab === "canceladas" && eva.estado === "cancelada");

      const pasaFechaDesde = !fechaDesde || eva.fecha >= fechaDesde;
      const pasaFechaHasta = !fechaHasta || eva.fecha <= fechaHasta;

      const texto = [
        eva.paciente?.nombre,
        eva.familia?.nombre_familia,
        eva.terapia?.nombre,
        eva.terapeuta?.nombre,
        eva.estado,
        eva.estado_pago,
        eva.observaciones,
      ].join(" ").toLowerCase();

      return pasaTab && pasaFechaDesde && pasaFechaHasta && (!q || texto.includes(q));
    });
  }, [filas, tab, busqueda, fechaDesde, fechaHasta]);

  const resumen = useMemo(() => {
    const pendientes = filas.filter((x) => x.estado_pago === "pendiente" && x.estado !== "cancelada").length;
    const listas = filas.filter((x) => x.estado_pago === "pagada" && x.estado === "programada").length;
    const realizadas = filas.filter((x) => x.estado === "realizada").length;
    const convertidas = filas.filter((x) => x.paciente_terapia_id || x.convertido_at || x.meta?.convertida_a_terapia).length;

    return {
      pendientes,
      listas,
      realizadas,
      convertidas,
    };
  }, [filas]);

  const abrirNueva = () => {
    setModal({
      id: null,
      paciente_id: "",
      familia_id: "",
      terapia_id: "",
      terapeuta_id: "",
      fecha: todayISO(),
      hora: "",
      precio: "",
      estado: "programada",
      estado_pago: "pendiente",
      observaciones: "",
      metadata: {},
    });
  };

  const guardarEvaluacion = async (payload) => {
    if (!empresaId) return;

    if (!payload.paciente_id) {
      setMensaje("Seleccioná un paciente.");
      return;
    }

    if (!payload.fecha) {
      setMensaje("La fecha es obligatoria.");
      return;
    }

    setGuardando(true);
    setMensaje("");

    const paciente = maps.pacientes[payload.paciente_id];

    const base = {
      empresa_id: empresaId,
      paciente_id: payload.paciente_id,
      familia_id: payload.familia_id || paciente?.familia_id || null,
      terapia_id: payload.terapia_id || null,
      terapeuta_id: payload.terapeuta_id || null,
      fecha: payload.fecha,
      hora: payload.hora || null,
      precio: Number(payload.precio || 0),
      estado: payload.estado || "programada",
      estado_pago: payload.estado_pago || "pendiente",
      observaciones: payload.observaciones || null,
      metadata: payload.metadata || {},
    };

    let error;

    if (payload.id) {
      ({ error } = await supabase
        .schema("erp_montekido")
        .from("evaluaciones")
        .update(base)
        .eq("id", payload.id)
        .eq("empresa_id", empresaId));
    } else {
      ({ error } = await supabase
        .schema("erp_montekido")
        .from("evaluaciones")
        .insert(base));
    }

    setGuardando(false);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo guardar la evaluación.");
      return;
    }

    setModal(null);
    await cargar();
  };

  const actualizarEvaluacion = async (eva, cambios) => {
    setGuardando(true);
    setMensaje("");

    const { error } = await supabase
      .schema("erp_montekido")
      .from("evaluaciones")
      .update({
        ...cambios,
        metadata: {
          ...getMeta(eva),
          ultimo_cambio_at: new Date().toISOString(),
        },
      })
      .eq("id", eva.id)
      .eq("empresa_id", empresaId);

    setGuardando(false);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo actualizar.");
      return;
    }

    await cargar();
  };

  const convertirATerapia = async (payload) => {
    const eva = payload.evaluacion;
    const paciente = maps.pacientes[eva.paciente_id];
    const precio = maps.precios[payload.terapia_plan_precio_id];
    const plan = maps.planes[payload.plan_base_id || precio?.plan_base_id];

    if (!eva || !payload.terapia_id || !payload.plan_base_id) {
      setMensaje("Seleccioná terapia y plan.");
      return;
    }

    setGuardando(true);
    setMensaje("");

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("paciente_terapias")
      .insert({
        empresa_id: empresaId,
        paciente_id: eva.paciente_id,
        terapia_id: payload.terapia_id,
        terapeuta_id: payload.terapeuta_id || eva.terapeuta_id || null,
        plan_base_id: payload.plan_base_id,
        terapia_plan_precio_id: payload.terapia_plan_precio_id || null,
        precio_base: Number(precio?.precio || plan?.precio || 0) || null,
        precio_evaluacion: Number(eva.precio || 0) || null,
        cantidad_sesiones: Number(plan?.cantidad_sesiones || 0) || null,
        fecha_inicio: payload.fecha_inicio || todayISO(),
        hora_preferida: payload.hora_preferida || eva.hora || null,
        dias_autorizados: payload.dias_autorizados || [],
        horarios_autorizados: payload.horarios_autorizados || [],
        activo: true,
        plan_estado: "activo",
        evaluacion_inicial_completada: true,
        tiene_evaluacion_inicial: true,
        requiere_evaluacion: false,
        observaciones: payload.observaciones || `Creado desde evaluación del ${eva.fecha}.`,
        metadata: {
          creado_desde_evaluacion: true,
          evaluacion_id: eva.id,
          evaluacion_fecha: eva.fecha,
        },
      })
      .select("*")
      .single();

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo convertir a terapia asignada.");
      setGuardando(false);
      return;
    }

    const { error: updateError } = await supabase
      .schema("erp_montekido")
      .from("evaluaciones")
      .update({
        estado: "realizada",
        estado_pago: eva.estado_pago === "pendiente" ? "pagada" : eva.estado_pago,
        paciente_terapia_id: data.id,
        convertido_at: new Date().toISOString(),
        metadata: {
          ...getMeta(eva),
          convertida_a_terapia: true,
          paciente_terapia_id: data.id,
          terapia_id: payload.terapia_id,
          plan_base_id: payload.plan_base_id,
          terapia_plan_precio_id: payload.terapia_plan_precio_id || null,
        },
      })
      .eq("id", eva.id)
      .eq("empresa_id", empresaId);

    setGuardando(false);

    if (updateError) {
      console.error(updateError);
      setMensaje(updateError.message || "Se creó la terapia, pero no se actualizó la evaluación.");
      return;
    }

    setConvertirModal(null);
    await cargar();
  };

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid gap-2 lg:grid-cols-[1.25fr_0.8fr_0.8fr_0.8fr_0.8fr_auto]">
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <p className="text-[10px] font-black uppercase tracking-[0.24em] text-cyan-600">
              Montekido
            </p>
            <h1 className="text-xl font-black text-slate-950">Evaluaciones</h1>
            <p className="text-xs font-semibold text-slate-500">
              Pendientes, cobradas, realizadas y conversión a terapia asignada.
            </p>
          </div>

          <ResumenCard titulo="Pendientes" valor={resumen.pendientes} />
          <ResumenCard titulo="Listas" valor={resumen.listas} />
          <ResumenCard titulo="Realizadas" valor={resumen.realizadas} />
          <ResumenCard titulo="Convertidas" valor={resumen.convertidas} />

          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={abrirNueva}
              className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white hover:bg-slate-800"
            >
              + Evaluación
            </button>
          </div>
        </div>

        {mensaje && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800">
            {mensaje}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid gap-2 xl:grid-cols-[150px_150px_1fr_auto]">
          <input
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-cyan-500"
          />

          <input
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-cyan-500"
          />

          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar paciente, familia, terapia, terapeuta..."
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-cyan-500"
          />

          <button
            type="button"
            onClick={cargar}
            className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700 hover:bg-slate-100"
          >
            Recargar
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <TabButton active={tab === "pendientes"} onClick={() => setTab("pendientes")}>Pendientes de cobro</TabButton>
          <TabButton active={tab === "listas"} onClick={() => setTab("listas")}>Cobradas/listas</TabButton>
          <TabButton active={tab === "realizadas"} onClick={() => setTab("realizadas")}>Realizadas</TabButton>
          <TabButton active={tab === "convertidas"} onClick={() => setTab("convertidas")}>Convertidas</TabButton>
          <TabButton active={tab === "canceladas"} onClick={() => setTab("canceladas")}>Canceladas</TabButton>
          <TabButton active={tab === "todas"} onClick={() => setTab("todas")}>Todas</TabButton>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {cargando ? (
          <div className="p-10 text-center text-sm font-black text-slate-500">
            Cargando evaluaciones...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-950 text-left text-white">
                  <th className="px-4 py-3 text-xs font-black">Fecha</th>
                  <th className="px-4 py-3 text-xs font-black">Paciente</th>
                  <th className="px-4 py-3 text-xs font-black">Terapia sugerida</th>
                  <th className="px-4 py-3 text-xs font-black">Terapeuta</th>
                  <th className="px-4 py-3 text-xs font-black">Precio</th>
                  <th className="px-4 py-3 text-xs font-black">Estado</th>
                  <th className="px-4 py-3 text-xs font-black">Pago</th>
                  <th className="px-4 py-3 text-right text-xs font-black">Acción</th>
                </tr>
              </thead>

              <tbody>
                {filtradas.map((eva) => {
                  const convertida = Boolean(eva.paciente_terapia_id || eva.convertido_at || eva.meta?.convertida_a_terapia);

                  return (
                    <tr key={eva.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-black text-slate-900">{fmtFecha(eva.fecha)}</p>
                        <p className="text-xs font-bold text-slate-500">{eva.hora || "Sin hora"}</p>
                      </td>

                      <td className="px-4 py-3">
                        <p className="font-black text-slate-950">{eva.paciente?.nombre || "Sin paciente"}</p>
                        <p className="text-xs font-bold text-slate-500">{eva.familia?.nombre_familia || "Sin familia"}</p>
                      </td>

                      <td className="px-4 py-3 font-bold text-slate-700">
                        {eva.terapia?.nombre || "-"}
                      </td>

                      <td className="px-4 py-3 font-bold text-slate-700">
                        {eva.terapeuta?.nombre || "-"}
                      </td>

                      <td className="px-4 py-3 font-black text-slate-900">
                        {money(eva.precio)}
                      </td>

                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-black ${estadoClase(eva.estado)}`}>
                          {eva.estado}
                        </span>
                        {convertida && (
                          <p className="mt-1 text-[11px] font-black text-cyan-700">Convertida a terapia</p>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-black ${pagoClase(eva.estado_pago)}`}>
                          {eva.estado_pago}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-2">
                          <MiniButton onClick={() => setModal(eva)}>Editar</MiniButton>

                          {eva.estado_pago !== "pagada" && eva.estado !== "cancelada" && (
                            <MiniButton onClick={() => actualizarEvaluacion(eva, { estado_pago: "pagada" })}>
                              Marcar pagada
                            </MiniButton>
                          )}

                          {eva.estado !== "realizada" && eva.estado !== "cancelada" && (
                            <MiniButton onClick={() => actualizarEvaluacion(eva, { estado: "realizada" })}>
                              Realizada
                            </MiniButton>
                          )}

                          {eva.estado === "realizada" && !convertida && (
                            <MiniButton onClick={() => setConvertirModal({ evaluacion: eva })}>
                              Convertir
                            </MiniButton>
                          )}

                          {eva.estado !== "cancelada" && (
                            <MiniButton danger onClick={() => actualizarEvaluacion(eva, { estado: "cancelada" })}>
                              Cancelar
                            </MiniButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filtradas.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                      No hay evaluaciones con estos filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modal && (
        <EvaluacionModal
          item={modal}
          pacientes={pacientes}
          familias={familias}
          terapias={terapias}
          terapeutas={terapeutas}
          guardando={guardando}
          onClose={() => setModal(null)}
          onSave={guardarEvaluacion}
        />
      )}

      {convertirModal && (
        <ConvertirModal
          data={convertirModal}
          setData={setConvertirModal}
          terapias={terapias}
          terapeutas={terapeutas}
          planes={planes}
          precios={precios}
          guardando={guardando}
          onClose={() => setConvertirModal(null)}
          onSave={convertirATerapia}
        />
      )}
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

function MiniButton({ children, onClick, danger = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg px-3 py-1.5 text-xs font-black ${
        danger
          ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

function EvaluacionModal({
  item,
  pacientes,
  familias,
  terapias,
  terapeutas,
  guardando,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState({
    id: item.id || null,
    paciente_id: item.paciente_id || "",
    familia_id: item.familia_id || "",
    terapia_id: item.terapia_id || "",
    terapeuta_id: item.terapeuta_id || "",
    fecha: item.fecha || todayISO(),
    hora: item.hora || "",
    precio: item.precio ?? "",
    estado: item.estado || "programada",
    estado_pago: item.estado_pago || "pendiente",
    observaciones: item.observaciones || "",
    metadata: getMeta(item),
  });

  const pacienteActual = pacientes.find((p) => p.id === form.paciente_id);

  useEffect(() => {
    if (pacienteActual?.familia_id && !form.familia_id) {
      setForm((prev) => ({ ...prev, familia_id: pacienteActual.familia_id }));
    }
  }, [pacienteActual?.familia_id]);

  const terapiaActual = terapias.find((t) => t.id === form.terapia_id);

  useEffect(() => {
    if (terapiaActual && (form.precio === "" || form.precio === null || Number(form.precio) === 0)) {
      setForm((prev) => ({
        ...prev,
        precio: Number(terapiaActual.precio_evaluacion || 0),
      }));
    }
  }, [terapiaActual?.id]);

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-slate-950/50 px-4 py-4 backdrop-blur-sm sm:items-center">
      <div className="my-auto flex max-h-[calc(100vh-32px)] w-full max-w-2xl flex-col overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Evaluaciones
            </p>
            <h2 className="text-xl font-black text-slate-950">
              {item.id ? "Editar evaluación" : "Nueva evaluación"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-200"
          >
            Cerrar
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <SelectLinea
              label="Paciente"
              value={form.paciente_id}
              onChange={(value) => setForm((prev) => ({ ...prev, paciente_id: value }))}
              options={pacientes.map((p) => ({ id: p.id, label: p.nombre }))}
              placeholder="Seleccionar paciente"
            />

            <SelectLinea
              label="Familia"
              value={form.familia_id}
              onChange={(value) => setForm((prev) => ({ ...prev, familia_id: value }))}
              options={familias.map((f) => ({ id: f.id, label: f.nombre_familia }))}
              placeholder="Seleccionar familia"
            />

            <SelectLinea
              label="Terapia sugerida"
              value={form.terapia_id}
              onChange={(value) => setForm((prev) => ({ ...prev, terapia_id: value }))}
              options={terapias.map((t) => ({ id: t.id, label: t.nombre }))}
              placeholder="Sin terapia definida"
            />

            <SelectLinea
              label="Terapeuta"
              value={form.terapeuta_id}
              onChange={(value) => setForm((prev) => ({ ...prev, terapeuta_id: value }))}
              options={terapeutas.map((t) => ({ id: t.id, label: t.nombre }))}
              placeholder="Sin terapeuta"
            />

            <InputLinea
              label="Fecha"
              type="date"
              value={form.fecha}
              onChange={(value) => setForm((prev) => ({ ...prev, fecha: value }))}
            />

            <InputLinea
              label="Hora"
              type="time"
              value={form.hora}
              onChange={(value) => setForm((prev) => ({ ...prev, hora: value }))}
            />

            <InputLinea
              label="Precio evaluación"
              type="number"
              value={form.precio}
              onChange={(value) => setForm((prev) => ({ ...prev, precio: value }))}
            />

            <SelectLinea
              label="Estado"
              value={form.estado}
              onChange={(value) => setForm((prev) => ({ ...prev, estado: value }))}
              options={ESTADOS.map((e) => ({ id: e.id, label: e.label }))}
            />

            <SelectLinea
              label="Estado pago"
              value={form.estado_pago}
              onChange={(value) => setForm((prev) => ({ ...prev, estado_pago: value }))}
              options={ESTADOS_PAGO.map((e) => ({ id: e.id, label: e.label }))}
            />
          </div>

          <TextAreaLinea
            label="Observaciones"
            value={form.observaciones}
            onChange={(value) => setForm((prev) => ({ ...prev, observaciones: value }))}
            placeholder="Notas de evaluación, motivo, comentarios de familia..."
          />
        </div>

        <div className="shrink-0 border-t border-slate-200 p-5">
          <button
            type="button"
            onClick={() => onSave(form)}
            disabled={guardando}
            className="h-10 w-full rounded-xl bg-slate-950 text-xs font-black text-white disabled:opacity-60"
          >
            {guardando ? "Guardando..." : "Guardar evaluación"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ConvertirModal({
  data,
  setData,
  terapias,
  terapeutas,
  planes,
  precios,
  guardando,
  onClose,
  onSave,
}) {
  const evaluacion = data.evaluacion;

  const [form, setForm] = useState({
    evaluacion,
    terapia_id: evaluacion.terapia_id || "",
    terapeuta_id: evaluacion.terapeuta_id || "",
    plan_base_id: "",
    terapia_plan_precio_id: "",
    fecha_inicio: todayISO(),
    hora_preferida: evaluacion.hora || "",
    dias_autorizados: [],
    observaciones: "",
  });

  const preciosFiltrados = precios.filter((p) => {
    if (!form.terapia_id) return true;
    return p.terapia_id === form.terapia_id;
  });

  useEffect(() => {
    const precio = precios.find((p) => p.id === form.terapia_plan_precio_id);
    if (precio?.plan_base_id && form.plan_base_id !== precio.plan_base_id) {
      setForm((prev) => ({ ...prev, plan_base_id: precio.plan_base_id }));
    }
  }, [form.terapia_plan_precio_id]);

  const toggleDia = (dia) => {
    setForm((prev) => {
      const actual = Array.isArray(prev.dias_autorizados) ? prev.dias_autorizados : [];
      const exists = actual.includes(dia);
      return {
        ...prev,
        dias_autorizados: exists ? actual.filter((x) => x !== dia) : [...actual, dia],
      };
    });
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-slate-950/50 px-4 py-4 backdrop-blur-sm sm:items-center">
      <div className="my-auto flex max-h-[calc(100vh-32px)] w-full max-w-2xl flex-col overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Convertir evaluación
            </p>
            <h2 className="text-xl font-black text-slate-950">
              Crear terapia asignada
            </h2>
            <p className="text-sm font-semibold text-slate-500">
              {evaluacion.paciente?.nombre || "Paciente"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-200"
          >
            Cerrar
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <SelectLinea
              label="Terapia"
              value={form.terapia_id}
              onChange={(value) => setForm((prev) => ({ ...prev, terapia_id: value, terapia_plan_precio_id: "", plan_base_id: "" }))}
              options={terapias.map((t) => ({ id: t.id, label: t.nombre }))}
            />

            <SelectLinea
              label="Terapeuta"
              value={form.terapeuta_id}
              onChange={(value) => setForm((prev) => ({ ...prev, terapeuta_id: value }))}
              options={terapeutas.map((t) => ({ id: t.id, label: t.nombre }))}
              placeholder="Sin terapeuta"
            />

            <SelectLinea
              label="Plan / precio"
              value={form.terapia_plan_precio_id}
              onChange={(value) => setForm((prev) => ({ ...prev, terapia_plan_precio_id: value }))}
              options={preciosFiltrados.map((p) => {
                const plan = planes.find((x) => x.id === p.plan_base_id);
                const terapia = terapias.find((x) => x.id === p.terapia_id);
                return {
                  id: p.id,
                  label: `${terapia?.nombre || "Terapia"} · ${plan?.nombre || "Plan"} · ${money(p.precio)}`,
                };
              })}
              placeholder="Seleccionar precio/plan"
            />

            <SelectLinea
              label="Plan base"
              value={form.plan_base_id}
              onChange={(value) => setForm((prev) => ({ ...prev, plan_base_id: value }))}
              options={planes.map((p) => ({ id: p.id, label: p.nombre }))}
            />

            <InputLinea
              label="Fecha inicio"
              type="date"
              value={form.fecha_inicio}
              onChange={(value) => setForm((prev) => ({ ...prev, fecha_inicio: value }))}
            />

            <InputLinea
              label="Hora preferida"
              type="time"
              value={form.hora_preferida}
              onChange={(value) => setForm((prev) => ({ ...prev, hora_preferida: value }))}
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500">
              Días autorizados
            </p>
            <div className="flex flex-wrap gap-2">
              {["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"].map((dia) => (
                <button
                  key={dia}
                  type="button"
                  onClick={() => toggleDia(dia)}
                  className={`rounded-xl px-3 py-2 text-xs font-black ${
                    form.dias_autorizados.includes(dia)
                      ? "bg-cyan-500 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {dia}
                </button>
              ))}
            </div>
          </div>

          <TextAreaLinea
            label="Observaciones"
            value={form.observaciones}
            onChange={(value) => setForm((prev) => ({ ...prev, observaciones: value }))}
            placeholder="Notas para la terapia asignada..."
          />
        </div>

        <div className="shrink-0 border-t border-slate-200 p-5">
          <button
            type="button"
            onClick={() => onSave(form)}
            disabled={guardando}
            className="h-10 w-full rounded-xl bg-slate-950 text-xs font-black text-white disabled:opacity-60"
          >
            {guardando ? "Convirtiendo..." : "Crear terapia asignada"}
          </button>
        </div>
      </div>
    </div>
  );
}

function InputLinea({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
      </label>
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

function SelectLinea({ label, value, onChange, options, placeholder = "Seleccionar" }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
      </label>
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none focus:border-cyan-500"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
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
        className="min-h-24 w-full resize-none border-0 border-b border-slate-200 bg-transparent px-1 py-2 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
      />
    </div>
  );
}
