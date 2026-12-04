import { supabase } from '../../../../supabaseClient';

export async function listarCuentasImpuesto(empresa) {
  const { data, error } = await supabase.schema('erp_core').rpc('contabilidad_cuentas_listar', { p_empresa: empresa });
  if (error) throw new Error(error.message || 'No se pudo cargar el catálogo de cuentas.');
  return (data || []).filter(c => c.empresa_id === empresa);
}

export async function guardarImpuestoConCuentas(id, datos, companias, cuentas) {
  const { data, error } = await supabase.schema('erp_core').rpc('impuesto_guardar_con_cuentas_dte', {
    p_id: id || null,
    p_datos: datos,
    p_companias: companias.map(empresa_id => ({ empresa_id, ...Object.fromEntries(["cuenta_contable_id","cuenta_iva_compra_id","cuenta_iva_ccf_id","cuenta_iva_fcf_id","cuenta_anticipo_iva_id"].map(k=>[k,(typeof cuentas[empresa_id]==="string"?(k==="cuenta_contable_id"?cuentas[empresa_id]:null):cuentas[empresa_id]?.[k])||null])) })),
  });
  if (error) throw new Error(error.code === 'PGRST202'
    ? 'Falta ejecutar el SQL 047 de datos fiscales automáticos (requiere las cuentas contables existentes).'
    : error.message || 'No se pudo guardar el impuesto.');
  return data;
}
