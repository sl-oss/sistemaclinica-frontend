import { useState } from "react";
import { contactoCorreoService } from "./services/contactoCorreoService";

export default function ContactQuickCreateModal({ open, onClose, onCreated, supabase, empresaId }) {
  const [form, setForm] = useState({ nombre: "", email: "", telefono: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  if (!open) return null;

  const save = async () => {
    if (!form.nombre.trim() || !form.email.trim()) return setError("Nombre y correo son obligatorios.");
    setSaving(true); setError("");
    try {
      const created = await contactoCorreoService.create(supabase, { empresaId, ...form });
      onCreated?.(created);
      setForm({ nombre: "", email: "", telefono: "" });
      onClose?.();
    } catch (e) { setError(e.message || "No se pudo crear el contacto."); }
    finally { setSaving(false); }
  };

  return <div className="ec-backdrop ec-top"><div className="ec-dialog ec-small">
    <div className="ec-title"><strong>Nuevo contacto</strong><button onClick={onClose}>×</button></div>
    <div className="ec-stack">
      <label>Nombre<input value={form.nombre} onChange={(e)=>setForm({...form,nombre:e.target.value})}/></label>
      <label>Correo<input type="email" value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})}/></label>
      <label>Teléfono<input value={form.telefono} onChange={(e)=>setForm({...form,telefono:e.target.value})}/></label>
      {error && <div className="ec-error">{error}</div>}
    </div>
    <div className="ec-footer"><button className="ec-btn secondary" onClick={onClose}>Cancelar</button><button className="ec-btn primary" disabled={saving} onClick={save}>{saving ? "Guardando..." : "Guardar"}</button></div>
  </div></div>;
}
