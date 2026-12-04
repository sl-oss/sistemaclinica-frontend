import { buildContactAddress } from "../utils/contactoDireccion";
import { supabase } from "../../../supabaseClient";

const db = () => supabase.schema("erp_ventas");

export async function listQuotes(empresaId) {
  const { data, error } = await db().from("cotizaciones").select("*").eq("empresa_id", empresaId).order("fecha", { ascending: false }).order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getQuote(empresaId, id) {
  const [{ data: quote, error }, { data: lines, error: linesError }] = await Promise.all([
    db().from("cotizaciones").select("*").eq("empresa_id", empresaId).eq("id", id).single(),
    db().from("cotizacion_lineas").select("*").eq("empresa_id", empresaId).eq("cotizacion_id", id).order("orden"),
  ]);
  if (error) throw error;
  if (linesError) throw linesError;
  let firma_confirmacion=null;
  if(['aceptada','confirmada','autorizada','convertida'].includes(quote.estado)){
    const {data:firma}=await db().from('cotizacion_firmas').select('nombre_firmante,referencia,firma_png,created_at').eq('empresa_id',empresaId).eq('cotizacion_id',id).order('created_at',{ascending:false}).limit(1).maybeSingle();firma_confirmacion=firma||null;
  }
  return { ...quote, firma_confirmacion, lineas: (lines || []).map((line) => ({ ...line, unidad_medida_id: line.metadata?.unidad_medida_id || null, impuesto_ids: line.metadata?.impuesto_ids || [], impuestos_snapshot: line.metadata?.impuestos_snapshot || [] })) };
}

export async function saveQuote(empresaId, quote) {
  const lineas = quote.lineas || [];
  const payload = { ...quote };
  delete payload.lineas;
  delete payload.id;
  payload.empresa_id = empresaId;

  let id = quote.id;
  if (id) {
    const { error } = await db().from("cotizaciones").update(payload).eq("empresa_id", empresaId).eq("id", id);
    if (error) throw error;
    const { error: deleteError } = await db().from("cotizacion_lineas").delete().eq("empresa_id", empresaId).eq("cotizacion_id", id);
    if (deleteError) throw deleteError;
  } else {
    const { data, error } = await db().from("cotizaciones").insert(payload).select("id").single();
    if (error) throw error;
    id = data.id;
  }

  if (lineas.length) {
    const rows = lineas.map((linea, index) => ({
      empresa_id: empresaId,
      cotizacion_id: id,
      orden: index + 1,
      producto_id: linea.producto_id || null,
      codigo: linea.codigo || null,
      descripcion: linea.descripcion,
      cantidad: Number(linea.cantidad || 0),
      unidad_medida: linea.unidad_medida || "Unidad",
      precio_unitario: Number(linea.precio_unitario || 0),
      descuento: Number(linea.descuento || 0),
      venta_no_sujeta: Number(linea.venta_no_sujeta || 0),
      venta_exenta: Number(linea.venta_exenta || 0),
      venta_gravada: Number(linea.venta_gravada || 0),
      impuesto: Number(linea.impuesto || 0),
      total: Number(linea.total || 0),
      metadata: { ...(linea.metadata || {}), unidad_medida_id: linea.unidad_medida_id || null, impuesto_ids: linea.impuesto_ids || [], impuestos_snapshot: linea.impuestos_snapshot || [] },
    }));
    const { error } = await db().from("cotizacion_lineas").insert(rows);
    if (error) throw error;
  }
  return id;
}

export async function listSalesContacts(empresaId) {
  const { data, error } = await supabase.schema("erp_core").from("contactos")
    .select("*").eq("empresa_id", empresaId).order("nombre");
  if (error) throw error;
  const contacts = (data || []).filter((contact) => contact.activo !== false);
  const ids = [...new Set(contacts.flatMap((contact) => [
    contact.pais_catalogo_id,
    contact.departamento_catalogo_id,
    contact.distrito_catalogo_id,
    contact.metadata?.municipio_catalogo_id || contact.municipio_id,
  ]).filter(Boolean))];
  const catalogos = [];
  for (let offset = 0; offset < ids.length; offset += 100) {
    const { data: catalogRows, error: catalogError } = await supabase
      .schema("erp_core").from("catalogos").select("id, nombre")
      .eq("empresa_id", empresaId).eq("modulo", "clinica")
      .in("id", ids.slice(offset, offset + 100));
    if (catalogError) throw catalogError;
    catalogos.push(...(catalogRows || []));
  }
  return contacts.map((contact) => ({
    ...contact,
    direccion_completa: buildContactAddress(contact, catalogos),
  }));
}

export async function listSalesTaxes() {
  const { data, error } = await supabase.schema("erp_core").from("impuestos")
    .select("id, nombre, calculo, importe, tipo_impuesto, descripcion, ambito, incluido_precio, activo, metadata,tributacion_dte,rol_iva")
    .eq("activo", true).in("tipo_impuesto", ["ventas", "ambos"]).order("nombre");
  if (error) throw error;
  return (data || []).filter(t=>!t.rol_iva||t.rol_iva==='normal');
}
