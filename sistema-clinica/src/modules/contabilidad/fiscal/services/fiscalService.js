import {supabase} from '../../../../supabaseClient';
const db=()=>supabase.schema('erp_core');
export async function cargarFiscal(empresa,periodo){
 const fecha=periodo+'-01',prev=new Date(fecha+'T12:00:00Z');prev.setUTCMonth(prev.getUTCMonth()-1);
 const results=await Promise.all([
 db().rpc('fiscal_contexto',{p_empresa:empresa}),
 db().rpc('fiscal_fuentes',{p_empresa:empresa,p_periodo:fecha}),
 db().from('fiscal_periodos').select('*').eq('empresa_id',empresa).eq('periodo',fecha).maybeSingle(),
 db().from('fiscal_configuracion').select('*').eq('empresa_id',empresa).maybeSingle(),
 db().from('fiscal_periodos').select('*').eq('empresa_id',empresa).eq('periodo',prev.toISOString().slice(0,10)).maybeSingle(),
 db().from('fiscal_auditoria').select('id,accion,motivo,usuario_id,fecha').eq('empresa_id',empresa).eq('periodo',fecha).order('fecha',{ascending:false}).limit(20),
 db().from('fiscal_periodos').select('periodo,datos').eq('empresa_id',empresa).eq('estado','cerrado').neq('periodo',fecha),
 ]);
 for(const r of results)if(r.error)throw r.error;
 return {periodos_cerrados:(results[6].data||[]).map(p=>p.periodo.slice(0,7)),contexto:results[0].data,fuentes:results[1].data,registro:results[2].data,config:results[3].data,anterior:results[4].data,auditoria:results[5].data||[],declarados:(results[6].data||[]).flatMap(p=>(p.datos?.snapshot?.documentos||[]).filter(d=>d.incluido&&!d.borrador&&!d.anulado).map(d=>({key:d.key,codigo:d.codigo||'',origen:d.origen,periodo:p.periodo.slice(0,7)})))};
}
export async function guardarFiscal(empresa,periodo,version,datos,accion='guardar',motivo=''){
 const {data,error}=await db().rpc('fiscal_guardar',{p_empresa:empresa,p_periodo:periodo+'-01',p_version:version,p_datos:datos,p_accion:accion,p_motivo:motivo});if(error)throw error;return data;
}

export async function guardarFiscalContacto(empresa,contacto,origen,config){
 const {data,error}=await db().rpc('fiscal_contacto_predeterminados_guardar',{p_empresa:empresa,p_contacto:contacto,p_origen:origen,p_config:config});
 if(error)throw new Error(error.code==='PGRST202'?'Ejecutá el SQL 040 para guardar la clasificación en Contactos.':error.message);
 return data;
}
