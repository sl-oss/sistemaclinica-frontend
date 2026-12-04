import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";
import * as XLSX from "xlsx";

const RELACIONES_BASE = ["Mamá", "Papá", "Abuela", "Abuelo", "Hermano/a", "Tío/a", "Primo/a", "Encargado/a", "Otro"];
const GENEROS_BASE = ["Masculino", "Femenino", "Otro"];

function getEmpresaId() {
  const empresa = JSON.parse(localStorage.getItem("empresa") || "null");
  return empresa?.id || null;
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

function generarCodigoFamilia(familias) {
  const max = familias.reduce((acc, familia) => {
    const codigo = String(familia.codigo || "");
    const numero = Number(codigo.replace(/\D/g, ""));
    return Number.isFinite(numero) ? Math.max(acc, numero) : acc;
  }, 0);

  return `FAM-${String(max + 1).padStart(4, "0")}`;
}

function normalizarArray(valor) {
  if (Array.isArray(valor)) return valor.filter(Boolean);
  if (!valor) return [];
  if (typeof valor === "string") return valor.split(",").map((x) => x.trim()).filter(Boolean);
  return [];
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function MontekidoFamiliasPage({ onNavigate } = {}) {
  const empresaId = getEmpresaId();

  const [vista, setVista] = useState("lista");
  const [familiaActiva, setFamiliaActiva] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [mensaje, setMensaje] = useState("");
  const [cargando, setCargando] = useState(true);
  const [modalNuevaFamilia, setModalNuevaFamilia] = useState(false);
  const [menuFamiliaAbierto, setMenuFamiliaAbierto] = useState(null);

  const [familias, setFamilias] = useState([]);
  const [responsables, setResponsables] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [catalogos, setCatalogos] = useState([]);

  const cargarDatos = async () => {
    if (!empresaId) return;

    setCargando(true);
    setMensaje("");

    const [familiasRes, responsablesRes, pacientesRes, catalogosRes] = await Promise.all([
      supabase
        .schema("erp_montekido")
        .from("familias")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("created_at", { ascending: false }),

      supabase
        .schema("erp_montekido")
        .from("familia_responsables")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("created_at", { ascending: true }),

      supabase
        .schema("erp_montekido")
        .from("pacientes")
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
        .in("tipo", ["relacion_familiar", "genero", "tipo_documento"])
        .order("orden", { ascending: true }),
    ]);

    if (familiasRes.error) {
      console.error(familiasRes.error);
      setMensaje(familiasRes.error.message || "No se pudieron cargar las familias.");
      setFamilias([]);
    } else {
      setFamilias(familiasRes.data || []);
    }

    if (responsablesRes.error) console.error(responsablesRes.error);
    if (pacientesRes.error) console.error(pacientesRes.error);
    if (catalogosRes.error) console.error(catalogosRes.error);

    setResponsables(responsablesRes.data || []);
    setPacientes(pacientesRes.data || []);
    setCatalogos(catalogosRes.data || []);

    setCargando(false);
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const responsablesPorFamilia = (familiaId) =>
    responsables.filter((item) => item.familia_id === familiaId);

  const pacientesPorFamilia = (familiaId) =>
    pacientes.filter((item) => item.familia_id === familiaId);

  const familiasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    let resultado = familias;
    if (filtroEstado === "activas") resultado = resultado.filter((f) => f.activo !== false);
    if (filtroEstado === "inactivas") resultado = resultado.filter((f) => f.activo === false);
    if (!q) return resultado;

    return resultado.filter((familia) => {
      const resps = responsablesPorFamilia(familia.id).map((r) => [r.nombre, r.telefono, r.email].join(" ")).join(" ");
      const pacs = pacientesPorFamilia(familia.id).map((p) => p.nombre).join(" ");

      return [familia.nombre_familia, familia.codigo, familia.direccion, resps, pacs]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [busqueda, familias, responsables, pacientes, filtroEstado]);

  const abrirNueva = () => setModalNuevaFamilia(true);

  const abrirFamilia = (familia) => {
    setFamiliaActiva(familia);
    setVista("form");
  };

  const eliminarFamilia = async (familia) => {
    const confirmar = window.confirm(
      `¿Eliminar la familia "${familia.nombre_familia}"? Dejará de aparecer en esta lista. Los responsables y pacientes vinculados no se borran.`
    );
    if (!confirmar) return;

    const { error } = await supabase
      .schema("erp_montekido")
      .from("familias")
      .update({ activo: false })
      .eq("id", familia.id)
      .eq("empresa_id", empresaId);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo eliminar la familia.");
      return;
    }

    cargarDatos();
  };

  if (vista === "form" && familiaActiva) {
    return (
      <FamiliaForm
        empresaId={empresaId}
        familia={familiaActiva}
        familias={familias}
        responsables={responsables}
        pacientes={pacientesPorFamilia(familiaActiva.id)}
        catalogos={catalogos}
        setCatalogos={setCatalogos}
        onNavigate={onNavigate}
        onVolver={() => {
          setVista("lista");
          setFamiliaActiva(null);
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
            <h1 className="text-2xl font-black">Familias</h1>
          </div>

          <div className="relative flex min-w-0 w-[420px] items-center border-b-2 border-slate-200 focus-within:border-cyan-500 transition-colors">
            <div className="flex flex-1 flex-wrap items-center gap-1 px-1 py-1">
              {filtroEstado !== "todos" && (
                <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-black text-cyan-700">
                  {filtroEstado === "activas" ? "Activas" : "Inactivas"}
                  <button type="button" onClick={() => setFiltroEstado("todos")} className="ml-0.5 text-cyan-500 hover:text-cyan-900">&times;</button>
                </span>
              )}
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onFocus={() => setDropdownAbierto(true)}
                placeholder="Buscar familia, responsable, paciente..."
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
                <div className="fixed inset-0 z-10" onClick={() => setDropdownAbierto(false)} />
                <div className="absolute left-0 top-full z-20 mt-1 min-w-[260px] rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="p-4">
                    <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">Filtros</p>
                    {[
                      { label: "Todas", value: "todos" },
                      { label: "Activas", value: "activas" },
                      { label: "Inactivas", value: "inactivas" },
                    ].map((opt) => (
                      <button key={opt.value} type="button"
                        onClick={() => { setFiltroEstado(opt.value); setDropdownAbierto(false); }}
                        className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-semibold transition ${filtroEstado === opt.value ? "bg-cyan-50 font-black text-cyan-700" : "text-slate-700 hover:bg-slate-50"}`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-500">{familiasFiltradas.length} familias</span>
            <button type="button" onClick={abrirNueva}
              className="flex h-9 items-center gap-1.5 rounded-xl bg-slate-950 px-4 text-sm font-black text-white shadow-sm hover:bg-slate-800">
              <span className="text-base leading-none">+</span> Nueva
            </button>
          </div>
        </div>

        {mensaje && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
            {mensaje}
          </div>
        )}
      </section>

      {cargando ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm font-black text-slate-500">
          Cargando familias...
        </section>
      ) : (
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {familiasFiltradas.map((familia) => {
            const resps = responsablesPorFamilia(familia.id);
            const pacs = pacientesPorFamilia(familia.id);
            const principal = resps.find((r) => r.es_principal) || resps[0];

            return (
              <div
                key={familia.id}
                onClick={() => abrirFamilia(familia)}
                className="relative cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-600">Familia</p>
                    <h2 className="mt-1 text-xl font-black text-slate-950">{familia.nombre_familia}</h2>
                    <p className="mt-1 text-xs font-bold text-slate-500">
                      {principal ? `${principal.nombre} · ${principal.telefono || "Sin teléfono"}` : "Sin responsable"}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="rounded-xl bg-slate-100 px-2 py-1 text-[11px] font-black text-slate-600">
                      {familia.codigo || "-"}
                    </span>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuFamiliaAbierto((prev) => (prev === familia.id ? null : familia.id));
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        ⋮
                      </button>

                      {menuFamiliaAbierto === familia.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={(e) => { e.stopPropagation(); setMenuFamiliaAbierto(null); }} />
                          <div className="absolute right-0 top-full z-20 mt-1 min-w-[170px] rounded-xl border border-slate-200 bg-white shadow-xl">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuFamiliaAbierto(null);
                                eliminarFamilia(familia);
                              }}
                              className="block w-full rounded-xl px-3 py-2 text-left text-sm font-bold text-rose-600 hover:bg-rose-50"
                            >
                              Eliminar familia
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <MiniStat label="Resp." value={resps.length} />
                  <MiniStat label="Pac." value={pacs.length} />
                  <MiniStat label="Dir." value={familia.direccion ? "Sí" : "No"} />
                </div>
              </div>
            );
          })}

          {familiasFiltradas.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm font-black text-slate-400 md:col-span-2 xl:col-span-3">
              No hay familias registradas.
            </div>
          )}
        </section>
      )}

      {modalNuevaFamilia && (
        <NuevaFamiliaModal
          empresaId={empresaId}
          familias={familias}
          onClose={() => setModalNuevaFamilia(false)}
          onCreado={(nuevaFamilia) => {
            setModalNuevaFamilia(false);
            setFamilias((prev) => [nuevaFamilia, ...prev]);
            setFamiliaActiva(nuevaFamilia);
            setVista("form");
          }}
        />
      )}
    </div>
  );
}

function FamiliaForm({
  empresaId,
  familia,
  familias,
  responsables,
  pacientes,
  catalogos,
  setCatalogos,
  onNavigate,
  onVolver,
}) {
  const [guardadoEstado, setGuardadoEstado] = useState("idle"); // idle | guardando | guardado | error
  const [mensaje, setMensaje] = useState("");
  const [modalSelector, setModalSelector] = useState(null);
  const [modalResponsable, setModalResponsable] = useState(null); // null | { lineaId, linea }
  const [modalCxC, setModalCxC] = useState(false);
  const [modalPacientes, setModalPacientes] = useState(false);
  const [solicitudes, setSolicitudes] = useState([]);
  const [cargandoCxC, setCargandoCxC] = useState(false);
  const [cxcSesiones, setCxcSesiones] = useState({});
  const [cxcAsignaciones, setCxcAsignaciones] = useState({});

  const [form, setForm] = useState(() => ({
    codigo: familia?.codigo || generarCodigoFamilia(familias),
    nombreFamilia: familia?.nombre_familia || "",
    observaciones: familia?.observaciones || "",
  }));

  const [lineas, setLineas] = useState(() => {
    if (!familia?.id) {
      return [nuevaLineaResponsable(true)];
    }

    const actuales = responsables.filter((r) => r.familia_id === familia.id);
    return actuales.length
      ? actuales.map((r) => ({
          id: r.id || crypto.randomUUID(),
          dbId: r.id,
          nombre: r.nombre || "",
          relacion: r.relacion || "",
          genero: r.genero || "",
          fechaNacimiento: r.fecha_nacimiento || "",
          tipoDocumento: r.tipo_documento || "",
          numeroDocumento: r.numero_documento || r.dui || "",
          telefono: r.telefono || "",
          email: r.email || "",
          fotoUrl: r.foto_url || "",
          pais: r.pais || "",
          departamento: r.departamento || "",
          municipio: r.municipio || "",
          distrito: r.distrito || "",
          direccion: r.direccion || "",
          esPrincipal: !!r.es_principal,
          esResponsablePago: !!r.es_responsable_pago,
          puedeRetirar: !!r.puede_retirar,
          contactoEmergencia: !!r.contacto_emergencia,
        }))
      : [nuevaLineaResponsable(true)];
  });

  const principal = lineas.find((l) => l.esPrincipal) || lineas[0];

  const cargarCxC = async () => {
    if (!empresaId) return;
    setCargandoCxC(true);
    const pacienteIds = pacientes.map((p) => p.id);
    if (!pacienteIds.length) { setSolicitudes([]); setCargandoCxC(false); return; }
    const [{ data, error: cxcError }, { data: sesData }, { data: ptData }] = await Promise.all([
      supabase.schema("erp_montekido").from("solicitudes_cobro_plan")
        .select("*").eq("empresa_id", empresaId).in("paciente_id", pacienteIds)
        .order("solicitado_at", { ascending: false }),
      supabase.schema("erp_montekido").from("sesiones")
        .select("id,fecha,hora,numero_sesion,total_sesiones,plan_numero,estado_nombre,estado_codigo,metadata")
        .eq("empresa_id", empresaId).in("paciente_id", pacienteIds),
      supabase.schema("erp_montekido").from("paciente_terapias")
        .select("id,terapia_id,plan_base_id,fecha_inicio")
        .eq("empresa_id", empresaId).in("paciente_id", pacienteIds),
    ]);
    if (cxcError) console.error("CxC error:", cxcError);
    setSolicitudes(data || []);
    setCxcSesiones(Object.fromEntries((sesData || []).map((s) => [s.id, s])));
    setCxcAsignaciones(Object.fromEntries((ptData || []).map((pt) => [pt.id, pt])));
    setCargandoCxC(false);
  };

  const navegar = (modulo, id, action = "view", filtros) => {
    if (onNavigate) return onNavigate(modulo, id, action, filtros);
    window.dispatchEvent(new CustomEvent("montekido:navigate", { detail: { modulo, id, action, filtros } }));
  };

  const relaciones = useMemo(() => {
    const vals = catalogos
      .filter((c) => c.tipo === "relacion_familiar")
      .map((c) => c.nombre)
      .filter(Boolean);
    return vals.length ? vals : RELACIONES_BASE;
  }, [catalogos]);

  const generos = useMemo(() => {
    const vals = catalogos.filter((c) => c.tipo === "genero").map((c) => c.nombre).filter(Boolean);
    return vals.length ? vals : GENEROS_BASE;
  }, [catalogos]);

  const tiposDocumento = useMemo(() => {
    const vals = catalogos.filter((c) => c.tipo === "tipo_documento").map((c) => c.nombre).filter(Boolean);
    return vals.length ? vals : ["DUI", "NIT", "Pasaporte", "Carnet de Residencia", "Otro"];
  }, [catalogos]);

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

  const setCampo = (campo, value) => setForm((prev) => ({ ...prev, [campo]: value }));

  const actualizarLinea = (id, patch) => {
    setLineas((prev) => prev.map((linea) => (linea.id === id ? { ...linea, ...patch } : linea)));
  };

  const abrirSelectorLinea = ({ titulo, lineaId, campo, opciones, tipoCatalogo, placeholderCrear }) => {
    const linea = lineas.find((item) => item.id === lineaId);

    setModalSelector({
      titulo,
      opciones: opciones.map((item) => ({ id: item, label: item })),
      valorActual: linea?.[campo],
      permitirCrear: true,
      placeholderCrear,
      onCreate: async (nombre) => {
        const nuevo = await crearCatalogo(tipoCatalogo, nombre);
        if (nuevo) actualizarLinea(lineaId, { [campo]: nuevo });
      },
      onSelect: (value) => actualizarLinea(lineaId, { [campo]: value }),
    });
  };

  const agregarLinea = () => setLineas((prev) => [...prev, nuevaLineaResponsable(false)]);
  const eliminarLinea = (id) => {
    const nuevas = lineas.filter((item) => item.id !== id);
    setLineas(nuevas);
    guardarResponsables(nuevas);
  };

  const onFotoResponsable = async (lineaId, file) => {
    if (!file) return;

    if (file.size > 900000) {
      setMensaje("La foto está muy pesada. Usá una imagen menor a 900KB.");
      return;
    }

    const dataUrl = await fileToDataUrl(file);
    actualizarLinea(lineaId, { fotoUrl: dataUrl });
  };

  const guardarCampoFamilia = async (cambios) => {
    if (!empresaId || !familia?.id) return;
    setMensaje("");
    setGuardadoEstado("guardando");

    const { error } = await supabase
      .schema("erp_montekido")
      .from("familias")
      .update(cambios)
      .eq("id", familia.id)
      .eq("empresa_id", empresaId);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo guardar el cambio.");
      setGuardadoEstado("error");
      return;
    }

    setGuardadoEstado("guardado");
    setTimeout(() => setGuardadoEstado("idle"), 1500);
  };

  const guardarNombreSiCorresponde = () => {
    const limpio = form.nombreFamilia.trim();
    if (!limpio) {
      setMensaje("El nombre de la familia es obligatorio.");
      return;
    }
    guardarCampoFamilia({ nombre_familia: limpio });
  };

  const guardarObservacionesSiCorresponde = () => {
    guardarCampoFamilia({ observaciones: form.observaciones || null });
  };

  const guardarResponsables = async (lineasParaGuardar) => {
    if (!empresaId || !familia?.id) return;
    const datos = lineasParaGuardar || lineas;
    setMensaje("");
    setGuardadoEstado("guardando");

    const { error: delError } = await supabase
      .schema("erp_montekido")
      .from("familia_responsables")
      .delete()
      .eq("empresa_id", empresaId)
      .eq("familia_id", familia.id);

    if (delError) {
      console.error(delError);
      setMensaje(delError.message || "No se pudieron actualizar los responsables.");
      setGuardadoEstado("error");
      return;
    }

    const responsablesInsert = datos
      .filter((item) => item.nombre.trim())
      .map((item) => ({
        empresa_id: empresaId,
        familia_id: familia.id,
        nombre: item.nombre.trim(),
        relacion: item.relacion || null,
        genero: item.genero || null,
        fecha_nacimiento: item.fechaNacimiento || null,
        tipo_documento: item.tipoDocumento || null,
        dui: item.numeroDocumento || null,
        numero_documento: item.numeroDocumento || null,
        telefono: item.telefono || null,
        email: item.email || null,
        foto_url: item.fotoUrl || null,
        pais: item.pais || null,
        departamento: item.departamento || null,
        municipio: item.municipio || null,
        distrito: item.distrito || null,
        direccion: item.direccion || null,
        es_principal: !!item.esPrincipal,
        es_responsable_pago: !!item.esResponsablePago,
        puede_retirar: !!item.puedeRetirar,
        contacto_emergencia: !!item.contactoEmergencia,
        activo: true,
      }));

    if (responsablesInsert.length) {
      const { error: insError } = await supabase
        .schema("erp_montekido")
        .from("familia_responsables")
        .insert(responsablesInsert);

      if (insError) {
        console.error(insError);
        setMensaje(insError.message || "Responsables no se guardaron correctamente.");
        setGuardadoEstado("error");
        return;
      }
    }

    setGuardadoEstado("guardado");
    setTimeout(() => setGuardadoEstado("idle"), 1500);
  };

  const cerrarModalResponsable = () => {
    setModalResponsable(null);
    guardarResponsables();
  };

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div className="shrink-0">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Montekido</p>
            <h1 className="text-2xl font-black text-slate-950">{form.nombreFamilia || "Familia"}</h1>
          </div>

          <div className="flex flex-1 flex-wrap items-center gap-4 text-sm font-semibold text-slate-600">
            <span>Responsable: <strong className="text-slate-900">{principal?.nombre || "-"}</strong></span>
            <span>Pacientes: <strong className="text-slate-900">{pacientes.length}</strong></span>
            {guardadoEstado === "guardando" && <span className="text-xs font-black text-slate-400">Guardando...</span>}
            {guardadoEstado === "guardado" && <span className="text-xs font-black text-emerald-600">Guardado ✓</span>}
            {guardadoEstado === "error" && <span className="text-xs font-black text-rose-600">Error al guardar</span>}
          </div>

          <div className="flex gap-2">
            <MiniButton onClick={onVolver}>← Regresar</MiniButton>
            <MiniButton onClick={() => { setModalCxC(true); cargarCxC(); }}>CxC</MiniButton>
            <MiniButton onClick={() => alert("Facturas se conecta luego.")}>Facturas</MiniButton>
            <MiniButton onClick={() => setModalPacientes(true)}>Pacientes</MiniButton>
          </div>
        </div>

        {mensaje && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
            {mensaje}
          </div>
        )}
      </section>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="space-y-5 p-4">

          {/* Datos generales + Observaciones */}
          <div className="grid gap-4 md:grid-cols-3">
            <ReadOnlyLinea label="Código automático" value={form.codigo} />
            <InputLinea
              label="Nombre de familia"
              value={form.nombreFamilia}
              onChange={(v) => setCampo("nombreFamilia", v)}
              onBlur={guardarNombreSiCorresponde}
              placeholder="Familia Morales"
              required
            />
            <div>
              <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">Observaciones</p>
              <textarea
                value={form.observaciones}
                onChange={(e) => setCampo("observaciones", e.target.value)}
                onBlur={guardarObservacionesSiCorresponde}
                placeholder="Notas internas de la familia..."
                rows={1}
                className="h-[38px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-cyan-500 resize-none"
              />
            </div>
          </div>

          {/* Responsables en tabla */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Responsables / familiares</p>
              <button type="button" onClick={() => { const nueva = nuevaLineaResponsable(lineas.length === 0); setLineas((prev) => [...prev, nueva]); setModalResponsable({ lineaId: nueva.id, linea: nueva }); }}
                className="flex h-8 items-center gap-1 rounded-lg bg-slate-950 px-3 text-xs font-black text-white hover:bg-slate-800">
                + Añadir
              </button>
            </div>
            {lineas.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm font-bold text-slate-400">Sin responsables. Haz clic en + Añadir.</div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-950 text-white">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-black">Nombre</th>
                      <th className="px-3 py-2 text-left text-xs font-black">Relación</th>
                      <th className="px-3 py-2 text-left text-xs font-black">Teléfono</th>
                      <th className="px-3 py-2 text-left text-xs font-black">Email</th>
                      <th className="px-3 py-2 text-left text-xs font-black">Dirección</th>
                      <th className="px-3 py-2 text-left text-xs font-black">Roles</th>
                      <th className="px-3 py-2 text-right text-xs font-black">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineas.map((linea) => (
                      <tr key={linea.id} className="border-t border-slate-100 hover:bg-slate-50">
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <Avatar src={linea.fotoUrl} nombre={linea.nombre || "?"} size="sm" />
                            <span className="font-black text-slate-900">{linea.nombre || <em className="text-slate-400">Sin nombre</em>}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-slate-600">{linea.relacion || "-"}</td>
                        <td className="px-3 py-2 text-slate-600">{linea.telefono || "-"}</td>
                        <td className="px-3 py-2 text-slate-600">{linea.email || "-"}</td>
                        <td className="px-3 py-2 text-slate-600 text-xs">{[linea.municipio, linea.departamento].filter(Boolean).join(", ") || "-"}</td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-1">
                            {linea.esPrincipal && <span className="rounded-full bg-cyan-100 px-1.5 py-0.5 text-[10px] font-black text-cyan-700">Principal</span>}
                            {linea.esResponsablePago && <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-black text-emerald-700">Pago</span>}
                            {linea.puedeRetirar && <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-700">Retira</span>}
                            {linea.contactoEmergencia && <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-black text-rose-700">Emerg.</span>}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setModalResponsable({ lineaId: linea.id, linea })} className="text-xs font-black text-cyan-700 hover:text-cyan-900">Editar</button>
                            <button type="button" onClick={() => eliminarLinea(linea.id)} className="text-xs font-black text-rose-500 hover:text-rose-700">Eliminar</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Modal para editar/agregar responsable */}
      {modalResponsable && (() => {
        const linea = lineas.find((l) => l.id === modalResponsable.lineaId) || modalResponsable.linea;
        const upd = (fields) => actualizarLinea(linea.id, fields);
        return (
          <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 px-3 py-8 backdrop-blur-sm">
            <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-xl font-black">{linea.nombre || "Nuevo responsable"}</h2>
                <button type="button" onClick={cerrarModalResponsable}
                  className="h-9 rounded-xl border border-slate-200 px-4 text-xs font-black text-slate-600 hover:bg-slate-50">Cerrar</button>
              </div>
              <div className="space-y-4 p-5">
                {/* Foto */}
                <div className="flex items-center gap-4">
                  <Avatar src={linea.fotoUrl} nombre={linea.nombre || "?"} size="lg" />
                  <label className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-black text-cyan-700 hover:bg-slate-50">
                    Cambiar foto
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => onFotoResponsable(linea.id, e.target.files?.[0])} />
                  </label>
                </div>
                {/* Info basica */}
                <div className="grid gap-3 md:grid-cols-2">
                  <InputLinea label="Nombre" value={linea.nombre} onChange={(v) => upd({ nombre: v })} placeholder="Nombre completo" />
                  <CeldaModalSelector label="Relación" value={linea.relacion} placeholder="Relación" onOpen={() => abrirSelectorLinea({ titulo: "Seleccionar relación", lineaId: linea.id, campo: "relacion", opciones: relaciones, tipoCatalogo: "relacion_familiar", placeholderCrear: "Crear relación" })} />
                  <CeldaModalSelector label="Género" value={linea.genero} placeholder="Género" onOpen={() => abrirSelectorLinea({ titulo: "Seleccionar género", lineaId: linea.id, campo: "genero", opciones: generos, tipoCatalogo: "genero", placeholderCrear: "Crear género" })} />
                  <InputLinea label="Nacimiento" type="date" value={linea.fechaNacimiento} onChange={(v) => upd({ fechaNacimiento: v })} />
                </div>
                {/* Documento y contacto */}
                <div className="grid gap-3 md:grid-cols-2">
                  <CeldaModalSelector label="Tipo documento" value={linea.tipoDocumento} placeholder="Tipo" onOpen={() => abrirSelectorLinea({ titulo: "Tipo de documento", lineaId: linea.id, campo: "tipoDocumento", opciones: tiposDocumento, tipoCatalogo: "tipo_documento", placeholderCrear: "Crear tipo" })} />
                  <InputLinea label="No. de documento" value={linea.numeroDocumento} onChange={(v) => upd({ numeroDocumento: v })} placeholder="Número" />
                  <InputLinea label="Teléfono" value={linea.telefono} onChange={(v) => upd({ telefono: v })} placeholder="Teléfono" />
                  <InputLinea label="Email" value={linea.email} onChange={(v) => upd({ email: v })} placeholder="Email" />
                </div>
                {/* Direccion */}
                <div>
                  <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">Dirección</p>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    <InputLinea label="País" value={linea.pais} onChange={(v) => upd({ pais: v })} placeholder="El Salvador" />
                    <InputLinea label="Departamento" value={linea.departamento} onChange={(v) => upd({ departamento: v })} placeholder="Departamento" />
                    <InputLinea label="Municipio" value={linea.municipio} onChange={(v) => upd({ municipio: v })} placeholder="Municipio" />
                    <InputLinea label="Distrito" value={linea.distrito} onChange={(v) => upd({ distrito: v })} placeholder="Distrito" />
                    <InputLinea label="Dirección" value={linea.direccion} onChange={(v) => upd({ direccion: v })} placeholder="Calle, casa, colonia..." />
                  </div>
                </div>
                {/* Roles */}
                <div>
                  <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">Roles</p>
                  <div className="flex flex-wrap gap-2">
                    <ToggleMini active={linea.esPrincipal} text="Principal" onClick={() => upd({ esPrincipal: !linea.esPrincipal })} />
                    <ToggleMini active={linea.esResponsablePago} text="Pago" onClick={() => upd({ esResponsablePago: !linea.esResponsablePago })} />
                    <ToggleMini active={linea.puedeRetirar} text="Retira" onClick={() => upd({ puedeRetirar: !linea.puedeRetirar })} />
                    <ToggleMini active={linea.contactoEmergencia} text="Emerg." onClick={() => upd({ contactoEmergencia: !linea.contactoEmergencia })} />
                  </div>
                </div>
              </div>
              <div className="flex justify-end border-t border-slate-100 px-5 py-4">
                <button type="button" onClick={cerrarModalResponsable}
                  className="h-9 rounded-xl bg-slate-950 px-6 text-sm font-black text-white hover:bg-slate-800">
                  Listo
                </button>
              </div>
            </div>
          </div>
        );
      })()}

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

      {/* Modal Cuentas por Cobrar */}
      {modalCxC && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 px-3 py-8 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-cyan-600">Familia {form.nombreFamilia}</p>
                <h2 className="text-xl font-black">Cuentas por cobrar</h2>
              </div>
              <div className="flex gap-2">
                <button type="button"
                  onClick={() => {
                    const pendientes = solicitudes.filter((s) => ["pendiente","enviado","convertido_cxc"].includes(s.estado));
                    const tiposLabel = { renovacion_plan: "Renovación de plan", evaluacion_inicial: "Evaluación inicial", renovacion_mensual: "Renovación mensual", renovacion_quincenal: "Renovación quincenal" };
                    const datos = pendientes.map((s) => {
                      const ses = s.metadata?.sesion_id ? cxcSesiones[s.metadata.sesion_id] : null;
                      return {
                        "Paciente": pacientes.find((p) => p.id === s.paciente_id)?.nombre || "-",
                        "Tipo": tiposLabel[s.tipo_solicitud] || s.tipo_solicitud || "-",
                        "Plan": ses ? `Plan #${ses.plan_numero || 1}` : "-",
                        "Sesión": ses ? `${ses.numero_sesion || ""}/${ses.total_sesiones || ""}` : "-",
                        "Fecha sesión": ses?.fecha || "-",
                        "Monto": Number(s.monto || s.metadata?.monto || 0).toFixed(2),
                        "Estado": s.estado || "-",
                        "Fecha solicitud": s.solicitado_at?.slice(0,10) || "-",
                      };
                    });
                    const ws = XLSX.utils.json_to_sheet(datos);
                    ws["!cols"] = [{wch:24},{wch:18},{wch:10},{wch:16},{wch:12},{wch:30}];
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, "CxC");
                    XLSX.writeFile(wb, `CxC_${form.nombreFamilia}.xlsx`);
                  }}
                  className="h-8 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-black text-emerald-700 hover:bg-emerald-100">Excel</button>
                <button type="button"
                  onClick={() => {
                    const pendientes = solicitudes.filter((s) => ["pendiente","enviado","convertido_cxc"].includes(s.estado));
                    const tLabels = { renovacion_plan: "Renov. plan", evaluacion_inicial: "Evaluación", renovacion_mensual: "Renov. mensual", renovacion_quincenal: "Renov. quincenal" };
                    const filas = pendientes.map((s) => { const ses = s.metadata?.sesion_id ? cxcSesiones[s.metadata.sesion_id] : null; return `<tr><td>${pacientes.find((p) => p.id === s.paciente_id)?.nombre || "-"}</td><td>${tLabels[s.tipo_solicitud]||s.tipo_solicitud||"-"}</td><td>${ses ? `Plan #${ses.plan_numero||1} · ${ses.numero_sesion||""}/${ses.total_sesiones||""}` : "-"}</td><td>$${Number(s.monto||s.metadata?.monto||0).toFixed(2)}</td><td>${s.estado||"-"}</td><td>${s.solicitado_at?.slice(0,10)||"-"}</td></tr>`; }).join("");
                    const total = pendientes.reduce((sum,s) => sum + Number(s.monto||s.metadata?.monto||0), 0);
                    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>CxC ${form.nombreFamilia}</title><style>body{font-family:Arial;font-size:11px;margin:20px}h1{font-size:15px}table{width:100%;border-collapse:collapse}th{background:#0f172a;color:white;padding:6px 8px;text-align:left;font-size:10px}td{padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:10px}tr:nth-child(even) td{background:#f8fafc}.total{font-weight:bold;font-size:12px;margin-top:12px}</style></head><body><h1>Cuentas por Cobrar – Familia ${form.nombreFamilia}</h1><p style="color:#555;font-size:10px">Generado el ${new Date().toLocaleDateString("es-SV")}</p><table><thead><tr><th>Paciente</th><th>Tipo</th><th>Plan/Sesión</th><th>Monto</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>${filas}</tbody></table><p class="total">Total pendiente: $${total.toFixed(2)}</p></body></html>`;
                    const v = window.open("","_blank"); v.document.write(html); v.document.close(); v.focus(); setTimeout(() => v.print(), 400);
                  }}
                  className="h-8 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-black text-rose-700 hover:bg-rose-100">PDF</button>
                <button type="button" onClick={() => setModalCxC(false)}
                  className="h-8 rounded-xl border border-slate-200 px-4 text-xs font-black text-slate-600 hover:bg-slate-50">Cerrar</button>
              </div>
            </div>
            <div className="p-5">
              {cargandoCxC ? (
                <p className="text-center text-sm font-bold text-slate-400 py-8">Cargando...</p>
              ) : solicitudes.length === 0 ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-6 text-center">
                  <p className="text-sm font-black text-emerald-700">No hay cuentas pendientes ✓</p>
                  <p className="text-xs font-semibold text-emerald-600 mt-1">Todos los cobros de esta familia están al día.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {(() => {
                    const pendientes = solicitudes.filter((s) => ["pendiente","enviado","convertido_cxc"].includes(s.estado));
                    const total = pendientes.reduce((sum, s) => sum + Number(s.monto || s.metadata?.monto || 0), 0);
                    return (
                      <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
                        <div>
                          <p className="text-xs font-black uppercase tracking-widest text-amber-600">Total pendiente</p>
                          <p className="text-2xl font-black text-amber-800">${total.toFixed(2)}</p>
                        </div>
                        <p className="text-sm font-bold text-amber-600">{pendientes.length} cobro{pendientes.length !== 1 ? "s" : ""} pendiente{pendientes.length !== 1 ? "s" : ""}</p>
                      </div>
                    );
                  })()}
                  <div className="space-y-2">
                  {solicitudes.filter((s) => ["pendiente","enviado","convertido_cxc"].includes(s.estado)).map((s) => (
                    <div key={s.id} className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <p className="text-sm font-black text-slate-900">{pacientes.find((p) => p.id === s.paciente_id)?.nombre || "Paciente"}</p>
                            {(() => {
                              const sesId = s.metadata?.sesion_id;
                              const ses = sesId ? cxcSesiones[sesId] : null;
                              const asig = cxcAsignaciones[s.paciente_terapia_id];
                              const tipoLabel = { renovacion_plan: "Renovación de plan", evaluacion_inicial: "Evaluación inicial", renovacion_mensual: "Renovación mensual", renovacion_quincenal: "Renovación quincenal" }[s.tipo_solicitud] || s.tipo_solicitud || "Cobro";
                              return (
                                <>
                                  <p className="text-xs font-semibold text-slate-500 mt-0.5">
                                    {tipoLabel}
                                    {ses && ` · Plan #${ses.plan_numero || 1} · Sesión ${ses.numero_sesion || ""}/${ses.total_sesiones || ""}`}
                                    {` · ${s.solicitado_at?.slice(0,10) || "-"}`}
                                  </p>
                                  {ses && <p className="text-xs text-slate-400 mt-0.5">Fecha sesión: {ses.fecha} {ses.hora ? `· ${ses.hora.slice(0,5)}` : ""}</p>}
                                </>
                              );
                            })()}
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-base font-black text-slate-900">${Number(s.monto || s.metadata?.monto || 0).toFixed(2)}</p>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${s.estado === "enviado" ? "bg-cyan-100 text-cyan-700" : s.estado === "convertido_cxc" ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700"}`}>
                              {s.estado === "enviado" ? "Enviado" : s.estado === "convertido_cxc" ? "En CxC" : "Pendiente"}
                            </span>
                          </div>
                        </div>
                      </div>
                  ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Pacientes / niños relacionados */}
      {modalPacientes && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 px-3 py-8 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-cyan-600">Familia {form.nombreFamilia}</p>
                <h2 className="text-xl font-black">Pacientes / niños relacionados</h2>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setModalPacientes(false);
                    navegar("pacientes", null, "view", { busqueda: form.nombreFamilia, familiaId: familia.id });
                  }}
                  className="h-8 rounded-lg border border-cyan-200 bg-cyan-50 px-3 text-xs font-black text-cyan-700 hover:bg-cyan-100"
                >
                  Ver/editar en Pacientes →
                </button>
                <button type="button" onClick={() => setModalPacientes(false)}
                  className="h-8 rounded-xl border border-slate-200 px-4 text-xs font-black text-slate-600 hover:bg-slate-50">Cerrar</button>
              </div>
            </div>
            <div className="grid gap-2 p-5">
              {pacientes.map((p) => (
                <MemberRow
                  key={p.id}
                  foto={p.foto_url}
                  nombre={p.nombre}
                  subtitulo={`${p.genero || ""}${p.fecha_nacimiento ? ` · ${calcularEdad(p.fecha_nacimiento)} años` : ""}`}
                  relacion="Paciente vinculado"
                  telefono=""
                  flags={["Expediente", "Cobros", "Facturas"]}
                />
              ))}

              {pacientes.length === 0 && <EmptyMini text="Sin pacientes relacionados." />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function nuevaLineaResponsable(principal) {
  return {
    id: crypto.randomUUID(),
    nombre: "",
    relacion: "",
    genero: "",
    fechaNacimiento: "",
    tipoDocumento: "",
    numeroDocumento: "",
    telefono: "",
    email: "",
    fotoUrl: "",
    pais: "",
    departamento: "",
    municipio: "",
    distrito: "",
    direccion: "",
    esPrincipal: principal,
    esResponsablePago: principal,
    puedeRetirar: false,
    contactoEmergencia: false,
  };
}

function NuevaFamiliaModal({ empresaId, familias, onClose, onCreado }) {
  const [nombre, setNombre] = useState("");
  const [creando, setCreando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const crear = async () => {
    const limpio = nombre.trim();
    if (!limpio) {
      setMensaje("El nombre de la familia es obligatorio.");
      return;
    }
    if (!empresaId) {
      setMensaje("No se encontró empresa activa.");
      return;
    }

    setCreando(true);
    setMensaje("");

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("familias")
      .insert({
        empresa_id: empresaId,
        codigo: generarCodigoFamilia(familias),
        nombre_familia: limpio,
        observaciones: null,
        activo: true,
      })
      .select("*")
      .single();

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo crear la familia.");
      setCreando(false);
      return;
    }

    setCreando(false);
    onCreado(data);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Montekido</p>
            <h2 className="text-xl font-black text-slate-950">Nueva familia</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-200">
            Cerrar
          </button>
        </div>

        <div className="space-y-4 p-5">
          <InputLinea
            label="Nombre de familia"
            value={nombre}
            onChange={setNombre}
            placeholder="Familia Morales"
            required
          />
          {mensaje && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
              {mensaje}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <button type="button" onClick={onClose} className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700 hover:bg-slate-50">
            Cancelar
          </button>
          <button type="button" disabled={creando} onClick={crear} className="h-10 rounded-xl bg-slate-950 px-5 text-xs font-black text-white disabled:opacity-60 hover:bg-slate-800">
            {creando ? "Creando..." : "Crear"}
          </button>
        </div>
      </div>
    </div>
  );
}

function SelectorModal({ titulo, opciones, valorActual, permitirCrear, placeholderCrear = "Crear", onClose, onSelect, onCreate }) {
  const [busqueda, setBusqueda] = useState("");
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [creando, setCreando] = useState(false);

  const q = busqueda.trim().toLowerCase();
  const filtradas = opciones.filter((item) => [item.label, item.sublabel].join(" ").toLowerCase().includes(q));
  const existe = opciones.some((item) => item.label?.toLowerCase() === q);
  const puedeCrear = permitirCrear && busqueda.trim() && !existe;

  const crear = async () => {
    if (!puedeCrear) return;
    setCreando(true);
    await onCreate(busqueda.trim());
    setCreando(false);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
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
                  {item.sublabel && <span className="mt-0.5 block text-xs font-semibold text-slate-500">{item.sublabel}</span>}
                </button>
              );
            })}

            {filtradas.length === 0 && (
              <div className="px-4 py-8 text-center text-sm font-bold text-slate-400">No hay resultados.</div>
            )}
          </div>

          {puedeCrear && (
            <button type="button" disabled={creando} onClick={crear} className="mt-4 h-10 w-full rounded-xl bg-slate-950 text-xs font-black text-white disabled:opacity-60">
              {creando ? "Creando..." : `+ ${placeholderCrear}: "${busqueda.trim()}"`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 px-2 py-2">
      <p className="text-[10px] font-black uppercase text-slate-400">{label}</p>
      <p className="text-base font-black text-slate-900">{value}</p>
    </div>
  );
}

function CompactInfo({ label, value }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5">
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">{label}:</p>
      <p className="text-sm font-black text-slate-900">{value}</p>
    </div>
  );
}

function CompactMemberCard({ title, children }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-slate-50 px-3 py-2">
        <h2 className="text-sm font-black text-slate-950">{title}</h2>
      </div>
      <div className="grid gap-2 p-3">{children}</div>
    </div>
  );
}

function MemberRow({ foto, nombre, subtitulo, relacion, telefono, flags = [] }) {
  return (
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-[64px_1fr_auto]">
      <Avatar src={foto} nombre={nombre} size="lg" />

      <div className="min-w-0">
        <h3 className="truncate text-base font-black text-slate-950">{nombre}</h3>
        {subtitulo && <p className="truncate text-xs font-bold text-slate-500">{subtitulo}</p>}
        <p className="mt-1 text-xs font-bold text-slate-700">{relacion || "-"}</p>
        {telefono && <p className="text-xs font-bold text-slate-500">{telefono}</p>}
      </div>

      <div className="flex flex-wrap items-start justify-start gap-1 sm:max-w-36 sm:justify-end">
        {flags.map((flag) => <Badge key={flag} text={flag} />)}
      </div>
    </div>
  );
}

function EmptyMini({ text }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-black text-slate-400">
      {text}
    </div>
  );
}

function MiniButton({ children, onClick, dark = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 rounded-xl px-3 text-xs font-black ${
        dark
          ? "bg-slate-950 text-white hover:bg-slate-800"
          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

function Avatar({ src, nombre, size = "md" }) {
  const initial = String(nombre || "F").charAt(0).toUpperCase();
  const cls = size === "lg" ? "h-14 w-14 text-lg" : "h-10 w-10 text-sm";

  if (src) {
    return <img src={src} alt={nombre || "Foto"} className={`${cls} rounded-2xl object-cover ring-1 ring-slate-200`} />;
  }

  return (
    <div className={`${cls} grid place-items-center rounded-2xl bg-cyan-50 font-black text-cyan-700 ring-1 ring-cyan-100`}>
      {initial}
    </div>
  );
}

function InputLinea({ label, value, onChange, onBlur, placeholder, type = "text", required }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>
      <input
        type={type}
        required={required}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        className="h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
      />
    </div>
  );
}

function ReadOnlyLinea({ label, value }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>
      <div className="flex h-10 items-center border-b border-slate-200 px-1 text-sm font-black text-slate-700">{value}</div>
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
        className="min-h-36 w-full resize-none border-0 border-b border-slate-200 bg-transparent px-1 py-2 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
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

function ToggleMini({ active, text, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-3 py-2 text-xs font-black transition ${
        active ? "bg-cyan-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
      }`}
    >
      {text}
    </button>
  );
}

function Badge({ text }) {
  return <span className="rounded-full bg-cyan-50 px-2 py-1 text-[11px] font-black text-cyan-700">{text}</span>;
}
