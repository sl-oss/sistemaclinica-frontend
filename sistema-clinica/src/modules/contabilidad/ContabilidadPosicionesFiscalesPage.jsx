import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";
import {
  ErpActionsMenu,
  ErpListPage,
} from "../../shared/ui/erp";

const EMPTY_FORM = { id: null, nombre: "", companias: [], activo: true };

function empresaNombre(empresa) {
  return empresa?.nombre_comercial || empresa?.razon_social || empresa?.nombre || empresa?.empresa || "Empresa";
}

export default function ContabilidadPosicionesFiscalesPage({ empresaActiva }) {
  const [items, setItems] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [vistaFormulario, setVistaFormulario] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("activos");

  const empresaActivaId = empresaActiva?.id || empresaActiva?.empresa_id || null;

  const cargarEmpresas = async () => {
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id;
    if (!userId) return [];

    const { data: membresias, error: membresiasError } = await supabase
      .from("empresa_usuarios")
      .select("empresa_id")
      .eq("user_id", userId)
      .eq("activo", true);
    if (membresiasError) throw membresiasError;

    const ids = [...new Set((membresias || []).map((item) => item.empresa_id).filter(Boolean))];
    if (!ids.length) return [];

    const { data, error } = await supabase.from("empresas").select("*").in("id", ids);
    if (error) throw error;
    return (data || []).filter((empresa) => empresa.activo !== false).sort((a, b) => empresaNombre(a).localeCompare(empresaNombre(b)));
  };

  const cargar = async () => {
    setCargando(true);
    setMensaje("");
    try {
      const empresasDisponibles = await cargarEmpresas();
      setEmpresas(empresasDisponibles);

      const { data, error } = await supabase
        .schema("erp_core")
        .from("posiciones_fiscales")
        .select("*, posicion_fiscal_empresas(empresa_id)")
        .order("activo", { ascending: false })
        .order("nombre", { ascending: true });
      if (error) throw error;

      const permitidas = new Set(empresasDisponibles.map((item) => item.id));
      setItems((data || []).filter((item) =>
        (item.posicion_fiscal_empresas || []).some((rel) => permitidas.has(rel.empresa_id)),
      ));
    } catch (error) {
      console.error(error);
      setMensaje(error.message || "No se pudieron cargar las posiciones fiscales.");
      setItems([]);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const filtered = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return items.filter((item) => {
      if (filtroEstado === "activos" && !item.activo) return false;
      if (filtroEstado === "inactivos" && item.activo) return false;
      return !q || item.nombre.toLowerCase().includes(q);
    });
  }, [items, busqueda, filtroEstado]);

  const abrirNuevo = () => {
    const companias = empresaActivaId && empresas.some((item) => item.id === empresaActivaId)
      ? [empresaActivaId]
      : empresas[0]?.id ? [empresas[0].id] : [];
    setForm({ ...EMPTY_FORM, companias });
    setVistaFormulario(true);
    setMensaje("");
  };

  const abrirEditar = (item) => {
    setForm({
      id: item.id,
      nombre: item.nombre || "",
      companias: (item.posicion_fiscal_empresas || []).map((rel) => rel.empresa_id),
      activo: item.activo !== false,
    });
    setVistaFormulario(true);
    setMensaje("");
  };

  const toggleCompania = (id) => {
    setForm((current) => ({
      ...current,
      companias: current.companias.includes(id)
        ? current.companias.filter((empresaId) => empresaId !== id)
        : [...current.companias, id],
    }));
  };

  const guardar = async (event) => {
    event.preventDefault();
    const nombre = form.nombre.trim();
    if (!nombre) return setMensaje("Ingresá el nombre de la posición fiscal.");
    if (!form.companias.length) return setMensaje("Seleccioná al menos una compañía.");

    setGuardando(true);
    setMensaje("");
    try {
      const { data: authData } = await supabase.auth.getUser();
      const payload = { nombre, activo: form.activo, creado_por: authData?.user?.id || null };
      let id = form.id;

      if (id) {
        const { error } = await supabase.schema("erp_core").from("posiciones_fiscales").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.schema("erp_core").from("posiciones_fiscales").insert(payload).select("id").single();
        if (error) throw error;
        id = data.id;
      }

      const { error: deleteError } = await supabase.schema("erp_core").from("posicion_fiscal_empresas").delete().eq("posicion_fiscal_id", id);
      if (deleteError) throw deleteError;

      const relaciones = form.companias.map((empresaId) => ({ posicion_fiscal_id: id, empresa_id: empresaId }));
      const { error: relError } = await supabase.schema("erp_core").from("posicion_fiscal_empresas").insert(relaciones);
      if (relError) throw relError;

      setVistaFormulario(false);
      setForm(EMPTY_FORM);
      await cargar();
    } catch (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo guardar la posición fiscal.");
    } finally {
      setGuardando(false);
    }
  };

  const toggleActivo = async (item) => {
    const { error } = await supabase.schema("erp_core").from("posiciones_fiscales").update({ activo: !item.activo }).eq("id", item.id);
    if (error) return setMensaje(error.message);
    await cargar();
  };

  const eliminar = async (item) => {
    if (!window.confirm(`¿Eliminar la posición fiscal “${item.nombre}”?`)) return;
    const { error } = await supabase.schema("erp_core").from("posiciones_fiscales").delete().eq("id", item.id);
    if (error) return setMensaje(error.message);
    await cargar();
  };

  if (vistaFormulario) {
    return (
      <form onSubmit={guardar} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="atc-page-header flex min-h-[62px] items-center justify-between gap-4 border-b border-slate-200 px-4 py-3">
          <div>
            <p className="mb-1 text-[9px] font-black tracking-[.22em] text-cyan-700">CONFIGURACIÓN CONTABLE</p>
            <h1 className="text-xl font-black text-slate-950">{form.id ? "Editar posición fiscal" : "Nueva posición fiscal"}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setVistaFormulario(false)} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
            <button type="submit" disabled={guardando} className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-black text-white disabled:opacity-50">{guardando ? "Guardando..." : "Guardar"}</button>
          </div>
        </header>

        {mensaje && <div className="mx-4 mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{mensaje}</div>}

        <div className="grid min-h-[320px] gap-6 p-4 lg:grid-cols-3">
          <label className="grid content-start gap-1.5 lg:col-span-2">
            <span className="text-[9px] font-black uppercase text-slate-500">Posición fiscal *</span>
            <input autoFocus value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className="h-10 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-500" placeholder="Ej. Contribuyente, consumidor final, exportación..." />
          </label>

          <section className="rounded-xl border border-slate-200 p-4 lg:col-span-3">
            <div className="mb-3">
              <h2 className="text-sm font-black text-slate-900">Compañías</h2>
              <p className="mt-1 text-xs text-slate-500">Seleccioná una o varias compañías donde estará disponible esta posición fiscal.</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {empresas.map((empresa) => {
                const checked = form.companias.includes(empresa.id);
                return (
                  <button key={empresa.id} type="button" onClick={() => toggleCompania(empresa.id)} className={`flex min-h-[46px] items-center gap-3 rounded-xl border px-3 text-left transition ${checked ? 'border-cyan-300 bg-cyan-50 text-cyan-900' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded border text-xs font-black ${checked ? 'border-cyan-500 bg-cyan-500 text-white' : 'border-slate-300 bg-white text-transparent'}`}>✓</span>
                    <span className="text-sm font-semibold">{empresaNombre(empresa)}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </form>
    );
  }

  const filters = [
    {
      id: "estado",
      label: "Estado",
      value: filtroEstado,
      defaultValue: "todos",
      tone: "emerald",
      onChange: setFiltroEstado,
      options: [
        { value: "todos", label: "Todos" },
        { value: "activos", label: "Activos" },
        { value: "inactivos", label: "Inactivos" },
      ],
    },
  ];

  const columns = [
    {
      key: "nombre",
      header: "Posición fiscal",
      render: (item) => (
        <div>
          <p className="font-black text-slate-900">{item.nombre}</p>
          <p className="mt-0.5 text-xs font-bold text-slate-400">
            {item.activo ? "Activo" : "Inactivo"}
          </p>
        </div>
      ),
    },
    {
      key: "companias",
      header: "Compañías",
      render: (item) => {
        const nombres = (item.posicion_fiscal_empresas || [])
          .map((rel) =>
            empresaNombre(
              empresas.find((empresa) => empresa.id === rel.empresa_id)
            )
          )
          .filter(Boolean);

        return (
          <span className="font-semibold text-slate-600">
            {nombres.slice(0, 3).join(", ")}
            {nombres.length > 3 ? ` +${nombres.length - 3}` : ""}
          </span>
        );
      },
    },
    {
      key: "estado",
      header: "Estado",
      render: (item) => (
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-black ${
            item.activo
              ? "bg-emerald-50 text-emerald-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          {item.activo ? "Activo" : "Inactivo"}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "Acción",
      align: "right",
      render: (item) => (
        <ErpActionsMenu
          label={item.nombre}
          actions={[
            {
              key: "editar",
              label: "Ver / editar",
              icon: "✎",
              onClick: () => abrirEditar(item),
            },
            {
              key: "estado",
              label: item.activo ? "Desactivar" : "Activar",
              icon: item.activo ? "○" : "✓",
              variant: item.activo ? "default" : "emerald",
              onClick: () => toggleActivo(item),
            },
            { separator: true },
            {
              key: "eliminar",
              label: "Eliminar",
              icon: "×",
              variant: "danger",
              onClick: () => eliminar(item),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="atc-shared-list">
    <ErpListPage
      toolbar={{
        eyebrow: "Contabilidad",
        title: "Posiciones fiscales",
        searchValue: busqueda,
        onSearchChange: setBusqueda,
        searchPlaceholder: "Buscar posición fiscal...",
        filters,
        countLabel: `${filtered.length} Posiciones`,
        primaryLabel: "Nueva posición",
        onPrimary: abrirNuevo,
        message: mensaje,
        messageType: "error",
      }}
      table={{
        columns,
        rows: filtered,
        rowKey: "id",
        loading: cargando,
        loadingText: "Cargando posiciones fiscales...",
        emptyText: "No hay posiciones fiscales registradas.",
        minWidth: 760,
        onRowDoubleClick: abrirEditar,
      }}
    />
    </div>
  );
}
