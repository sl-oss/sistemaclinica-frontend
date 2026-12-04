import {supabase} from '../../../supabaseClient';
export async function restablecerCompra(empresaId,facturaId){
 const {data,error}=await supabase.schema('erp_core').rpc('compra_restablecer_borrador',{p_empresa:empresaId,p_factura:facturaId});
 if(error)throw error;
 if(!data?.id||(data.estado_documento||data.estado)!=='borrador')throw Error('No se pudo comprobar el retorno a borrador. Actualizá la factura.');
 try{localStorage.removeItem(`atlas:fse:reserva:${empresaId}:${facturaId}`);}catch{/* La reserva se archiva también en la base de datos. */}
 return data;
}
