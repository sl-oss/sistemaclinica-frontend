import {supabase} from '../../../supabaseClient';
export async function calcularIvaVenta(empresaId,invoice,exigir=false){const {data,error}=await supabase.schema('erp_ventas').rpc('calcular_iva_automatico',{p_empresa:empresaId,p_tipo:invoice.tipo_dte,p_datos:invoice.datos,p_exigir:exigir});if(error)throw error;return {...invoice,...data};}
