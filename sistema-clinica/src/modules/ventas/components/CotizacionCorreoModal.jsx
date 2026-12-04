import { useEffect, useState } from "react";
import ModalShell from "../../compras/components/ModalShell";
import { buildCotizacionVentaPdfFile } from "../utils/cotizacionVentaPdfFile";
import { supabase } from "../../../supabaseClient";
export default function CotizacionCorreoModal({ open, onClose, quote, empresa, onSent }) {
  const [to, setTo] = useState(""), [subject, setSubject] = useState(""), [text, setText] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [url, setUrl] = useState(""), [pdf, setPdf] = useState(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    let mounted = true, objectUrl;
    setAccepted(false); setError(""); setPdf(null); setTo(quote.cliente_correo || "");
    setSubject(`Cotización ${quote.numero} — ${empresa?.nombre || ""}`);
    setText(`Estimado/a ${quote.cliente_nombre}:\n\nAdjuntamos la cotización ${quote.numero} para su revisión. Por favor confirme su autorización respondiendo a este correo.\n\nQuedamos atentos a sus comentarios.\n${empresa?.nombre || ""}`);
    const lines = quote.lineas.map((line) => ({ ...line, descuento_porcentaje: Number(line.cantidad) * Number(line.precio_unitario) > 0 ? Number(line.descuento || 0) / (Number(line.cantidad) * Number(line.precio_unitario)) * 100 : 0, subtotal: line.venta_gravada }));
    buildCotizacionVentaPdfFile({ pedido: { ...quote, lineas: lines }, empresa, totals: { subtotal: quote.subtotal, descuentos: lines.reduce((sum, l) => sum + Number(l.descuento || 0), 0), impuestos: lines.reduce((sum,l) => sum + Number(l.impuesto || 0),0), total: quote.total } })
      .then((result) => { if (mounted) { objectUrl = URL.createObjectURL(result.file); setUrl(objectUrl); setPdf(result); } })
      .catch((e) => { if (mounted) setError(e.message); });
    return () => { mounted = false; if (objectUrl) URL.revokeObjectURL(objectUrl); setUrl(""); };
  }, [open, quote, empresa]);
  const send = async () => {
    if (!pdf || !to.trim() || !subject.trim()) return;
    if (busy || accepted) return;
    setBusy(true); setError("");
    try {
      let binary = ""; for (const byte of pdf.bytes) binary += String.fromCharCode(byte);
      const { data, error: sendError } = await supabase.functions.invoke("send-email", { body: { action: "send_sales_quote", empresaId: quote.empresa_id, modulo: "ventas", documentoTipo: "cotizacion_venta", documentoId: quote.id, to: [to.trim()], subject: subject.trim(), text, attachments: [{ filename: pdf.filename, contentType: "application/pdf", contentBase64: btoa(binary) }] } });
      if (sendError) {
        let detail = data?.error || "";
        const response = sendError.context;
        if (!detail && response && typeof response.clone === "function") {
          try {
            const raw = await response.clone().text();
            try {
              const body = JSON.parse(raw);
              detail = body.error || body.message || body.msg || "";
              if (typeof detail === "object") detail = detail.message || JSON.stringify(detail);
            } catch { detail = raw.slice(0, 1200); }
          } catch { /* Conserva el mensaje de respaldo. */ }
        }
        throw new Error(detail || `${sendError.message || "Falló send-email"}. Revisá la respuesta de send-email en Network o sus logs en Supabase.`);
      }
      if (!data?.ok) throw new Error(data?.error || "El servidor no confirmó el envío.");
      setAccepted(true);
      if (data.warning) { setError(data.warning); return; }
      try { await onSent(); onClose(); }
      catch { setError("Google aceptó el correo, pero no se pudo actualizar la pantalla. Cerrá y recargá; no reenvíes la cotización."); }
    } catch (e) { setError(e.message || "No se pudo enviar el correo."); }
    finally { setBusy(false); }
  };
  return <ModalShell open={open} title="Enviar cotización de venta" subtitle="Revisá el correo y el PDF antes de enviarlo." onClose={busy ? () => {} : onClose} maxWidth="max-w-6xl" footer={<button type="button" disabled={busy || accepted || !pdf || !to.trim() || !subject.trim()} onClick={send} className="rounded-xl bg-slate-950 px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{accepted ? "Correo enviado" : busy ? "Enviando..." : "Enviar correo"}</button>}>
    {error && <p role="alert" className="mb-3 text-sm text-rose-600">{error}</p>}
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]"><div className="space-y-3">
      <label className="block text-xs font-bold">Para<input type="email" disabled={busy} value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm" /></label>
      <label className="block text-xs font-bold">Asunto<input disabled={busy} value={subject} onChange={(e) => setSubject(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm" /></label>
      <label className="block text-xs font-bold">Mensaje<textarea disabled={busy} rows={9} value={text} onChange={(e) => setText(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm" /></label>
      {url && <a download={pdf?.filename} href={url} className="text-sm text-cyan-700">Descargar PDF adjunto</a>}
    </div>{url ? <iframe title="Cotización PDF" src={url} className="h-[520px] w-full rounded-lg border" /> : <p>Preparando PDF...</p>}</div>
  </ModalShell>;
}
