import {supabase} from '../../../supabaseClient';
import {crearBorradorCompraDuplicada} from '../utils/duplicarFacturaProveedor';
export async function prepararDuplicadoCompra(empresaId,facturaId){
 if(!empresaId||!facturaId)throw Error('Seleccioná una empresa y una factura de proveedor.');
 const {data,error}=await supabase.schema('erp_core').from('facturas_proveedor').select('*,factura_proveedor_lineas(*)').eq('empresa_id',empresaId).eq('id',facturaId).single();
 if(error)throw Error(error.message||'No se pudo leer la factura para duplicarla.');
 return crearBorradorCompraDuplicada(data,empresaId);
}
