import {
  adminClient,
  corsHeaders,
  json,
  requireUser,
  requireMembership,
  decrypt,
  encrypt,
  googleConfig,
} from "../_shared/common.ts";


function readableError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;

  if (error && typeof error === "object") {
    const value = error as Record<string, unknown>;
    const parts = [
      value.message,
      value.details,
      value.hint,
      value.code ? `Código: ${String(value.code)}` : null,
    ]
      .filter(Boolean)
      .map(String);

    if (parts.length) return parts.join(" | ");

    try {
      return JSON.stringify(error);
    } catch {
      return "Error interno no serializable.";
    }
  }

  return String(error ?? "Error interno desconocido.");
}

function list(v: unknown) {
  return Array.isArray(v)
    ? v.map(String).map((x) => x.trim()).filter(Boolean)
    : [];
}

function utf8b64url(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function encodeMimeHeader(value: unknown) {
  const text = String(value ?? "");
  if (!text) return "";

  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  return `=?UTF-8?B?${btoa(binary)}?=`;
}

function sanitizeHeaderValue(value: unknown) {
  return String(value ?? "").replace(/[\r\n]+/g, " ").trim();
}

function sanitizeFilename(value: unknown) {
  return sanitizeHeaderValue(value).replace(/["\\]/g, "_") || "adjunto";
}

function foldBase64(value: unknown) {
  return String(value ?? "")
    .replace(/^data:.*?;base64,/, "")
    .replace(/\s+/g, "")
    .match(/.{1,76}/g)
    ?.join("\r\n") || "";
}

function mime(input: any) {
  const mixedBoundary = `erp_${crypto.randomUUID()}`;
  const alternativeBoundary = `erp_alt_${crypto.randomUUID()}`;

  const fromEmail = sanitizeHeaderValue(input.from);
  const fromName = sanitizeHeaderValue(input.fromName);
  const to = list(input.to);
  const cc = list(input.cc);
  const bcc = list(input.bcc);
  const subject = sanitizeHeaderValue(input.subject);

  // IMPORTANTE: no insertar strings vacíos entre los encabezados.
  // Una línea vacía finaliza la sección de headers MIME.
  const headers = [
    `From: ${fromName ? `${encodeMimeHeader(fromName)} ` : ""}<${fromEmail}>`,
    `To: ${to.join(", ")}`,
  ];

  if (cc.length) headers.push(`Cc: ${cc.join(", ")}`);
  if (bcc.length) headers.push(`Bcc: ${bcc.join(", ")}`);

  headers.push(
    `Subject: ${encodeMimeHeader(subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${mixedBoundary}"`
  );

  const lines = [
    ...headers,
    "",
    `--${mixedBoundary}`,
    `Content-Type: multipart/alternative; boundary="${alternativeBoundary}"`,
    "",
    `--${alternativeBoundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    foldBase64(btoaUtf8(String(input.text || ""))),
    `--${alternativeBoundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    foldBase64(btoaUtf8(String(input.html || `<pre>${escapeHtml(input.text || "")}</pre>`))),
    `--${alternativeBoundary}--`,
  ];

  for (const attachment of input.attachments || []) {
    const filename = sanitizeFilename(attachment.filename);
    const contentType = sanitizeHeaderValue(
      attachment.contentType || "application/octet-stream"
    );

    lines.push(
      `--${mixedBoundary}`,
      `Content-Type: ${contentType}; name="${filename}"`,
      "Content-Transfer-Encoding: base64",
      `Content-Disposition: attachment; filename="${filename}"`,
      "",
      foldBase64(attachment.contentBase64)
    );
  }

  lines.push(`--${mixedBoundary}--`, "");
  return utf8b64url(lines.join("\r\n"));
}

function btoaUtf8(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function getConnectedAccount(admin: any, empresaId: string, cuentaId?: string) {
  let q = admin
    .schema("erp_core")
    .from("cuentas_correo")
    .select("*")
    .eq("empresa_id", empresaId)
    .eq("estado", "conectado");

  q = cuentaId
    ? q.eq("id", cuentaId)
    : q.eq("es_predeterminada", true);

  const { data: account, error } = await q.maybeSingle();
  if (error || !account) {
    throw new Error("No hay cuenta de correo conectada y predeterminada.");
  }
  return account;
}

async function sendThroughGoogle({
  admin,
  account,
  to,
  cc = [],
  bcc = [],
  subject,
  text = "",
  html = "",
  attachments = [],
  onGmailPhase = (_phase: string) => {},
}: any) {
  if (account.proveedor !== "google") {
    throw new Error("Este adaptador todavía solo soporta Google.");
  }

  const refreshToken = await decrypt(account.refresh_token_cifrado);
  if (!refreshToken) throw new Error("La cuenta no tiene refresh token.");

  const { clientId, clientSecret } = googleConfig();
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });

  const token = await tokenRes.json();
  if (!tokenRes.ok) {
    throw new Error(
      token.error_description || token.error || "No se pudo renovar Google."
    );
  }

  onGmailPhase("incierto");
  const gmailRes = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        raw: mime({
          from: account.correo,
          fromName: account.nombre_remitente,
          to,
          cc,
          bcc,
          subject,
          text,
          html,
          attachments,
        }),
      }),
    }
  );

  const result = await gmailRes.json();
  if (!gmailRes.ok) {
    if ([400,401,403,404,413,429].includes(gmailRes.status)) onGmailPhase("error");
    throw new Error(result?.error?.message || "Gmail no pudo enviar.");
  }

  await admin
    .schema("erp_core")
    .from("cuentas_correo")
    .update({
      access_token_cifrado: await encrypt(token.access_token),
      token_expires_at: new Date(
        Date.now() + Number(token.expires_in || 3600) * 1000
      ).toISOString(),
      ultimo_uso_at: new Date().toISOString(),
      ultimo_error: null,
    })
    .eq("id", account.id);

  return result;
}


function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function textToHtml(value: string) {
  return escapeHtml(value).replace(/\n/g, "<br />");
}

function renderSignatureEmailContent(
  source: string,
  variables: Record<string, string>
) {
  return Object.entries(variables).reduce(
    (result, [key, value]) =>
      result.replaceAll(`{{${key}}}`, value),
    String(source || "")
  );
}

async function handleSignatureRequest(req: Request, body: any) {
  const { admin, user } = await requireUser(req);
  const empresaId = String(body.empresaId || "");
  const documentId = String(body.documentId || "");
  const participant = body.participant || {};
  const publicBaseUrl = String(
    body.publicBaseUrl || "http://localhost:5173/firma"
  );

  if (!empresaId || !documentId || !participant.nombre || !participant.correo) {
    return json({ error: "Faltan datos para solicitar la firma." }, 400);
  }

  await requireMembership(admin, user.id, empresaId);

  const { data: document, error: documentError } = await admin
    .schema("erp_core")
    .from("documentos_firma")
    .select("*")
    .eq("empresa_id", empresaId)
    .eq("id", documentId)
    .single();

  if (documentError || !document) {
    return json({ error: "No se encontró el documento para firma." }, 404);
  }

  const bodyFields = Array.isArray(body.fields)
    ? body.fields
    : [];

  if (!bodyFields.length) {
    return json(
      {
        error:
          "No se recibieron campos del diseñador. Guardá el diseño y volvé a solicitar la firma.",
      },
      400
    );
  }

  const token = randomToken();
  const tokenHash = await sha256(token);
  const expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data: signer, error: signerError } = await admin
    .schema("erp_core")
    .from("documentos_firma_participantes")
    .insert({
      empresa_id: empresaId,
      documento_firma_id: documentId,
      nombre: String(participant.nombre).trim(),
      correo: String(participant.correo).trim().toLowerCase(),
      rol: "firmante",
      estado: "enviado",
      token_hash: tokenHash,
      metadata: {
        expires_at: expiresAt,
        layout_fields_count: bodyFields.length,
        contacto_id: participant.id || null,
        plantilla_correo:
          body.emailConfig?.templateCode ||
          "solicitud_firma_documento",
      },
    })
    .select("*")
    .single();

  if (signerError) throw signerError;

  const snapshotRows = bodyFields.map(
    (field: any, index: number) => ({
      empresa_id: empresaId,
      documento_firma_id: documentId,
      participante_id: signer.id,
      campo_original_id:
        field.id && /^[0-9a-f-]{36}$/i.test(String(field.id))
          ? field.id
          : null,
      tipo_campo: String(field.tipo_campo || "texto"),
      pagina: Number(field.pagina || 1),
      posicion_x: Number(field.posicion_x || 0),
      posicion_y: Number(field.posicion_y || 0),
      ancho: Number(field.ancho || 20),
      alto: Number(field.alto || 5),
      etiqueta: field.etiqueta || null,
      valor_predeterminado:
        field.valor_predeterminado || null,
      obligatorio: field.obligatorio !== false,
      orden: Number(field.orden ?? index),
      configuracion:
        field.configuracion &&
        typeof field.configuracion === "object"
          ? field.configuracion
          : {},
    })
  );

  const { error: snapshotError } = await admin
    .schema("erp_core")
    .from("documentos_firma_solicitud_campos")
    .insert(snapshotRows);

  if (snapshotError) throw snapshotError;

  const signUrl = `${publicBaseUrl}${
    publicBaseUrl.includes("?") ? "&" : "?"
  }token=${encodeURIComponent(token)}`;

  const account = await getConnectedAccount(admin, empresaId, body.cuentaId);

  let logId: string | null = null;
  const emailConfig = body.emailConfig || {};

  const variables = {
    destinatario_nombre: String(participant.nombre || ""),
    documento_titulo: String(document.titulo || "Documento"),
    enlace_firma: signUrl,
    empresa_nombre: "",
  };

  const defaultSubject =
    "Solicitud de firma: {{documento_titulo}}";
  const defaultText = [
    "Hola {{destinatario_nombre}},",
    "",
    "Tenés un documento pendiente de firma: {{documento_titulo}}.",
    "",
    "Abrí el enlace para revisarlo y firmarlo:",
    "{{enlace_firma}}",
    "",
    "El enlace es personal y vence en 7 días.",
  ].join("\n");

  const subject = renderSignatureEmailContent(
    String(emailConfig.subject || defaultSubject),
    variables
  );

  let text = renderSignatureEmailContent(
    String(emailConfig.text || defaultText),
    variables
  );

  if (!text.includes(signUrl)) {
    text += `\n\nAbrí el documento para firmarlo:\n${signUrl}`;
  }

  const signatureHtml = String(
    emailConfig.signatureHtml || ""
  ).trim();

  const customHtml = String(emailConfig.html || "").trim();

  let html = customHtml
    ? renderSignatureEmailContent(customHtml, {
        ...variables,
        destinatario_nombre: escapeHtml(
          variables.destinatario_nombre
        ),
        documento_titulo: escapeHtml(
          variables.documento_titulo
        ),
        enlace_firma: signUrl,
      })
    : `
      <div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;color:#0f172a">
        ${textToHtml(text).replace(
          signUrl,
          `<a href="${signUrl}" style="display:inline-block;margin:12px 0;background:#7c3aed;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">Firmar documento</a>`
        )}
      </div>
    `;

  if (!html.includes(signUrl)) {
    html += `
      <p style="margin:24px 0">
        <a href="${signUrl}" style="display:inline-block;background:#7c3aed;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">
          Firmar documento
        </a>
      </p>
    `;
  }

  if (signatureHtml) {
    html += `
      <div style="margin-top:28px;padding-top:18px;border-top:1px solid #e2e8f0">
        ${signatureHtml}
      </div>
    `;
  }


  try {
    const { data: log, error: logError } = await admin
      .schema("erp_core")
      .from("correos_enviados")
      .insert({
        empresa_id: empresaId,
        cuenta_correo_id: account.id,
        modulo: "firma_electronica",
        documento_tipo: "solicitud_firma",
        documento_id: documentId,
        destinatarios: [participant.correo],
        cc: [],
        bcc: [],
        asunto: subject,
        cuerpo_resumen: text.slice(0, 500),
        estado: "enviando",
        enviado_por: user.id,
      })
      .select("id")
      .single();

    if (logError) throw logError;
    logId = log.id;

    const result = await sendThroughGoogle({
      admin,
      account,
      to: [participant.correo],
      subject,
      text,
      html,
    });

    await admin
      .schema("erp_core")
      .from("correos_enviados")
      .update({
        estado: "enviado",
        proveedor_message_id: result.id || null,
        enviado_at: new Date().toISOString(),
      })
      .eq("id", logId);

    await admin
      .schema("erp_core")
      .from("documentos_firma")
      .update({
        estado: "pendiente_firma",
        enviado_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", documentId);

    await admin
      .schema("erp_core")
      .from("documentos_firma_eventos")
      .insert({
        empresa_id: empresaId,
        documento_firma_id: documentId,
        participante_id: signer.id,
        tipo_evento: "solicitud_firma_enviada",
        user_id: user.id,
        detalles: {
          correo: participant.correo,
          expires_at: expiresAt,
          cuenta_correo_id: account.id,
          contacto_id: participant.id || null,
          plantilla_correo:
            body.emailConfig?.templateCode ||
            "solicitud_firma_documento",
        },
      });

    return json({
      ok: true,
      participantId: signer.id,
      message: `Solicitud enviada a ${participant.correo}.`,
    });
  } catch (error) {
    const errorMessage = readableError(error);

    if (logId) {
      await admin
        .schema("erp_core")
        .from("correos_enviados")
        .update({ estado: "error", error: errorMessage })
        .eq("id", logId);
    }

    await admin
      .schema("erp_core")
      .from("documentos_firma_participantes")
      .update({
        estado: "cancelado",
        token_hash: null,
        metadata: {
          expires_at: expiresAt,
          error_envio: errorMessage,
        },
      })
      .eq("id", signer.id);

    throw error;
  }
}

async function findPublicParticipant(admin: any, token: string) {
  if (!token) throw new Error("El enlace no es válido.");

  const tokenHash = await sha256(token);
  const { data: participant, error } = await admin
    .schema("erp_core")
    .from("documentos_firma_participantes")
    .select("*, documentos_firma(*)")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error || !participant) {
    throw new Error("El enlace de firma no existe o ya no es válido.");
  }

  const expiresAt = participant.metadata?.expires_at;
  if (expiresAt && new Date(expiresAt).getTime() < Date.now()) {
    throw new Error("El enlace de firma ya venció.");
  }

  return participant;
}

async function handleSignatureRead(body: any) {
  const admin = adminClient();
  const participant = await findPublicParticipant(
    admin,
    String(body.token || "")
  );
  const document = participant.documentos_firma;

  if (participant.estado !== "firmado") {
    await admin
      .schema("erp_core")
      .from("documentos_firma_participantes")
      .update({
        estado: "visto",
        updated_at: new Date().toISOString(),
      })
      .eq("id", participant.id);
  }

  const { data: signedUrlData, error: signedUrlError } = await admin.storage
    .from("documentos-firma")
    .createSignedUrl(
      document.estado === "firmado" && document.archivo_firmado_path
        ? document.archivo_firmado_path
        : document.archivo_original_path,
      1800
    );

  if (signedUrlError) throw signedUrlError;

  const { data: requestFields, error: fieldsError } = await admin
    .schema("erp_core")
    .from("documentos_firma_solicitud_campos")
    .select("*")
    .eq("participante_id", participant.id)
    .order("orden", { ascending: true });

  if (fieldsError) throw fieldsError;

  const fields = (requestFields || []).map((field: any) => ({
    // El firmante responde siempre sobre el snapshot de esta solicitud.
    // Así la solicitud sigue siendo válida aunque luego cambie la plantilla.
    id: field.id,
    solicitud_campo_id: field.id,
    campo_original_id: field.campo_original_id,
    tipo_campo: field.tipo_campo,
    pagina: field.pagina,
    posicion_x: field.posicion_x,
    posicion_y: field.posicion_y,
    ancho: field.ancho,
    alto: field.alto,
    etiqueta: field.etiqueta,
    valor_predeterminado: field.valor_predeterminado,
    obligatorio: field.obligatorio,
    orden: field.orden,
    configuracion: field.configuracion || {},
  }));

  const { data: responseRows, error: responsesError } = await admin
    .schema("erp_core")
    .from("documentos_firma_respuestas")
    .select("*")
    .eq("documento_firma_id", document.id)
    .eq("participante_id", participant.id);

  if (responsesError) throw responsesError;

  const responses: Record<string, unknown> = {};
  for (const row of responseRows || []) {
    const responseFieldId = row.solicitud_campo_id || row.campo_id;
    if (responseFieldId) responses[String(responseFieldId)] = row.valor;
  }

  const hasStoredResponses = Object.keys(responses).length > 0;

  return json({
    // Se expone la empresa en la respuesta pública para que el frontend pueda
    // cargar la firma configurada del usuario autenticado en esa empresa.
    empresa_id: participant.empresa_id || document.empresa_id || null,
    participant: {
      id: participant.id,
      empresa_id: participant.empresa_id || document.empresa_id || null,
      user_id: participant.user_id || null,
      nombre: participant.nombre,
      correo: participant.correo,
      estado: participant.estado,
    },
    document: {
      id: document.id,
      empresa_id: document.empresa_id || participant.empresa_id || null,
      titulo: document.titulo,
      archivo_nombre: document.archivo_nombre,
      estado: document.estado,
      modulo_origen: document.modulo_origen || null,
      documento_origen_id: document.documento_origen_id || null,
      metadata:
        document.metadata && typeof document.metadata === "object"
          ? document.metadata
          : {},
    },
    fields,
    responses,
    readonly:
      (participant.estado === "firmado" ||
        document.estado === "firmado") &&
      hasStoredResponses,
    pdfUrl: signedUrlData?.signedUrl || null,
  });
}


function decodeBase64Pdf(value: string) {
  const normalized = String(value || "")
    .replace(/^data:application\/pdf;base64,/i, "")
    .replace(/\s+/g, "");

  if (!normalized) return null;

  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

function safePdfName(value: string) {
  return String(value || "documento-firmado.pdf")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "documento-firmado.pdf";
}

async function handleSignatureSign(req: Request, body: any) {
  const admin = adminClient();
  const participant = await findPublicParticipant(
    admin,
    String(body.token || "")
  );
  const signerName = String(body.signerName || "").trim();

  if (!signerName) {
    return json({ error: "Escribí tu nombre completo." }, 400);
  }

  const document = participant.documentos_firma;
  const responses =
    body.responses && typeof body.responses === "object"
      ? body.responses
      : {};

  const existingResponseCount = Object.keys(responses).length;

  if (
    (participant.estado === "firmado" ||
      document.estado === "firmado") &&
    existingResponseCount === 0
  ) {
    return json(
      {
        error:
          "Este documento figura como firmado, pero no tiene respuestas guardadas. Abrilo nuevamente para completar los campos.",
      },
      409
    );
  }

  // Las respuestas pertenecen al snapshot de la solicitud, no a la plantilla.
  // Esto evita que una solicitud deje de firmar si el campo original fue
  // modificado o eliminado después de enviar el correo.
  const { data: requestFields, error: requestFieldsError } = await admin
    .schema("erp_core")
    .from("documentos_firma_solicitud_campos")
    .select("id,campo_original_id")
    .eq("participante_id", participant.id)
    .eq("documento_firma_id", document.id);

  if (requestFieldsError) throw requestFieldsError;

  const snapshotByAnyId = new Map<string, { id: string; campo_original_id: string | null }>();
  for (const field of requestFields || []) {
    const snapshot = {
      id: String(field.id),
      campo_original_id: field.campo_original_id
        ? String(field.campo_original_id)
        : null,
    };
    snapshotByAnyId.set(snapshot.id, snapshot);
    if (snapshot.campo_original_id) {
      snapshotByAnyId.set(snapshot.campo_original_id, snapshot);
    }
  }

  const unresolvedFieldIds: string[] = [];
  const responseRows = Object.entries(responses).flatMap(
    ([receivedFieldId, value]) => {
      const snapshot = snapshotByAnyId.get(String(receivedFieldId));
      if (!snapshot) {
        unresolvedFieldIds.push(String(receivedFieldId));
        return [];
      }

      return [{
        empresa_id: participant.empresa_id,
        documento_firma_id: document.id,
        participante_id: participant.id,
        solicitud_campo_id: snapshot.id,
        // La identidad estable de la respuesta es el snapshot.
        // campo_id queda null para no depender de una plantilla que pudo cambiar.
        campo_id: null,
        valor: value,
      }];
    }
  );

  if (unresolvedFieldIds.length) {
    return json(
      {
        error:
          "La solicitud contiene campos que no pertenecen al documento actual. " +
          `Campos afectados: ${unresolvedFieldIds.join(", ")}.`,
      },
      409
    );
  }

  if (responseRows.length) {
    const { error: responsesError } = await admin
      .schema("erp_core")
      .from("documentos_firma_respuestas")
      .upsert(responseRows, {
        onConflict:
          "documento_firma_id,solicitud_campo_id,participante_id",
      });

    if (responsesError) throw responsesError;
  }

  // Primero resolvemos y subimos el PDF firmado. Antes se intentaba usar
  // signedPdfPath antes de declararlo, lo que provocaba un 500 en la Edge Function.
  let signedPdfPath = document.archivo_firmado_path || null;
  const signedPdfBytes = decodeBase64Pdf(
    String(body.signedPdfBase64 || "")
  );

  if (signedPdfBytes?.length) {
    const signedFilename = safePdfName(
      String(body.signedFilename || "documento-firmado.pdf")
    );
    signedPdfPath =
      `${participant.empresa_id}/${document.id}/firmado-${Date.now()}-${signedFilename}`;

    const { error: signedUploadError } = await admin.storage
      .from("documentos-firma")
      .upload(signedPdfPath, signedPdfBytes, {
        upsert: true,
        contentType: "application/pdf",
        cacheControl: "3600",
      });

    if (signedUploadError) throw signedUploadError;
  }

  if (!signedPdfPath) {
    return json(
      { error: "No se recibió ni se encontró el PDF firmado." },
      400
    );
  }

  const signedAt = new Date().toISOString();

  // El archivo final pertenece al DOCUMENTO, no al participante.
  // En varios esquemas existentes `documentos_firma_participantes` no tiene
  // `archivo_firmado_path` ni `updated_at`; intentar escribir esas columnas
  // provoca el 500 al terminar una firma pública.
  // Actualizamos primero con las columnas completas. Si el proyecto tiene una
  // versión anterior del schema (sin metadata, firmado_at o updated_at),
  // reintentamos con las columnas esenciales para no abortar la firma con 500.
  let { error: participantUpdateError } = await admin
    .schema("erp_core")
    .from("documentos_firma_participantes")
    .update({
      nombre: signerName,
      estado: "firmado",
      firmado_at: signedAt,
      metadata: {
        ...(participant.metadata || {}),
        signed_name: signerName,
        signed_user_agent: req.headers.get("user-agent"),
        signed_pdf_path: signedPdfPath,
      },
    })
    .eq("id", participant.id);

  if (participantUpdateError) {
    console.warn(
      "Reintentando participante con schema compatible:",
      readableError(participantUpdateError)
    );

    const retry = await admin
      .schema("erp_core")
      .from("documentos_firma_participantes")
      .update({ nombre: signerName, estado: "firmado" })
      .eq("id", participant.id);

    participantUpdateError = retry.error;
  }

  if (participantUpdateError) throw participantUpdateError;

  let { error: documentUpdateError } = await admin
    .schema("erp_core")
    .from("documentos_firma")
    .update({
      estado: "firmado",
      archivo_firmado_path: signedPdfPath,
      firmado_at: signedAt,
      updated_at: signedAt,
    })
    .eq("id", document.id);

  if (documentUpdateError) {
    console.warn(
      "Reintentando documento sin columnas de fecha:",
      readableError(documentUpdateError)
    );

    const retry = await admin
      .schema("erp_core")
      .from("documentos_firma")
      .update({
        estado: "firmado",
        archivo_firmado_path: signedPdfPath,
      })
      .eq("id", document.id);

    documentUpdateError = retry.error;
  }

  if (documentUpdateError) throw documentUpdateError;

  // El registro de auditoría es importante, pero no debe convertir una firma
  // ya guardada correctamente en un error 500 por diferencias menores de schema.
  const { error: eventError } = await admin
    .schema("erp_core")
    .from("documentos_firma_eventos")
    .insert({
      empresa_id: participant.empresa_id,
      documento_firma_id: document.id,
      participante_id: participant.id,
      tipo_evento: "documento_firmado_externamente",
      user_agent: req.headers.get("user-agent"),
      detalles: {
        nombre_firmado: signerName,
        correo: participant.correo,
        campos_completados: responseRows.length,
      },
    });

  if (eventError) {
    console.error("No se pudo registrar el evento de firma:", eventError);
  }

  // Sincroniza la firma pública con la autorización de la orden de compra.
  // Se hace aquí porque el enlace de correo puede abrirse sin una sesión ERP y,
  // por tanto, el frontend no es una fuente confiable para cambiar el estado.
  let purchaseAuthorizationSynced = false;
  let purchaseAuthorizationSyncError: string | null = null;

  const documentMetadata =
    document.metadata && typeof document.metadata === "object"
      ? document.metadata
      : {};
  const isPurchaseAuthorization =
    String(document.modulo_origen || "").toLowerCase() === "compras" ||
    String(documentMetadata.tipo || "").toLowerCase() ===
      "autorizacion_pedido_compra";
  const purchaseOrderId = String(
    document.documento_origen_id ||
      documentMetadata.pedido_compra_id ||
      ""
  );

  if (isPurchaseAuthorization && purchaseOrderId) {
    try {
      const authorizerUserId =
        participant.user_id || documentMetadata.autorizador_user_id || null;

      // No exigimos firma_documento_id en el WHERE porque solicitudes antiguas
      // pudieron quedar sin esa relación aunque sí pertenezcan al mismo pedido.
      const { data: authorization, error: authorizationError } = await admin
        .schema("erp_core")
        .from("pedido_compra_autorizaciones")
        .update({
          estado: "autorizado",
          autorizado_por: authorizerUserId,
          autorizado_at: signedAt,
          firma_documento_id: document.id,
        })
        .eq("empresa_id", participant.empresa_id)
        .eq("pedido_compra_id", purchaseOrderId)
        .select("id,autorizado_por,autorizado_at,firma_documento_id")
        .maybeSingle();

      if (authorizationError) throw authorizationError;
      if (!authorization) {
        throw new Error(
          "No se encontró la solicitud de autorización del pedido firmado."
        );
      }

      const { data: updatedOrder, error: orderError } = await admin
        .schema("erp_core")
        .from("pedidos_compra")
        .update({
          estado: "autorizado",
          autorizado_por: authorization.autorizado_por || authorizerUserId,
          autorizado_at: authorization.autorizado_at || signedAt,
          autorizacion_firma_documento_id:
            authorization.firma_documento_id || document.id,
        })
        .eq("empresa_id", participant.empresa_id)
        .eq("id", purchaseOrderId)
        .select("id,estado")
        .maybeSingle();

      if (orderError) throw orderError;
      if (!updatedOrder) {
        throw new Error("No se encontró la orden de compra vinculada.");
      }

      purchaseAuthorizationSynced = updatedOrder.estado === "autorizado";
    } catch (syncError) {
      purchaseAuthorizationSyncError = readableError(syncError);
      console.error(
        "La firma se guardó, pero no se sincronizó la autorización de Compras:",
        purchaseAuthorizationSyncError
      );
    }
  }

  return json({
    ok: true,
    signedPdfPath,
    purchaseAuthorizationSynced,
    purchaseAuthorizationSyncError,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  let logId: string | null = null;
  let dte = false;
  let gmailPhase = "error";

  try {
    const rawBody = await req.text();
    const body = JSON.parse(rawBody);
    const action = String(body.action || "send_email");

    dte = action === "send_accepted_dte096";
    if (dte) {
      const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY");
      const timestamp = req.headers.get("X-Atlas-Dte-Time") || "";
      const signature = req.headers.get("X-Atlas-Dte-Signature") || "";
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      if (!secret || !jwt || !/^\d{13}$/.test(timestamp) || Math.abs(Date.now()-Number(timestamp)) > 120000 || !/^[a-f0-9]{64}$/.test(signature)) return json({error:"FORBIDDEN",dteRetryable:true},403);
      const enc = new TextEncoder();
      const hmac = await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
      const bytes = Uint8Array.from(signature.match(/../g)!, (v) => parseInt(v,16));
      if (!await crypto.subtle.verify("HMAC",hmac,bytes,enc.encode(timestamp+"\n"+jwt+"\n"+rawBody))) return json({error:"FORBIDDEN",dteRetryable:true},403);
    }
    if (action === "signature_request") {
      return await handleSignatureRequest(req, body);
    }

    if (action === "signature_read") {
      return await handleSignatureRead(body);
    }

    if (action === "signature_sign") {
      return await handleSignatureSign(req, body);
    }

    const empresaId = String(body.empresaId || "");
    const to = list(body.to);
    const cc = list(body.cc);
    const bcc = list(body.bcc);

    if (!empresaId || !to.length || !body.subject) {
      return json(
        { error: "empresaId, to y subject son requeridos." },
        400
      );
    }

    const { admin, user } = await requireUser(req);
    await requireMembership(admin, user.id, empresaId);

    const cotizacionId = body.action === "send_sales_quote" ? String(body.documentoId || "") : "";
    if (body.action === "send_sales_quote") {
      if (!cotizacionId) throw new Error("Falta la cotización.");
      const { data: quote, error: quoteError } = await admin.schema("erp_ventas")
        .from("cotizaciones").select("id,estado").eq("id", cotizacionId)
        .eq("empresa_id", empresaId).single();
      if (quoteError || !quote) throw new Error("No se encontró la cotización en esta empresa.");
      if (quote.estado !== "borrador") throw new Error("Solo se puede enviar una cotización en borrador.");
      const attachments = body.attachments;
      if (!Array.isArray(attachments) || attachments.length !== 1 ||
          attachments[0].contentType !== "application/pdf") throw new Error("Adjuntá el PDF de la cotización.");
      const content = String(attachments[0].contentBase64 || "");
      if (content.length > 8_000_000 || !atob(content).startsWith("%PDF-")) throw new Error("El PDF no es válido o supera el tamaño permitido.");
      if (to.length !== 1 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to[0])) throw new Error("Revisá el correo del cliente.");
    }
    const account = await getConnectedAccount(admin, empresaId, body.cuentaId);

    // Una reserva persistente evita doble clic y reenvíos tras respuestas inciertas.
    // Gmail no ofrece idempotencia: ante un fallo se revisa el historial antes de liberar la reserva.
    if (cotizacionId) {
      const { error: claimError } = await admin.schema("erp_ventas").from("cotizacion_envios").insert({
        cotizacion_id: cotizacionId, empresa_id: empresaId,
        payload_hash: await sha256(JSON.stringify({ to, subject: body.subject, text: body.text, attachments: body.attachments })),
      });
      if (claimError) {
        if (claimError.code === "23505") {
          throw new Error("Esta cotización tiene una reserva de un intento anterior. Revisá el historial: si ese intento falló, restablecé la cotización a borrador antes de enviarla de nuevo.");
        }
        throw new Error(`No se pudo registrar el intento de envío: ${readableError(claimError)}`);
      }
    }
    const { data: log, error: logError } = await admin
      .schema("erp_core")
      .from("correos_enviados")
      .insert({
        empresa_id: empresaId,
        cuenta_correo_id: account.id,
        modulo: body.modulo || null,
        documento_tipo: body.documentoTipo || null,
        documento_id: body.documentoId || null,
        destinatarios: to,
        cc,
        bcc,
        asunto: body.subject,
        cuerpo_resumen: String(body.text || body.html || "").slice(0, 500),
        estado: "enviando",
        enviado_por: user.id,
      })
      .select("id")
      .single();

    if (logError) throw logError;
    logId = log.id;

    const result = await sendThroughGoogle({
      admin,
      account,
      to,
      cc,
      bcc,
      subject: String(body.subject),
      text: String(body.text || ""),
      html: String(body.html || ""),
      attachments: Array.isArray(body.attachments)
        ? body.attachments
        : [],
      onGmailPhase: (phase: string) => { gmailPhase = phase; },
    });

    await admin
      .schema("erp_core")
      .from("correos_enviados")
      .update({
        estado: "enviado",
        proveedor_message_id: result.id || null,
        enviado_at: new Date().toISOString(),
      })
      .eq("id", logId);

    if (cotizacionId) {
      const { error: stateError } = await admin.schema("erp_ventas").from("cotizaciones")
        .update({ estado: "enviada" }).eq("id", cotizacionId).eq("empresa_id", empresaId).eq("estado", "borrador");
      const { error: eventError } = await admin.schema("erp_ventas").from("cotizacion_eventos").insert({
        empresa_id: empresaId, cotizacion_id: cotizacionId, tipo: "enviada",
        referencia: `Google: ${result.id || "aceptado"}; destinatario: ${to[0]}`, usuario_id: user.id,
      });
      return json({ ok: true, messageId: result.id || null,
        warning: stateError || eventError ? "Google aceptó el correo, pero falló parte del registro de la cotización. No lo reenvíes; revisá el historial." : null });
    }
    return json({ ok: true, messageId: result.id || null });
  } catch (e) {
    const message = readableError(e);

    if (logId) {
      try {
        const admin = (await requireUser(req)).admin;
        await admin
          .schema("erp_core")
          .from("correos_enviados")
          .update({ estado: "error", error: message })
          .eq("id", logId);
      } catch {
        // Ignorado porque ya estamos atendiendo el error original.
      }
    }

    const status =
      message === "UNAUTHORIZED"
        ? 401
        : message === "FORBIDDEN"
        ? 403
        : 500;

    return json({ error: message, ...(dte ? {dteRetryable: gmailPhase === "error"} : {}) }, status);
  }
});
