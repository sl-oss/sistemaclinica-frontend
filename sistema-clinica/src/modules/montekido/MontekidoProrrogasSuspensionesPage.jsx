import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";

function getEmpresaId() {
  const empresa = JSON.parse(localStorage.getItem("empresa") || "null");
  return empresa?.id || null;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysISO(iso, days) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function rangoTexto(desde, hasta) {
  if (!desde || !hasta) return "-";
  if (desde === hasta) return desde;
  return `${desde} → ${hasta}`;
}

export default function MontekidoProrrogasSuspensionesPage({ onNavigate }) {
  const empresaId = getEmpresaId();

  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [dropPaciente, setDropPaciente] = useState(false);
  const [dropTerapia, setDropTerapia] = useState(false);
  const [dropTipo, setDropTipo] = useState(false);
  const [dropEstado, setDropEstado] = useState(false);
  const [filtroPacienteId, setFiltroPacienteId] = useState("todos");
  const [filtroTerapiaId, setFiltroTerapiaId] = useState("todos");
  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [filtroEstado, setFiltroEstado] = useState("todos");

  const [prorrogas, setProrrogas] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [terapias, setTerapias] = useState([]);
  const [asignaciones, setAsignaciones] = useState([]);

  const [modal, setModal] = useState(null);

  const pacientesMap = useMemo(() => Object.fromEntries(pacientes.map((p) => [p.id, p])), [pacientes]);
  const terapiasMap = useMemo(() => Object.fromEntries(terapias.map((t) => [t.id, t])), [terapias]);
  const asignacionesMap = useMemo(() => Object.fromEntries(asignaciones.map((a) => [a.id, a])), [asignaciones]);

  const cargarDatos = async () => {
    if (!empresaId) return;

    setCargando(true);
    setMensaje("");

    const [prorrogasRes, pacientesRes, terapiasRes, asignacionesRes] = await Promise.all([
      supabase
        .schema("erp_montekido")
        .from("prorrogas_suspensiones")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("fecha_desde", { ascending: false }),

      supabase
        .schema("erp_montekido")
        .from("pacientes")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("terapias")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("paciente_terapias")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true),
    ]);

    for (const res of [prorrogasRes, pacientesRes, terapiasRes, asignacionesRes]) {
      if (res.error) console.error(res.error);
    }

    if (prorrogasRes.error) setMensaje(prorrogasRes.error.message || "No se pudieron cargar prórrogas.");

    setProrrogas(prorrogasRes.data || []);
    setPacientes(pacientesRes.data || []);
    setTerapias(terapiasRes.data || []);
    setAsignaciones(asignacionesRes.data || []);

    setCargando(false);
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const abrirNueva = () => {
    setModal({
      id: null,
      paciente_id: "",
      paciente_terapia_id: "",
      terapia_id: "",
      fecha_desde: todayISO(),
      fecha_hasta: todayISO(),
      fecha_reposicion_desde: "",
      fecha_reposicion_hasta: "",
      reposicion_modo: "sin_reposicion",
      tipo: "prorroga",
      aplicar_a: "terapia_asignada",
      motivo: "",
      comentario: "",
      cobra: false,
      consume_sesion: false,
      prorrogable: true,
      requiere_autorizacion: true,
      estado: "activa",
    });
  };

  const abrirEditar = (item) => {
    setModal({
      ...item,
      paciente_id: item.paciente_id || "",
      paciente_terapia_id: item.paciente_terapia_id || "",
      terapia_id: item.terapia_id || "",
      motivo: item.motivo || "",
      comentario: item.comentario || "",
    });
  };

  const guardar = async () => {
    if (!modal.fecha_desde || !modal.fecha_hasta) {
      setMensaje("Seleccioná fecha desde y fecha hasta.");
      return;
    }

    if (modal.fecha_hasta < modal.fecha_desde) {
      setMensaje("La fecha hasta no puede ser menor que fecha desde.");
      return;
    }

    if (!modal.paciente_id && modal.aplicar_a !== "empresa") {
      setMensaje("Seleccioná paciente.");
      return;
    }

    const asignacion = asignacionesMap[modal.paciente_terapia_id];

    const payload = {
      empresa_id: empresaId,
      paciente_id: modal.paciente_id || null,
      paciente_terapia_id: modal.aplicar_a === "terapia_asignada" ? modal.paciente_terapia_id || null : null,
      terapia_id: modal.aplicar_a === "terapia_asignada" ? (asignacion?.terapia_id || modal.terapia_id || null) : null,
      fecha_desde: modal.fecha_desde,
      fecha_hasta: modal.fecha_hasta,
      fecha_reposicion_desde: modal.fecha_reposicion_desde || null,
      fecha_reposicion_hasta: modal.fecha_reposicion_hasta || null,
      reposicion_modo: modal.reposicion_modo || "sin_reposicion",
      tipo: modal.tipo || "prorroga",
      estado: modal.estado || "activa",
      aplicar_a: modal.aplicar_a || "terapia_asignada",
      motivo: modal.motivo || null,
      comentario: modal.comentario || null,
      cobra: !!modal.cobra,
      consume_sesion: !!modal.consume_sesion,
      prorrogable: !!modal.prorrogable,
      requiere_autorizacion: !!modal.requiere_autorizacion,
      metadata: {
        origen: "configuracion_prorrogas",
      },
      updated_at: new Date().toISOString(),
    };

    let res;

    if (modal.id) {
      res = await supabase
        .schema("erp_montekido")
        .from("prorrogas_suspensiones")
        .update(payload)
        .eq("id", modal.id)
        .eq("empresa_id", empresaId);
    } else {
      res = await supabase
        .schema("erp_montekido")
        .from("prorrogas_suspensiones")
        .insert(payload);
    }

    if (res.error) {
      console.error(res.error);
      setMensaje(res.error.message || "No se pudo guardar.");
      return;
    }

    setModal(null);
    await cargarDatos();
  };


  const eliminar = async (item) => {
    const confirmar = window.confirm(
      `¿Eliminar definitivamente la prórroga "${item.motivo || "Sin motivo"}"?`
    );

    if (!confirmar) return;

    const { error } = await supabase
      .schema("erp_montekido")
      .from("prorrogas_suspensiones")
      .delete()
      .eq("id", item.id)
      .eq("empresa_id", empresaId);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo eliminar. Revisá permisos RLS de DELETE.");
      return;
    }

    await cargarDatos();
  };

  const cancelar = async (item) => {
    const { error } = await supabase
      .schema("erp_montekido")
      .from("prorrogas_suspensiones")
      .update({ estado: "cancelada", updated_at: new Date().toISOString() })
      .eq("id", item.id)
      .eq("empresa_id", empresaId);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo cancelar.");
      return;
    }

    await cargarDatos();
  };

  const pacienteSeleccionado = pacientesMap[filtroPacienteId];
  const terapiaSeleccionada = terapiasMap[filtroTerapiaId];

  const tipoOptions = useMemo(() => {
    const valores = prorrogas.map((item) => item.tipo).filter(Boolean);
    return Array.from(new Set(["prorroga", "suspension", "reactivacion", ...valores]));
  }, [prorrogas]);

  const estadoOptions = useMemo(() => {
    const valores = prorrogas.map((item) => item.estado).filter(Boolean);
    return Array.from(new Set(["activa", "programada", "finalizada", "cancelada", ...valores]));
  }, [prorrogas]);

  const filtrosActivos = [
    filtroPacienteId !== "todos",
    filtroTerapiaId !== "todos",
    filtroTipo !== "todos",
    filtroEstado !== "todos",
  ].filter(Boolean).length;

  const prorrogasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return prorrogas.filter((item) => {
      const paciente = pacientesMap[item.paciente_id]?.nombre || "";
      const terapia = terapiasMap[item.terapia_id]?.nombre || "";

      const coincideBusqueda =
        !q ||
        [paciente, terapia, item.motivo, item.comentario, item.tipo, item.estado]
          .join(" ")
          .toLowerCase()
          .includes(q);

      const coincidePaciente =
        filtroPacienteId === "todos" || item.paciente_id === filtroPacienteId;

      const coincideTerapia =
        filtroTerapiaId === "todos" || item.terapia_id === filtroTerapiaId;

      const coincideTipo = filtroTipo === "todos" || item.tipo === filtroTipo;

      const coincideEstado =
        filtroEstado === "todos" || item.estado === filtroEstado;

      return (
        coincideBusqueda &&
        coincidePaciente &&
        coincideTerapia &&
        coincideTipo &&
        coincideEstado
      );
    });
  }, [
    busqueda,
    prorrogas,
    pacientesMap,
    terapiasMap,
    filtroPacienteId,
    filtroTerapiaId,
    filtroTipo,
    filtroEstado,
  ]);

  const asignacionesPaciente = useMemo(() => {
    if (!modal?.paciente_id) return [];
    return asignaciones.filter((a) => a.paciente_id === modal.paciente_id);
  }, [modal?.paciente_id, asignaciones]);

  const setCampoModal = (campo, value) => {
    setModal((prev) => ({ ...prev, [campo]: value }));
  };

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-4">
            <div className="shrink-0">
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
                Montekido
              </p>
              <h1 className="text-2xl font-black text-slate-950">Prórrogas / suspensiones</h1>
            </div>

            <div className="min-w-[300px] max-w-[560px] flex-1">
              <div className="relative w-full">
                <div className="flex min-h-11 w-full items-center gap-1 border-0 border-b border-slate-200 bg-transparent px-1 py-1 focus-within:border-cyan-500">
                  <div className="flex flex-1 flex-wrap items-center gap-1">
                    {filtroPacienteId !== "todos" && (
                      <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                        Paciente: {pacienteSeleccionado?.nombre || "Seleccionado"}
                        <button
                          type="button"
                          onClick={() => setFiltroPacienteId("todos")}
                          className="ml-0.5 text-cyan-500 hover:text-cyan-900"
                        >
                          &times;
                        </button>
                      </span>
                    )}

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

                    {filtroTipo !== "todos" && (
                      <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                        Tipo: {filtroTipo}
                        <button
                          type="button"
                          onClick={() => setFiltroTipo("todos")}
                          className="ml-0.5 text-cyan-500 hover:text-cyan-900"
                        >
                          &times;
                        </button>
                      </span>
                    )}

                    {filtroEstado !== "todos" && (
                      <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-black text-cyan-700">
                        Estado: {filtroEstado}
                        <button
                          type="button"
                          onClick={() => setFiltroEstado("todos")}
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
                      placeholder="Buscar paciente, terapia, motivo..."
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
                      <div className="absolute left-0 top-full z-20 mt-1 w-[660px] max-w-[calc(100vw-3rem)] overflow-visible rounded-xl border border-slate-200 bg-white shadow-xl">
                        <div className="grid grid-cols-2 divide-x divide-slate-100">
                          <div className="p-4">
                            <p className="mb-2 text-[11px] font-black uppercase tracking-widest text-slate-500">
                              Clasificación
                            </p>

                            <div className="space-y-2">
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={() => setDropPaciente((v) => !v)}
                                  className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-black text-slate-700 hover:border-cyan-300"
                                >
                                  <span className="truncate">
                                    Paciente: {filtroPacienteId === "todos" ? "Todos" : pacienteSeleccionado?.nombre || "Seleccionado"}
                                  </span>
                                  <span className="text-slate-400">⌄</span>
                                </button>

                                {dropPaciente && (
                                  <div className="absolute left-0 top-full z-30 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFiltroPacienteId("todos");
                                        setDropPaciente(false);
                                      }}
                                      className="w-full rounded-lg px-3 py-2 text-left text-[11px] font-black text-slate-600 hover:bg-slate-50"
                                    >
                                      Todos
                                    </button>

                                    {pacientes.map((item) => (
                                      <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => {
                                          setFiltroPacienteId(item.id);
                                          setDropPaciente(false);
                                        }}
                                        className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${
                                          filtroPacienteId === item.id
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
                                  onClick={() => setDropTipo((v) => !v)}
                                  className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-black text-slate-700 hover:border-cyan-300"
                                >
                                  <span>Tipo: {filtroTipo === "todos" ? "Todos" : filtroTipo}</span>
                                  <span className="text-slate-400">⌄</span>
                                </button>

                                {dropTipo && (
                                  <div className="absolute left-0 top-full z-30 mt-1 w-full rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFiltroTipo("todos");
                                        setDropTipo(false);
                                      }}
                                      className="w-full rounded-lg px-3 py-2 text-left text-[11px] font-black text-slate-600 hover:bg-slate-50"
                                    >
                                      Todos
                                    </button>

                                    {tipoOptions.map((item) => (
                                      <button
                                        key={item}
                                        type="button"
                                        onClick={() => {
                                          setFiltroTipo(item);
                                          setDropTipo(false);
                                        }}
                                        className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${
                                          filtroTipo === item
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
                                  <span>Estado: {filtroEstado === "todos" ? "Todos" : filtroEstado}</span>
                                  <span className="text-slate-400">⌄</span>
                                </button>

                                {dropEstado && (
                                  <div className="absolute left-0 top-full z-30 mt-1 w-full rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFiltroEstado("todos");
                                        setDropEstado(false);
                                      }}
                                      className="w-full rounded-lg px-3 py-2 text-left text-[11px] font-black text-slate-600 hover:bg-slate-50"
                                    >
                                      Todos
                                    </button>

                                    {estadoOptions.map((item) => (
                                      <button
                                        key={item}
                                        type="button"
                                        onClick={() => {
                                          setFiltroEstado(item);
                                          setDropEstado(false);
                                        }}
                                        className={`w-full rounded-lg px-3 py-2 text-left text-[11px] font-black ${
                                          filtroEstado === item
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
              {prorrogasFiltradas.length} registros
            </span>

            <button
              type="button"
              onClick={abrirNueva}
              className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white shadow-sm hover:bg-slate-800"
            >
              + Nueva prórroga
            </button>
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
          <div className="p-8 text-center text-sm font-black text-slate-500">Cargando...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-950 text-white">
                  <th className="px-3 py-2 text-left text-xs font-black">Paciente</th>
                  <th className="px-3 py-2 text-left text-xs font-black">Aplicación</th>
                  <th className="px-3 py-2 text-left text-xs font-black">Rango</th>
                  <th className="px-3 py-2 text-left text-xs font-black">Regla</th>
                  <th className="px-3 py-2 text-left text-xs font-black">Motivo</th>
                  <th className="px-3 py-2 text-left text-xs font-black">Estado</th>
                  <th className="px-3 py-2 text-right text-xs font-black">Acciones</th>
                </tr>
              </thead>

              <tbody>
                {prorrogasFiltradas.map((item) => {
                  const paciente = pacientesMap[item.paciente_id];
                  const terapia = terapiasMap[item.terapia_id];

                  return (
                    <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-3 py-3 font-black text-slate-900">{paciente?.nombre || "General"}</td>
                      <td className="px-3 py-3">
                        <p className="font-bold text-slate-800">
                          {item.aplicar_a === "paciente" ? "Todas las terapias del paciente" : item.aplicar_a === "empresa" ? "Empresa completa" : terapia?.nombre || "Terapia asignada"}
                        </p>
                        <p className="text-xs font-bold text-slate-500">{item.tipo}</p>
                      </td>
                      <td className="px-3 py-3 font-bold text-slate-700">
                        <p>{rangoTexto(item.fecha_desde, item.fecha_hasta)}</p>
                        {item.fecha_reposicion_desde && item.fecha_reposicion_hasta && (
                          <p className="mt-1 text-xs font-black text-cyan-700">
                            Repone: {rangoTexto(item.fecha_reposicion_desde, item.fecha_reposicion_hasta)}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge text={item.cobra ? "Cobra" : "No cobra"} tone={item.cobra ? "red" : "slate"} />
                          <Badge text={item.consume_sesion ? "Consume" : "No consume"} tone={item.consume_sesion ? "red" : "slate"} />
                          <Badge text={item.prorrogable ? "Prorroga" : "No prorroga"} tone={item.prorrogable ? "cyan" : "slate"} />
                        </div>
                      </td>
                      <td className="px-3 py-3 font-bold text-slate-600">{item.motivo || "-"}</td>
                      <td className="px-3 py-3">
                        <Badge text={item.estado} tone={item.estado === "activa" ? "green" : "slate"} />
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => abrirEditar(item)} className="text-xs font-black text-cyan-700">
                            Editar
                          </button>
                          {item.fecha_desde && (
                            <button
                              type="button"
                              onClick={() => window.dispatchEvent(new CustomEvent("montekido:navigate", { detail: { pantalla: "montekido_dashboard", fecha: item.fecha_desde } }))}
                              className="text-xs font-black text-slate-500 hover:text-cyan-700"
                            >
                              Ver agenda
                            </button>
                          )}
                          <button type="button" onClick={() => eliminar(item)} className="text-xs font-black text-red-700">
                            Eliminar
                          </button>
                          {item.estado === "activa" && (
                            <button type="button" onClick={() => cancelar(item)} className="text-xs font-black text-rose-600">
                              Cancelar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {prorrogasFiltradas.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                      No hay prórrogas o suspensiones registradas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modal && (
        <div className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-slate-950/50 px-3 py-4 backdrop-blur-sm sm:items-center">
          <div className="my-auto w-full max-w-3xl overflow-hidden rounded-[1.25rem] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Configuración</p>
                <h2 className="text-xl font-black text-slate-950">
                  {modal.id ? "Editar prórroga" : "Nueva prórroga / suspensión"}
                </h2>
              </div>

              <button type="button" onClick={() => setModal(null)} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-600">
                Cerrar
              </button>
            </div>

            <div className="max-h-[calc(100vh-150px)] space-y-4 overflow-y-auto p-5">
              <div className="grid gap-3 md:grid-cols-2">
                <SelectLinea
                  label="Paciente"
                  value={modal.paciente_id}
                  onChange={(value) => {
                    setModal((prev) => ({
                      ...prev,
                      paciente_id: value,
                      paciente_terapia_id: "",
                      terapia_id: "",
                    }));
                  }}
                  options={pacientes.map((p) => ({ value: p.id, label: p.nombre }))}
                />

                <SelectLinea
                  label="Aplicar a"
                  value={modal.aplicar_a}
                  onChange={(value) => {
                    setModal((prev) => ({
                      ...prev,
                      aplicar_a: value,
                      paciente_terapia_id: value === "terapia_asignada" ? prev.paciente_terapia_id : "",
                    }));
                  }}
                  options={[
                    { value: "terapia_asignada", label: "Solo una terapia asignada" },
                    { value: "paciente", label: "Todas las terapias del paciente" },
                    { value: "empresa", label: "Empresa completa" },
                  ]}
                />

                {modal.aplicar_a === "terapia_asignada" && (
                  <SelectLinea
                    label="Terapia asignada"
                    value={modal.paciente_terapia_id}
                    onChange={(value) => {
                      const asig = asignacionesMap[value];
                      setModal((prev) => ({
                        ...prev,
                        paciente_terapia_id: value,
                        terapia_id: asig?.terapia_id || prev.terapia_id,
                      }));
                    }}
                    options={asignacionesPaciente.map((a) => ({
                      value: a.id,
                      label: terapiasMap[a.terapia_id]?.nombre || "Terapia asignada",
                    }))}
                  />
                )}

                <SelectLinea
                  label="Tipo"
                  value={modal.tipo}
                  onChange={(value) => setCampoModal("tipo", value)}
                  options={[
                    { value: "prorroga", label: "Prórroga" },
                    { value: "suspension", label: "Suspensión temporal" },
                    { value: "vacaciones", label: "Vacaciones / viaje" },
                    { value: "cierre", label: "Cierre operativo" },
                    { value: "emergencia", label: "Emergencia" },
                  ]}
                />

                <InputLinea label="Desde" type="date" value={modal.fecha_desde} onChange={(v) => setCampoModal("fecha_desde", v)} />
                <InputLinea label="Hasta" type="date" value={modal.fecha_hasta} onChange={(v) => setCampoModal("fecha_hasta", v)} />
              </div>

              <div className="rounded-2xl border border-cyan-100 bg-cyan-50 p-4">
                <p className="text-sm font-black text-cyan-900">Reposición programada</p>
                <p className="mt-1 text-xs font-bold text-cyan-700">
                  Definí cuándo se compensará el rango suspendido. Ejemplo: suspensión 01-05 y reposición 08-12.
                </p>

                <div className="mt-3 grid gap-3 md:grid-cols-3">
                  <SelectLinea
                    label="Modo reposición"
                    value={modal.reposicion_modo}
                    onChange={(value) => setCampoModal("reposicion_modo", value)}
                    options={[
                      { value: "sin_reposicion", label: "Sin reposición definida" },
                      { value: "intervalo", label: "Reponer por intervalo" },
                    ]}
                  />

                  <InputLinea
                    label="Reponer desde"
                    type="date"
                    value={modal.fecha_reposicion_desde}
                    onChange={(v) => setCampoModal("fecha_reposicion_desde", v)}
                  />

                  <InputLinea
                    label="Reponer hasta"
                    type="date"
                    value={modal.fecha_reposicion_hasta}
                    onChange={(v) => setCampoModal("fecha_reposicion_hasta", v)}
                  />
                </div>
              </div>

              <div className="grid gap-2 md:grid-cols-4">
                <ToggleCard active={modal.cobra} title="Cobra" description="Mantiene cobro." onClick={() => setCampoModal("cobra", !modal.cobra)} />
                <ToggleCard active={modal.consume_sesion} title="Consume sesión" description="Descuenta sesión." onClick={() => setCampoModal("consume_sesion", !modal.consume_sesion)} />
                <ToggleCard active={modal.prorrogable} title="Prorrogable" description="Reprograma." onClick={() => setCampoModal("prorrogable", !modal.prorrogable)} />
                <ToggleCard active={modal.requiere_autorizacion} title="Autorización" description="Owner/Admin." onClick={() => setCampoModal("requiere_autorizacion", !modal.requiere_autorizacion)} />
              </div>

              <InputLinea label="Motivo" value={modal.motivo} onChange={(v) => setCampoModal("motivo", v)} placeholder="Ej. viaje, enfermedad, cierre por feriado..." />

              <div>
                <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Comentario</label>
                <textarea
                  value={modal.comentario}
                  onChange={(e) => setCampoModal("comentario", e.target.value)}
                  placeholder="Detalle interno de autorización..."
                  className="min-h-24 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm font-semibold outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => setModal(null)} className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700">
                  Cancelar
                </button>
                <button type="button" onClick={guardar} className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white">
                  Guardar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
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
        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-cyan-500"
      />
    </div>
  );
}

function SelectLinea({ label, value, onChange, options }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-cyan-500"
      >
        <option value="">Seleccionar...</option>
        {options.map((item) => (
          <option key={item.value} value={item.value}>{item.label}</option>
        ))}
      </select>
    </div>
  );
}

function ToggleCard({ active, title, description, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border p-3 text-left transition ${
        active ? "border-cyan-300 bg-cyan-50" : "border-slate-200 bg-white hover:bg-slate-50"
      }`}
    >
      <p className={`text-sm font-black ${active ? "text-cyan-800" : "text-slate-800"}`}>{title}</p>
      <p className="mt-1 text-xs font-bold text-slate-500">{description}</p>
    </button>
  );
}

function Badge({ text, tone = "slate" }) {
  const cls = {
    slate: "bg-slate-100 text-slate-600",
    cyan: "bg-cyan-50 text-cyan-700",
    green: "bg-green-50 text-green-700",
    red: "bg-rose-50 text-rose-700",
  }[tone] || "bg-slate-100 text-slate-600";

  return <span className={`rounded-full px-2 py-1 text-[11px] font-black ${cls}`}>{text}</span>;
}
