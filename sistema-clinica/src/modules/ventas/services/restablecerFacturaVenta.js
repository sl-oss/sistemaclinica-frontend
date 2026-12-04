import {supabase} from '../../../supabaseClient';
export async function restablecerFacturaVenta(empresaId,facturaId){
 const {error}=await supabase.schema('erp_ventas').rpc('restablecer_factura_borrador',{p_empresa:empresaId,p_id:facturaId});
 if(error)throw error;
}
