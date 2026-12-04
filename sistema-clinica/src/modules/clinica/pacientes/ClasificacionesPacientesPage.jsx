import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../../../supabaseClient";

const EMPTY_FORM = {
  nombre: "",
  monto: "",
};

function money(value) {
  return Number(value || 0).toLocaleString("es-SV", {
    style: "currency",
    currency: "USD",
  });
}

function extraerEmpresaId(valor) {
  if (!valor) return null;

  if (typeof valor === "string") return valor;
  if (typeof valor === "number") return String(valor);

  return (
    valor.id ||
    valor.empresa_id ||
    valor.empresaId ||
    valor.value ||
    null
  );
}

function normalizarEmpresas(
  empresasSeleccionadas,
  empresaActiva,
  empresasDisponibles = []
) {
  const seleccionadas = Array.isArray(empresasSeleccionadas)
    ? empresasSeleccionadas
    : empresasSeleccionadas
      ? [empresasSeleccionadas]
      : [];

  const idsSeleccionados = seleccionadas
    .map(extraerEmpresaId)
    .filter(Boolean)
    .map(String);

  if (idsSeleccionados.length > 0) {
    return [...new Set(idsSeleccionados)];
  }

  const empresaActivaId = extraerEmpresaId(empresaActiva);
  if (empresaActivaId) return [String(empresaActivaId)];

  const disponibles = (Array.isArray(empresasDisponibles)
    ? empresasDisponibles
    : []
  )
    .map(extraerEmpresaId)
    .filter(Boolean)
    .map(String);

  if (disponibles.length === 1) return [disponibles[0]];

  return [];
}

function getErrorMessage(error, fallback) {
  if (!error) return fallback;

  if (error.code === "23505") {
    return "Ya existe una clasificación con ese nombre para esta empresa.";
  }

  if (error.code === "23503") {
    return "Esta clasificación ya está siendo utilizada y no puede eliminarse. Podés desactivarla.";
  }

  if (
    error.code === "42501" ||
    String(error.message || "").toLowerCase().includes("row-level security")
  ) {
    return "Supabase bloqueó la operación por RLS. Verificá que el usuario autenticado pertenezca a la empresa activa.";
  }

  return error.message || fallback;
}

export default function ClasificacionesPacientesPage({
  empresaActiva = null,
  empresas = [],
  empresasSeleccionadas = [],
}) {
  const [clasificaciones, setClasificaciones] = useState([]);
  const [usuario, setUsuario] = useState(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [dropdownAbierto, setDropdownAbierto] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);
  const [editandoId, setEditandoId] = useState(null);
  const [modalAbierto, setModalAbierto] = useState(false);

  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [accionandoId, setAccionandoId] = useState(null);

  const [menuAccionesId, setMenuAccionesId] = useState(null);
  const [menuAccionesPosicion, setMenuAccionesPosicion] = useState(null);
  const botonesAccionesRef = useRef(new Map());

  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("error");

  const empresasConsultaIds = useMemo(
    () =>
      normalizarEmpresas(
        empresasSeleccionadas,
        empresaActiva,
        empresas
      ),
    [empresasSeleccionadas, empresaActiva, empresas]
  );

  const modoMultiempresa = empresasConsultaIds.length > 1;
  const puedeGuardar = empresasConsultaIds.length === 1;
  const empresaGuardarId = puedeGuardar ? empresasConsultaIds[0] : null;

  useEffect(() => {
    cargarUsuario();
  }, []);

  useEffect(() => {
    cargarClasificaciones();
    cerrarModal();
    setMenuAccionesId(null);
  }, [empresasConsultaIds.join("|")]);

  useEffect(() => {
    if (!menuAccionesId) {
      setMenuAccionesPosicion(null);
      return;
    }

    const actualizarPosicionMenu = () => {
      const boton = botonesAccionesRef.current.get(menuAccionesId);

      if (!boton) {
        setMenuAccionesId(null);
        setMenuAccionesPosicion(null);
        return;
      }

      const rect = boton.getBoundingClientRect();
      const anchoMenu = 208;
      const altoMenu = 158;
      const margen = 12;
      const espacioAbajo = window.innerHeight - rect.bottom;
      const abrirArriba =
        espacioAbajo < altoMenu + margen &&
        rect.top > altoMenu + margen;

      setMenuAccionesPosicion({
        width: anchoMenu,
        left: Math.min(
          Math.max(margen, rect.right - anchoMenu),
          window.innerWidth - anchoMenu - margen
        ),
        top: abrirArriba
          ? Math.max(margen, rect.top - altoMenu - 8)
          : Math.min(
              rect.bottom + 8,
              window.innerHeight - altoMenu - margen
            ),
        abrirArriba,
      });
    };

    actualizarPosicionMenu();

    window.addEventListener("resize", actualizarPosicionMenu);
    window.addEventListener("scroll", actualizarPosicionMenu, true);

    return () => {
      window.removeEventListener("resize", actualizarPosicionMenu);
      window.removeEventListener("scroll", actualizarPosicionMenu, true);
    };
  }, [menuAccionesId]);

  const cargarUsuario = async () => {
    const { data, error } = await supabase.auth.getUser();

    if (error) {
      console.error("Error obteniendo usuario:", error);
      mostrarMensaje("No se pudo identificar al usuario autenticado.");
      return;
    }

    setUsuario(data?.user || null);
  };

  const mostrarMensaje = (texto, tipo = "error") => {
    setMensaje(texto);
    setTipoMensaje(tipo);
  };

  const limpiarMensaje = () => {
    setMensaje("");
    setTipoMensaje("error");
  };

  const cargarClasificaciones = async () => {
    if (empresasConsultaIds.length === 0) {
      setClasificaciones([]);
      return;
    }

    setCargando(true);
    limpiarMensaje();

    const { data, error } = await supabase
      .from("clasificaciones_pacientes")
      .select(
        `
          id,
          empresa_id,
          nombre,
          monto,
          activo,
          created_at
        `
      )
      .in("empresa_id", empresasConsultaIds)
      .order("nombre", { ascending: true });

    setCargando(false);

    if (error) {
      console.error("Error cargando clasificaciones:", error);
      setClasificaciones([]);
      mostrarMensaje(
        getErrorMessage(
          error,
          "No se pudieron cargar las clasificaciones."
        )
      );
      return;
    }

    setClasificaciones(data || []);
  };

  const obtenerNombreEmpresa = (empresaId) => {
    return (
      empresas.find(
        (item) => String(item.id) === String(empresaId)
      )?.nombre ||
      empresasSeleccionadas.find(
        (item) => String(item.id) === String(empresaId)
      )?.nombre ||
      (typeof empresaActiva === "object"
        ? empresaActiva?.nombre
        : null) ||
      "Empresa"
    );
  };

  const cerrarModal = () => {
    if (guardando) return;

    setForm(EMPTY_FORM);
    setEditandoId(null);
    setModalAbierto(false);
  };

  const abrirNuevo = () => {
    limpiarMensaje();

    if (!puedeGuardar || !empresaGuardarId) {
      mostrarMensaje(
        "Seleccioná una sola empresa para agregar una clasificación."
      );
      return;
    }

    setForm(EMPTY_FORM);
    setEditandoId(null);
    setModalAbierto(true);
  };

  const abrirEditar = (clasificacion) => {
    limpiarMensaje();

    if (!puedeGuardar || !empresaGuardarId) {
      mostrarMensaje(
        `Seleccioná únicamente ${obtenerNombreEmpresa(
          clasificacion.empresa_id
        )} para editar esta clasificación.`
      );
      return;
    }

    if (
      String(clasificacion.empresa_id) !==
      String(empresaGuardarId)
    ) {
      mostrarMensaje(
        `Esta clasificación pertenece a ${obtenerNombreEmpresa(
          clasificacion.empresa_id
        )}.`
      );
      return;
    }

    setForm({
      nombre: clasificacion.nombre || "",
      monto: String(clasificacion.monto ?? ""),
    });
    setEditandoId(clasificacion.id);
    setModalAbierto(true);
  };

  const actualizarForm = (campo, valor) => {
    setForm((current) => ({
      ...current,
      [campo]: valor,
    }));
  };

  const guardar = async () => {
    limpiarMensaje();

    if (!usuario?.id) {
      mostrarMensaje("No hay un usuario autenticado.");
      return;
    }

    if (!puedeGuardar || !empresaGuardarId) {
      mostrarMensaje(
        "Seleccioná una sola empresa para guardar la clasificación."
      );
      return;
    }

    if (!form.nombre.trim()) {
      mostrarMensaje("Escribí el nombre de la clasificación.");
      return;
    }

    const montoNumero = Number(form.monto || 0);

    if (!Number.isFinite(montoNumero) || montoNumero < 0) {
      mostrarMensaje("El monto de comisión debe ser un número válido.");
      return;
    }

    setGuardando(true);

    const payload = {
      empresa_id: empresaGuardarId,
      nombre: form.nombre.trim(),
      monto: montoNumero,
    };

    let error = null;

    if (editandoId) {
      const response = await supabase
        .from("clasificaciones_pacientes")
        .update(payload)
        .eq("id", editandoId)
        .eq("empresa_id", empresaGuardarId);

      error = response.error;
    } else {
      const response = await supabase
        .from("clasificaciones_pacientes")
        .insert({
          ...payload,
          activo: true,
        });

      error = response.error;
    }

    setGuardando(false);

    if (error) {
      console.error("Error guardando clasificación:", error);
      mostrarMensaje(
        getErrorMessage(
          error,
          "No se pudo guardar la clasificación."
        )
      );
      return;
    }

    setForm(EMPTY_FORM);
    setEditandoId(null);
    setModalAbierto(false);

    mostrarMensaje(
      editandoId
        ? "Clasificación actualizada correctamente."
        : "Clasificación agregada correctamente.",
      "success"
    );

    await cargarClasificaciones();
  };

  const cambiarActivo = async (clasificacion) => {
    limpiarMensaje();

    if (!puedeGuardar || !empresaGuardarId) {
      mostrarMensaje(
        `Seleccioná únicamente ${obtenerNombreEmpresa(
          clasificacion.empresa_id
        )} para cambiar el estado.`
      );
      return;
    }

    setAccionandoId(clasificacion.id);

    const { error } = await supabase
      .from("clasificaciones_pacientes")
      .update({
        activo: !clasificacion.activo,
      })
      .eq("id", clasificacion.id)
      .eq("empresa_id", empresaGuardarId);

    setAccionandoId(null);

    if (error) {
      console.error("Error cambiando estado:", error);
      mostrarMensaje(
        getErrorMessage(error, "No se pudo cambiar el estado.")
      );
      return;
    }

    await cargarClasificaciones();
  };

  const eliminar = async (clasificacion) => {
    limpiarMensaje();

    if (!puedeGuardar || !empresaGuardarId) {
      mostrarMensaje(
        `Seleccioná únicamente ${obtenerNombreEmpresa(
          clasificacion.empresa_id
        )} para eliminar esta clasificación.`
      );
      return;
    }

    const confirmar = window.confirm(
      `¿Eliminar definitivamente "${clasificacion.nombre}"?\n\nSi ya está relacionada con pacientes, Supabase impedirá eliminarla. En ese caso podés desactivarla.`
    );

    if (!confirmar) return;

    setAccionandoId(clasificacion.id);

    const { error } = await supabase
      .from("clasificaciones_pacientes")
      .delete()
      .eq("id", clasificacion.id)
      .eq("empresa_id", empresaGuardarId);

    setAccionandoId(null);

    if (error) {
      console.error("Error eliminando clasificación:", error);
      mostrarMensaje(
        getErrorMessage(
          error,
          "No se pudo eliminar la clasificación."
        )
      );
      return;
    }

    mostrarMensaje("Clasificación eliminada correctamente.", "success");
    await cargarClasificaciones();
  };

  const clasificacionesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return clasificaciones.filter((item) => {
      if (filtroEstado === "activas" && item.activo === false) {
        return false;
      }

      if (filtroEstado === "inactivas" && item.activo !== false) {
        return false;
      }

      if (!q) return true;

      return [
        item.nombre,
        item.monto,
        obtenerNombreEmpresa(item.empresa_id),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [
    clasificaciones,
    busqueda,
    filtroEstado,
    empresas,
    empresasSeleccionadas,
    empresaActiva,
  ]);

  const totales = useMemo(
    () => ({
      total: clasificaciones.length,
      activas: clasificaciones.filter(
        (item) => item.activo !== false
      ).length,
      inactivas: clasificaciones.filter(
        (item) => item.activo === false
      ).length,
    }),
    [clasificaciones]
  );

  return (
    <div className="space-y-3">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="shrink-0">
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
                Clínica
              </p>

              <h1 className="text-2xl font-black text-slate-950">
                Clasificación de pacientes
              </h1>
            </div>

            <div className="relative flex min-w-0 w-full max-w-[440px] items-center border-b-2 border-slate-200 transition-colors focus-within:border-cyan-500">
              {filtroEstado !== "todos" && (
                <span className="ml-1 flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-black text-cyan-700">
                  {filtroEstado === "activas"
                    ? "Activas"
                    : "Inactivas"}

                  <button
                    type="button"
                    onClick={() => setFiltroEstado("todos")}
                    className="text-cyan-500 hover:text-cyan-900"
                  >
                    ×
                  </button>
                </span>
              )}

              <input
                value={busqueda}
                onChange={(event) =>
                  setBusqueda(event.target.value)
                }
                onFocus={() => setDropdownAbierto(true)}
                placeholder="Buscar clasificación, comisión o empresa..."
                className="min-w-[160px] flex-1 bg-transparent px-1 py-1.5 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
              />

              <button
                type="button"
                onClick={() =>
                  setDropdownAbierto((current) => !current)
                }
                className="px-2 text-slate-400 hover:text-slate-700"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className={`h-4 w-4 transition-transform ${
                    dropdownAbierto ? "rotate-180" : ""
                  }`}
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
                  <button
                    type="button"
                    aria-label="Cerrar filtro"
                    className="fixed inset-0 z-20 cursor-default"
                    onClick={() => setDropdownAbierto(false)}
                  />

                  <div className="absolute left-0 top-full z-30 mt-1 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                    {[
                      ["todos", "Todas"],
                      ["activas", "Activas"],
                      ["inactivas", "Inactivas"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => {
                          setFiltroEstado(value);
                          setDropdownAbierto(false);
                        }}
                        className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                          filtroEstado === value
                            ? "bg-cyan-50 font-black text-cyan-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="ml-auto flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-black text-slate-600">
                {totales.total} visibles
              </span>

              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700">
                {totales.activas} activas
              </span>

              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-black text-slate-500">
                {totales.inactivas} inactivas
              </span>

              <button
                type="button"
                onClick={abrirNuevo}
                disabled={!puedeGuardar || !empresaGuardarId}
                className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                + Agregar clasificación
              </button>
            </div>
          </div>

          <p className="mt-2 text-xs font-semibold text-slate-500">
            Clasificaciones utilizadas para identificar pacientes y
            establecer el monto de comisión correspondiente.
          </p>

          {modoMultiempresa && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
              Vista multiempresa activa. Podés consultar datos combinados,
              pero para agregar, editar, cambiar estado o eliminar debés
              seleccionar una sola empresa.
            </div>
          )}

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
        </div>

        {cargando ? (
          <div className="p-10 text-center text-sm font-black text-slate-400">
            Cargando clasificaciones...
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {clasificacionesFiltradas.map((clasificacion) => {
              const accionando =
                accionandoId === clasificacion.id;

              return (
                <div
                  key={clasificacion.id}
                  className="flex flex-col gap-3 px-4 py-3 transition hover:bg-slate-50 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-black text-slate-900">
                        {clasificacion.nombre}
                      </p>

                      <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-black text-violet-700">
                        Comisión: {money(clasificacion.monto)}
                      </span>

                      {modoMultiempresa && (
                        <span className="rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[11px] font-black text-cyan-700">
                          {obtenerNombreEmpresa(
                            clasificacion.empresa_id
                          )}
                        </span>
                      )}

                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-black ${
                          clasificacion.activo !== false
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {clasificacion.activo !== false
                          ? "Activo"
                          : "Inactivo"}
                      </span>
                    </div>
                  </div>

                  <div className="relative shrink-0 self-end md:self-auto">
                    <button
                      ref={(node) => {
                        if (node) {
                          botonesAccionesRef.current.set(
                            clasificacion.id,
                            node
                          );
                        } else {
                          botonesAccionesRef.current.delete(
                            clasificacion.id
                          );
                        }
                      }}
                      type="button"
                      aria-label={`Acciones de ${clasificacion.nombre}`}
                      aria-expanded={
                        menuAccionesId === clasificacion.id
                      }
                      disabled={accionando}
                      onClick={() =>
                        setMenuAccionesId((current) =>
                          current === clasificacion.id
                            ? null
                            : clasificacion.id
                        )
                      }
                      className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-lg font-black leading-none text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ⋮
                    </button>

                    {menuAccionesId === clasificacion.id &&
                      menuAccionesPosicion &&
                      typeof document !== "undefined" &&
                      createPortal(
                        <>
                          <button
                            type="button"
                            aria-label="Cerrar menú de acciones"
                            onClick={() => setMenuAccionesId(null)}
                            className="fixed inset-0 z-[9998] cursor-default bg-transparent"
                          />

                          <div
                            role="menu"
                            aria-label={`Acciones de ${clasificacion.nombre}`}
                            style={{
                              position: "fixed",
                              top: menuAccionesPosicion.top,
                              left: menuAccionesPosicion.left,
                              width: menuAccionesPosicion.width,
                            }}
                            className={`z-[9999] overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl ${
                              menuAccionesPosicion.abrirArriba
                                ? "origin-bottom-right"
                                : "origin-top-right"
                            }`}
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMenuAccionesId(null);
                                abrirEditar(clasificacion);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black text-slate-700 transition hover:bg-slate-50"
                            >
                              <span className="grid h-6 w-6 place-items-center rounded-lg bg-slate-100 text-sm">
                                ✎
                              </span>
                              Editar
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMenuAccionesId(null);
                                cambiarActivo(clasificacion);
                              }}
                              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black transition ${
                                clasificacion.activo !== false
                                  ? "text-slate-700 hover:bg-slate-50"
                                  : "text-emerald-700 hover:bg-emerald-50"
                              }`}
                            >
                              <span
                                className={`grid h-6 w-6 place-items-center rounded-lg text-sm ${
                                  clasificacion.activo !== false
                                    ? "bg-slate-100"
                                    : "bg-emerald-50"
                                }`}
                              >
                                {clasificacion.activo !== false
                                  ? "○"
                                  : "✓"}
                              </span>
                              {clasificacion.activo !== false
                                ? "Desactivar"
                                : "Activar"}
                            </button>

                            <div className="my-1 border-t border-slate-100" />

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMenuAccionesId(null);
                                eliminar(clasificacion);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black text-rose-700 transition hover:bg-rose-50"
                            >
                              <span className="grid h-6 w-6 place-items-center rounded-lg bg-rose-50 text-sm">
                                ×
                              </span>
                              Eliminar
                            </button>
                          </div>
                        </>,
                        document.body
                      )}
                  </div>
                </div>
              );
            })}

            {clasificacionesFiltradas.length === 0 && (
              <div className="px-4 py-12 text-center">
                <p className="text-sm font-black text-slate-400">
                  No hay clasificaciones registradas.
                </p>

                {puedeGuardar && (
                  <button
                    type="button"
                    onClick={abrirNuevo}
                    className="mt-3 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2 text-xs font-black text-cyan-700 hover:bg-cyan-100"
                  >
                    Crear primera clasificación
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {modalAbierto && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !guardando
            ) {
              cerrarModal();
            }
          }}
        >
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-cyan-600">
                  {editandoId
                    ? "Editar clasificación"
                    : "Nueva clasificación"}
                </p>

                <h3 className="text-xl font-black text-slate-950">
                  {editandoId
                    ? "Modificar clasificación"
                    : "Agregar clasificación"}
                </h3>

                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Empresa:{" "}
                  {obtenerNombreEmpresa(empresaGuardarId)}
                </p>
              </div>

              <button
                type="button"
                onClick={cerrarModal}
                disabled={guardando}
                className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-lg font-black text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                aria-label="Cerrar modal"
              >
                ×
              </button>
            </div>

            <div className="grid gap-4 p-5">
              <label className="block">
                <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
                  Nombre *
                </span>

                <input
                  autoFocus
                  value={form.nombre}
                  onChange={(event) =>
                    actualizarForm("nombre", event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !guardando
                    ) {
                      event.preventDefault();
                      guardar();
                    }
                  }}
                  placeholder="Ej. Diario, Terminado, Recuperado..."
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
                  Monto de comisión
                </span>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.monto}
                  onChange={(event) =>
                    actualizarForm("monto", event.target.value)
                  }
                  placeholder="0.00"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                />
              </label>

              {mensaje && tipoMensaje === "error" && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
                  {mensaje}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4">
              <button
                type="button"
                onClick={cerrarModal}
                disabled={guardando}
                className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={guardar}
                disabled={guardando}
                className="h-10 rounded-xl bg-slate-950 px-5 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {guardando
                  ? "Guardando..."
                  : editandoId
                    ? "Guardar cambios"
                    : "Crear clasificación"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
