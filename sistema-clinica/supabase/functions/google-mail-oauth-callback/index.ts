import { adminClient, encrypt, googleConfig } from "../_shared/common.ts";

function page(title: string, message: string, redirect?: string | null) {
  const safe = redirect && /^https?:\/\//i.test(redirect) ? redirect : null;
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><title>${title}</title>
  <body style="font-family:system-ui;background:#f8fafc;display:grid;place-items:center;min-height:100vh">
  <main style="background:white;padding:28px;border:1px solid #e2e8f0;border-radius:20px;max-width:440px">
  <h1>${title}</h1><p>${message}</p>${safe ? `<a href="${safe}">Volver al ERP</a>` : ""}</main></body></html>`,
  { headers: { "Content-Type": "text/html; charset=utf-8" }});
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const admin = adminClient();
  if (!state) return page("Conexión inválida", "Falta state.");
  const { data: row } = await admin.schema("erp_core").from("correo_oauth_estados").select("*").eq("state", state).maybeSingle();
  if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) return page("Conexión vencida", "La solicitud ya venció.", row?.redirect_frontend);
  await admin.schema("erp_core").from("correo_oauth_estados").update({ used_at: new Date().toISOString() }).eq("id", row.id);
  if (!code || url.searchParams.get("error")) return page("Conexión cancelada", "Google no autorizó la conexión.", row.redirect_frontend);
  try {
    const { clientId, clientSecret, redirectUri } = googleConfig();
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }),
    });
    const tokens = await tokenRes.json();
    if (!tokenRes.ok) throw new Error(tokens.error_description || tokens.error || "Google rechazó OAuth.");
    if (!tokens.refresh_token) throw new Error("Google no devolvió refresh_token. Revocá la app y volvé a conectarla.");
    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${tokens.access_token}` }});
    const info = await infoRes.json();
    if (!infoRes.ok || !info.email) throw new Error("No se pudo obtener el correo.");
    const payload = {
      empresa_id: row.empresa_id, proveedor: "google", correo: info.email,
      nombre_remitente: info.name || null, estado: "conectado",
      access_token_cifrado: await encrypt(tokens.access_token),
      refresh_token_cifrado: await encrypt(tokens.refresh_token),
      token_expires_at: new Date(Date.now() + Number(tokens.expires_in || 3600) * 1000).toISOString(),
      scopes: String(tokens.scope || "").split(" ").filter(Boolean),
      proveedor_usuario_id: info.sub || null, conectado_por: row.user_id,
      conectado_at: new Date().toISOString(), desconectado_at: null, ultimo_error: null,
      metadata: { picture: info.picture || null },
    };
    const { data: existing } = await admin.schema("erp_core").from("cuentas_correo")
      .select("id").eq("empresa_id", row.empresa_id).eq("proveedor","google").eq("correo",info.email).maybeSingle();
    if (existing?.id) {
      const { error } = await admin.schema("erp_core").from("cuentas_correo").update(payload).eq("id", existing.id);
      if (error) throw error;
    } else {
      const { count } = await admin.schema("erp_core").from("cuentas_correo").select("id",{count:"exact",head:true}).eq("empresa_id",row.empresa_id).eq("estado","conectado");
      const { error } = await admin.schema("erp_core").from("cuentas_correo").insert({...payload, es_predeterminada: Number(count || 0) === 0});
      if (error) throw error;
    }
    return page("Google conectado", `${info.email} ya puede enviar correos desde el ERP.`, row.redirect_frontend);
  } catch (e) {
    return page("No se pudo conectar", e instanceof Error ? e.message : String(e), row.redirect_frontend);
  }
});
