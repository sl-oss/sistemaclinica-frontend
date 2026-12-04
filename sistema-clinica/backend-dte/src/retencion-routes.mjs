import {randomUUID} from 'node:crypto';
import {buildRetencion,prepararRetencion} from './retencion-document.mjs';
import {processJob} from './process.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const visible=j=>{if(!j)return null;const {firmado,lease,lease_hasta,...rest}=j;return rest;};
export async function atenderRetenciones({req,res,path,json,rpc,mh,token,user}){
 const empresa=path[1],id=path[3],action=path[4];
 // El JWT se valida en el servidor principal y este RPC comprueba la empresa ANTES de leer con service_role.
 const profile=await rpc('dte_emisor_leer',{p_empresa:empresa},token);
 if(req.method==='GET'&&path.length===3){const compra=new URL(req.url,'http://internal').searchParams.get('compra');if(compra&&!uuid.test(compra))throw Error('Compra inválida');json(200,await rpc('cr_contexto',{p_empresa:empresa,...(compra?{p_compra:compra}:{})},token));return;}
 const read=async()=>{let size=0;const chunks=[];for await(const part of req){size+=part.length;if(size>16000)throw Error('Solicitud demasiado extensa');chunks.push(part);}return JSON.parse(Buffer.concat(chunks).toString()||'{}');};
 if(req.method==='POST'&&id==='preparar'&&path.length===4){
  const body=await read();if(!uuid.test(body.compra_id||'')||!uuid.test(body.idempotencia||''))throw Error('Seleccioná la compra y una clave de reserva válida.');
  const ctx=await rpc('cr_contexto',{p_empresa:empresa,p_compra:body.compra_id},token);
  const emisor=profile.configuracion?.perfil;if(!emisor)throw Error('Configurá el emisor en los datos de empresa.');
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/El_Salvador',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date()),get=k=>parts.find(p=>p.type===k).value;
  const snapshot=prepararRetencion(ctx,emisor,`${get('year')}-${get('month')}-${get('day')}`,`${get('hour')}:${get('minute')}:${get('second')}`);
  snapshot.compra_version=ctx.compra.updated_at||null;
  buildRetencion({tipo_dte:'07',ambiente:'00',numero_control:`DTE-07-${emisor.codEstable}${emisor.codPuntoVenta}-000000000000001`,codigo_generacion:randomUUID(),snapshot});
  const job=await rpc('cr_preparar',{p_empresa:empresa,p_compra:body.compra_id,p_idempotencia:body.idempotencia,p_snapshot:snapshot,p_actor:user.id});
  json(200,visible(job));return;
 }
 if(!uuid.test(id||'')){json(404,{error:'Ruta de retención no encontrada'});return;}
 let job=await rpc('cr_leer',{p_empresa:empresa,p_id:id});if(!job){json(404,{error:'Retención no encontrada en esta empresa'});return;}
 if(req.method==='GET'&&!action){json(200,visible(job));return;}
 if(req.method==='GET'&&action==='json'){
  if(!job.documento||!job.firmado)throw Error('El comprobante todavía no está firmado.');
  res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="${job.codigo_generacion.toUpperCase()}.json"`});
  res.end(JSON.stringify({...job.documento,firmaElectronica:job.firmado,respuestaHacienda:job.respuesta||null},null,2));return;
 }
 if(req.method==='POST'&&['emitir','consultar'].includes(action)){
  if(action==='emitir'&&!job.firmado&&!job.documento&&job.intentos===0&&['preparado','error_previo'].includes(job.estado)){
   job=await rpc('cr_sincronizar_emisor',{p_empresa:empresa,p_id:job.id,p_emisor:profile.configuracion?.perfil,p_actor:user.id});
  }
  const result=await processJob({job,consulta:action==='consultar',rpc,mh,build:buildRetencion,names:{take:'cr_tomar',update:'cr_actualizar'}});
  json(200,visible(result));return;
 }
 json(405,{error:'Operación no permitida'});
}
