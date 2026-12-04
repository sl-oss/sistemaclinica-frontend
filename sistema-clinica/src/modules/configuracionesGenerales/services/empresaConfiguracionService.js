import {supabase} from '../../../supabaseClient';
export async function leerEmpresaConfiguracion(id){const {data,error}=await supabase.schema('erp_core').rpc('empresa_configuracion_leer',{p_empresa:id});if(error)throw error;return data;}
export async function guardarEmpresaConfiguracion(id,datos,version){const {data,error}=await supabase.schema('erp_core').rpc('empresa_configuracion_guardar',{p_empresa:id,p_datos:datos,p_version:version});if(error)throw error;return data;}
export function actualizarEmpresaLocal(empresa){
 try{const anterior=JSON.parse(localStorage.getItem('empresa')||'null');if(anterior?.id===empresa.id){localStorage.setItem('empresa',JSON.stringify({...anterior,...empresa}));window.dispatchEvent(new Event('empresaActivaActualizada'));}}catch{}
}
export async function leerEmpresaUnificada(id){const {data,error}=await supabase.schema('erp_core').rpc('empresa_configuracion_unificada_leer',{p_empresa:id});if(error)throw error;return data;}
export async function guardarEmpresaUnificada(id,datos,fiscal,version,emisorVersion){const {data,error}=await supabase.schema('erp_core').rpc('empresa_configuracion_unificada_guardar',{p_empresa:id,p_datos:datos,p_fiscal:fiscal,p_version:version,p_emisor_version:emisorVersion});if(error)throw error;return data;}
export async function leerCatalogosEmpresa(id){
 const rows=[];for(let offset=0;;offset+=1000){const {data,error}=await supabase.schema('erp_core').from('catalogos').select('id,empresa_id,modulo,tipo,codigo,nombre,parent_id,activo,orden,metadata').eq('modulo','clinica').in('tipo',['actividad_economica','pais','departamento','municipio','distrito']).or(`empresa_id.eq.${id},empresa_id.is.null`).eq('activo',true).order('tipo').order('orden').order('nombre').order('id').range(offset,offset+999);if(error)throw error;rows.push(...(data||[]));if((data||[]).length<1000)break;}return rows;
}
