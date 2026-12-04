import {buildDocument} from './document.mjs';import {outcome} from './mh.mjs';
export async function processJob({job,consulta=false,rpc,mh,build=buildDocument,names={take:'dte_trabajo_tomar',update:'dte_trabajo_actualizar'}}){
 let current=await rpc(names.take,{p_empresa:job.empresa_id,p_id:job.id,p_consulta:consulta});
 if(current.terminal)return current;const lease=current.lease;
 const update=async(estado,{documento=null,firmado=null,respuesta=null,error=null}={})=>{current=await rpc(names.update,{p_empresa:job.empresa_id,p_id:job.id,p_lease:lease,p_estado:estado,p_documento:documento,p_firmado:firmado,p_respuesta:respuesta,p_error:error});return current;};
 try{
  if(consulta){const token=await mh.token(current);let result=outcome(current,await mh.consult(current,token));if(result.estado!=='aceptado')result={estado:'incierto',respuesta:result.respuesta||null,error:'La consulta no confirmó un DTE recibido. Revisá con soporte antes de reenviar.'};return update(result.estado,result);}
  if(!current.firmado){const doc=build(current);const signed=await mh.sign(current,doc);await update('firmado',{documento:doc,firmado:signed});}
  const token=await mh.token(current);await update('enviando');
  const result=outcome(current,await mh.send(current,token));return await update(result.estado,result);
 }catch(e){
  // Una interrupción posterior al intento es ambigua: nunca se firma otro UUID ni se reenvía a ciegas.
  const uncertain=consulta||current.estado==='enviando'||current.estado==='incierto';
  return await update(uncertain?'incierto':'error_previo',{error:uncertain?'No se pudo confirmar la respuesta de MH. Consultá el resultado antes de reintentar.':String(e.message||'Error previo al envío').slice(0,1000)});
 }
}
