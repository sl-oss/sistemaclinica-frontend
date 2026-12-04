import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../../../../supabaseClient";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

const EMPTY_FORM = {
  nombre: "",
  metodo_costo: "promedio",
  valoracion_inventario: "periodica",
  cuenta_ingreso_id: "",
  cuenta_gasto_costo_id: "",
  cuenta_inventario_id: "",
  cuenta_variacion_inventario_id: "",
  activo: true,
};

const METHOD_LABELS = {
  peps: "PEPS",
  promedio: "Costo promedio",
};

const VALUATION_LABELS = {
  periodica: "Periódica (al cierre)",
  permanente: "Permanente (al facturar)",
};

function IconEdit() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.1 2.1 0 0 1 2.97 2.97L8.25 18.04 4 19l.96-4.25L16.862 3.487Z" />
    </svg>
  );
}

function IconStatus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <circle cx="12" cy="12" r="8" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5" />
    </svg>
  );
}

function ActionMenu({ row, onEdit, onToggle, onDelete }) {
  const buttonRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  const openMenu = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuWidth = 224;
    const menuHeight = 190;
    const margin = 8;
    const opensUp = window.innerHeight - rect.bottom < menuHeight + margin;
    setPosition({
      top: opensUp ? Math.max(margin, rect.top - menuHeight - margin) : rect.bottom + margin,
      left: Math.min(window.innerWidth - menuWidth - margin, Math.max(margin, rect.right - menuWidth)),
    });
    setOpen(true);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? setOpen(false) : openMenu())}
        className="h-10 w-10 rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50"
        aria-label={`Acciones de ${row.nombre}`}
      >
        ⋮
      </button>

      {open && createPortal(
        <>
          <button type="button" aria-label="Cerrar menú" onClick={() => setOpen(false)} className="fixed inset-0 z-[90] cursor-default" />
          <div
            className="fixed z-[100] w-56 rounded-xl border border-slate-200 bg-white p-2 text-left shadow-2xl"
            style={{ top: position.top, left: position.left }}
          >
            <button type="button" onClick={() => { setOpen(false); onEdit(row); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><IconEdit /></span>
              Ver / editar
            </button>
            <button type="button" onClick={() => { setOpen(false); onToggle(row); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><IconStatus /></span>
              {row.activo === false ? "Activar" : "Desactivar"}
            </button>
            <div className="my-1 border-t border-slate-100" />
            <button type="button" onClick={() => { setOpen(false); onDelete(row); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600"><IconTrash /></span>
              Eliminar
            </button>
          </div>
        </>,
        document.body
      )}
    </>
  );
}

function Field({ label, helper, children, className = "" }) {
  return (
    <label className={`space-y-1.5 ${className}`}>
      <span className="text-[11px] font-black uppercase tracking-wide text-slate-500">{label}</span>
      {children}
      {helper ? <span className="block text-[11px] font-semibold leading-4 text-slate-400">{helper}</span> : null}
    </label>
  );
}

export default function CategoriasPage({ empresaActiva }) {
  const empresaId = getEmpresaId(empresaActiva);
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("list");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [activeTab, setActiveTab] = useState("general");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("activos");
  const [methodFilter, setMethodFilter] = useState("todos");
  const [valuationFilter, setValuationFilter] = useState("todos");

  const load = async () => {
    if (!empresaId) {
      setRows([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error: queryError } = await supabase
      .schema("erp_core")
      .from("categorias_productos")
      .select("*")
      .eq("empresa_id", empresaId)
      .order("nombre", { ascending: true });

    if (queryError) {
      setRows([]);
      setError(queryError.message);
    } else {
      setRows(data || []);
      setError("");
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [empresaId]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return rows.filter((row) => {
      const matchesSearch = !query || [
        row.nombre,
        METHOD_LABELS[row.metodo_costo],
        VALUATION_LABELS[row.valoracion_inventario],
      ].filter(Boolean).join(" ").toLowerCase().includes(query);

      const matchesStatus = statusFilter === "todos"
        || (statusFilter === "activos" && row.activo !== false)
        || (statusFilter === "inactivos" && row.activo === false);

      const matchesMethod = methodFilter === "todos" || row.metodo_costo === methodFilter;
      const matchesValuation = valuationFilter === "todos" || row.valoracion_inventario === valuationFilter;

      return matchesSearch && matchesStatus && matchesMethod && matchesValuation;
    });
  }, [rows, search, statusFilter, methodFilter, valuationFilter]);

  const activeChips = [
    ...(statusFilter !== "todos"
      ? [{
          key: `estado-${statusFilter}`,
          label: statusFilter === "activos" ? "Activos" : "Inactivos",
          remove: () => setStatusFilter("todos"),
        }]
      : []),
    ...(methodFilter !== "todos"
      ? [{
          key: `metodo-${methodFilter}`,
          label: METHOD_LABELS[methodFilter] || methodFilter,
          remove: () => setMethodFilter("todos"),
        }]
      : []),
    ...(valuationFilter !== "todos"
      ? [{
          key: `valoracion-${valuationFilter}`,
          label: VALUATION_LABELS[valuationFilter] || valuationFilter,
          remove: () => setValuationFilter("todos"),
        }]
      : []),
  ];

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("activos");
    setMethodFilter("todos");
    setValuationFilter("todos");
  };

  const openForm = (row = null) => {
    setSelected(row);
    setForm({
      nombre: row?.nombre || "",
      metodo_costo: row?.metodo_costo || "promedio",
      valoracion_inventario: row?.valoracion_inventario || "periodica",
      cuenta_ingreso_id: row?.cuenta_ingreso_id || "",
      cuenta_gasto_costo_id: row?.cuenta_gasto_costo_id || "",
      cuenta_inventario_id: row?.cuenta_inventario_id || "",
      cuenta_variacion_inventario_id: row?.cuenta_variacion_inventario_id || "",
      activo: row?.activo !== false,
    });
    setError("");
    setActiveTab("general");
    setView("form");
  };

  const cancelForm = () => {
    setSelected(null);
    setForm(EMPTY_FORM);
    setError("");
    setView("list");
  };

  const save = async () => {
    if (!empresaId) {
      setError("No se encontró la empresa activa.");
      return;
    }
    if (!form.nombre.trim()) {
      setError("Ingresá el nombre de la categoría.");
      return;
    }

    setSaving(true);
    setError("");

    const cleanUuid = (value) => value.trim() || null;
    const payload = {
      empresa_id: empresaId,
      nombre: form.nombre.trim(),
      metodo_costo: form.metodo_costo,
      valoracion_inventario: form.valoracion_inventario,
      cuenta_ingreso_id: cleanUuid(form.cuenta_ingreso_id),
      cuenta_gasto_costo_id: cleanUuid(form.cuenta_gasto_costo_id),
      cuenta_inventario_id: cleanUuid(form.cuenta_inventario_id),
      cuenta_variacion_inventario_id: cleanUuid(form.cuenta_variacion_inventario_id),
      activo: Boolean(form.activo),
    };

    const query = selected?.id
      ? supabase.schema("erp_core").from("categorias_productos").update(payload).eq("id", selected.id).eq("empresa_id", empresaId)
      : supabase.schema("erp_core").from("categorias_productos").insert(payload);

    const { error: saveError } = await query;
    setSaving(false);

    if (saveError) {
      setError(saveError.message);
      return;
    }

    await load();
    cancelForm();
  };

  const toggleStatus = async (row) => {
    if (!row?.id || actionId) return;
    setActionId(row.id);
    setError("");

    const { error: updateError } = await supabase
      .schema("erp_core")
      .from("categorias_productos")
      .update({ activo: row.activo === false })
      .eq("id", row.id)
      .eq("empresa_id", empresaId);

    if (updateError) setError(updateError.message);
    else await load();
    setActionId(null);
  };

  const deleteCategory = async (row) => {
    if (!row?.id || actionId) return;
    const accepted = window.confirm(`¿Eliminar la categoría ${row.nombre}? Esta acción no se puede deshacer.`);
    if (!accepted) return;

    setActionId(row.id);
    setError("");
    const { error: deleteError } = await supabase
      .schema("erp_core")
      .from("categorias_productos")
      .delete()
      .eq("id", row.id)
      .eq("empresa_id", empresaId);

    if (deleteError) setError(deleteError.message);
    else await load();
    setActionId(null);
  };

  if (view === "form") {
    const inputClass = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10";
    const selectClass = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10";

    return (
      <div className="space-y-3">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <header className="flex min-h-[62px] items-center gap-4 border-b border-slate-200 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[9px] font-black uppercase tracking-[0.22em] text-emerald-700">Configuración</p>
              <h1 className="truncate text-xl font-black text-slate-950">
                {selected ? "Editar categoría" : "Nueva categoría"}
              </h1>
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-3">
              <button
                type="button"
                onClick={cancelForm}
                disabled={saving}
                className="h-9 px-3 text-[12px] font-semibold text-slate-700 transition hover:text-slate-950 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="h-9 rounded-lg bg-emerald-700 px-5 text-[12px] font-black text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </header>

          <div className="flex h-[35px] items-end gap-7 border-b border-slate-200 px-4">
            <button
              type="button"
              onClick={() => setActiveTab("general")}
              className={`h-full border-b-2 px-0.5 text-[11px] font-bold transition ${activeTab === "general" ? "border-emerald-600 text-slate-950" : "border-transparent text-slate-600 hover:text-slate-950"}`}
            >
              Datos generales
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("contabilidad")}
              className={`h-full border-b-2 px-0.5 text-[11px] font-bold transition ${activeTab === "contabilidad" ? "border-emerald-600 text-slate-950" : "border-transparent text-slate-600 hover:text-slate-950"}`}
            >
              Contabilidad
            </button>
          </div>

          <div className="px-4 py-3">
            {error ? (
              <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-bold text-rose-700">
                {error}
              </div>
            ) : null}

            {activeTab === "general" ? (
              <div className="grid gap-x-4 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
                <Field label="Categoría *" className="xl:col-span-1">
                  <input
                    value={form.nombre}
                    onChange={(event) => setForm((current) => ({ ...current, nombre: event.target.value }))}
                    className={inputClass}
                    placeholder="Nombre de la categoría"
                    autoFocus
                  />
                </Field>

                <Field label="Método de costo">
                  <select
                    value={form.metodo_costo}
                    onChange={(event) => setForm((current) => ({ ...current, metodo_costo: event.target.value }))}
                    className={selectClass}
                  >
                    <option value="peps">PEPS</option>
                    <option value="promedio">Costo promedio</option>
                  </select>
                </Field>

                <Field label="Valoración del inventario">
                  <select
                    value={form.valoracion_inventario}
                    onChange={(event) => setForm((current) => ({ ...current, valoracion_inventario: event.target.value }))}
                    className={selectClass}
                  >
                    <option value="periodica">Periódica (al cierre)</option>
                    <option value="permanente">Permanente (al facturar)</option>
                  </select>
                </Field>

              </div>
            ) : (
              <div className="grid gap-x-4 gap-y-4 md:grid-cols-2">
                <Field label="Cuenta de ingresos">
                  <input
                    value={form.cuenta_ingreso_id}
                    onChange={(event) => setForm((current) => ({ ...current, cuenta_ingreso_id: event.target.value }))}
                    className={inputClass}
                    placeholder="Seleccionar cuenta"
                  />
                </Field>

                <Field label="Cuenta de gastos / costo">
                  <input
                    value={form.cuenta_gasto_costo_id}
                    onChange={(event) => setForm((current) => ({ ...current, cuenta_gasto_costo_id: event.target.value }))}
                    className={inputClass}
                    placeholder="Seleccionar cuenta"
                  />
                </Field>

                <Field label="Cuenta de inventario">
                  <input
                    value={form.cuenta_inventario_id}
                    onChange={(event) => setForm((current) => ({ ...current, cuenta_inventario_id: event.target.value }))}
                    className={inputClass}
                    placeholder="Seleccionar cuenta"
                  />
                </Field>

                <Field label="Variación del inventario">
                  <input
                    value={form.cuenta_variacion_inventario_id}
                    onChange={(event) => setForm((current) => ({ ...current, cuenta_variacion_inventario_id: event.target.value }))}
                    className={inputClass}
                    placeholder="Seleccionar cuenta"
                  />
                </Field>
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <section className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center">
          <div className="shrink-0">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-700">Configuración de inventario</p>
            <h1 className="text-2xl font-black text-slate-950">Categorías de productos</h1>
          </div>

          <div className="relative min-w-0 flex-1 lg:max-w-[620px]">
            <div className="flex min-h-10 items-center border-b-2 border-slate-200 transition-colors focus-within:border-emerald-600">
              <div className="flex flex-wrap items-center gap-1 pl-1">
                {activeChips.map((chip) => (
                  <span
                    key={chip.key}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-xs font-black text-emerald-700"
                  >
                    {chip.label}
                    <button
                      type="button"
                      onClick={chip.remove}
                      className="text-emerald-600 hover:text-emerald-900"
                      aria-label={`Quitar filtro ${chip.label}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onFocus={() => setFiltersOpen(true)}
                placeholder="Buscar categoría por nombre..."
                className="min-w-[170px] flex-1 bg-transparent px-2 py-2 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
              />

              {(search || activeChips.length > 0) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-1.5 text-lg text-slate-400 hover:text-slate-700"
                  aria-label="Limpiar búsqueda y filtros"
                >
                  ×
                </button>
              )}

              <button
                type="button"
                onClick={() => setFiltersOpen((current) => !current)}
                className="px-2 text-slate-400 hover:text-slate-700"
                aria-label="Mostrar filtros"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className={`h-4 w-4 transition-transform ${filtersOpen ? "rotate-180" : ""}`}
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
            </div>

            {filtersOpen && (
              <>
                <button
                  type="button"
                  aria-label="Cerrar filtros"
                  className="fixed inset-0 z-20 cursor-default"
                  onClick={() => setFiltersOpen(false)}
                />
                <div className="absolute left-0 top-full z-30 mt-1 grid w-[min(700px,88vw)] grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:grid-cols-3">
                  <div className="border-b border-slate-100 p-3 sm:border-b-0 sm:border-r">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-500">Estado</p>
                    {[
                      ["activos", "Activos"],
                      ["inactivos", "Inactivos"],
                      ["todos", "Todos"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setStatusFilter(value)}
                        className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
                          statusFilter === value
                            ? "bg-emerald-50 font-black text-emerald-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="border-b border-slate-100 p-3 sm:border-b-0 sm:border-r">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-500">Método de costo</p>
                    {[
                      ["peps", "PEPS"],
                      ["promedio", "Costo promedio"],
                      ["todos", "Todos"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setMethodFilter(value)}
                        className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
                          methodFilter === value
                            ? "bg-emerald-50 font-black text-emerald-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="p-3">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-500">Valoración</p>
                    {[
                      ["periodica", "Periódica (al cierre)"],
                      ["permanente", "Permanente (al facturar)"],
                      ["todos", "Todas"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setValuationFilter(value)}
                        className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
                          valuationFilter === value
                            ? "bg-emerald-50 font-black text-emerald-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-2 block w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-bold text-slate-600 transition hover:bg-slate-50"
                    >
                      Limpiar filtros
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end">
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-black text-slate-700">{filtered.length} visibles</span>
            <button type="button" onClick={() => openForm()} className="ml-1 h-10 rounded-xl bg-slate-950 px-4 text-sm font-black text-white shadow-sm transition hover:bg-slate-800"> Nueva categoría </button>
          </div>
        </div>
      </section>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div> : null}

      <section className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto rounded-2xl">
          <table className="min-w-full border-collapse">
            <thead>
              <tr className="bg-slate-950 text-white">
                <th className="rounded-tl-2xl px-3 py-2.5 text-left text-xs font-black">Categoría</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Método de costo</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Valoración</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Contabilidad</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Estado</th>
                <th className="rounded-tr-2xl px-3 py-2.5 text-right text-xs font-black">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-sm font-black text-slate-400">Cargando categorías...</td></tr>
              ) : filtered.map((row) => {
                const accountCount = [row.cuenta_ingreso_id, row.cuenta_gasto_costo_id, row.cuenta_inventario_id, row.cuenta_variacion_inventario_id].filter(Boolean).length;
                return (
                  <tr key={row.id} className={`transition hover:bg-slate-50 ${row.activo === false ? "bg-slate-50/70 opacity-70" : "bg-white"}`}>
                    <td className="min-w-[220px] px-3 py-3.5 align-middle">
                      <button type="button" onClick={() => openForm(row)} className="text-left text-sm font-black text-slate-950 transition hover:text-emerald-700">{row.nombre}</button>
                      <p className="mt-0.5 text-xs font-semibold text-slate-400">Configuración heredable</p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-sm font-semibold text-slate-600 align-middle">{METHOD_LABELS[row.metodo_costo] || "Costo promedio"}</td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-sm font-semibold text-slate-600 align-middle">{VALUATION_LABELS[row.valoracion_inventario] || "Periódica (al cierre)"}</td>
                    <td className="min-w-[180px] px-3 py-3.5 align-middle">
                      <span className={`rounded-full px-2 py-1 text-[11px] font-black ${accountCount === 4 ? "bg-emerald-50 text-emerald-700" : accountCount > 0 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-500"}`}>{accountCount}/4 cuentas</span>
                    </td>
                    <td className="px-3 py-3.5 align-middle"><span className={`rounded-full px-2 py-1 text-[11px] font-black ${row.activo === false ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700"}`}>{row.activo === false ? "Inactiva" : "Activa"}</span></td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right align-middle">
                      <ActionMenu row={row} onEdit={openForm} onToggle={toggleStatus} onDelete={deleteCategory} />
                    </td>
                  </tr>
                );
              })}
              {!loading && filtered.length === 0 ? <tr><td colSpan={6} className="px-4 py-10 text-center text-sm font-black text-slate-400">No hay categorías para mostrar.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
