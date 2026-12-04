import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";

const FORM_INICIAL = {
  nombre: "",
  cuenta_contable_id: "",
};

export default function MetodoPago({ modulosActivos = [] }) {
  const [empresa, setEmpresa] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("empresa") || "null");
    } catch {
      return null;
    }
  });

  const [vista, setVista] = useState("lista");
  const [metodos, setMetodos] = useState([]);
  const [catalogoContable, setCatalogoContable] = useState([]);
  const [form, setForm] = useState(FORM_INICIAL);
  const [metodoEditando, setMetodoEditando] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const tieneContabilidad = useMemo(() => {
    return (
      modulosActivos.includes("*") ||
      modulosActivos.includes("contabilidad") ||
      modulosActivos.includes("erp_total")
    );
  }, [modulosActivos]);

  useEffect(() => {
    const actualizarEmpresa = () => {
      try {
        setEmpresa(JSON.parse(localStorage.getItem("empresa") || "null"));
      } catch {
        setEmpresa(null);
      }
    };

    window.addEventListener("storage", actualizarEmpresa);
    window.addEventListener("empresaActivaActualizada", actualizarEmpresa);
    window.addEventListener("accesosActualizados", actualizarEmpresa);

    return () => {
      window.removeEventListener("storage", actualizarEmpresa);
      window.removeEventListener("empresaActivaActualizada", actualizarEmpresa);
      window.removeEventListener("accesosActualizados", actualizarEmpresa);
    };
  }, []);

  useEffect(() => {
    if (!empresa?.id) {
      setMetodos([]);
      return;
    }

    cargarMetodos();
  }, [empresa?.id]);

  useEffect(() => {
    if (!empresa?.id || !tieneContabilidad) {
      setCatalogoContable([]);
      return;
    }

    cargarCatalogoContable();
  }, [empresa?.id, tieneContabilidad]);

  const cargarMetodos = async () => {
    if (!empresa?.id) return;

    setCargando(true);

    const { data, error } = await supabase
      .from("metodos_pago")
      .select("*")
      .eq("empresa_id", empresa.id)
      .order("orden", { ascending: true });

    setCargando(false);

    if (error) {
      console.error("Error cargando métodos de cobro/pago:", error);
      alert("Error al cargar métodos de cobro/pago");
      return;
    }

    setMetodos(data || []);
  };

  const cargarCatalogoContable = async () => {
    if (!empresa?.id) return;

    const { data, error } = await supabase
      .from("catalogo_contable")
      .select("id, codigo, cuenta, nombre, es_movimiento, activo")
      .eq("empresa_id", empresa.id)
      .eq("activo", true)
      .order("codigo", { ascending: true });

    if (error) {
      console.error("Error cargando catálogo contable:", error);
      setCatalogoContable([]);
      return;
    }

    setCatalogoContable(
      (data || []).filter((cuenta) => cuenta.es_movimiento !== false)
    );
  };

  const abrirNuevo = () => {
    setMetodoEditando(null);
    setForm(FORM_INICIAL);
    setVista("formulario");
  };

  const abrirEditar = (metodo) => {
    setMetodoEditando(metodo);
    setForm({
      nombre: metodo.nombre || "",
      cuenta_contable_id: metodo.cuenta_contable_id || "",
    });
    setVista("formulario");
  };

  const volverLista = () => {
    setMetodoEditando(null);
    setForm(FORM_INICIAL);
    setVista("lista");
  };

  const existeNombre = (nombreEvaluar) => {
    return metodos.some((metodo) => {
      const mismoId =
        metodoEditando?.id && String(metodo.id) === String(metodoEditando.id);

      if (mismoId) return false;

      return (
        String(metodo.nombre || "").trim().toLowerCase() ===
        String(nombreEvaluar || "").trim().toLowerCase()
      );
    });
  };

  const obtenerCuentaSeleccionada = () => {
    if (!form.cuenta_contable_id) return null;

    return catalogoContable.find(
      (cuenta) => String(cuenta.id) === String(form.cuenta_contable_id)
    );
  };

  const guardarMetodo = async (event) => {
    event.preventDefault();

    if (!empresa?.id) return alert("No hay empresa seleccionada");
    if (!form.nombre.trim()) return alert("Escribí el nombre del método");

    if (existeNombre(form.nombre)) {
      return alert("Ya existe un método con ese nombre en esta empresa");
    }

    const cuenta = tieneContabilidad ? obtenerCuentaSeleccionada() : null;

    const siguienteOrden =
      metodos.length > 0
        ? Math.max(...metodos.map((m) => Number(m.orden) || 0)) + 1
        : 1;

    const payload = {
      empresa_id: empresa.id,
      nombre: form.nombre.trim(),
      activo: true,
      orden: metodoEditando?.orden || siguienteOrden,
      es_fijo: metodoEditando?.es_fijo || false,
      cuenta_contable_id: cuenta?.id || null,
      cuenta_contable_codigo: cuenta?.codigo || null,
      cuenta_contable_nombre: cuenta?.cuenta || cuenta?.nombre || null,
      updated_at: new Date().toISOString(),
    };

    setGuardando(true);

    const { error } = metodoEditando?.id
      ? await supabase
          .from("metodos_pago")
          .update(payload)
          .eq("id", metodoEditando.id)
          .eq("empresa_id", empresa.id)
      : await supabase.from("metodos_pago").insert([payload]);

    setGuardando(false);

    if (error) {
      console.error("Error guardando método:", error);
      alert("No se pudo guardar el método de cobro/pago");
      return;
    }

    await cargarMetodos();
    volverLista();
  };

  const cambiarActivo = async (metodo) => {
    if (!empresa?.id || metodo.es_fijo) return;

    const { error } = await supabase
      .from("metodos_pago")
      .update({
        activo: !metodo.activo,
        updated_at: new Date().toISOString(),
      })
      .eq("id", metodo.id)
      .eq("empresa_id", empresa.id);

    if (error) {
      console.error("Error actualizando método:", error);
      alert("No se pudo actualizar el método");
      return;
    }

    await cargarMetodos();
  };

  const eliminarMetodo = async (metodo) => {
    if (!empresa?.id || metodo.es_fijo) return;

    const confirmar = window.confirm(
      `¿Eliminar el método "${metodo.nombre}"?`
    );

    if (!confirmar) return;

    const { error } = await supabase
      .from("metodos_pago")
      .delete()
      .eq("id", metodo.id)
      .eq("empresa_id", empresa.id);

    if (error) {
      console.error("Error eliminando método:", error);
      alert("No se pudo eliminar el método");
      return;
    }

    await cargarMetodos();
  };

  if (!empresa?.id) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <h2 className="text-xl font-black text-slate-900">
          No hay empresa seleccionada
        </h2>
        <p className="mt-2 text-sm font-semibold text-slate-500">
          Seleccioná una empresa para configurar sus métodos de cobro/pago.
        </p>
      </div>
    );
  }

  if (vista === "formulario") {
    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.22em] text-cyan-600">
              Control de cajas
            </p>
            <h1 className="mt-1 text-3xl font-black text-slate-900">
              {metodoEditando ? "Editar método" : "Nuevo método"}
            </h1>
            <p className="mt-1 text-sm font-semibold text-slate-500">
              Configurá cómo se cobra o paga dentro de la caja.
            </p>
          </div>

          <button
            type="button"
            onClick={volverLista}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-700 shadow-sm hover:bg-slate-50"
          >
            ← Volver
          </button>
        </div>

        <form
          onSubmit={guardarMetodo}
          className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="grid gap-5">
            <label className="block">
              <span className="mb-1 block text-xs font-black uppercase tracking-widest text-slate-500">
                Nombre del método de cobro/pago
              </span>
              <input
                value={form.nombre}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    nombre: event.target.value,
                  }))
                }
                placeholder="Ej. Efectivo, Tarjeta BAC, Transferencia, Reserva..."
                className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
              />
            </label>

            {tieneContabilidad && (
              <label className="block">
                <span className="mb-1 block text-xs font-black uppercase tracking-widest text-slate-500">
                  Cuenta contable correspondiente
                </span>

                <select
                  value={form.cuenta_contable_id}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      cuenta_contable_id: event.target.value,
                    }))
                  }
                  className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
                >
                  <option value="">Sin cuenta contable asignada</option>
                  {catalogoContable.map((cuenta) => (
                    <option key={cuenta.id} value={cuenta.id}>
                      {cuenta.codigo} — {cuenta.cuenta || cuenta.nombre}
                    </option>
                  ))}
                </select>

                <p className="mt-2 text-xs font-semibold text-slate-400">
                  Esta opción solo aparece cuando la empresa tiene activo el módulo de contabilidad.
                </p>
              </label>
            )}

            {!tieneContabilidad && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-800">
                Esta empresa no tiene activo el módulo de contabilidad. Por eso no se muestra la cuenta contable.
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={volverLista}
              className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={guardando}
              className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {guardando
                ? "Guardando..."
                : metodoEditando
                ? "Guardar cambios"
                : "Crear método"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.22em] text-cyan-600">
            Control de cajas
          </p>
          <h1 className="mt-1 text-3xl font-black text-slate-900">
            Métodos de cobro/pago
          </h1>
          <p className="mt-1 text-sm font-semibold text-slate-500">
            Empresa activa: {empresa.nombre || "Empresa"}
          </p>
        </div>

        <button
          type="button"
          onClick={abrirNuevo}
          className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-slate-800"
        >
          + Nuevo
        </button>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-4">
          <h2 className="text-base font-black text-slate-900">
            Métodos guardados
          </h2>
          <p className="mt-1 text-sm font-semibold text-slate-500">
            Desde aquí podés editar, activar o desactivar métodos.
          </p>
        </div>

        {cargando ? (
          <div className="grid min-h-48 place-items-center p-8">
            <div className="flex items-center gap-3 text-sm font-bold text-slate-500">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-cyan-500" />
              Cargando métodos...
            </div>
          </div>
        ) : metodos.length === 0 ? (
          <div className="grid min-h-56 place-items-center p-10 text-center">
            <div>
              <h3 className="text-lg font-black text-slate-900">
                Aún no hay métodos
              </h3>
              <p className="mt-2 text-sm font-semibold text-slate-500">
                Creá el primer método de cobro/pago para esta empresa.
              </p>
              <button
                type="button"
                onClick={abrirNuevo}
                className="mt-5 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-black text-white"
              >
                + Nuevo método
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-white">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-black uppercase tracking-widest text-slate-400">
                    Método
                  </th>
                  {tieneContabilidad && (
                    <th className="px-5 py-3 text-left text-xs font-black uppercase tracking-widest text-slate-400">
                      Cuenta contable
                    </th>
                  )}
                  <th className="px-5 py-3 text-left text-xs font-black uppercase tracking-widest text-slate-400">
                    Estado
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-black uppercase tracking-widest text-slate-400">
                    Acciones
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {metodos.map((metodo) => (
                  <tr key={metodo.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <div className="font-black text-slate-900">
                        {metodo.nombre}
                      </div>
                      {metodo.es_fijo && (
                        <div className="mt-1 text-xs font-bold text-slate-400">
                          Método fijo del sistema
                        </div>
                      )}
                    </td>

                    {tieneContabilidad && (
                      <td className="px-5 py-4 text-sm font-semibold text-slate-600">
                        {metodo.cuenta_contable_codigo ? (
                          <span>
                            {metodo.cuenta_contable_codigo} —{" "}
                            {metodo.cuenta_contable_nombre}
                          </span>
                        ) : (
                          <span className="text-slate-400">Sin asignar</span>
                        )}
                      </td>
                    )}

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-black ${
                          metodo.activo
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : "bg-slate-100 text-slate-500 ring-1 ring-slate-200"
                        }`}
                      >
                        {metodo.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => abrirEditar(metodo)}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-50"
                        >
                          Editar
                        </button>

                        {!metodo.es_fijo && (
                          <button
                            type="button"
                            onClick={() => cambiarActivo(metodo)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-50"
                          >
                            {metodo.activo ? "Desactivar" : "Activar"}
                          </button>
                        )}

                        {!metodo.es_fijo && (
                          <button
                            type="button"
                            onClick={() => eliminarMetodo(metodo)}
                            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-black text-rose-700 hover:bg-rose-100"
                          >
                            Eliminar
                          </button>
                        )}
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
  );
}
