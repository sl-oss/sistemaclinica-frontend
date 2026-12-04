import {supabase} from '../../../supabaseClient';
const db=()=>supabase.schema('erp_core');
export const esNotaCompra=f=>['05','06'].includes(String(f?.tipo_dte));
export async function cargarCcfNota(empresa,nota){
 const relacionados=nota.metadata?.json_original?.documentoRelacionado||[];
 const rows=[];
 for(const r of relacionados){
  const campo=Number(r.tipoGeneracion)===2?'codigo_generacion':'numero_control';
  const {data,error}=await db().from('facturas_proveedor').select('id,empresa_id,tipo_dte,numero_control,codigo_generacion,fecha_emision,proveedor_nombre,proveedor_nit,total_pagar,estado_documento,metadata')
   .eq('empresa_id',empresa).eq('tipo_dte','03').ilike(campo,String(r.numeroDocumento).replace(/[%_]/g,''));
  if(error)throw error;
  const nit=String(nota.proveedor_nit||'').replace(/\D/g,'');
  const candidatos=(data||[]).filter(f=>String(f.fecha_emision).slice(0,10)===r.fechaEmision&&String(f.proveedor_nit||'').replace(/\D/g,'')===nit);
  rows.push({relacion:r,factura:candidatos.length===1?candidatos[0]:null,error:candidatos.length>1?'Más de un CCF coincide':candidatos.length===0?'CCF aún no cargado en esta empresa':''});
 }
 return rows;
}
export async function confirmarNotaCompra(empresa,nota,aplicaciones=[],soloFiscal=false){
 const {data,error}=await db().rpc('compra_nota_confirmar',{p_empresa:empresa,p_nota:nota,p_aplicaciones:aplicaciones,p_solo_fiscal:soloFiscal});
 if(error)throw new Error(error.code==='PGRST202'?'Ejecutá primero el SQL 039 de notas de compras.':error.message);
 return data;
}
export async function anularNotaCompra(empresa,nota,motivo){
 const {data,error}=await db().rpc('compra_nota_anular',{p_empresa:empresa,p_nota:nota,p_motivo:motivo});
 if(error)throw error;return data;
}
