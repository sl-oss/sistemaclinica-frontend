import {UNIDADES_MH} from './catalogoUnidadesMh';
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../../../../supabaseClient";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

const MAGNITUDES = [
  ["1", "Longitud"],
  ["2", "Superficie"],
  ["3", "Volumen"],
  ["4", "Masa"],
  ["5", "Potencia"],
  ["6", "Energía, trabajo, cantidad de calor"],
  ["7", "Potencial eléctrico, fuerza electromotriz"],
  ["8", "Unidades"],
  ["9", "Sin magnitud"],
];

const MAGNITUD_LABELS = Object.fromEntries(MAGNITUDES);

const EMPTY_FORM = {
  nombre: "",
  codigo_mh: "",
  simbolo: "",
  magnitud_codigo: "8",
  magnitud_nombre: "Unidades",
};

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
    const height = row.es_oficial_mh ? 130 : 190;
    const margin = 8;
    const up = window.innerHeight - rect.bottom < height + margin;
    setPosition({
      top: up ? Math.max(margin, rect.top - height - margin) : rect.bottom + margin,
      left: Math.min(window.innerWidth - width - margin, Math.max(margin, rect.right - width)),
    });
    setOpen(true);
  };

  return <>
    <button ref={buttonRef} type="button" onClick={() => open ? setOpen(false) : show()} className="h-10 w-10 rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm hover:bg-slate-50" aria-label={`Acciones de ${row.nombre}`}>⋮</button>
    {open && createPortal(<>
      <button type="button" aria-label="Cerrar menú" onClick={() => setOpen(false)} className="fixed inset-0 z-[90] cursor-default" />
      <div className="fixed z-[100] w-56 rounded-xl border border-slate-200 bg-white p-2 text-left shadow-2xl" style={{ top: position.top, left: position.left }}>
        <button type="button" onClick={() => { setOpen(false); onEdit(row); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100"><IconEdit /></span>{row.es_oficial_mh ? "Ver unidad" : "Ver / editar"}
        </button>
        <button type="button" onClick={() => { setOpen(false); onToggle(row); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100"><IconStatus /></span>{row.activo === false ? "Activar" : "Desactivar"}
        </button>
        {!row.es_oficial_mh && <><div className="my-1 border-t border-slate-100" /><button type="button" onClick={() => { setOpen(false); onDelete(row); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50"><IconTrash /></span>Eliminar</button></>}
      </div>
    </>, document.body)}
  </>;
}

function Field({ label, children, helper }) {
  return <label className="space-y-1.5"><span className="text-[11px] font-black uppercase tracking-wide text-slate-500">{label}</span>{children}{helper ? <span className="block text-[11px] font-semibold text-slate-400">{helper}</span> : null}</label>;
}

export default function UnidadesMedidaPage({ empresaActiva }) {
  const empresaId = getEmpresaId(empresaActiva);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState("list");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("activos");
  const [magnitudeFilter, setMagnitudeFilter] = useState("todos");
  const [originFilter, setOriginFilter] = useState("mh");

  const load = async ({ seedIfEmpty = true } = {}) => {
    if (!empresaId) { setRows([]); setLoading(false); return; }
    setLoading(true);
    const { data, error: queryError } = await supabase.schema("erp_core").from("unidades_medida").select("*").eq("empresa_id", empresaId).order("orden", { ascending: true }).order("nombre", { ascending: true });
    if (queryError) { setError(queryError.message); setRows([]); setLoading(false); return; }
    if ((data || []).length === 0 && seedIfEmpty) {
      setSeeding(true);
      const { error: seedError } = await supabase.schema("erp_core").rpc("seed_unidades_medida_mh", { p_empresa_id: empresaId });
      setSeeding(false);
      if (seedError) { setError(seedError.message); setRows([]); setLoading(false); return; }
      await load({ seedIfEmpty: false });
      return;
    }
    setRows(data || []);
    setError("");
    setLoading(false);
  };

  useEffect(() => { load(); }, [empresaId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesText = !q || [row.nombre, row.codigo_mh, row.simbolo, row.magnitud_nombre].filter(Boolean).join(" ").toLowerCase().includes(q);
      const matchesStatus = statusFilter === "todos" || (statusFilter === "activos" && row.activo !== false) || (statusFilter === "inactivos" && row.activo === false);
      const matchesMagnitude = magnitudeFilter === "todos" || row.magnitud_codigo === magnitudeFilter;
      const matchesOrigin = originFilter === "todos" || (originFilter === "mh" && row.es_oficial_mh) || (originFilter === "personalizadas" && !row.es_oficial_mh);
      return matchesText && matchesStatus && matchesMagnitude && matchesOrigin;
    });
  }, [rows, search, statusFilter, magnitudeFilter, originFilter]);

  const chips = [
    ...(statusFilter !== "todos" ? [{ key: "status", label: statusFilter === "activos" ? "Activos" : "Inactivos", remove: () => setStatusFilter("todos") }] : []),
    ...(magnitudeFilter !== "todos" ? [{ key: "magnitude", label: MAGNITUD_LABELS[magnitudeFilter], remove: () => setMagnitudeFilter("todos") }] : []),
    ...(originFilter !== "todos" ? [{ key: "origin", label: originFilter === "mh" ? "Oficial MH" : "Personalizadas", remove: () => setOriginFilter("todos") }] : []),
  ];

  const sincronizar = async()=>{if(seeding||!empresaId)return;setSeeding(true);setError("");try{const {error}=await supabase.schema("erp_core").rpc("seed_unidades_medida_mh",{p_empresa_id:empresaId});if(error)throw error;await load({seedIfEmpty:false});}catch(e){setError(e.message);}finally{setSeeding(false);}};
  const clearFilters = () => { setSearch(""); setStatusFilter("activos"); setMagnitudeFilter("todos"); setOriginFilter("mh"); };

  const openForm = (row = null) => {
    setSelected(row);
    setForm({
      nombre: row?.nombre || "",
      codigo_mh: row?.codigo_mh || "",
      simbolo: row?.simbolo || "",
      magnitud_codigo: row?.magnitud_codigo || "8",
      magnitud_nombre: row?.magnitud_nombre || "Unidades",
    });
    setError("");
    setView("form");
  };

  const save = async () => {
    if (!empresaId) return setError("No se encontró la empresa activa.");
    if (selected?.es_oficial_mh) { setView("list"); return; }
    if (!form.nombre.trim()) return setError("Ingresá el nombre de la unidad de medida.");
    if (form.codigo_mh && !UNIDADES_MH.some(u=>u.codigo===form.codigo_mh)) return setError("Seleccioná un código válido de CAT-014.");
    setSaving(true); setError("");
    const payload = {
      empresa_id: empresaId,
      nombre: form.nombre.trim(),
      codigo_mh: form.codigo_mh.trim() || null,
      simbolo: form.simbolo.trim() || null,
      magnitud_codigo: form.magnitud_codigo,
      magnitud_nombre: MAGNITUD_LABELS[form.magnitud_codigo],
      es_oficial_mh: false,
      activo: selected?.activo !== false,
      orden: selected?.orden || 9999,
    };
    const query = selected?.id ? supabase.schema("erp_core").from("unidades_medida").update(payload).eq("id", selected.id).eq("empresa_id", empresaId) : supabase.schema("erp_core").from("unidades_medida").insert(payload);
    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) return setError(saveError.code==="23505"?"Ya existe una unidad con ese nombre o código. Usá la unidad oficial correspondiente al configurar el producto.":saveError.message);
    await load({ seedIfEmpty: false });
    setView("list");
  };

  const toggle = async (row) => {
    const { error: updateError } = await supabase.schema("erp_core").from("unidades_medida").update({ activo: row.activo === false }).eq("id", row.id).eq("empresa_id", empresaId);
    if (updateError) setError(updateError.message); else await load({ seedIfEmpty: false });
  };

  const remove = async (row) => {
    if (row.es_oficial_mh) return;
    if (!window.confirm(`¿Eliminar ${row.nombre}? Esta acción no se puede deshacer.`)) return;
    const { error: deleteError } = await supabase.schema("erp_core").from("unidades_medida").delete().eq("id", row.id).eq("empresa_id", empresaId);
    if (deleteError) setError(deleteError.message); else await load({ seedIfEmpty: false });
  };

  if (view === "form") {
    const official = Boolean(selected?.es_oficial_mh);
    return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center">
        <div><p className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-700">CONFIGURACIÓN DE INVENTARIO</p><h1 className="text-2xl font-black text-slate-950">{official ? "Unidad oficial MH" : selected ? "Editar unidad de medida" : "Nueva unidad de medida"}</h1></div>
        <div className="flex items-center gap-2 sm:ml-auto"><button type="button" onClick={() => setView("list")} className="h-10 rounded-xl px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">{official ? "Volver" : "Cancelar"}</button>{!official && <button type="button" disabled={saving} onClick={save} className="h-10 rounded-xl bg-emerald-700 px-5 text-sm font-black text-white hover:bg-slate-800 disabled:opacity-50">{saving ? "Guardando..." : "Guardar"}</button>}</div>
      </header>
      {error ? <div className="mx-4 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div> : null}
      <div className="border-b border-slate-200 px-4"><div className="inline-flex border-b-2 border-emerald-600 py-3 text-sm font-black text-slate-950">Datos generales</div></div>
      <div className="grid gap-4 p-4 md:grid-cols-2 lg:grid-cols-3">
        <Field label="Unidad de medida *"><input disabled={official} value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-emerald-600 disabled:bg-slate-50" placeholder="Ej.: Caja, kilogramo, sesión" /></Field>
        <Field label="Código MH · CAT-014" helper="Unidad = 59; Otra = 99. No se usan códigos CUMES de tres dígitos."><select disabled={official} value={form.codigo_mh} onChange={e=>setForm(f=>({...f,codigo_mh:e.target.value}))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-50"><option value="">Sin equivalencia fiscal · uso interno</option>{UNIDADES_MH.map(u=><option key={u.codigo} value={u.codigo}>{u.codigo} · {u.nombre}</option>)}</select></Field>
        <Field label="Símbolo / abreviatura" helper="Dato interno opcional; el archivo oficial no incluye símbolos."><input disabled={official} value={form.simbolo} onChange={(e) => setForm((f) => ({ ...f, simbolo: e.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-emerald-600 disabled:bg-slate-50" placeholder="Ej.: und, kg, L" /></Field>
        <Field label="Clasificación / magnitud"><select disabled={official} value={form.magnitud_codigo} onChange={(e) => setForm((f) => ({ ...f, magnitud_codigo: e.target.value, magnitud_nombre: MAGNITUD_LABELS[e.target.value] }))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-emerald-600 disabled:bg-slate-50">{MAGNITUDES.map(([code, name]) => <option key={code} value={code}>{code} · {name}</option>)}</select></Field>
        <Field label="Origen"><div className="flex h-10 items-center rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-700">{official ? "Catálogo MH · CAT-014" : "Unidad personalizada"}</div></Field>
      </div>
      {(selected?.metadata?.consideraciones_mh||UNIDADES_MH.find(u=>u.codigo===form.codigo_mh)?.consideraciones)&&<p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{selected?.metadata?.consideraciones_mh||UNIDADES_MH.find(u=>u.codigo===form.codigo_mh)?.consideraciones}</p>}
      {selected?.metadata?.requiere_revision_mh&&<p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Esta unidad conserva su uso interno, pero su código anterior no tiene equivalencia inequívoca en CAT-014. Revisá la unidad fiscal antes de emitir.</p>}
    </section>;
  }

  return <div className="space-y-3">
    <section className="relative rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center">
        <div className="shrink-0"><p className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-700">Configuración de inventario</p><h1 className="text-2xl font-black text-slate-950">Unidades de medida</h1></div>
        <div className="relative min-w-0 flex-1 lg:max-w-[760px]">
          <div className="flex min-h-12 items-center border-b-2 border-emerald-600">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 py-1">
              {chips.map((chip) => <span key={chip.key} className="inline-flex h-10 items-center gap-2 rounded-full bg-emerald-100 px-3 text-sm font-black text-emerald-800">{chip.label}<button type="button" onClick={chip.remove} className="text-emerald-700 hover:text-emerald-900">×</button></span>)}
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar nombre, código MH, símbolo o clasificación..." className="h-10 min-w-[220px] flex-1 bg-transparent px-2 text-sm font-semibold outline-none placeholder:text-slate-400" />
              {(search || chips.length > 1 || statusFilter !== "activos") && <button type="button" onClick={clearFilters} className="px-2 text-slate-400 hover:text-slate-700">×</button>}
              <button type="button" onClick={() => setFiltersOpen((v) => !v)} className="flex h-10 w-10 items-center justify-center text-slate-400 hover:text-slate-800">⌃</button>
            </div>
          </div>
          {filtersOpen && <><button type="button" onClick={() => setFiltersOpen(false)} className="fixed inset-0 z-30 cursor-default" /><div className="absolute left-0 top-full z-40 mt-1 grid w-[760px] max-w-[calc(100vw-3rem)] grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl md:grid-cols-3">
            <div className="border-b border-slate-100 p-3 md:border-b-0 md:border-r"><p className="mb-2 text-[10px] font-black uppercase tracking-wide text-slate-500">Estado</p>{[["activos","Activos"],["inactivos","Inactivos"],["todos","Todos"]].map(([v,l]) => <button key={v} type="button" onClick={() => setStatusFilter(v)} className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold ${statusFilter === v ? "bg-emerald-50 text-emerald-700" : "text-slate-600 hover:bg-slate-50"}`}>{l}</button>)}</div>
            <div className="border-b border-slate-100 p-3 md:border-b-0 md:border-r"><p className="mb-2 text-[10px] font-black uppercase tracking-wide text-slate-500">Clasificación</p><button type="button" onClick={() => setMagnitudeFilter("todos")} className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold ${magnitudeFilter === "todos" ? "bg-emerald-50 text-emerald-700" : "text-slate-600 hover:bg-slate-50"}`}>Todas</button>{MAGNITUDES.map(([v,l]) => <button key={v} type="button" onClick={() => setMagnitudeFilter(v)} className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold ${magnitudeFilter === v ? "bg-emerald-50 text-emerald-700" : "text-slate-600 hover:bg-slate-50"}`}>{l}</button>)}</div>
            <div className="p-3"><p className="mb-2 text-[10px] font-black uppercase tracking-wide text-slate-500">Origen</p>{[["todos","Todos"],["mh","Oficial MH"],["personalizadas","Personalizadas"]].map(([v,l]) => <button key={v} type="button" onClick={() => setOriginFilter(v)} className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold ${originFilter === v ? "bg-emerald-50 text-emerald-700" : "text-slate-600 hover:bg-slate-50"}`}>{l}</button>)}<button type="button" onClick={clearFilters} className="mt-3 block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-slate-500 hover:bg-slate-50">Limpiar filtros</button></div>
          </div></>}
        </div>
        <div className="flex items-center gap-2 lg:ml-auto"><span className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-black text-slate-700">{filtered.length} visibles</span><span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700">{rows.filter(r => r.es_oficial_mh).length} oficiales</span><button type="button" disabled={seeding||loading} onClick={sincronizar} className="h-10 rounded-xl bg-emerald-50 px-3 text-xs font-bold text-emerald-800 disabled:opacity-50">{seeding?"Actualizando…":"Actualizar catálogo MH"}</button><button type="button" onClick={() => openForm()} className="h-10 rounded-xl bg-slate-950 px-4 text-sm font-black text-white hover:bg-slate-800"> Nueva unidad </button></div>
      </div>
    </section>
    {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div> : null}
    <section className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto rounded-2xl"><table className="min-w-full border-collapse"><thead><tr className="bg-slate-950 text-white"><th className="rounded-tl-2xl px-3 py-2.5 text-left text-xs font-black">Unidad de medida</th><th className="px-3 py-2.5 text-left text-xs font-black">Código MH</th><th className="px-3 py-2.5 text-left text-xs font-black">Clasificación</th><th className="px-3 py-2.5 text-left text-xs font-black">Símbolo</th><th className="px-3 py-2.5 text-left text-xs font-black">Origen</th><th className="px-3 py-2.5 text-left text-xs font-black">Estado</th><th className="rounded-tr-2xl px-3 py-2.5 text-right text-xs font-black">Acción</th></tr></thead><tbody className="divide-y divide-slate-100">
      {(loading || seeding) ? <tr><td colSpan={7} className="px-4 py-12 text-center text-sm font-black text-slate-400">{seeding ? "Cargando catálogo oficial MH..." : "Cargando..."}</td></tr> : filtered.map((row) => <tr key={row.id} className={row.activo === false ? "bg-slate-50 opacity-65" : "hover:bg-slate-50"}><td className="px-3 py-3.5"><button type="button" onClick={() => openForm(row)} className="text-sm font-black text-slate-950 hover:text-emerald-700">{row.nombre}</button>{row.metadata?.consideraciones_mh&&<p className="mt-1 max-w-md text-xs text-slate-500">{row.metadata.consideraciones_mh}</p>}{row.metadata?.requiere_revision_mh&&<p className="mt-1 text-xs text-amber-700">Sin equivalencia fiscal · revisar antes de emitir</p>}</td><td className="px-3 py-3.5 text-sm font-semibold text-slate-600">{row.codigo_mh || "—"}</td><td className="px-3 py-3.5 text-sm font-semibold text-slate-600">{row.magnitud_nombre}</td><td className="px-3 py-3.5 text-sm font-semibold text-slate-600">{row.simbolo || "—"}</td><td className="px-3 py-3.5"><span className={`rounded-full px-2 py-1 text-[11px] font-black ${row.es_oficial_mh ? "bg-emerald-50 text-emerald-700" : "bg-violet-50 text-violet-700"}`}>{row.es_oficial_mh ? "Oficial MH" : "Personalizada"}</span></td><td className="px-3 py-3.5"><span className={`rounded-full px-2 py-1 text-[11px] font-black ${row.activo === false ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700"}`}>{row.activo === false ? "Inactivo" : "Activo"}</span></td><td className="px-3 py-3.5 text-right"><ActionMenu row={row} onEdit={openForm} onToggle={toggle} onDelete={remove} /></td></tr>)}
      {!loading && !seeding && filtered.length === 0 ? <tr><td colSpan={7} className="px-4 py-12 text-center text-sm font-black text-slate-400">No hay unidades para mostrar.</td></tr> : null}
    </tbody></table></div></section>
  </div>;
}
