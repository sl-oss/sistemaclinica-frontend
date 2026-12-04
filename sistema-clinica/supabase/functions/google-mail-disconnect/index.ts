import { corsHeaders, json, requireUser, requireMembership, decrypt } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { empresaId, cuentaId } = await req.json();
    const { admin, user } = await requireUser(req);
    await requireMembership(admin, user.id, empresaId);
    const { data: account, error } = await admin.schema("erp_core").from("cuentas_correo").select("*").eq("id",cuentaId).eq("empresa_id",empresaId).single();
    if (error) throw error;
    const token = await decrypt(account.refresh_token_cifrado || account.access_token_cifrado);
    if (token) await fetch("https://oauth2.googleapis.com/revoke", { method:"POST", headers:{ "Content-Type":"application/x-www-form-urlencoded" }, body:new URLSearchParams({token}) });
    const { error: updateError } = await admin.schema("erp_core").from("cuentas_correo").update({
      estado:"desconectado", es_predeterminada:false, access_token_cifrado:null, refresh_token_cifrado:null,
      token_expires_at:null, desconectado_at:new Date().toISOString()
    }).eq("id",cuentaId).eq("empresa_id",empresaId);
    if (updateError) throw updateError;
    return json({ok:true});
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    return json({error:m}, m === "UNAUTHORIZED" ? 401 : m === "FORBIDDEN" ? 403 : 500);
  }
});
