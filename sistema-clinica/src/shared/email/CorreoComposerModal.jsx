import { useState } from "react";
import ContactPicker from "./ContactPicker";
import EmailEditor from "./EmailEditor";
import AdjuntosPanel from "./AdjuntosPanel";
import useCorreoComposer from "./hooks/useCorreoComposer";
import "./emailComposer.css";

export default function CorreoComposerModal({ open, onClose, empresaId, supabase, contexto = {}, initialValue = {}, onPrepared, submitLabel = "Preparar envío", busy = false }) {
  const [showCc, setShowCc] = useState(false);
  const [showCco, setShowCco] = useState(false);
  const {
    form,
    update,
    addRecipient,
    replacePrimaryRecipient,
    removeRecipient,
    submit,
    sending,
    error,
  } = useCorreoComposer({ open, empresaId, initialValue, onPrepared });

  const isSignatureRequest = submitLabel === "Enviar solicitud";
  const selectedRecipient = form.para[0] || null;
  if (!open) return null;

  const handleSubmit = async () => {
    const recipientContext = selectedRecipient
      ? {
          destinatario: selectedRecipient,
          destinatario_nombre: selectedRecipient.nombre,
          destinatario_correo: selectedRecipient.email,
          contacto: selectedRecipient,
          contacto_nombre: selectedRecipient.nombre,
          cliente: selectedRecipient.nombre,
          firmante: selectedRecipient,
          firmante_nombre: selectedRecipient.nombre,
          firmante_correo: selectedRecipient.email,
        }
      : {};

    const result = await submit({ ...contexto, ...recipientContext });
    if (result) console.info("Correo preparado:", result.payload);
  };

  return <div className="ec-backdrop"><section className="ec-dialog">
    <header className="ec-title"><div><strong>Nuevo correo</strong><span>Compositor compartido del ERP</span></div><button aria-label="Cerrar" onClick={onClose}>×</button></header>
    <div className="ec-body">
      <ContactPicker
        label="Para"
        value={form.para}
        onAdd={(recipient) =>
          isSignatureRequest
            ? replacePrimaryRecipient(recipient)
            : addRecipient("para", recipient)
        }
        onRemove={(email) => removeRecipient("para", email)}
        empresaId={empresaId}
        supabase={supabase}
      />
      <div className="ec-copy-links"><button onClick={()=>setShowCc(!showCc)}>CC</button><button onClick={()=>setShowCco(!showCco)}>CCO</button></div>
      {showCc && <ContactPicker label="CC" value={form.cc} onAdd={(v)=>addRecipient("cc",v)} onRemove={(v)=>removeRecipient("cc",v)} empresaId={empresaId} supabase={supabase}/>} 
      {showCco && <ContactPicker label="CCO" value={form.cco} onAdd={(v)=>addRecipient("cco",v)} onRemove={(v)=>removeRecipient("cco",v)} empresaId={empresaId} supabase={supabase}/>} 
      <div className="ec-subject"><span>Asunto</span><input value={form.asunto} onChange={(e)=>update("asunto",e.target.value)} placeholder="Asunto del correo"/></div>
      <EmailEditor value={form.html} onChange={(v)=>update("html",v)}/>
      <AdjuntosPanel value={form.adjuntos} onChange={(v)=>update("adjuntos",v)}/>
      {error && <div className="ec-error">{error}</div>}
    </div>
    <footer className="ec-footer"><button className="ec-btn secondary" onClick={onClose}>Cancelar</button><button className="ec-btn primary" disabled={sending || busy} onClick={handleSubmit}>{sending || busy ? "Enviando..." : submitLabel}</button></footer>
  </section></div>;
}
