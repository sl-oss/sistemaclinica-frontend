import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../../../../supabaseClient";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

const TYPE_LABELS = {
  interno: "Interna",
  externo: "Externa",
  produccion: "Producción",
  transito: "Tránsito",
};

const STRATEGY_LABELS = {
  peps: "PEPS",
  ueps: "UEPS",
  ubicacion_cercana: "Ubicación más cercana",
  menos_paquetes: "Menos paquetes",
  fefo: "FEFO",
};

const EMPTY_FORM = {
  nombre: "",
  tipo_ubicacion: "interno",
  empresa_id: "",
  reabastecimiento_activo: false,
  conteo_ciclico_activo: false,
  frecuencia_conteo_dias: "",
  estrategia_salida: "peps",
};

function formatDate(value) {
  if (!value) return "Sin conteo registrado";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("es-SV", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

function IconEdit() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.1 2.1 0 0 1 2.97 2.97L8.25 18.04 4 19l.96-4.25L16.862 3.487Z" /></svg>;
}
function IconStatus() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4"><circle cx="12" cy="12" r="8" /></svg>;
}
function IconTrash() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4"><path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5" /></svg>;
}

function ActionMenu({ row, onEdit, onToggle, onDelete }) {
  const buttonRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  const show = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 224;
    const height = 190;
    const margin = 8;
    const opensUp = window.innerHeight - rect.bottom < height + margin;
    setPosition({
      top: opensUp ? Math.max(margin, rect.top - height - margin) : rect.bottom + margin,
      left: Math.min(window.innerWidth - width - margin, Math.max(margin, rect.right - width)),
    });
    setOpen(true);
  };

  return <>
    <button ref={buttonRef} type="button" onClick={() => open ? setOpen(false) : show()} className="h-10 w-10 rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm hover:bg-slate-50" aria-label={`Acciones de ${row.nombre}`}>⋮</button>
    {open && createPortal(<>
      <button type="button" aria-label="Cerrar menú" onClick={() => setOpen(false)} className="fixed inset-0 z-[90] cursor-default" />
      <div className="fixed z-[100] w-56 rounded-xl border border-slate-200 bg-white p-2 text-left shadow-2xl" style={{ top: position.top, left: position.left }}>
        <button type="button" onClick={() => { setOpen(false); onEdit(row); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100"><IconEdit /></span>Ver / editar</button>
        <button type="button" onClick={() => { setOpen(false); onToggle(row); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100"><IconStatus /></span>{row.activo === false ? "Activar" : "Desactivar"}</button>
        <div className="my-1 border-t border-slate-100" />
        <button type="button" onClick={() => { setOpen(false); onDelete(row); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50"><IconTrash /></span>Eliminar</button>
      </div>
    </>, document.body)}
  </>;
}

function Field({ label, helper, children, className = "" }) {
  return <label className={`space-y-1.5 ${className}`}><span className="text-[11px] font-black uppercase tracking-wide text-slate-500">{label}</span>{children}{helper ? <span className="block text-[11px] font-semibold leading-4 text-slate-400">{helper}</span> : null}</label>;
}

function ToggleCard({ checked, onChange, title, description }) {
  return <button type="button" onClick={() => onChange(!checked)} className={`flex min-h-[72px] w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${checked ? "border-emerald-300 bg-emerald-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
    <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-emerald-600" : "bg-slate-300"}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition ${checked ? "left-6" : "left-1"}`} /></span>
    <span><strong className="block text-[12px] font-black text-slate-800">{title}</strong><small className="mt-0.5 block text-[11px] font-semibold leading-4 text-slate-500">{description}</small></span>
  </button>;
}

export default function UbicacionesPage({ empresaActiva }) {
  const empresaActivaId = getEmpresaId(empresaActiva) || JSON.parse(localStorage.getItem("empresa") || "null")?.id;
  const [companies, setCompanies] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState("list");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [activeTab, setActiveTab] = useState("general");
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("activos");
  const [typeFilter, setTypeFilter] = useState("todos");
  const [companyFilter, setCompanyFilter] = useState("todos");
  const [strategyFilter, setStrategyFilter] = useState("todos");
  const [replenishmentFilter, setReplenishmentFilter] = useState("todos");

  const companyMap = useMemo(() => Object.fromEntries(companies.map((company) => [company.id, company.nombre])), [companies]);

  const load = async () => {
    setLoading(true);
    setError("");

    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id;
    let accessibleCompanies = [];

    if (userId) {
      const { data: memberships, error: membershipError } = await supabase
        .from("empresa_usuarios")
        .select("empresa_id, empresas(id,nombre)")
        .eq("user_id", userId)
        .eq("activo", true);

      if (membershipError) {
        setError(membershipError.message);
      } else {
        accessibleCompanies = (memberships || [])
          .map((item) => item.empresas)
          .filter(Boolean)
          .filter((company, index, all) => all.findIndex((item) => item.id === company.id) === index);
      }
    }

    if (!accessibleCompanies.length && empresaActivaId) {
      accessibleCompanies = [{ id: empresaActivaId, nombre: empresaActiva?.nombre || "Empresa activa" }];
    }

    setCompanies(accessibleCompanies);
    const ids = accessibleCompanies.map((company) => company.id);
    if (!ids.length) {
      setRows([]);
      setLoading(false);
      return;
    }

    const { data, error: queryError } = await supabase
      .schema("erp_core")
      .from("bodegas")
      .select("*")
      .in("empresa_id", ids)
      .order("nombre", { ascending: true });

    if (queryError) {
      setRows([]);
      setError(queryError.message);
    } else {
      setRows(data || []);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [empresaActivaId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesText = !q || [row.nombre, TYPE_LABELS[row.tipo_ubicacion], STRATEGY_LABELS[row.estrategia_salida], companyMap[row.empresa_id]].filter(Boolean).join(" ").toLowerCase().includes(q);
      const matchesStatus = statusFilter === "todos" || (statusFilter === "activos" && row.activo !== false) || (statusFilter === "inactivos" && row.activo === false);
      const matchesType = typeFilter === "todos" || row.tipo_ubicacion === typeFilter;
      const matchesCompany = companyFilter === "todos" || row.empresa_id === companyFilter;
      const matchesStrategy = strategyFilter === "todos" || row.estrategia_salida === strategyFilter;
      const matchesReplenishment = replenishmentFilter === "todos" || (replenishmentFilter === "activo" && row.reabastecimiento_activo) || (replenishmentFilter === "inactivo" && !row.reabastecimiento_activo);
      return matchesText && matchesStatus && matchesType && matchesCompany && matchesStrategy && matchesReplenishment;
    });
  }, [rows, search, statusFilter, typeFilter, companyFilter, strategyFilter, replenishmentFilter, companyMap]);

  const chips = [
    ...(statusFilter !== "todos" ? [{ key: "status", label: statusFilter === "activos" ? "Activas" : "Inactivas", remove: () => setStatusFilter("todos") }] : []),
    ...(typeFilter !== "todos" ? [{ key: "type", label: TYPE_LABELS[typeFilter], remove: () => setTypeFilter("todos") }] : []),
    ...(companyFilter !== "todos" ? [{ key: "company", label: companyMap[companyFilter] || "Empresa", remove: () => setCompanyFilter("todos") }] : []),
    ...(strategyFilter !== "todos" ? [{ key: "strategy", label: STRATEGY_LABELS[strategyFilter], remove: () => setStrategyFilter("todos") }] : []),
    ...(replenishmentFilter !== "todos" ? [{ key: "replenishment", label: replenishmentFilter === "activo" ? "Con reabastecimiento" : "Sin reabastecimiento", remove: () => setReplenishmentFilter("todos") }] : []),
  ];

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("activos");
    setTypeFilter("todos");
    setCompanyFilter("todos");
    setStrategyFilter("todos");
    setReplenishmentFilter("todos");
  };

  const openForm = (row = null) => {
    setSelected(row);
    setForm({
      nombre: row?.nombre || "",
      tipo_ubicacion: row?.tipo_ubicacion || "interno",
      empresa_id: row?.empresa_id || empresaActivaId || companies[0]?.id || "",
      reabastecimiento_activo: Boolean(row?.reabastecimiento_activo),
      conteo_ciclico_activo: Boolean(row?.conteo_ciclico_activo),
      frecuencia_conteo_dias: row?.frecuencia_conteo_dias ?? "",
      estrategia_salida: row?.estrategia_salida || "peps",
    });
    setActiveTab("general");
    setError("");
    setView("form");
  };

  const cancel = () => {
    setSelected(null);
    setForm(EMPTY_FORM);
    setError("");
    setView("list");
  };

  const save = async () => {
    if (!form.nombre.trim()) return setError("Ingresá el nombre de la ubicación.");
    if (!form.empresa_id) return setError("Seleccioná la empresa a la que pertenece la ubicación.");
    if (form.conteo_ciclico_activo && (!Number.isInteger(Number(form.frecuencia_conteo_dias)) || Number(form.frecuencia_conteo_dias) < 1)) return setError("La frecuencia de conteo debe ser de al menos 1 día.");

    setSaving(true);
    setError("");
    const payload = {
      empresa_id: form.empresa_id,
      nombre: form.nombre.trim(),
      tipo_ubicacion: form.tipo_ubicacion,
      reabastecimiento_activo: Boolean(form.reabastecimiento_activo),
      conteo_ciclico_activo: Boolean(form.conteo_ciclico_activo),
      frecuencia_conteo_dias: form.conteo_ciclico_activo ? Number(form.frecuencia_conteo_dias) : null,
      estrategia_salida: form.estrategia_salida,
      activo: selected?.activo !== false,
    };

    const query = selected?.id
      ? supabase.schema("erp_core").from("bodegas").update(payload).eq("id", selected.id)
      : supabase.schema("erp_core").from("bodegas").insert(payload);
    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) return setError(saveError.message);
    await load();
    cancel();
  };

  const toggle = async (row) => {
    const { error: updateError } = await supabase.schema("erp_core").from("bodegas").update({ activo: row.activo === false }).eq("id", row.id);
    if (updateError) setError(updateError.message); else await load();
  };

  const remove = async (row) => {
    if (!window.confirm(`¿Eliminar la ubicación ${row.nombre}? Esta acción no se puede deshacer.`)) return;
    const { error: deleteError } = await supabase.schema("erp_core").from("bodegas").delete().eq("id", row.id);
    if (deleteError) setError(deleteError.message.includes("foreign key") ? "No se puede eliminar porque ya está asignada a productos o movimientos. Podés desactivarla." : deleteError.message); else await load();
  };

  if (view === "form") {
    const inputClass = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10 disabled:bg-slate-100 disabled:text-slate-400";
    const selectClass = inputClass;
    return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex min-h-[62px] items-center gap-4 border-b border-slate-200 px-4 py-3">
        <div className="min-w-0"><p className="text-[9px] font-black uppercase tracking-[0.22em] text-emerald-700">Configuración de inventario</p><h1 className="truncate text-xl font-black text-slate-950">{selected ? "Editar ubicación" : "Nueva ubicación"}</h1></div>
        <div className="ml-auto flex shrink-0 items-center gap-3"><button type="button" onClick={cancel} disabled={saving} className="h-9 px-3 text-[12px] font-semibold text-slate-700 hover:text-slate-950">Cancelar</button><button type="button" onClick={save} disabled={saving} className="h-9 rounded-lg bg-emerald-700 px-5 text-[12px] font-black text-white shadow-sm hover:bg-slate-800 disabled:opacity-50">{saving ? "Guardando..." : "Guardar"}</button></div>
      </header>

      <div className="flex h-[35px] items-end gap-7 border-b border-slate-200 px-4">
        {[['general','Datos generales'],['conteo','Conteo cíclico']].map(([id,label]) => <button key={id} type="button" onClick={() => setActiveTab(id)} className={`h-full border-b-2 px-0 text-[11px] font-bold transition ${activeTab === id ? "border-emerald-600 text-slate-950" : "border-transparent text-slate-500 hover:text-slate-800"}`}>{label}</button>)}
      </div>

      <div className="p-4">
        {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div>}
        {activeTab === "general" && <div className="grid gap-x-4 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
          <Field label="Nombre de ubicación *"><input className={inputClass} value={form.nombre} onChange={(event) => setForm((current) => ({ ...current, nombre: event.target.value }))} placeholder="Ej. Bodega principal" autoFocus /></Field>
          <Field label="Tipo de ubicación"><select className={selectClass} value={form.tipo_ubicacion} onChange={(event) => setForm((current) => ({ ...current, tipo_ubicacion: event.target.value }))}>{Object.entries(TYPE_LABELS).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
          <Field label="Empresa *"><select className={selectClass} value={form.empresa_id} onChange={(event) => setForm((current) => ({ ...current, empresa_id: event.target.value }))}>{companies.map((company) => <option key={company.id} value={company.id}>{company.nombre}</option>)}</select></Field>
          <Field label="Estrategia de salida" className="md:col-span-2 xl:col-span-1"><select className={selectClass} value={form.estrategia_salida} onChange={(event) => setForm((current) => ({ ...current, estrategia_salida: event.target.value }))}>{Object.entries(STRATEGY_LABELS).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
          <div className="md:col-span-2 xl:col-span-2"><ToggleCard checked={form.reabastecimiento_activo} onChange={(value) => setForm((current) => ({ ...current, reabastecimiento_activo: value }))} title="Reabastecimiento" description="Habilita alertas cuando esta ubicación necesite recibir más producto." /></div>
        </div>}

        {activeTab === "conteo" && <div className="space-y-4">
          <ToggleCard checked={form.conteo_ciclico_activo} onChange={(value) => setForm((current) => ({ ...current, conteo_ciclico_activo: value, frecuencia_conteo_dias: value ? (current.frecuencia_conteo_dias || "30") : "" }))} title="Conteo cíclico" description="Programa revisiones periódicas del inventario almacenado en esta ubicación." />
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Frecuencia de conteo (días)"><input type="number" min="1" step="1" className={inputClass} disabled={!form.conteo_ciclico_activo} value={form.frecuencia_conteo_dias} onChange={(event) => setForm((current) => ({ ...current, frecuencia_conteo_dias: event.target.value }))} placeholder="30" /></Field>
            <Field label="Último inventario contado" helper="Se actualiza al confirmar un conteo de inventario."><input className={inputClass} disabled value={formatDate(selected?.ultimo_inventario_contado)} /></Field>
            <Field label="Siguiente esperado" helper="Se calcula sumando la frecuencia al último conteo."><input className={inputClass} disabled value={formatDate(selected?.siguiente_conteo_esperado)} /></Field>
          </div>
          {!selected?.ultimo_inventario_contado && <p className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] font-semibold text-emerald-800">La próxima fecha aparecerá después de registrar el primer conteo de esta ubicación.</p>}
        </div>}
      </div>
    </section>;
  }

  return <div className="space-y-3">
    <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="shrink-0"><p className="text-[9px] font-black uppercase tracking-[0.22em] text-emerald-700">Configuración de inventario</p><h1 className="text-2xl font-black text-slate-950">Ubicaciones</h1></div>
        <div className="relative min-w-0 flex-1 xl:max-w-[760px]">
          <div className="flex min-h-[46px] items-center border-b border-emerald-600">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 py-1">
              {chips.map((chip) => <span key={chip.key} className="inline-flex h-10 items-center gap-2 rounded-full bg-emerald-100 px-3 text-[12px] font-black text-emerald-800">{chip.label}<button type="button" onClick={chip.remove} className="text-emerald-700 hover:text-emerald-950">×</button></span>)}
              <input value={search} onChange={(event) => setSearch(event.target.value)} onFocus={() => setFiltersOpen(true)} placeholder="Buscar ubicación, empresa, tipo o estrategia..." className="h-10 min-w-[220px] flex-1 border-0 bg-transparent px-2 text-[12px] font-semibold text-slate-700 outline-none placeholder:text-slate-400" />
              {(search || chips.length) && <button type="button" onClick={clearFilters} className="px-2 text-slate-400 hover:text-slate-700">×</button>}
              <button type="button" onClick={() => setFiltersOpen((value) => !value)} className="h-9 w-9 text-slate-400 hover:text-slate-800">⌃</button>
            </div>
          </div>
          {filtersOpen && <><button type="button" onClick={() => setFiltersOpen(false)} className="fixed inset-0 z-30 cursor-default" /><div className="absolute left-0 top-[48px] z-40 grid w-full min-w-[720px] grid-cols-5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <FilterColumn title="Estado" options={[['activos','Activas'],['inactivos','Inactivas'],['todos','Todas']]} value={statusFilter} onChange={setStatusFilter} />
            <FilterColumn title="Tipo" options={[...Object.entries(TYPE_LABELS),['todos','Todos']]} value={typeFilter} onChange={setTypeFilter} />
            <FilterColumn title="Empresa" options={[...companies.map((company) => [company.id,company.nombre]),['todos','Todas']]} value={companyFilter} onChange={setCompanyFilter} />
            <FilterColumn title="Salida" options={[...Object.entries(STRATEGY_LABELS),['todos','Todas']]} value={strategyFilter} onChange={setStrategyFilter} />
            <FilterColumn title="Reabastecimiento" options={[['activo','Habilitado'],['inactivo','Deshabilitado'],['todos','Todos']]} value={replenishmentFilter} onChange={setReplenishmentFilter} />
          </div></>}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2"><span className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-black text-slate-700">{filtered.length} visibles</span><button type="button" onClick={() => openForm()} className="h-10 rounded-xl bg-slate-950 px-5 text-[12px] font-black text-white shadow-sm hover:bg-slate-800"> Nueva ubicación </button></div>
      </div>
      {error && <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div>}
    </section>

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto"><table className="min-w-full text-left"><thead className="bg-slate-950 text-white"><tr>{["Ubicación","Tipo","Empresa","Reabastecimiento","Conteo cíclico","Estrategia de salida","Estado","Acción"].map((label) => <th key={label} className="px-4 py-3 text-[10px] font-black uppercase tracking-wide">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">
        {loading ? <tr><td colSpan="8" className="px-4 py-12 text-center text-sm font-bold text-slate-500">Cargando ubicaciones...</td></tr> : filtered.length === 0 ? <tr><td colSpan="8" className="px-4 py-12 text-center text-sm font-bold text-slate-500">No se encontraron ubicaciones.</td></tr> : filtered.map((row) => <tr key={row.id} onDoubleClick={() => openForm(row)} className="cursor-pointer hover:bg-slate-50">
          <td className="px-4 py-3"><div className="font-black text-slate-900">{row.nombre}</div><div className="mt-0.5 text-[11px] font-semibold text-slate-400">{row.siguiente_conteo_esperado ? `Próximo conteo: ${formatDate(row.siguiente_conteo_esperado)}` : "Sin próximo conteo"}</div></td>
          <td className="px-4 py-3 text-[12px] font-bold text-slate-600">{TYPE_LABELS[row.tipo_ubicacion] || row.tipo_ubicacion}</td>
          <td className="px-4 py-3 text-[12px] font-bold text-slate-600">{companyMap[row.empresa_id] || "Empresa"}</td>
          <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${row.reabastecimiento_activo ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-slate-100 text-slate-500"}`}>{row.reabastecimiento_activo ? "Habilitado" : "No"}</span></td>
          <td className="px-4 py-3 text-[12px] font-bold text-slate-600">{row.conteo_ciclico_activo ? `Cada ${row.frecuencia_conteo_dias} días` : "No programado"}</td>
          <td className="px-4 py-3 text-[12px] font-bold text-slate-600">{STRATEGY_LABELS[row.estrategia_salida] || row.estrategia_salida}</td>
          <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${row.activo === false ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"}`}>{row.activo === false ? "Inactiva" : "Activa"}</span></td>
          <td className="px-4 py-3 text-right"><ActionMenu row={row} onEdit={openForm} onToggle={toggle} onDelete={remove} /></td>
        </tr>)}
      </tbody></table></div>
    </section>
  </div>;
}

function FilterColumn({ title, options, value, onChange }) {
  return <div className="min-h-[200px] border-r border-slate-100 p-3 last:border-r-0"><p className="mb-2 text-[10px] font-black uppercase tracking-wide text-slate-500">{title}</p><div className="space-y-1">{options.map(([optionValue,label]) => <button key={optionValue} type="button" onClick={() => onChange(optionValue)} className={`w-full rounded-lg px-3 py-2 text-left text-[12px] font-semibold transition ${value === optionValue ? "bg-emerald-50 text-emerald-700" : "text-slate-600 hover:bg-slate-50"}`}>{label}</button>)}</div></div>;
}
