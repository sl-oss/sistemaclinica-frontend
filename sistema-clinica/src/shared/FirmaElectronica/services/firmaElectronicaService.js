import { supabase } from "../../../supabaseClient";

const SIGNATURE_BUCKET = "firmas-usuarios";
const DOCUMENT_BUCKET = "documentos-firma";


function readableFunctionError(value, fallback) {
  if (!value) return fallback;
  if (typeof value === "string") return value;
  if (value instanceof Error) return value.message || fallback;
  if (typeof value === "object") {
    const parts = [
      value.message,
      value.details,
      value.hint,
      value.code ? `Código: ${value.code}` : null,
    ].filter(Boolean);
    if (parts.length) return parts.join(" | ");
    try {
      return JSON.stringify(value);
    } catch {
      return fallback;
    }
  }
  return String(value);
}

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

async function uploadPrivateFile(bucket, path, file) {
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    upsert: true,
    contentType: file.type || undefined,
    cacheControl: "3600",
  });
  if (error) throw error;
  return path;
}

export async function getMySignatureConfig(empresaId) {
  const userId = await currentUserId();
  const { data, error } = await supabase
    .schema("erp_core")
    .from("firmas_usuario")
    .select("*")
    .eq("empresa_id", empresaId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveMySignatureConfig(empresaId, values, files = {}) {
  const userId = await currentUserId();
  let firmaPath = values.firma_imagen_path || null;
  let inicialesPath = values.iniciales_imagen_path || null;
  let selloPath = values.sello_imagen_path || null;

  if (files.firma) {
    firmaPath = `${empresaId}/${userId}/firma-${Date.now()}-${safeFileName(files.firma.name)}`;
    await uploadPrivateFile(SIGNATURE_BUCKET, firmaPath, files.firma);
  }
  if (files.iniciales) {
    inicialesPath = `${empresaId}/${userId}/iniciales-${Date.now()}-${safeFileName(files.iniciales.name)}`;
    await uploadPrivateFile(SIGNATURE_BUCKET, inicialesPath, files.iniciales);
  }
  if (files.sello) {
    selloPath = `${empresaId}/${userId}/sello-${Date.now()}-${safeFileName(files.sello.name)}`;
    await uploadPrivateFile(SIGNATURE_BUCKET, selloPath, files.sello);
  }

  const payload = {
    empresa_id: empresaId,
    user_id: userId,
    nombre_completo: values.nombre_completo || null,
    cargo: values.cargo || null,
    correo: values.correo || null,
    telefono: values.telefono || null,
    empresa_nombre: values.empresa_nombre || null,
    firma_imagen_path: firmaPath,
    iniciales_imagen_path: inicialesPath,
    sello_imagen_path: selloPath,
    activo: values.activo !== false,
    metadata: values.metadata || {},
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .schema("erp_core")
    .from("firmas_usuario")
    .upsert(payload, { onConflict: "empresa_id,user_id" })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function createSignedUrl(bucket, path, expiresIn = 3600) {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data?.signedUrl || null;
}

export async function getSignatureAssetUrl(path) {
  return createSignedUrl(SIGNATURE_BUCKET, path);
}

export async function getMySignaturePreset(empresaId) {
  console.group("[FirmaDebug] getMySignaturePreset");
  console.log("empresaId recibido:", empresaId);

  if (!empresaId) {
    console.warn("No se recibió empresaId; no se puede buscar la firma.");
    console.groupEnd();
    return null;
  }

  let config;
  try {
    config = await getMySignatureConfig(empresaId);
    console.log("Configuración encontrada en erp_core.firmas_usuario:", config);
  } catch (error) {
    console.error("Error consultando erp_core.firmas_usuario:", error);
    console.groupEnd();
    throw error;
  }

  if (!config || config.activo === false) {
    console.warn("No existe firma activa para este usuario y empresa.");
    console.groupEnd();
    return null;
  }

  const [firmaUrl, inicialesUrl, selloUrl] = await Promise.all([
    getSignatureAssetUrl(config.firma_imagen_path),
    getSignatureAssetUrl(config.iniciales_imagen_path),
    getSignatureAssetUrl(config.sello_imagen_path),
  ]);

  const preset = {
    ...config,
    firmaUrl: firmaUrl || "",
    inicialesUrl: inicialesUrl || "",
    selloUrl: selloUrl || "",
  };

  console.log("URLs firmadas generadas:", {
    firmaUrl: Boolean(preset.firmaUrl),
    inicialesUrl: Boolean(preset.inicialesUrl),
    selloUrl: Boolean(preset.selloUrl),
    firma_imagen_path: config.firma_imagen_path,
    iniciales_imagen_path: config.iniciales_imagen_path,
    sello_imagen_path: config.sello_imagen_path,
  });
  console.groupEnd();

  return preset;
}

export async function listSignatureDocuments(empresaId, search = "") {
  let query = supabase
    .schema("erp_core")
    .from("documentos_firma")
    .select("*, documentos_firma_participantes(count), documentos_firma_campos(count)")
    .eq("empresa_id", empresaId)
    .order("created_at", { ascending: false });

  if (search.trim()) {
    const term = search.trim().replace(/[%_]/g, "");
    query = query.or(`titulo.ilike.%${term}%,archivo_nombre.ilike.%${term}%,modulo_origen.ilike.%${term}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function getSignatureDocument(empresaId, documentId) {
  const { data, error } = await supabase
    .schema("erp_core")
    .from("documentos_firma")
    .select("*, documentos_firma_participantes(*), documentos_firma_campos(*), documentos_firma_respuestas(*)")
    .eq("empresa_id", empresaId)
    .eq("id", documentId)
    .single();
  if (error) throw error;
  return data;
}

export async function createSignatureDocument(empresaId, file, values = {}) {
  const userId = await currentUserId();
  requireValue(file, "Seleccioná un archivo PDF.");
  if (file.type !== "application/pdf" && !file.name?.toLowerCase().endsWith(".pdf")) {
    throw new Error("El documento debe ser un PDF.");
  }

  const documentId = crypto.randomUUID();
  const path = `${empresaId}/${documentId}/original-${safeFileName(file.name)}`;
  await uploadPrivateFile(DOCUMENT_BUCKET, path, file);

  const { data, error } = await supabase
    .schema("erp_core")
    .from("documentos_firma")
    .insert({
      id: documentId,
      empresa_id: empresaId,
      titulo: values.titulo || file.name.replace(/\.pdf$/i, ""),
      archivo_nombre: file.name,
      archivo_original_path: path,
      estado: "borrador",
      modulo_origen: values.modulo_origen || "firma_electronica",
      documento_origen_id: values.documento_origen_id || null,
      documento_origen_numero: values.documento_origen_numero || null,
      creado_por: userId,
      metadata: values.metadata || {},
    })
    .select("*")
    .single();
  if (error) throw error;

  await addSignatureEvent(empresaId, documentId, "documento_creado", {
    archivo_nombre: file.name,
  });

  return data;
}

export async function saveSignatureDocumentLayout(empresaId, documentId, fields = [], participants = []) {
  const schema = supabase.schema("erp_core");
  const participantIdMap = new Map();

  // Un participante puede existir previamente para el mismo documento/usuario.
  // En ese caso PostgreSQL conserva su ID real durante el UPSERT. Los campos deben
  // apuntar a ese ID persistido y no al UUID temporal creado por el frontend.
  if (participants.length) {
    for (const participant of participants) {
      let existing = null;

      if (participant.user_id) {
        const { data, error } = await schema
          .from("documentos_firma_participantes")
          .select("id")
          .eq("empresa_id", empresaId)
          .eq("documento_firma_id", documentId)
          .eq("user_id", participant.user_id)
          .maybeSingle();
        if (error) throw error;
        existing = data;
      } else if (participant.correo) {
        const { data, error } = await schema
          .from("documentos_firma_participantes")
          .select("id")
          .eq("empresa_id", empresaId)
          .eq("documento_firma_id", documentId)
          .ilike("correo", participant.correo)
          .maybeSingle();
        if (error) throw error;
        existing = data;
      }

      const requestedId = participant.id || null;
      const persistedId = existing?.id || requestedId || crypto.randomUUID();
      const payload = {
        id: persistedId,
        empresa_id: empresaId,
        documento_firma_id: documentId,
        user_id: participant.user_id || null,
        nombre: participant.nombre,
        correo: participant.correo || null,
        telefono: participant.telefono || null,
        rol: participant.rol || "firmante",
        orden_firma: participant.orden_firma || 1,
        estado: participant.estado || "pendiente",
      };

      const { data, error } = await schema
        .from("documentos_firma_participantes")
        .upsert(payload)
        .select("id")
        .single();

      if (error) throw error;
      participantIdMap.set(requestedId || persistedId, data.id);
    }
  }

  const { error: deleteFieldsError } = await schema
    .from("documentos_firma_campos")
    .delete()
    .eq("empresa_id", empresaId)
    .eq("documento_firma_id", documentId);

  if (deleteFieldsError) throw deleteFieldsError;

  if (fields.length) {
    const rows = fields.map((field, index) => ({
      empresa_id: empresaId,
      documento_firma_id: documentId,
      participante_id:
        participantIdMap.get(field.participante_id) ||
        field.participante_id ||
        null,
      tipo_campo: field.tipo_campo,
      pagina: Number(field.pagina || 1),
      posicion_x: Number(field.posicion_x || 0),
      posicion_y: Number(field.posicion_y || 0),
      ancho: Number(field.ancho || 20),
      alto: Number(field.alto || 5),
      etiqueta: field.etiqueta || null,
      valor_predeterminado: field.valor_predeterminado || null,
      obligatorio: field.obligatorio !== false,
      orden: index,
      configuracion: field.configuracion || {},
    }));

    const { error } = await schema
      .from("documentos_firma_campos")
      .insert(rows);

    if (error) throw error;
  }

  const { data, error } = await schema
    .from("documentos_firma")
    .update({ updated_at: new Date().toISOString() })
    .eq("empresa_id", empresaId)
    .eq("id", documentId)
    .select("*")
    .single();

  if (error) throw error;
  return {
    ...data,
    participantIdMap: Object.fromEntries(participantIdMap),
  };
}

export async function markSignatureDocumentReady(empresaId, documentId) {
  const { data, error } = await supabase
    .schema("erp_core")
    .from("documentos_firma")
    .update({ estado: "pendiente_firma", enviado_at: new Date().toISOString() })
    .eq("empresa_id", empresaId)
    .eq("id", documentId)
    .select("*")
    .single();
  if (error) throw error;
  await addSignatureEvent(empresaId, documentId, "solicitud_firma_creada");
  return data;
}

export async function signDocumentInternally(empresaId, documentId, participantId = null) {
  const userId = await currentUserId();
  if (participantId) {
    const { error } = await supabase
      .schema("erp_core")
      .from("documentos_firma_participantes")
      .update({ estado: "firmado", firmado_at: new Date().toISOString() })
      .eq("empresa_id", empresaId)
      .eq("id", participantId);
    if (error) throw error;
  }

  const { data, error } = await supabase
    .schema("erp_core")
    .from("documentos_firma")
    .update({ estado: "firmado", firmado_at: new Date().toISOString(), firmado_por: userId })
    .eq("empresa_id", empresaId)
    .eq("id", documentId)
    .select("*")
    .single();
  if (error) throw error;
  await addSignatureEvent(empresaId, documentId, "documento_firmado");
  return data;
}

export async function addSignatureEvent(empresaId, documentId, eventType, details = {}) {
  const userId = await currentUserId();
  const { error } = await supabase.schema("erp_core").from("documentos_firma_eventos").insert({
    empresa_id: empresaId,
    documento_firma_id: documentId,
    tipo_evento: eventType,
    user_id: userId,
    detalles: details,
    user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
  });
  if (error) throw error;
}


export async function saveSignedDocumentPdf(
  empresaId,
  documentId,
  pdfBytes,
  filename = "documento-firmado.pdf"
) {
  requireValue(empresaId, "No se encontró la empresa.");
  requireValue(documentId, "No se encontró el documento.");
  requireValue(pdfBytes, "No se generó el PDF firmado.");

  const safeName = safeFileName(filename.replace(/\.pdf$/i, ""));
  const path = `${empresaId}/${documentId}/firmado-${Date.now()}-${safeName}.pdf`;
  const blob =
    pdfBytes instanceof Blob
      ? pdfBytes
      : new Blob([pdfBytes], { type: "application/pdf" });

  await uploadPrivateFile(DOCUMENT_BUCKET, path, blob);

  const { data, error } = await supabase
    .schema("erp_core")
    .from("documentos_firma")
    .update({
      archivo_firmado_path: path,
      updated_at: new Date().toISOString(),
    })
    .eq("empresa_id", empresaId)
    .eq("id", documentId)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function getDocumentPdfUrl(path) {
  return createSignedUrl(DOCUMENT_BUCKET, path, 3600);
}

export async function cancelSignatureDocument(empresaId, documentId) {
  const { data, error } = await supabase
    .schema("erp_core")
    .from("documentos_firma")
    .update({ estado: "cancelado", cancelado_at: new Date().toISOString() })
    .eq("empresa_id", empresaId)
    .eq("id", documentId)
    .select("*")
    .single();
  if (error) throw error;
  await addSignatureEvent(empresaId, documentId, "documento_cancelado");
  return data;
}





const CONTACT_TABLE_CANDIDATES = [
  {
    schema: "erp_core",
    table: "contactos",
    nameField: "nombre",
    emailField: "correo",
  },
  {
    schema: "erp_core",
    table: "contactos_facturacion",
    nameField: "nombre",
    emailField: "correo",
  },
  {
    schema: "public",
    table: "contactos",
    nameField: "nombre",
    emailField: "correo",
  },
];

export async function searchSignatureEmailContacts(
  empresaId,
  query = ""
) {
  const term = String(query || "").trim();
  const results = [];

  for (const candidate of CONTACT_TABLE_CANDIDATES) {
    try {
      let request = supabase
        .schema(candidate.schema)
        .from(candidate.table)
        .select(
          `id,empresa_id,${candidate.nameField},${candidate.emailField}`
        )
        .eq("empresa_id", empresaId)
        .limit(8);

      if (term) {
        request = request.or(
          `${candidate.nameField}.ilike.%${term}%,${candidate.emailField}.ilike.%${term}%`
        );
      }

      const { data, error } = await request;
      if (error) continue;

      for (const item of data || []) {
        const nombre = item[candidate.nameField] || "";
        const correo = item[candidate.emailField] || "";

        if (!nombre && !correo) continue;

        results.push({
          id: item.id,
          nombre,
          correo,
          source: `${candidate.schema}.${candidate.table}`,
        });
      }

      if (results.length) break;
    } catch {
      // Probamos la siguiente tabla compatible.
    }
  }

  return results;
}

export async function createSignatureEmailContact(
  empresaId,
  values
) {
  const nombre = String(values?.nombre || "").trim();
  const correo = String(values?.correo || "")
    .trim()
    .toLowerCase();

  if (!nombre) throw new Error("Ingresá el nombre del contacto.");
  if (!correo) throw new Error("Ingresá el correo del contacto.");

  const payloads = [
    {
      schema: "erp_core",
      table: "contactos",
      payload: {
        empresa_id: empresaId,
        nombre,
        correo,
        tipo_persona: "persona",
        activo: true,
      },
    },
    {
      schema: "erp_core",
      table: "contactos_facturacion",
      payload: {
        empresa_id: empresaId,
        nombre,
        correo,
        activo: true,
      },
    },
    {
      schema: "public",
      table: "contactos",
      payload: {
        empresa_id: empresaId,
        nombre,
        correo,
        activo: true,
      },
    },
  ];

  let lastError = null;

  for (const candidate of payloads) {
    try {
      const { data, error } = await supabase
        .schema(candidate.schema)
        .from(candidate.table)
        .insert(candidate.payload)
        .select("*")
        .single();

      if (error) {
        lastError = error;
        continue;
      }

      return {
        id: data.id,
        nombre: data.nombre || nombre,
        correo: data.correo || correo,
        source: `${candidate.schema}.${candidate.table}`,
      };
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(
    lastError?.message ||
      "No se pudo crear el contacto. Revisá la tabla de Contactos."
  );
}

export async function sendExternalSignatureRequest(
  empresaId,
  documentId,
  participant,
  fields = [],
  emailConfig = {}
) {
  const nombre = participant?.nombre?.trim();
  const correo = participant?.correo?.trim()?.toLowerCase();

  if (!nombre) throw new Error("Ingresá el nombre del firmante.");
  if (!correo) throw new Error("Ingresá el correo del firmante.");

  if (!Array.isArray(fields) || fields.length === 0) {
    throw new Error(
      "Agregá al menos un campo antes de solicitar la firma."
    );
  }

  const publicBaseUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/firma`
      : "http://localhost:5173/firma";

  const { data, error } = await supabase.functions.invoke("send-email", {
    body: {
      action: "signature_request",
      empresaId,
      documentId,
      participant: {
        id: participant?.id || null,
        nombre,
        correo,
      },
      fields,
      publicBaseUrl,
      emailConfig: {
        subject: emailConfig?.subject || "",
        text: emailConfig?.text || "",
        html: emailConfig?.html || "",
        signatureHtml: emailConfig?.signatureHtml || "",
        templateCode:
          emailConfig?.templateCode ||
          "solicitud_firma_documento",
      },
    },
  });

  if (error) {
    throw new Error(
      error.message ||
        "No se pudo enviar la solicitud mediante la cuenta de correo conectada."
    );
  }

  if (data?.error) {
    throw new Error(
      readableFunctionError(data.error, "No se pudo registrar la firma.")
    );
  }
  return data;
}

export async function getPublicSignatureRequest(token) {
  const { data, error } = await supabase.functions.invoke("send-email", {
    body: {
      action: "signature_read",
      token,
    },
  });

  if (error) {
    throw new Error(error.message || "No se pudo abrir la solicitud.");
  }

  if (data?.error) {
    throw new Error(
      readableFunctionError(data.error, "No se pudo registrar la firma.")
    );
  }

  const fields = Array.isArray(data?.fields)
    ? data.fields.map((field, index) => ({
        ...field,
        id:
          field.id ||
          field.localId ||
          `public-field-${index}`,
        configuracion:
          field.configuracion &&
          typeof field.configuracion === "object"
            ? field.configuracion
            : {},
      }))
    : [];

  return {
    ...data,
    fields,
  };
}

export async function completePublicSignature(
  token,
  signerName,
  responses = {},
  signedPdfBase64 = "",
  signedFilename = "documento-firmado.pdf"
) {
  const nombre = signerName?.trim();
  if (!nombre) throw new Error("Escribí tu nombre completo.");

  const { data, error } = await supabase.functions.invoke("send-email", {
    body: {
      action: "signature_sign",
      token,
      signerName: nombre,
      responses,
      signedPdfBase64,
      signedFilename,
    },
  });

  if (error) {
    let detail = error.message || "No se pudo registrar la firma.";

    // Supabase FunctionsHttpError conserva la respuesta HTTP en `context`.
    // La leemos para mostrar el error real devuelto por la Edge Function,
    // en lugar del mensaje genérico “non-2xx status code”.
    try {
      const response = error.context;
      if (response && typeof response.clone === "function") {
        const payload = await response.clone().json();
        detail = readableFunctionError(
          payload?.error ?? payload?.message,
          detail
        );
      }
    } catch {
      // Si la respuesta no es JSON, se conserva el mensaje original.
    }

    throw new Error(readableFunctionError(detail, "No se pudo registrar la firma."));
  }
  if (data?.error) {
    throw new Error(
      readableFunctionError(data.error, "No se pudo registrar la firma.")
    );
  }
  return data;
}


export async function getInternalSignatureSession(empresaId, documentId) {
  const document = await getSignatureDocument(empresaId, documentId);
  const isDocumentSigned = document.estado === "firmado";
  const pdfPath =
    isDocumentSigned && document.archivo_firmado_path
      ? document.archivo_firmado_path
      : document.archivo_original_path;
  const pdfUrl = await getDocumentPdfUrl(pdfPath);
  const { data: authData } = await supabase.auth.getUser();
  const user = authData?.user;

  const participant =
    document.documentos_firma_participantes?.find(
      (item) =>
        item.user_id === user?.id ||
        item.correo?.toLowerCase() === user?.email?.toLowerCase()
    ) ||
    document.documentos_firma_participantes?.[0] ||
    {
      id: null,
      nombre:
        user?.user_metadata?.full_name ||
        user?.email?.split("@")[0] ||
        "Firmante",
      correo: user?.email || null,
    };

  const { data: responses, error: responsesError } = await supabase
    .schema("erp_core")
    .from("documentos_firma_respuestas")
    .select("*")
    .eq("documento_firma_id", documentId);

  if (responsesError) throw responsesError;

  const values = {};
  (responses || []).forEach((row) => {
    values[row.campo_id] = row.valor;
  });

  return {
    document,
    participant,
    fields: (document.documentos_firma_campos || []).sort(
      (a, b) => Number(a.orden || 0) - Number(b.orden || 0)
    ),
    responses: values,
    readonly:
      (document.estado === "firmado" ||
        participant?.estado === "firmado") &&
      Object.keys(values).length > 0,
    pdfUrl,
  };
}

export async function completeInternalSignatureSession(
  empresaId,
  documentId,
  participantId,
  responses = {}
) {
  const userId = await currentUserId();

  const rows = Object.entries(responses).map(([fieldId, value]) => ({
    empresa_id: empresaId,
    documento_firma_id: documentId,
    participante_id: participantId || null,
    campo_id: fieldId,
    valor: value,
    completado_por: userId,
    updated_at: new Date().toISOString(),
  }));

  if (rows.length) {
    const { error: responseError } = await supabase
      .schema("erp_core")
      .from("documentos_firma_respuestas")
      .upsert(rows, {
        onConflict: "documento_firma_id,campo_id,participante_id",
      });
    if (responseError) throw responseError;
  }

  return signDocumentInternally(empresaId, documentId, participantId);
}
