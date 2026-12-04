import { useRef, useState } from "react";
import ModalShell from "../../compras/components/ModalShell";
import { authorizeQuoteWithSignature, createInvoiceFromQuote, importSalesInvoice } from "../services/facturasVentaService";
import { readVentaJson } from "../services/parseVentaDte";
import { money } from "../utils/ventasConstants";

const primary = "rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white disabled:opacity-50";
const input = "mt-1 w-full rounded-lg bg-slate-50 px-3 py-2 text-sm outline-none";

// El padre monta una instancia nueva para cada acción: no reutiliza firmas ni archivos.
export default function CotizacionAccionModal({ action, quote, empresaId, onClose, onConfirmed, onInvoiceCreated }) {
  const canvas = useRef(null), stroke = useRef(null), pending = useRef(false), readVersion = useRef(0);
  const [name, setName] = useState(""), [reference, setReference] = useState(""), [signed, setSigned] = useState(false);
  const [tipo, setTipo] = useState("01"), [jsonFile, setJsonFile] = useState(null), [pdfFile, setPdfFile] = useState(null), [parsed, setParsed] = useState(null);
  const [busy, setBusy] = useState(false), [reading, setReading] = useState(false), [error, setError] = useState(""), [reviewed, setReviewed] = useState(false);
  const title = action === "confirmar" ? "Confirmar cotización" : action === "crear" ? "Crear factura" : "Subir factura";
  const point = e => { const rect = canvas.current.getBoundingClientRect(); return { x: (e.clientX - rect.left) * canvas.current.width / rect.width, y: (e.clientY - rect.top) * canvas.current.height / rect.height }; };
  const start = e => { if (busy || (e.pointerType === "mouse" && e.button !== 0)) return; e.preventDefault(); canvas.current.setPointerCapture(e.pointerId); stroke.current = { ...point(e), id: e.pointerId }; };
  const move = e => {
    if (busy || !stroke.current || stroke.current.id !== e.pointerId) return;
    const next = point(e), ctx = canvas.current.getContext("2d");
    ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.strokeStyle = "#0f172a";
    ctx.beginPath(); ctx.moveTo(stroke.current.x, stroke.current.y); ctx.lineTo(next.x, next.y); ctx.stroke();
    stroke.current = { ...next, id: e.pointerId }; setSigned(true);
  };
  const stop = () => { stroke.current = null; };
  const clear = () => { canvas.current.getContext("2d").clearRect(0, 0, 800, 240); setSigned(false); stroke.current = null; };
  const read = async file => {
    const version = ++readVersion.current;
    setJsonFile(file || null); setParsed(null); setError(""); setReviewed(false);
    if (!file) { setReading(false); return; }
    setReading(true);
    try { const result = await readVentaJson(file); if (version === readVersion.current) setParsed(result); }
    catch (e) { if (version === readVersion.current) setError(e.message); }
    finally { if (version === readVersion.current) setReading(false); }
  };
  const ready = action === "confirmar" ? name.trim().length >= 3 && signed : action === "crear" ? true : Boolean(parsed && jsonFile && pdfFile && reviewed && !reading);
  const submit = async () => {
    if (!ready || pending.current) return;
    pending.current = true; setBusy(true); setError("");
    let committed = false;
    try {
      if (action === "confirmar") {
        await authorizeQuoteWithSignature(empresaId, quote.id, name.trim(), reference.trim(), canvas.current.toDataURL("image/png"));
        committed = true;
        await onConfirmed(); onClose();
      } else {
        const id = action === "crear" ? await createInvoiceFromQuote(empresaId, quote.id, tipo) : await importSalesInvoice(empresaId, parsed, jsonFile, pdfFile, quote.id);
        committed = true; onInvoiceCreated(id);
      }
    } catch (e) {
      setError(committed ? "La operación se guardó, pero no se pudo actualizar la pantalla. Cerrá y recargá la cotización." : e.message || "No se pudo completar la operación.");
    } finally { if (!committed) pending.current = false; setBusy(false); }
  };
  return <ModalShell open title={title} subtitle={`Cotización ${quote.numero || ""}`} maxWidth={action === "subir" ? "max-w-2xl" : "max-w-xl"} onClose={busy ? () => {} : onClose} footer={<div className="flex justify-end gap-2"><button disabled={busy} onClick={onClose} className="px-4 py-2 text-sm font-bold text-slate-600">Cerrar</button><button disabled={busy || reading || !ready || pending.current} onClick={submit} className={primary}>{busy ? "Guardando..." : action === "confirmar" ? "Confirmar con firma" : action === "crear" ? "Crear factura" : "Subir y registrar factura"}</button></div>}>
    {error && <p role="alert" className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}
    {action === "confirmar" && <div className="space-y-4">
      <label className="block text-xs font-bold">Nombre de quien confirma<input disabled={busy} value={name} onChange={e => setName(e.target.value)} className={input} placeholder="Nombre completo" /></label>
      <label className="block text-xs font-bold">Referencia de autorización (opcional)<input disabled={busy} value={reference} onChange={e => setReference(e.target.value)} className={input} placeholder="Correo / comentario" /></label>
      <div><p className="mb-2 text-xs font-bold">Firma de confirmación de cotización</p><canvas ref={canvas} width={800} height={240} onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} className="h-40 w-full touch-none rounded-xl border border-slate-300 bg-white" aria-label="Dibujá la firma de confirmación" /><button disabled={busy} onClick={clear} className="mt-2 text-xs font-bold text-slate-500">Limpiar firma</button></div>
      <p className="text-xs text-slate-500">La firma confirma el cliente, los productos y el total de esta cotización: {money(quote.total)}.</p>
    </div>}
    {action === "crear" && <div className="space-y-3"><p className="text-sm text-slate-600">Seleccioná el tipo de factura que crearás a partir de esta cotización.</p>{[["01", "Consumidor final (FCF)"], ["03", "Crédito fiscal (CCF)"]].map(([value, label]) => <label key={value} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${tipo === value ? "border-cyan-600 bg-cyan-50" : "border-slate-200"}`}><input disabled={busy} type="radio" name="tipo-factura" value={value} checked={tipo === value} onChange={() => setTipo(value)} /><span className="text-sm font-bold">{label}</span></label>)}</div>}
    {action === "subir" && <div className="space-y-4">
      <label className="block text-xs font-bold">JSON de la factura<input disabled={busy} type="file" accept=".json,application/json" onChange={e => read(e.target.files?.[0])} className={input} /></label>
      <label className="block text-xs font-bold">PDF de la factura<input disabled={busy} type="file" accept=".pdf,application/pdf" onChange={e => { setPdfFile(e.target.files?.[0] || null); setReviewed(false); }} className={input} /></label>
      {reading && <p className="text-sm text-slate-500">Leyendo JSON...</p>}
      {parsed && <div className="rounded-xl bg-slate-50 p-3 text-sm"><p className="font-bold">{parsed.cliente_nombre}</p><p>{parsed.tipo_dte === "03" ? "CCF" : "FCF"} · {parsed.numero}</p><p className="mt-1 font-bold">Total: {money(parsed.total)}</p><div className="mt-3"><p className="text-xs font-bold text-slate-500">Sello de recepción</p><p className="break-all">{parsed.sello_recepcion || "No incluido en el JSON"}</p></div><div className="mt-3"><p className="text-xs font-bold text-slate-500">Observaciones</p><p className="whitespace-pre-wrap break-words">{parsed.observaciones || "Sin observaciones en el JSON"}</p></div></div>}
      <label className="flex items-start gap-2 text-xs text-slate-600"><input type="checkbox" disabled={busy || !parsed || !pdfFile} checked={reviewed} onChange={e => setReviewed(e.target.checked)} />Confirmo que el JSON y el PDF corresponden entre sí y a esta cotización.</label>
    </div>}
  </ModalShell>;
}
