import {supabase} from '../../../supabaseClient';
export async function contextoNotas(empresa,id=null){const{data,error}=await supabase.schema('erp_facturacion').rpc('notas_venta_contexto',{p_empresa:empresa,p_id:id});if(error)throw error;return data;}
export async function guardarNota(empresa,nota){const{data,error}=await supabase.schema('erp_facturacion').rpc('nota_venta_guardar',{p_empresa:empresa,p_id:nota.id||null,p_version:nota.version||0,p_tipo:nota.tipo_dte,p_origen:nota.origen_factura_id||null,p_datos:nota.datos});if(error)throw error;return data;}
