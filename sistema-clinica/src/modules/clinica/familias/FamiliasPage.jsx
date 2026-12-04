import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../../../supabaseClient";
import FamiliaForm from "./FamiliaForm";
import {
  deleteFamilia,
  empresaIdFrom,
  fetchFamilias,
  fetchPersonasFamilia,
  saveFamilia,
  toggleFamilia,
} from "./services/familiasService";

function initials(value = "") {
  return (
    String(value)
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "F"
  );
}

function getErrorMessage(error, fallback) {
  if (!error) return fallback;
  if (error.code === "23505") return "Ese miembro ya pertenece a la familia.";
  if (error.code === "23503")
    return "La familia está relacionada con otros registros y no puede eliminarse.";
  if (
    error.code === "42501" ||
    String(error.message || "").toLowerCase().includes("row-level security")
  ) {
    return "Supabase bloqueó la operación por permisos de empresa.";
  }
  return error.message || fallback;
}

export default function FamiliasPage({ empresaActiva }) {
  const empresaId = empresaIdFrom(empresaActiva);
  const [familias, setFamilias] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [contactos, setContactos] = useState([]);
  const [relaciones, setRelaciones] = useState([]);
  const [usuarioId, setUsuarioId] = useState(null);
  const [vista, setVista] = useState("lista");
  const [editandoId, setEditandoId] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("error");
  const [menuId, setMenuId] = useState(null);
  const [menuPosicion, setMenuPosicion] = useState(null);
  const botonesRef = useRef(new Map());
  const buscadorRef = useRef(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUsuarioId(data?.user?.id || null);
    });
  }, []);

  useEffect(() => {
    const cerrarFiltros = (event) => {
      if (!buscadorRef.current?.contains(event.target)) {
        setFiltrosAbiertos(false);
      }
    };

    document.addEventListener("mousedown", cerrarFiltros);
    return () => document.removeEventListener("mousedown", cerrarFiltros);
  }, []);

  const cargar = async () => {
    if (!empresaId) {
      setFamilias([]);
      setPacientes([]);
      setContactos([]);
      setRelaciones([]);
      setCargando(false);
      return;
    }

    setCargando(true);
    setMensaje("");

    try {
      const [familiasData, personasData] = await Promise.all([
        fetchFamilias(empresaId),
        fetchPersonasFamilia(empresaId),
      ]);

      setFamilias(familiasData);
      setPacientes(personasData.pacientes);
      setContactos(personasData.contactos);
      setRelaciones(personasData.relaciones);
    } catch (error) {
      console.error("Error cargando familias:", error);
      setMensaje(getErrorMessage(error, "No se pudieron cargar las familias."));
      setTipoMensaje("error");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, [empresaId]);

  useEffect(() => {
    if (!menuId) {
      setMenuPosicion(null);
      return;
    }

    const actualizar = () => {
      const boton = botonesRef.current.get(menuId);
      if (!boton) return setMenuId(null);

      const rect = boton.getBoundingClientRect();
      const width = 210;
      const height = 176;
      const margin = 12;
      const abrirArriba =
        window.innerHeight - rect.bottom < height + margin &&
        rect.top > height + margin;

      setMenuPosicion({
        width,
        left: Math.min(
          Math.max(margin, rect.right - width),
          window.innerWidth - width - margin
        ),
        top: abrirArriba
          ? Math.max(margin, rect.top - height - 8)
          : Math.min(rect.bottom + 8, window.innerHeight - height - margin),
        abrirArriba,
      });
    };

    actualizar();
    window.addEventListener("resize", actualizar);
    window.addEventListener("scroll", actualizar, true);
    return () => {
      window.removeEventListener("resize", actualizar);
      window.removeEventListener("scroll", actualizar, true);
    };
  }, [menuId]);

  const personaMaps = useMemo(
    () => ({
      pacientes: new Map(pacientes.map((item) => [String(item.id), item])),
      contactos: new Map(contactos.map((item) => [String(item.id), item])),
      relaciones: new Map(relaciones.map((item) => [String(item.id), item])),
    }),
    [pacientes, contactos, relaciones]
  );

  const familiasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return familias.filter((familia) => {
      if (filtroEstado === "activos" && !familia.activo) return false;
      if (filtroEstado === "inactivos" && familia.activo) return false;
      if (!q) return true;

      const nombres = (familia.familia_miembros || []).map((miembro) => {
        const persona = miembro.paciente_id
          ? personaMaps.pacientes.get(String(miembro.paciente_id))
          : personaMaps.contactos.get(String(miembro.contacto_id));
        return persona?.razon_social || persona?.nombre || "";
      });

      return [familia.nombre, familia.codigo, familia.domicilio, ...nombres]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [familias, busqueda, filtroEstado, personaMaps]);

  const editando = familias.find(
    (item) => String(item.id) === String(editandoId)
  );

  const miembrosIniciales = useMemo(() => {
    return (editando?.familia_miembros || []).map((item) => {
      const tipo = item.paciente_id ? "paciente" : "contacto";
      return {
        ...item,
        key: item.id || `${tipo}:${item.paciente_id || item.contacto_id}`,
        tipo,
        persona_id: item.paciente_id || item.contacto_id,
      };
    });
  }, [editando]);

  const abrirNuevo = () => {
    if (!empresaId) {
      setMensaje("Seleccioná una empresa para crear una familia.");
      setTipoMensaje("error");
      return;
    }
    setEditandoId(null);
    setVista("form");
  };

  const guardar = async ({ familia, miembros }) => {
    setGuardando(true);
    setMensaje("");

    try {
      await saveFamilia({
        empresaId,
        usuarioId,
        familiaId: editandoId,
        familia,
        miembros,
      });

      await cargar();
      setVista("lista");
      setEditandoId(null);
      setMensaje("Familia guardada correctamente.");
      setTipoMensaje("success");
    } catch (error) {
      console.error("Error guardando familia:", error);
      setMensaje(getErrorMessage(error, "No se pudo guardar la familia."));
      setTipoMensaje("error");
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (familia) => {
    setMenuId(null);
    try {
      await toggleFamilia(empresaId, familia, usuarioId);
      await cargar();
    } catch (error) {
      setMensaje(getErrorMessage(error, "No se pudo cambiar el estado."));
      setTipoMensaje("error");
    }
  };

  const eliminar = async (familia) => {
    setMenuId(null);
    if (
      !window.confirm(
        `¿Eliminar definitivamente "${familia.nombre}"?\n\nSe eliminarán también sus relaciones de miembros, pero no los pacientes ni contactos.`
      )
    ) {
      return;
    }

    try {
      await deleteFamilia(empresaId, familia.id);
      await cargar();
      setMensaje("Familia eliminada correctamente.");
      setTipoMensaje("success");
    } catch (error) {
      setMensaje(getErrorMessage(error, "No se pudo eliminar la familia."));
      setTipoMensaje("error");
    }
  };

  if (vista === "form") {
    return (
      <div className="min-h-full w-full bg-slate-50 p-4 md:p-5 xl:p-6">
        <FamiliaForm
          key={editandoId || "nuevo"}
          familiaInicial={editando || null}
          miembrosIniciales={miembrosIniciales}
          pacientes={pacientes}
          contactos={contactos}
          relaciones={relaciones}
          guardando={guardando}
          error={tipoMensaje === "error" ? mensaje : ""}
          onCancel={() => {
            if (guardando) return;
            setVista("lista");
            setEditandoId(null);
            setMensaje("");
          }}
          onSave={guardar}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="shrink-0">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Clínica
            </p>
            <h1 className="text-2xl font-black text-slate-950">Familias</h1>
          </div>

          <div
            ref={buscadorRef}
            className="relative min-w-[280px] flex-1 max-w-2xl"
          >
            <div
              onClick={() => setFiltrosAbiertos(true)}
              className={`flex min-h-10 w-full cursor-text items-center gap-2 rounded-xl border bg-white px-2.5 transition ${
                filtrosAbiertos
                  ? "border-cyan-500 ring-2 ring-cyan-100"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4 shrink-0 text-slate-400"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>

              {filtroEstado !== "todos" && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setFiltroEstado("todos");
                  }}
                  className="flex h-7 shrink-0 items-center gap-1 rounded-lg bg-cyan-50 px-2 text-[11px] font-black text-cyan-700 ring-1 ring-cyan-100 hover:bg-cyan-100"
                  title="Quitar filtro de estado"
                >
                  Estado: {filtroEstado === "activos" ? "Activas" : "Inactivas"}
                  <span className="text-sm leading-none">×</span>
                </button>
              )}

              <input
                value={busqueda}
                onFocus={() => setFiltrosAbiertos(true)}
                onChange={(event) => {
                  setBusqueda(event.target.value);
                  setFiltrosAbiertos(true);
                }}
                placeholder="Buscar familia, paciente o contacto…"
                className="h-9 min-w-0 flex-1 border-0 bg-transparent text-sm font-semibold outline-none placeholder:text-slate-400"
              />

              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setFiltrosAbiertos((current) => !current);
                }}
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 ${
                  filtrosAbiertos ? "rotate-180" : ""
                }`}
                aria-label="Mostrar filtros"
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                  <path
                    fillRule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>

            {filtrosAbiertos && (
              <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
                <div className="px-2 pb-2 pt-1">
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
                    Filtrar por estado
                  </p>
                </div>

                <div className="grid gap-1 sm:grid-cols-3">
                  {[
                    ["todos", "Todas", "Mostrar todas las familias"],
                    ["activos", "Activas", "Solo familias activas"],
                    ["inactivos", "Inactivas", "Solo familias inactivas"],
                  ]
                    .filter(([, label, description]) => {
                      const q = busqueda.trim().toLowerCase();
                      if (!q) return true;
                      return `${label} ${description}`.toLowerCase().includes(q);
                    })
                    .map(([value, label, description]) => {
                      const selected = filtroEstado === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => {
                            setFiltroEstado(value);
                            setFiltrosAbiertos(false);
                          }}
                          className={`rounded-xl px-3 py-2.5 text-left transition ${
                            selected
                              ? "bg-cyan-50 text-cyan-800 ring-1 ring-cyan-100"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2 text-xs font-black">
                            {label}
                            {selected && <span className="text-cyan-600">✓</span>}
                          </span>
                          <span
                            className={`mt-0.5 block text-[11px] font-semibold ${
                              selected ? "text-cyan-600" : "text-slate-400"
                            }`}
                          >
                            {description}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>

          <span className="text-sm font-semibold text-slate-500">
            {familiasFiltradas.length} familias
          </span>

          <button
            type="button"
            onClick={abrirNuevo}
            className="h-9 rounded-xl bg-slate-950 px-4 text-xs font-black text-white hover:bg-slate-800"
          >
            + Nueva familia
          </button>
        </div>

        {mensaje && (
          <div
            className={`mt-3 rounded-xl border px-3 py-2 text-sm font-bold ${
              tipoMensaje === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {mensaje}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {cargando ? (
          <div className="p-12 text-center text-sm font-black text-slate-400">
            Cargando familias…
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-950 text-white">
                  <th className="px-4 py-3 text-left text-xs font-black">
                    Familia
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black">
                    Miembros
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black">
                    Principales
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black">
                    Responsables de pago
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black">
                    Emergencia
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-black">
                    Acción
                  </th>
                </tr>
              </thead>

              <tbody>
                {familiasFiltradas.map((familia) => {
                  const miembros = familia.familia_miembros || [];
                  const getPersona = (miembro) =>
                    miembro.paciente_id
                      ? personaMaps.pacientes.get(String(miembro.paciente_id))
                      : personaMaps.contactos.get(String(miembro.contacto_id));

                  const nombresRol = (field) =>
                    miembros
                      .filter((item) => item[field])
                      .map((item) => {
                        const persona = getPersona(item);
                        return persona?.razon_social || persona?.nombre;
                      })
                      .filter(Boolean);

                  return (
                    <tr
                      key={familia.id}
                      className={`border-t border-slate-100 hover:bg-slate-50 ${
                        !familia.activo ? "opacity-60" : ""
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-50 text-xs font-black text-cyan-700 ring-1 ring-cyan-100">
                            {initials(familia.nombre)}
                          </div>
                          <div>
                            <p className="font-black text-slate-900">
                              {familia.nombre}
                            </p>
                            <p className="text-xs font-semibold text-slate-400">
                              {familia.domicilio || "Sin domicilio"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-black text-slate-700">
                          {miembros.length}
                        </span>
                      </td>

                      {[["es_principal"], ["es_responsable_pago"], ["es_contacto_emergencia"]].map(
                        ([field]) => {
                          const values = nombresRol(field);
                          return (
                            <td key={field} className="max-w-[220px] px-4 py-3">
                              <p className="truncate font-semibold text-slate-700">
                                {values.join(", ") || "-"}
                              </p>
                              {values.length > 1 && (
                                <p className="text-[11px] font-bold text-slate-400">
                                  {values.length} personas
                                </p>
                              )}
                            </td>
                          );
                        }
                      )}

                      <td className="px-4 py-3 text-right">
                        <button
                          ref={(node) => {
                            if (node) botonesRef.current.set(familia.id, node);
                            else botonesRef.current.delete(familia.id);
                          }}
                          type="button"
                          onClick={() =>
                            setMenuId((current) =>
                              current === familia.id ? null : familia.id
                            )
                          }
                          className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-lg font-black text-slate-600 shadow-sm hover:bg-slate-50"
                        >
                          ⋮
                        </button>

                        {menuId === familia.id &&
                          menuPosicion &&
                          createPortal(
                            <>
                              <button
                                type="button"
                                onClick={() => setMenuId(null)}
                                className="fixed inset-0 z-[9998]"
                              />
                              <div
                                style={{
                                  position: "fixed",
                                  top: menuPosicion.top,
                                  left: menuPosicion.left,
                                  width: menuPosicion.width,
                                }}
                                className="z-[9999] rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-2xl"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuId(null);
                                    setEditandoId(familia.id);
                                    setVista("form");
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-50"
                                >
                                  ✎ Ver / editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => cambiarEstado(familia)}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-50"
                                >
                                  {familia.activo ? "○ Desactivar" : "✓ Activar"}
                                </button>
                                <div className="my-1 border-t border-slate-100" />
                                <button
                                  type="button"
                                  onClick={() => eliminar(familia)}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-black text-rose-700 hover:bg-rose-50"
                                >
                                  × Eliminar
                                </button>
                              </div>
                            </>,
                            document.body
                          )}
                      </td>
                    </tr>
                  );
                })}

                {familiasFiltradas.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-12 text-center text-sm font-black text-slate-400"
                    >
                      No hay familias registradas.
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
