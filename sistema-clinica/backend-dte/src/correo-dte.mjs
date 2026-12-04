import {createHmac} from 'node:crypto';
// Delivery is independent of the MH transaction. Only the backend writes this ledger.
export function crearCorreoDte({base,serviceKey,anonKey,fetcher=fetch,renderPdf}){
 const headers={apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Accept-Profile':'erp_facturacion','Content-Profile':'erp_facturacion','Content-Type':'application/json',Prefer:'return=representation'};
 async function db(method,filters,body){
  const url=new URL('/rest/v1/envios_correo_dte096',base);for(const [k,v] of Object.entries(filters))url.searchParams.set(k,v);
  const r=await fetcher(url,{method,headers,...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000)});
  const d=await r.json();if(!r.ok){const e=Error('No se pudo registrar el correo DTE. Revisá la instalación SQL.');e.code=d.code;throw e;}return d;
 }
 const filters=(empresa,factura)=>({empresa_id:'eq.'+empresa,factura_id:'eq.'+factura});
 const visible=r=>r?{estado:r.estado,destinatario:r.destinatario,error:r.error,enviado_at:r.enviado_at,intentos:r.intentos}: {estado:'pendiente'};
 async function status(empresa,factura){return visible((await db('GET',filters(empresa,factura)))[0]);}
 async function enviar({empresa,factura,job,token,manual=false,reenviarIntento}){
  if(job?.estado!=='aceptado'||!job.sello||!job.documento||!job.firmado)throw Error('Solo se puede enviar un DTE aceptado, firmado y con sello MH.');
  if(String(job.empresa_id)!==empresa||String(job.documento.identificacion?.codigoGeneracion).toUpperCase()!==String(job.codigo_generacion).toUpperCase())throw Error('El DTE no coincide con la empresa o emisión.');
  const rec=job.documento.receptor||{},to=String(rec.correo||'').trim();
  const f=filters(empresa,factura);let row=(await db('GET',f))[0];
  if(row&&row.emision_id!==job.id)throw Error('La reserva de correo corresponde a otra emisión; revisá con soporte.');
  const reenvio=manual&&row?.estado==='enviado'&&Number.isInteger(reenviarIntento)&&reenviarIntento===row.intentos;
  if(row&&(!manual||(row.estado!=='error'&&!reenvio)))return visible(row);
  if(reenviarIntento!==undefined&&!reenvio)return visible(row);
  if(!row){try{row=(await db('POST',{}, {empresa_id:empresa,factura_id:factura,emision_id:job.id,estado:'enviando',destinatario:to||null,intentos:1}))[0];}catch(e){if(e.code==='23505')return status(empresa,factura);throw e;}}
  else {row=(await db('PATCH',{...f,estado:'eq.'+row.estado,intentos:'eq.'+row.intentos},{estado:'enviando',error:null,destinatario:to||null,intentos:row.intentos+1,actualizado_at:new Date().toISOString()}))[0];if(!row)return status(empresa,factura);}
  let state='error',error=null,messageId=null;
  try{
   if(!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to))throw Error('El receptor del DTE no tiene un correo válido. Revisá el documento con soporte.');
   const code=String(job.codigo_generacion).toUpperCase(),pdf=await renderPdf(job,{empresa,token});
   const pdfName=String(job.numero_control||job.documento.identificacion?.numeroControl||code).replace(/[^a-zA-Z0-9_-]/g,'_')+'.pdf';
   const doc=JSON.stringify({...job.documento,...(job.respuesta?{respuestaHacienda:job.respuesta}:{}),firmaElectronica:job.firmado},null,2);
   const test=job.documento.identificacion?.ambiente==='00',prefix=test?'[PRUEBAS] ':'';
   const payload={action:'send_accepted_dte096',empresaId:empresa,modulo:'ventas',documentoTipo:'factura_dte',documentoId:factura,to:[to],subject:prefix+'Documento tributario electrónico '+job.numero_control,text:`Estimado/a cliente:\n\nAdjuntamos su documento tributario electrónico ${job.numero_control}, en PDF y JSON.\n${test?'Documento de pruebas, sin valor tributario.\n':''}\nAtentamente,\n${job.documento.emisor?.nombre||'ATLAS'}`,attachments:[{filename:pdfName,contentType:'application/pdf',contentBase64:Buffer.from(pdf).toString('base64')},{filename:code+'.json',contentType:'application/json',contentBase64:Buffer.from(doc).toString('base64')}]};
   if(JSON.stringify(payload).length>8_000_000)throw Error('Los adjuntos superan el límite de envío.');
   const raw=JSON.stringify(payload),timestamp=String(Date.now());
   const signature=createHmac('sha256',serviceKey).update(timestamp+'\n'+token+'\n'+raw).digest('hex');
   state='incierto';
   const r=await fetcher(new URL('/functions/v1/send-email',base),{method:'POST',headers:{apikey:anonKey,Authorization:'Bearer '+token,'Content-Type':'application/json','X-Atlas-Dte-Time':timestamp,'X-Atlas-Dte-Signature':signature},body:raw,signal:AbortSignal.timeout(45000)});
   const d=await r.json();
   if(r.ok&&d.ok===true&&d.messageId){state='enviado';messageId=d.messageId;}
   else {if(d.dteRetryable===true)state='error';throw Error(d.error||'No se confirmó el envío del correo.');}
  }catch(e){error=String(e.message||'No se confirmó el correo').slice(0,1000);}
  const updated=(await db('PATCH',{...f,estado:'eq.enviando',intentos:'eq.'+row.intentos},{estado:state,error,proveedor_message_id:messageId,enviado_at:state==='enviado'?new Date().toISOString():null,actualizado_at:new Date().toISOString()}))[0];
  return visible(updated||row);
 }
 return {status,enviar};
}
