import {supabase} from '../../supabaseClient';
import {logoSeguro} from './logoSeguro';
export async function leerLogoEmpresa(empresaId){
 if(!empresaId)return null;
 const {data,error}=await supabase.schema('erp_core').rpc('empresa_configuracion_leer',{p_empresa:empresaId});
 if(error)throw Error('No se pudo cargar el logo de la empresa: '+error.message);
 return logoSeguro(data?.empresa?.logo_url);
}
