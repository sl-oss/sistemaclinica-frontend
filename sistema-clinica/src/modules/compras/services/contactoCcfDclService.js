import {supabase} from '../../../supabaseClient';
export async function completarContactoCcfDcl(empresa,factura){const {data,error}=await supabase.schema('erp_core').rpc('completar_contacto_ccf_dcl',{p_empresa:empresa,p_factura:factura});if(error)throw error;return data;}
export async function completarContactosCcfDcl(empresa){const {data,error}=await supabase.schema('erp_core').rpc('completar_contactos_ccf_dcl',{p_empresa:empresa});if(error)throw error;return data;}
