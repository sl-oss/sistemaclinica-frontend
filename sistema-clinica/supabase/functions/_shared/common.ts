import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

export function adminClient() {
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY");
  if (!url || !key) throw new Error("Faltan secretos de Supabase.");
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function requireUser(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("UNAUTHORIZED");
  const admin = adminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new Error("UNAUTHORIZED");
  return { admin, user: data.user };
}

export async function requireMembership(admin: ReturnType<typeof adminClient>, userId: string, empresaId: string) {
  const { data } = await admin.from("empresa_usuarios")
    .select("empresa_id").eq("empresa_id", empresaId).eq("user_id", userId).eq("activo", true).maybeSingle();
  if (!data) throw new Error("FORBIDDEN");
}

function b64ToBytes(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
function bytesToB64(value: Uint8Array) {
  let s = ""; value.forEach(b => s += String.fromCharCode(b)); return btoa(s);
}
async function key() {
  const raw = Deno.env.get("MAIL_TOKEN_ENCRYPTION_KEY");
  if (!raw) throw new Error("Falta MAIL_TOKEN_ENCRYPTION_KEY.");
  const bytes = b64ToBytes(raw);
  if (bytes.length !== 32) throw new Error("MAIL_TOKEN_ENCRYPTION_KEY debe ser Base64 de 32 bytes.");
  return crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, ["encrypt","decrypt"]);
}
export async function encrypt(value?: string | null) {
  if (!value) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const result = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), new TextEncoder().encode(value));
  return `${bytesToB64(iv)}.${bytesToB64(new Uint8Array(result))}`;
}
export async function decrypt(value?: string | null) {
  if (!value) return null;
  const [iv, data] = value.split(".");
  const result = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(iv) }, await key(), b64ToBytes(data));
  return new TextDecoder().decode(result);
}

export function googleConfig() {
  const clientId = Deno.env.get("GOOGLE_MAIL_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_MAIL_CLIENT_SECRET");
  const redirectUri = Deno.env.get("GOOGLE_MAIL_REDIRECT_URI");
  if (!clientId || !clientSecret || !redirectUri) throw new Error("Faltan secretos OAuth de Google.");
  return { clientId, clientSecret, redirectUri };
}
