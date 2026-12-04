import { supabase } from "../../../../supabaseClient";
import { ALL_QUESTIONS } from "../constants/expedienteQuestions";

const PHOTO_BUCKET = "pacientes-fotos";

export async function fetchCatalogosClinica(empresaId) {
  let query = supabase
    .schema("erp_core")
    .from("catalogos")
    .select("id, empresa_id, tipo, codigo, nombre, orden, activo")
    .eq("modulo", "clinica")
    .eq("activo", true)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  query = empresaId
    ? query.or(`empresa_id.eq.${empresaId},empresa_id.is.null`)
    : query.is("empresa_id", null);

  const { data, error } = await query;
  if (error) throw error;

  return (data || []).reduce((accumulator, item) => {
    if (!accumulator[item.tipo]) accumulator[item.tipo] = [];
    accumulator[item.tipo].push(item);
    return accumulator;
  }, {});
}

export async function fetchPacientes(empresaId) {
  const { data, error } = await supabase
    .schema("erp_clinica")
    .from("pacientes")
    .select("*")
    .eq("empresa_id", empresaId)
    .order("nombre");

  if (error) throw error;
  return data || [];
}

export async function fetchContactos(empresaId) {
  const { data, error } = await supabase
    .schema("erp_core")
    .from("contactos")
    .select("*")
    .eq("empresa_id", empresaId)
    .order("nombre");

  if (error) throw error;
  return data || [];
}

export async function fetchFamilias(empresaId) {
  const { data, error } = await supabase
    .schema("erp_clinica")
    .from("familias")
    .select("id, empresa_id, codigo, nombre, domicilio, observaciones, activo, metadata")
    .eq("empresa_id", empresaId)
    .eq("activo", true)
    .order("nombre");

  if (error) throw error;
  return data || [];
}

export async function uploadPacienteFoto({ empresaId, pacienteId, file }) {
  if (!file) return null;

  const extension = file.name?.split(".").pop()?.toLowerCase() || "jpg";
  const safeExtension = ["jpg", "jpeg", "png", "webp"].includes(extension)
    ? extension
    : "jpg";
  const fileId =
    globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  const path = `${empresaId}/${pacienteId || "nuevo"}/${fileId}.${safeExtension}`;

  const { error: uploadError } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function loadPacienteExpediente(pacienteId) {
  const { data: paciente, error: pacienteError } = await supabase
    .schema("erp_clinica")
    .from("pacientes")
    .select("*")
    .eq("id", pacienteId)
    .single();

  if (pacienteError) throw pacienteError;

  let { data: expediente, error: expedienteError } = await supabase
    .schema("erp_clinica")
    .from("expedientes")
    .select("*")
    .eq("paciente_id", pacienteId)
    .order("numero_version", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (expedienteError) throw expedienteError;

  if (!expediente) {
    const { data: created, error: createError } = await supabase
      .schema("erp_clinica")
      .from("expedientes")
      .insert({
        empresa_id: paciente.empresa_id,
        paciente_id: paciente.id,
        numero_version: 1,
        fecha_apertura:
          paciente.created_at?.slice(0, 10) ||
          new Date().toISOString().slice(0, 10),
        estado: "borrador",
      })
      .select("*")
      .single();

    if (createError) throw createError;
    expediente = created;
  }

  const [
    { data: respuestas, error: respuestasError },
    { data: contactos, error: contactosError },
    { data: miembroFamilia, error: miembroFamiliaError },
  ] = await Promise.all([
    supabase
      .schema("erp_clinica")
      .from("expediente_respuestas")
      .select("*")
      .eq("expediente_id", expediente.id),
    supabase
      .schema("erp_clinica")
      .from("expediente_contactos")
      .select("*")
      .eq("expediente_id", expediente.id),
    supabase
      .schema("erp_clinica")
      .from("familia_miembros")
      .select(
        "familia_id, relacion_catalogo_id, es_principal, es_responsable_pago, es_contacto_emergencia, puede_retirar"
      )
      .eq("paciente_id", pacienteId)
      .eq("activo", true)
      .maybeSingle(),
  ]);

  if (respuestasError) throw respuestasError;
  if (contactosError) throw contactosError;
  if (miembroFamiliaError) throw miembroFamiliaError;

  expediente = {
    ...expediente,
    metadata: {
      ...(expediente.metadata || {}),
      familia_id:
        miembroFamilia?.familia_id || expediente.metadata?.familia_id || null,
      familia_relacion_catalogo_id:
        miembroFamilia?.relacion_catalogo_id ||
        expediente.metadata?.familia_relacion_catalogo_id ||
        null,
      familia_es_principal: Boolean(miembroFamilia?.es_principal),
      familia_es_responsable_pago: Boolean(
        miembroFamilia?.es_responsable_pago
      ),
      familia_es_contacto_emergencia: Boolean(
        miembroFamilia?.es_contacto_emergencia
      ),
      familia_puede_retirar: Boolean(miembroFamilia?.puede_retirar),
    },
  };

  const answerMap = {};
  (respuestas || []).forEach((row) => {
    if (row.respuesta_fecha) answerMap[row.pregunta_codigo] = row.respuesta_fecha;
    else if (
      row.respuesta_numero !== null &&
      row.respuesta_numero !== undefined
    )
      answerMap[row.pregunta_codigo] = row.respuesta_numero;
    else if (row.respuesta_boolean === true)
      answerMap[row.pregunta_codigo] = "si";
    else if (row.respuesta_boolean === false)
      answerMap[row.pregunta_codigo] = "no";
    else answerMap[row.pregunta_codigo] = row.respuesta || row.detalle || "";
  });

  return {
    paciente,
    expediente,
    respuestas: answerMap,
    contactos: contactos || [],
  };
}


async function sincronizarFamiliaPaciente({
  empresaId,
  pacienteId,
  familiaId,
  relacionCatalogoId,
  roles = {},
}) {
  if (!pacienteId) return;

  const { data: existente, error: buscarError } = await supabase
    .schema("erp_clinica")
    .from("familia_miembros")
    .select("id")
    .eq("paciente_id", pacienteId)
    .maybeSingle();

  if (buscarError) throw buscarError;

  if (!familiaId) {
    if (existente) {
      const { error } = await supabase
        .schema("erp_clinica")
        .from("familia_miembros")
        .delete()
        .eq("id", existente.id);
      if (error) throw error;
    }
    return;
  }

  const payload = {
    empresa_id: empresaId,
    familia_id: familiaId,
    paciente_id: pacienteId,
    contacto_id: null,
    relacion_catalogo_id: relacionCatalogoId || null,
    relacion_texto: null,
    es_principal: Boolean(roles.es_principal),
    es_responsable_pago: Boolean(roles.es_responsable_pago),
    es_contacto_emergencia: Boolean(roles.es_contacto_emergencia),
    puede_retirar: Boolean(roles.puede_retirar),
    activo: true,
    metadata: { origen: "expediente_paciente" },
  };

  if (existente) {
    const { error } = await supabase
      .schema("erp_clinica")
      .from("familia_miembros")
      .update(payload)
      .eq("id", existente.id);

    if (error) throw error;
  } else {
    const { error } = await supabase
      .schema("erp_clinica")
      .from("familia_miembros")
      .insert(payload);

    if (error) throw error;
  }
}

export async function createPaciente({
  empresaId,
  paciente,
  expediente,
  respuestas,
  contactos,
  usuarioId,
}) {
  const { data: created, error } = await supabase
    .schema("erp_clinica")
    .from("pacientes")
    .insert({
      ...paciente,
      empresa_id: empresaId,
      creado_por: usuarioId,
      actualizado_por: usuarioId,
    })
    .select("*")
    .single();

  if (error) throw error;

  await savePacienteExpediente({
    empresaId,
    pacienteId: created.id,
    paciente,
    expediente,
    respuestas,
    contactos,
    usuarioId,
  });

  return created;
}

export async function savePacienteExpediente({
  empresaId,
  pacienteId,
  paciente,
  expediente,
  respuestas,
  contactos,
  usuarioId,
}) {
  const {
    codigo: _codigo,
    id: _id,
    created_at: _createdAt,
    ...pacienteUpdate
  } = paciente;

  const { error: pacienteError } = await supabase
    .schema("erp_clinica")
    .from("pacientes")
    .update({ ...pacienteUpdate, actualizado_por: usuarioId })
    .eq("id", pacienteId)
    .eq("empresa_id", empresaId);

  if (pacienteError) throw pacienteError;

  let { data: expedienteRow, error: expedienteFetchError } = await supabase
    .schema("erp_clinica")
    .from("expedientes")
    .select("id")
    .eq("paciente_id", pacienteId)
    .order("numero_version", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (expedienteFetchError) throw expedienteFetchError;

  if (!expedienteRow) {
    const { data: created, error: createError } = await supabase
      .schema("erp_clinica")
      .from("expedientes")
      .insert({
        empresa_id: empresaId,
        paciente_id: pacienteId,
        numero_version: 1,
        fecha_apertura:
          expediente.fecha_apertura || new Date().toISOString().slice(0, 10),
        estado: "borrador",
        creado_por: usuarioId,
        actualizado_por: usuarioId,
      })
      .select("id")
      .single();

    if (createError) throw createError;
    expedienteRow = created;
  }

  const {
    id: _expedienteId,
    empresa_id: _expedienteEmpresa,
    paciente_id: _expedientePaciente,
    created_at: _expedienteCreated,
    updated_at: _expedienteUpdated,
    ...expedienteUpdate
  } = expediente;

  const { error: expedienteError } = await supabase
    .schema("erp_clinica")
    .from("expedientes")
    .update({
      ...expedienteUpdate,
      estado: "activo",
      actualizado_por: usuarioId,
    })
    .eq("id", expedienteRow.id);

  if (expedienteError) throw expedienteError;

  const rows = ALL_QUESTIONS.map((question) => {
    const value = respuestas[question.codigo];
    return {
      empresa_id: empresaId,
      expediente_id: expedienteRow.id,
      pregunta_codigo: question.codigo,
      seccion: question.seccion,
      respuesta: value === "" || value == null ? null : String(value),
      respuesta_boolean:
        value === "si" ? true : value === "no" ? false : null,
      respuesta_fecha: question.tipo === "date" && value ? value : null,
      detalle: question.tipo === "textarea" ? value || null : null,
    };
  });

  const { error: respuestasError } = await supabase
    .schema("erp_clinica")
    .from("expediente_respuestas")
    .upsert(rows, { onConflict: "expediente_id,pregunta_codigo" });

  if (respuestasError) throw respuestasError;

  const { error: deleteContactsError } = await supabase
    .schema("erp_clinica")
    .from("expediente_contactos")
    .delete()
    .eq("expediente_id", expedienteRow.id);

  if (deleteContactsError) throw deleteContactsError;

  const contactRows = (contactos || [])
    .filter((contact) => contact.contacto_id || contact.nombre_manual?.trim())
    .map(({ id: _contactId, created_at: _contactCreated, ...contact }) => ({
      ...contact,
      empresa_id: empresaId,
      expediente_id: expedienteRow.id,
    }));

  if (contactRows.length) {
    const { error: contactosError } = await supabase
      .schema("erp_clinica")
      .from("expediente_contactos")
      .insert(contactRows);

    if (contactosError) throw contactosError;
  }

  console.log("===== GUARDANDO FAMILIA =====");
console.log(expediente.metadata);
console.log("familia_id:", expediente?.metadata?.familia_id);
console.log("relacion:", expediente?.metadata?.familia_relacion_catalogo_id);

  await sincronizarFamiliaPaciente({
    empresaId,
    pacienteId,
    familiaId: expediente?.metadata?.familia_id || null,
    relacionCatalogoId:
      expediente?.metadata?.familia_relacion_catalogo_id || null,
    roles: {
      es_principal: Boolean(expediente?.metadata?.familia_es_principal),
      es_responsable_pago: Boolean(
        expediente?.metadata?.familia_es_responsable_pago
      ),
      es_contacto_emergencia: Boolean(
        expediente?.metadata?.familia_es_contacto_emergencia
      ),
      puede_retirar: Boolean(expediente?.metadata?.familia_puede_retirar),
    },
  });
}

function firstValue(...values) {
  return (
    values.find(
      (value) =>
        value !== null &&
        value !== undefined &&
        String(value).trim() !== ""
    ) || ""
  );
}

export async function fetchFamiliaDetalle(familiaId) {
  const { data: familia, error: familiaError } = await supabase
    .schema("erp_clinica")
    .from("familias")
    .select(
      "id, empresa_id, codigo, nombre, domicilio, observaciones, activo, metadata"
    )
    .eq("id", familiaId)
    .single();

  if (familiaError) throw familiaError;

  const { data: miembros, error: miembrosError } = await supabase
    .schema("erp_clinica")
    .from("familia_miembros")
    .select("*")
    .eq("familia_id", familiaId)
    .eq("activo", true);

  if (miembrosError) throw miembrosError;

  const contactoIds = [
    ...new Set((miembros || []).map((item) => item.contacto_id).filter(Boolean)),
  ];
  const pacienteIds = [
    ...new Set((miembros || []).map((item) => item.paciente_id).filter(Boolean)),
  ];
  const relacionIds = [
    ...new Set(
      (miembros || [])
        .map((item) => item.relacion_catalogo_id)
        .filter(Boolean)
    ),
  ];

  const [contactosResponse, pacientesResponse, relacionesResponse] =
    await Promise.all([
      contactoIds.length
        ? supabase
            .schema("erp_core")
            .from("contactos")
            .select("*")
            .in("id", contactoIds)
        : Promise.resolve({ data: [], error: null }),
      pacienteIds.length
        ? supabase
            .schema("erp_clinica")
            .from("pacientes")
            .select("*")
            .in("id", pacienteIds)
        : Promise.resolve({ data: [], error: null }),
      relacionIds.length
        ? supabase
            .schema("erp_core")
            .from("catalogos")
            .select("id, nombre, codigo")
            .in("id", relacionIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

  if (contactosResponse.error) throw contactosResponse.error;
  if (pacientesResponse.error) throw pacientesResponse.error;
  if (relacionesResponse.error) throw relacionesResponse.error;

  const contactosById = new Map(
    (contactosResponse.data || []).map((item) => [item.id, item])
  );
  const pacientesById = new Map(
    (pacientesResponse.data || []).map((item) => [item.id, item])
  );
  const relacionesById = new Map(
    (relacionesResponse.data || []).map((item) => [item.id, item])
  );

  const miembrosCompletos = (miembros || []).map((item) => {
    const persona = item.contacto_id
      ? contactosById.get(item.contacto_id)
      : pacientesById.get(item.paciente_id);
    const relacion = relacionesById.get(item.relacion_catalogo_id);

    return {
      ...item,
      nombre: firstValue(
        persona?.nombre,
        persona?.nombres,
        persona?.razon_social,
        persona?.nombre_completo
      ),
      telefono: firstValue(
        persona?.telefono,
        persona?.telefono_fijo,
        persona?.phone
      ),
      celular: firstValue(
        persona?.celular,
        persona?.telefono_movil,
        persona?.movil,
        persona?.mobile,
        persona?.whatsapp
      ),
      correo: firstValue(
        persona?.correo,
        persona?.correo_electronico,
        persona?.email
      ),
      relacion_nombre: relacion?.nombre || "",
    };
  });

  return { familia, miembros: miembrosCompletos };
}

export async function crearFamiliaRapida({
  empresaId,
  pacienteId,
  usuarioId,
  nombre,
  relacionCatalogoId,
  roles = {},
}) {
  const { data: familia, error: familiaError } = await supabase
    .schema("erp_clinica")
    .from("familias")
    .insert({
      empresa_id: empresaId,
      nombre: String(nombre || "").trim(),
      activo: true,
      metadata: {
        origen: "expediente_creacion_rapida",
        creado_por_usuario_id: usuarioId || null,
      },
    })
    .select(
      "id, empresa_id, codigo, nombre, domicilio, observaciones, activo, metadata"
    )
    .single();

  if (familiaError) throw familiaError;

  if (pacienteId) {
    const { error: miembroError } = await supabase
      .schema("erp_clinica")
      .from("familia_miembros")
      .insert({
        empresa_id: empresaId,
        familia_id: familia.id,
        paciente_id: pacienteId,
        contacto_id: null,
        relacion_catalogo_id: relacionCatalogoId || null,
        relacion_texto: null,
        es_principal: Boolean(roles.es_principal),
        es_responsable_pago: Boolean(roles.es_responsable_pago),
        es_contacto_emergencia: Boolean(roles.es_contacto_emergencia),
        puede_retirar: Boolean(roles.puede_retirar),
        activo: true,
        metadata: { origen: "expediente_creacion_rapida" },
      });

    if (miembroError) {
      await supabase
        .schema("erp_clinica")
        .from("familias")
        .delete()
        .eq("id", familia.id);

      throw miembroError;
    }
  }

  return familia;
}
