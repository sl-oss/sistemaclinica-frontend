import { supabase } from "../../../supabaseClient";

const core = () => supabase.schema("erp_core");
const EMAIL_SIGNATURE_BUCKET = "firmas-correo";

function requireValue(value, message) {
  if (!value) throw new Error(message);
  return value;
}

function safeFileName(name = "archivo") {
  return String(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "archivo";
}

async function currentUserId() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return requireValue(data?.user?.id, "No hay una sesión activa.");
}

export async function listEmailAccounts(empresaId) {
  const { data, error } = await core()
    .from("cuentas_correo")
    .select(
      "id,empresa_id,proveedor,correo,nombre_remitente,estado,es_predeterminada,conectado_at,ultimo_uso_at,ultimo_error,metadata"
    )
    .eq("empresa_id", empresaId)
    .order("es_predeterminada", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function listSentEmails(empresaId) {
  const { data, error } = await core()
    .from("correos_enviados")
    .select(
      "id,destinatarios,asunto,modulo,estado,error,enviado_at,created_at"
    )
    .eq("empresa_id", empresaId)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) throw error;
  return data || [];
}

export async function beginGoogleMailOAuth(empresaId) {
  const redirectFrontend =
    `${window.location.origin}${window.location.pathname}` +
    "?correo=google-conectado";

  const { data, error } = await supabase.functions.invoke(
    "google-mail-oauth-start",
    {
      body: { empresaId, redirectFrontend },
    }
  );

  if (error) throw error;
  if (!data?.authorizationUrl) {
    throw new Error("No se recibió la URL de Google.");
  }

  window.location.assign(data.authorizationUrl);
}

export async function disconnectEmailAccount(
  empresaId,
  cuentaId
) {
  const { data, error } = await supabase.functions.invoke(
    "google-mail-disconnect",
    {
      body: { empresaId, cuentaId },
    }
  );

  if (error) throw error;
  return data;
}

export async function sendEmail(payload) {
  const { data, error } = await supabase.functions.invoke(
    "send-email",
    {
      body: {
        ...payload,
        to: Array.isArray(payload.to)
          ? payload.to
          : [payload.to],
      },
    }
  );

  if (error) throw error;
  return data;
}

export async function getEmailSignature(empresaId) {
  const userId = await currentUserId();

  const { data, error } = await core()
    .from("firmas_correo")
    .select("*")
    .eq("empresa_id", empresaId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getEmailSignatureAttachmentUrl(path) {
  if (!path) return "";

  const { data, error } = await supabase.storage
    .from(EMAIL_SIGNATURE_BUCKET)
    .createSignedUrl(path, 3600);

  if (error) throw error;
  return data?.signedUrl || "";
}

export async function saveEmailSignature(
  empresaId,
  values,
  files = []
) {
  const userId = await currentUserId();

  // Leer primero la firma existente evita que una actualización parcial
  // (por ejemplo, subir solamente una imagen) borre el HTML o metadata.
  const { data: existing, error: existingError } = await core()
    .from("firmas_correo")
    .select("*")
    .eq("empresa_id", empresaId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existingError) throw existingError;

  const storedAttachments = [
    ...(Array.isArray(values.adjuntos)
      ? values.adjuntos
      : existing?.adjuntos || []),
  ];

  for (const file of files) {
    const path =
      `${empresaId}/${userId}/${Date.now()}-` +
      safeFileName(file.name);

    const { error: uploadError } = await supabase.storage
      .from(EMAIL_SIGNATURE_BUCKET)
      .upload(path, file, {
        upsert: false,
        contentType: file.type || undefined,
        cacheControl: "3600",
      });

    if (uploadError) throw uploadError;

    storedAttachments.push({
      path,
      name: file.name,
      type: file.type || "application/octet-stream",
      size: file.size || 0,
    });
  }

  const payload = {
    ...(existing?.id ? { id: existing.id } : {}),
    empresa_id: empresaId,
    user_id: userId,
    contenido_html:
      values.contenido_html !== undefined
        ? values.contenido_html
        : existing?.contenido_html || "",
    adjuntos: storedAttachments,
    activo:
      values.activo !== undefined
        ? values.activo !== false
        : existing?.activo !== false,
    metadata: {
      ...(existing?.metadata || {}),
      ...(values.metadata || {}),
    },
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await core()
    .from("firmas_correo")
    .upsert(payload, {
      onConflict: "empresa_id,user_id",
    })
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function listEmailTemplates(empresaId) {
  const { data, error } = await core()
    .from("plantillas_correo")
    .select("*")
    .eq("empresa_id", empresaId)
    .order("nombre");

  if (error) throw error;
  return data || [];
}

export async function seedEmailTemplates(
  empresaId,
  definitions
) {
  const payload = definitions.map((definition) => ({
    empresa_id: empresaId,
    codigo: definition.codigo,
    nombre: definition.nombre,
    modulo: definition.modulo,
    asunto: definition.asunto,
    cuerpo_texto: definition.cuerpo,
    activo: true,
    adjuntar_documento: true,
    incluir_firma_correo: true,
    metadata: {
      variables: definition.variables,
      descripcion: definition.descripcion,
    },
  }));

  const { error } = await core()
    .from("plantillas_correo")
    .upsert(payload, {
      onConflict: "empresa_id,codigo",
      ignoreDuplicates: true,
    });

  if (error) throw error;
}

export async function saveEmailTemplate(
  empresaId,
  values
) {
  const payload = {
    empresa_id: empresaId,
    codigo: values.codigo,
    nombre: values.nombre,
    modulo: values.modulo,
    asunto: values.asunto || "",
    cuerpo_texto: values.cuerpo_texto || "",
    cuerpo_html: values.cuerpo_html || null,
    activo: values.activo !== false,
    adjuntar_documento:
      values.adjuntar_documento !== false,
    incluir_firma_correo:
      values.incluir_firma_correo !== false,
    metadata: values.metadata || {},
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await core()
    .from("plantillas_correo")
    .upsert(payload, {
      onConflict: "empresa_id,codigo",
    })
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function getEmailTemplate(
  empresaId,
  codigo
) {
  const { data, error } = await core()
    .from("plantillas_correo")
    .select("*")
    .eq("empresa_id", empresaId)
    .eq("codigo", codigo)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export function renderEmailTemplate(
  template,
  variables = {}
) {
  const replace = (source = "") =>
    Object.entries(variables).reduce(
      (result, [key, value]) =>
        result.replaceAll(
          `{{${key}}}`,
          value == null ? "" : String(value)
        ),
      source
    );

  return {
    subject: replace(template?.asunto || ""),
    text: replace(template?.cuerpo_texto || ""),
    html: template?.cuerpo_html
      ? replace(template.cuerpo_html)
      : replace(template?.cuerpo_texto || "").replace(
          /\n/g,
          "<br />"
        ),
  };
}
