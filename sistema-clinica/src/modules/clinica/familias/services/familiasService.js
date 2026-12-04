import { supabase } from "../../../../supabaseClient";

const SCHEMA = "erp_clinica";

export function empresaIdFrom(value) {
  if (!value) return null;
  if (typeof value === "string") return value;
  return value.id || value.empresa_id || value.empresaId || value.value || null;
}

export async function fetchFamilias(empresaId) {
  const { data, error } = await supabase
    .schema(SCHEMA)
    .from("familias")
    .select(
      `
        id,
        empresa_id,
        codigo,
        nombre,
        domicilio,
        observaciones,
        activo,
        metadata,
        created_at,
        updated_at,
        familia_miembros (
          id,
          paciente_id,
          contacto_id,
          relacion_catalogo_id,
          relacion_texto,
          es_principal,
          es_responsable_pago,
          es_contacto_emergencia,
          puede_retirar,
          activo,
          metadata
        )
      `
    )
    .eq("empresa_id", empresaId)
    .order("nombre", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function fetchPersonasFamilia(empresaId) {
  const [pacientesResponse, contactosResponse, relacionesResponse] =
    await Promise.all([
      supabase
        .schema("erp_clinica")
        .from("pacientes")
        .select("id, empresa_id, codigo, nombre, foto_url, activo")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_core")
        .from("contactos")
        .select(
          "id, empresa_id, tipo_persona, nombre, razon_social, telefono, correo_electronico, foto_url, activo"
        )
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_core")
        .from("catalogos")
        .select("id, empresa_id, tipo, codigo, nombre, orden, activo")
        .eq("empresa_id", empresaId)
        .eq("modulo", "clinica")
        .eq("tipo", "tipo_relacion")
        .eq("activo", true)
        .order("orden", { ascending: true })
        .order("nombre", { ascending: true }),
    ]);

  if (pacientesResponse.error) throw pacientesResponse.error;
  if (contactosResponse.error) throw contactosResponse.error;
  if (relacionesResponse.error) throw relacionesResponse.error;

  return {
    pacientes: pacientesResponse.data || [],
    contactos: contactosResponse.data || [],
    relaciones: relacionesResponse.data || [],
  };
}

export async function saveFamilia({
  empresaId,
  usuarioId,
  familiaId,
  familia,
  miembros,
}) {
  const payload = {
    empresa_id: empresaId,
    nombre: String(familia.nombre || "").trim(),
    domicilio: String(familia.domicilio || "").trim() || null,
    observaciones: String(familia.observaciones || "").trim() || null,
    activo: familia.activo !== false,
    metadata: familia.metadata || {},
    actualizado_por: usuarioId || null,
  };

  let id = familiaId;

  if (id) {
    const { error } = await supabase
      .schema(SCHEMA)
      .from("familias")
      .update(payload)
      .eq("id", id)
      .eq("empresa_id", empresaId);

    if (error) throw error;
  } else {
    const { data, error } = await supabase
      .schema(SCHEMA)
      .from("familias")
      .insert({
        ...payload,
        creado_por: usuarioId || null,
      })
      .select("id")
      .single();

    if (error) throw error;
    id = data.id;
  }

  const { error: deleteError } = await supabase
    .schema(SCHEMA)
    .from("familia_miembros")
    .delete()
    .eq("familia_id", id)
    .eq("empresa_id", empresaId);

  if (deleteError) throw deleteError;

  if (miembros.length > 0) {
    const rows = miembros.map((item) => ({
      empresa_id: empresaId,
      familia_id: id,
      paciente_id: item.tipo === "paciente" ? item.persona_id : null,
      contacto_id: item.tipo === "contacto" ? item.persona_id : null,
      relacion_catalogo_id: item.relacion_catalogo_id || null,
      relacion_texto: item.relacion_texto || null,
      es_principal: Boolean(item.es_principal),
      es_responsable_pago: Boolean(item.es_responsable_pago),
      es_contacto_emergencia: Boolean(item.es_contacto_emergencia),
      puede_retirar: Boolean(item.puede_retirar),
      activo: item.activo !== false,
      metadata: item.metadata || {},
    }));

    const { error: insertError } = await supabase
      .schema(SCHEMA)
      .from("familia_miembros")
      .insert(rows);

    if (insertError) throw insertError;
  }

  return id;
}

export async function toggleFamilia(empresaId, familia, usuarioId) {
  const { error } = await supabase
    .schema(SCHEMA)
    .from("familias")
    .update({
      activo: !familia.activo,
      actualizado_por: usuarioId || null,
    })
    .eq("id", familia.id)
    .eq("empresa_id", empresaId);

  if (error) throw error;
}

export async function deleteFamilia(empresaId, familiaId) {
  const { error } = await supabase
    .schema(SCHEMA)
    .from("familias")
    .delete()
    .eq("id", familiaId)
    .eq("empresa_id", empresaId);

  if (error) throw error;
}
