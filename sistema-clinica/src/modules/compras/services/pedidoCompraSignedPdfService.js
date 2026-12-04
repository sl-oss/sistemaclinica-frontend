import { supabase } from "../../../supabaseClient";

const DOCUMENT_BUCKET = "documentos-firma";

async function findByOriginColumn(empresaId, pedidoId) {
  const { data, error } = await supabase
    .schema("erp_core")
    .from("documentos_firma")
    .select(
      "id, estado, archivo_nombre, archivo_original_path, archivo_firmado_path, documento_origen_id, modulo_origen, metadata, firmado_at, updated_at, created_at"
    )
    .eq("empresa_id", empresaId)
    .eq("modulo_origen", "compras")
    .eq("documento_origen_id", pedidoId)
    .not("archivo_firmado_path", "is", null)
    .order("firmado_at", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

async function findByMetadata(empresaId, pedidoId) {
  const { data, error } = await supabase
    .schema("erp_core")
    .from("documentos_firma")
    .select(
      "id, estado, archivo_nombre, archivo_original_path, archivo_firmado_path, documento_origen_id, modulo_origen, metadata, firmado_at, updated_at, created_at"
    )
    .eq("empresa_id", empresaId)
    .eq("modulo_origen", "compras")
    .contains("metadata", { pedido_compra_id: pedidoId })
    .not("archivo_firmado_path", "is", null)
    .order("firmado_at", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

/**
 * Devuelve el PDF final firmado asociado a una orden de compra.
 * Primero busca por documento_origen_id y luego por metadata para soportar
 * documentos creados por versiones anteriores del flujo.
 */
export async function getPurchaseOrderSignedPdf(empresaId, pedidoId) {
  if (!empresaId || !pedidoId) return null;

  let document = await findByOriginColumn(empresaId, pedidoId);
  if (!document) document = await findByMetadata(empresaId, pedidoId);
  if (!document?.archivo_firmado_path) return null;

  const { data, error } = await supabase.storage
    .from(DOCUMENT_BUCKET)
    .createSignedUrl(document.archivo_firmado_path, 60 * 60);

  if (error) throw error;
  if (!data?.signedUrl) return null;

  return {
    document,
    url: data.signedUrl,
    filename:
      document.archivo_nombre?.replace(/\.pdf$/i, "-firmado.pdf") ||
      "pedido-compra-firmado.pdf",
  };
}
