import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../../supabaseClient";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

const EMPTY = { nombre: "", codigo: "", extra: "", activo: true };

function IconEdit() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.1 2.1 0 0 1 2.97 2.97L8.25 18.04 4 19l.96-4.25L16.862 3.487Z" /></svg>;
}
function IconStatus() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4"><circle cx="12" cy="12" r="8" /></svg>;
}
function IconTrash() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4"><path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5" /></svg>;
}

export default function CatalogoBasePage({
  empresaActiva,
  table,
  eyebrow = "Inventario",
  title,
  singular,
  extraColumn,
  extraField,
  extraPlaceholder,
  description,
}) {
  const empresaId = getEmpresaId(empresaActiva);
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState("list");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [menuId, setMenuId] = useState(null);

  const load = async () => {
    if (!empresaId) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: queryError } = await supabase
      .schema("erp_core")
      .from(table)
      .select("*")
      .eq("empresa_id", empresaId)
      .order("nombre", { ascending: true });
    if (queryError) {
      setError(queryError.message);
      setRows([]);
    } else {
      setRows(data || []);
      setError("");
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [empresaId, table]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => [row.nombre, row.codigo, row[extraField]].filter(Boolean).join(" ").toLowerCase().includes(q));
  }, [rows, search, extraField]);

  const openForm = (row = null) => {
    setSelected(row);
    setForm({
      nombre: row?.nombre || "",
      codigo: row?.codigo || "",
      extra: row?.[extraField] || "",
      activo: row?.activo !== false,
    });
    setView("form");
    setMenuId(null);
    setError("");
  };

  const save = async () => {
    if (!form.nombre.trim()) {
      setError(`Ingresá el nombre de ${singular.toLowerCase()}.`);
      return;
    }
    setSaving(true);
    setError("");
    const payload = {
      empresa_id: empresaId,
      nombre: form.nombre.trim(),
      codigo: form.codigo.trim() || null,
      activo: Boolean(form.activo),
      [extraField]: form.extra.trim() || null,
    };
    const query = selected?.id
      ? supabase.schema("erp_core").from(table).update(payload).eq("id", selected.id).eq("empresa_id", empresaId)
      : supabase.schema("erp_core").from(table).insert(payload);
    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) {
      setError(saveError.message);
      return;
    }
    await load();
    setView("list");
  };

  const toggle = async (row) => {
    setMenuId(null);
    const { error: updateError } = await supabase
      .schema("erp_core")
      .from(table)
      .update({ activo: row.activo === false })
      .eq("id", row.id)
      .eq("empresa_id", empresaId);
    if (updateError) setError(updateError.message);
    else await load();
  };

  const remove = async (row) => {
    setMenuId(null);
    if (!window.confirm(`¿Eliminar ${row.nombre}? Esta acción no se puede deshacer.`)) return;
    const { error: deleteError } = await supabase
      .schema("erp_core")
      .from(table)
      .delete()
      .eq("id", row.id)
      .eq("empresa_id", empresaId);
    if (deleteError) setError(deleteError.message);
    else await load();
  };

  if (view === "form") {
    return (
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-700">{eyebrow}</p>
            <h1 className="text-2xl font-black text-slate-950">{selected ? `Editar ${singular.toLowerCase()}` : `Nueva ${singular.toLowerCase()}`}</h1>
          </div>
          <div className="flex items-center gap-2 sm:ml-auto">
            <button type="button" onClick={() => setView("list")} className="h-10 rounded-xl px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
            <button type="button" disabled={saving} onClick={save} className="h-10 rounded-xl bg-emerald-700 px-5 text-sm font-black text-white hover:bg-slate-800 disabled:opacity-50">{saving ? "Guardando..." : "Guardar"}</button>
          </div>
        </header>

        {error ? <div className="mx-4 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div> : null}

        <div className="grid gap-4 p-4 md:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1.5">
            <span className="text-[11px] font-black uppercase tracking-wide text-slate-500">Nombre *</span>
            <input value={form.nombre} onChange={(e) => setForm((current) => ({ ...current, nombre: e.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-emerald-600" placeholder={`Nombre de ${singular.toLowerCase()}`} />
          </label>
          <label className="space-y-1.5">
            <span className="text-[11px] font-black uppercase tracking-wide text-slate-500">Código</span>
            <input value={form.codigo} onChange={(e) => setForm((current) => ({ ...current, codigo: e.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-emerald-600" placeholder="Código interno" />
          </label>
          <label className="space-y-1.5">
            <span className="text-[11px] font-black uppercase tracking-wide text-slate-500">{extraColumn}</span>
            <input value={form.extra} onChange={(e) => setForm((current) => ({ ...current, extra: e.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-emerald-600" placeholder={extraPlaceholder} />
          </label>
          <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
            <input type="checkbox" checked={form.activo} onChange={(e) => setForm((current) => ({ ...current, activo: e.target.checked }))} className="h-4 w-4 accent-emerald-700" />
            <span><strong className="block text-sm text-slate-800">Activo</strong><small className="text-xs text-slate-400">Disponible para usar en productos.</small></span>
          </label>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center">
          <div className="shrink-0">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-700">{eyebrow}</p>
            <h1 className="text-2xl font-black text-slate-950">{title}</h1>
          </div>
          <div className="flex min-w-0 flex-1 items-center border-b-2 border-slate-200 focus-within:border-emerald-600 lg:max-w-[440px]">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Buscar ${title.toLowerCase()}...`} className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm font-semibold outline-none placeholder:text-slate-400" />
          </div>
          <div className="flex items-center gap-2 lg:ml-auto">
            <span className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-black text-slate-700">{filtered.length} visibles</span>
            <button type="button" onClick={() => openForm()} className="h-10 rounded-xl bg-slate-950 px-4 text-sm font-black text-white hover:bg-slate-800">+ Nueva {singular.toLowerCase()}</button>
          </div>
        </div>
      </section>

      {description ? <p className="px-1 text-xs font-semibold text-slate-500">{description}</p> : null}
      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div> : null}

      <section className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto rounded-2xl">
          <table className="min-w-full border-collapse">
            <thead><tr className="bg-slate-950 text-white"><th className="rounded-tl-2xl px-3 py-2.5 text-left text-xs font-black">Nombre</th><th className="px-3 py-2.5 text-left text-xs font-black">Código</th><th className="px-3 py-2.5 text-left text-xs font-black">{extraColumn}</th><th className="px-3 py-2.5 text-left text-xs font-black">Estado</th><th className="rounded-tr-2xl px-3 py-2.5 text-right text-xs font-black">Acción</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={5} className="px-4 py-10 text-center text-sm font-black text-slate-400">Cargando...</td></tr> : filtered.map((row) => (
                <tr key={row.id} className={row.activo === false ? "bg-slate-50 opacity-70" : "hover:bg-slate-50"}>
                  <td className="px-3 py-3.5"><button type="button" onClick={() => openForm(row)} className="text-sm font-black text-slate-950 hover:text-emerald-700">{row.nombre}</button></td>
                  <td className="px-3 py-3.5 text-sm font-semibold text-slate-600">{row.codigo || "—"}</td>
                  <td className="px-3 py-3.5 text-sm font-semibold text-slate-600">{row[extraField] || "—"}</td>
                  <td className="px-3 py-3.5"><span className={`rounded-full px-2 py-1 text-[11px] font-black ${row.activo === false ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700"}`}>{row.activo === false ? "Inactivo" : "Activo"}</span></td>
                  <td className="relative px-3 py-3.5 text-right">
                    <button type="button" onClick={() => setMenuId((current) => current === row.id ? null : row.id)} className="h-10 w-10 rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm hover:bg-slate-50">⋮</button>
                    {menuId === row.id ? <><button type="button" aria-label="Cerrar menú" onClick={() => setMenuId(null)} className="fixed inset-0 z-40 cursor-default" /><div className="absolute right-3 top-12 z-50 w-52 rounded-xl border border-slate-200 bg-white p-2 text-left shadow-xl"><button type="button" onClick={() => openForm(row)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100"><IconEdit /></span>Ver / editar</button><button type="button" onClick={() => toggle(row)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100"><IconStatus /></span>{row.activo === false ? "Activar" : "Desactivar"}</button><div className="my-1 border-t border-slate-100" /><button type="button" onClick={() => remove(row)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50"><IconTrash /></span>Eliminar</button></div></> : null}
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 ? <tr><td colSpan={5} className="px-4 py-10 text-center text-sm font-black text-slate-400">No hay registros para mostrar.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
