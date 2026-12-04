import { supabase } from '../../../supabaseClient';
const db = () => supabase.schema('erp_core');

export async function cargarDestinoCompra(empresa, factura) {
  const { data, error } = await db().from('facturas_proveedor')
    .select('id,metadata,pedido_compra_id,estado_documento,estado,numero_control,codigo_generacion,factura_proveedor_lineas(*)')
    .eq('empresa_id', empresa).eq('id', factura).single();
  if (error) throw error;
  const ids = [...new Set((data.factura_proveedor_lineas || []).map(l => l.producto_id).filter(Boolean))];
  const [productos, unidades] = await Promise.all([
    ids.length ? db().from('productos').select('id,nombre,tipo_producto,activo,unidad_medida_id')
      .eq('empresa_id', empresa).in('id', ids) : Promise.resolve({ data: [] }),
    db().from('unidades_medida').select('id,nombre,codigo_mh,activo').eq('empresa_id', empresa).eq('activo', true).order('nombre'),
  ]);
  if (productos.error) throw productos.error;
  if (unidades.error) throw unidades.error;
  return { factura: data, productos: productos.data || [], unidades: unidades.data || [] };
}

export async function definirDestinoCompra(empresa, factura, destino, lineas = []) {
  const { data, error } = await db().rpc('compra_importada_definir_destino', {
    p_empresa: empresa, p_factura: factura, p_destino: destino, p_lineas: lineas,
  });
  if (error) throw new Error(error.code === 'PGRST202'
    ? 'Falta ejecutar el SQL 032 de recepción desde compras importadas.' : error.message);
  return data;
}

export async function confirmarCompraConDestino(empresa, factura, destino, lineas = []) {
  const { data, error } = await db().rpc('compra_importada_confirmar_con_destino', {
    p_empresa: empresa, p_factura: factura, p_destino: destino, p_lineas: lineas,
  });
  if (error) throw new Error(error.code === 'PGRST202'
    ? 'Falta ejecutar el SQL 033 de destino al confirmar la compra.' : error.message);
  return data;
}
