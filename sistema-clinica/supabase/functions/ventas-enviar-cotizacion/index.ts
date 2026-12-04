import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return response({ error: "Método no permitido" }, 405);
  try {
    const auth = req.headers.get("Authorization") || "";
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: user, error: authError } = await client.auth.getUser(auth.replace(/^Bearer /i, ""));
    if (authError || !user.user) return response({ error: "Sesión inválida" }, 401);
    const body = await req.json();
    const { data: access, error: accessError } = await client.schema("erp_ventas").rpc("tiene_acceso_empresa", { p_empresa: body.empresaId });
    if (accessError || !access) return response({ error: "Empresa no autorizada" }, 403);
    const { data: quote, error } = await client.schema("erp_ventas").from("cotizaciones").select("*").eq("id", body.cotizacionId).eq("empresa_id", body.empresaId).single();
    if (error || !quote || quote.estado !== "borrador") return response({ error: "Solo se envían cotizaciones guardadas en borrador" }, 409);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.to || "") || !String(body.subject || "").trim()) return response({ error: "Destinatario o asunto inválido" }, 400);
    if (typeof body.attachment !== "string" || body.attachment.length > 8_000_000 || !atob(body.attachment.slice(0, 8)).startsWith("%PDF-")) return response({ error: "Adjunto PDF inválido o demasiado grande" }, 400);
    // A verified sender for every company; keys remain exclusively in server secrets.
    const senders = JSON.parse(Deno.env.get("VENTAS_REMITENTES_JSON") || "{}");
    const sender = senders[body.empresaId];
    if (!sender?.from || !Deno.env.get("RESEND_API_KEY")) return response({ error: "Falta configurar el remitente verificado de esta empresa" }, 503);
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([body.to, body.subject, body.text, body.attachment]))))).map((b) => b.toString(16).padStart(2, "0")).join("");
    // Stable per quote: a retry must use the exact same email payload.
    const { data: previous } = await client.schema("erp_ventas").from("cotizacion_envios").select("payload_hash,created_at").eq("cotizacion_id", quote.id).maybeSingle();
    if (previous && (previous.payload_hash !== hash || Date.now() - Date.parse(previous.created_at) > 23 * 3600_000)) return response({ error: "Hay un intento anterior. Revisá su entrega antes de volver a enviar." }, 409);
    if (!previous) {
      const { error: pendingError } = await client.schema("erp_ventas").from("cotizacion_envios").insert({ empresa_id: quote.empresa_id, cotizacion_id: quote.id, payload_hash: hash });
      if (pendingError) return response({ error: "El envío ya se está procesando; intentá de nuevo sin cambiar el correo." }, 409);
    }
    const sent = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json", "Idempotency-Key": `cotizacion/${quote.empresa_id}/${quote.id}` }, body: JSON.stringify({ from: sender.from, reply_to: sender.replyTo || undefined, to: [body.to], subject: body.subject, text: body.text, attachments: [{ filename: String(body.filename || "cotizacion.pdf").replace(/[^a-zA-Z0-9_.-]/g,"_"), content: body.attachment }] }) });
    const result = await sent.json();
    if (!sent.ok || !result.id) return response({ error: "El proveedor no aceptó el correo. Revisá la configuración y reintentá el mismo envío." }, 502);
    const { error: logError } = await client.schema("erp_ventas").from("cotizacion_eventos").insert({ empresa_id: quote.empresa_id, cotizacion_id: quote.id, tipo: "correo_aceptado_proveedor", referencia: `${result.id} | ${body.to}` });
    if (logError) return response({ error: "Correo aceptado por el proveedor; falló el registro. Reintentá el mismo envío para reconciliar." }, 500);
    const { error: updateError } = await client.schema("erp_ventas").from("cotizaciones").update({ estado: "enviada" }).eq("empresa_id", quote.empresa_id).eq("id", quote.id).eq("estado", "borrador").select("id").single();
    if (updateError) return response({ error: "Correo aceptado; falló actualizar la cotización. Revisá el envío antes de continuar." }, 500);
    return response({ sent: true, providerId: result.id });
  } catch { return response({ error: "No se pudo procesar el envío" }, 500); }
});
