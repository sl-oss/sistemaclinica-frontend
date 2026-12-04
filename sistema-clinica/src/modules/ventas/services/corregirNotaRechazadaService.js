import {supabase} from '../../../supabaseClient';
export async function corregirNotaRechazada(empresaId,notaId){
 const {data,error}=await supabase.schema('erp_facturacion').rpc('nota_rechazada_corregir',{p_empresa:empresaId,p_nota:notaId});
 if(error)throw error;
 if(!data?.id)throw Error('No se pudo comprobar el borrador corregido. Actualizá antes de continuar.');
 return data;
}
