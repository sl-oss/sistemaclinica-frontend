import {crearCorreoDte} from './correo-dte.mjs';
// ATLAS_BACKEND_ACCESOS_096
import {autorizarRuta096,exigirTipo096} from './autorizacion096.mjs';
import {atenderEventos069} from './eventos-069.mjs';
import {atenderRetenciones} from './retencion-routes.mjs';
import {generarPdfFactura,validarModeloPdf,generarPdfDteEmitido} from './pdf-react.mjs';
import {opcionesNotaBorrador} from './nota-borrador.mjs';
import {codigosInvalidacion} from './codigos-invalidacion.mjs';
import {construirInvalidacion,horaSalvador,clienteInvalidacion} from './invalidacion.mjs';
import http from 'node:http';import fs from 'node:fs';import {createHash,randomUUID} from 'node:crypto';import {pathToFileURL} from 'node:url';
import {CredentialVault} from './credential-vault.mjs';import {validateCredentials} from './native-signer.mjs';
import {MhClient} from './mh.mjs';import {processJob} from './process.mjs';import {buildDocument,validateEmisor} from './document.mjs';import {renderPdf} from './pdf.mjs';import {buildExtraDocument} from './extra-document.mjs';
export const BACKEND_VERSION='ATLAS-DTE-2026.11.15-R4';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function makeServer({supabaseUrl,anonKey,serviceKey,origin,credentials,signerUrl,keyring,trustLoopbackProxy=false,fetcher=fetch,pdfRenderer=generarPdfFactura}){
 const base=new URL(supabaseUrl);if(base.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(base.hostname))throw Error('SUPABASE_URL debe usar HTTPS');
 if(signerUrl){const signer=new URL(signerUrl);if(!['http:','https:'].includes(signer.protocol))throw Error('URL de firmador inválida');}
 const vault=keyring?new CredentialVault(keyring):null;
 const mh=new MhClient({credentials,signerUrl,fetcher,credentialResolver:vault?async job=>{const row=await rpc('dte_credenciales_interno_leer',{p_empresa:job.empresa_id});if(!row)throw Error('Configurá las credenciales MH de esta empresa');return {...vault.open(job.empresa_id,row.revision,row.sobre),revision:row.revision};}:undefined}),rates=new Map();
 async function rpc(name,args,jwt,profile='erp_facturacion'){const key=jwt?anonKey:serviceKey;const r=await fetcher(new URL('/rest/v1/rpc/'+name,base),{method:'POST',headers:{apikey:key,Authorization:jwt?'Bearer '+jwt:'Bearer '+serviceKey,'Content-Profile':profile,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(15000)});const d=await r.json();if(!r.ok)throw Error(d.message||'No se pudo acceder a la emisión');return d;}
 const renderFacturaAtlas=(job,{empresa,token})=>generarPdfDteEmitido(job,{supabaseUrl,pdfRenderer,leerLogo:async()=>{
  const cfg=await rpc('empresa_configuracion_leer',{p_empresa:empresa},token,'erp_core');
  if(!cfg?.empresa)throw Error('No se pudo obtener la configuración de la empresa para el PDF.');
  return cfg.empresa.logo_url||null;
 }});
 const correoDte=crearCorreoDte({base,serviceKey,anonKey,fetcher,renderPdf:renderFacturaAtlas});
 const publicJob=j=>{if(!j)return null;const {lease,lease_hasta,firmado,...rest}=j;return rest;};
 return http.createServer(async(req,res)=>{
  res.setHeader('X-Atlas-Dte-Version',BACKEND_VERSION);res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  const incoming=req.headers.origin;if(incoming&&incoming!==origin){res.writeHead(403).end();return;}
  if(incoming){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Expose-Headers','X-Atlas-Dte-Version');}
  if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Headers','Authorization,Content-Type');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');res.writeHead(204).end();return;}
  const json=(status,d)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(d));};
  try{
   const token=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];if(!token){json(401,{error:'Iniciá sesión para utilizar facturación'});return;}
   const auth=await fetcher(new URL('/auth/v1/user',base),{headers:{apikey:anonKey,Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)});const user=await auth.json();if(!auth.ok||!user.id){json(401,{error:'Sesión inválida o vencida'});return;}
   const now=Date.now(),rate=rates.get(user.id);if(rate&&rate.until>now&&rate.count>=30){json(429,{error:'Demasiadas solicitudes. Esperá un minuto'});return;}rates.set(user.id,rate&&rate.until>now?{...rate,count:rate.count+1}:{count:1,until:now+60000});if(rates.size>10000)for(const [k,v]of rates)if(v.until<now)rates.delete(k);
   const path=new URL(req.url,'http://internal').pathname.split('/').filter(Boolean);
   const accesoCtx096={base,anonKey,token,fetcher};
   try{await autorizarRuta096(accesoCtx096,req,path);}catch(e){json(e.status||503,{error:e.message});return;}

   if(await atenderEventos069({req,res,path,user,token,rpc,mh,json}))return;
   // ATLAS DTE 07: comprobantes de retención
   if(path[0]==='empresas'&&uuid.test(path[1]||'')&&path[2]==='retenciones'){await atenderRetenciones({req,res,path,json,rpc,mh,token,user});return;}
   if(path.length===4&&path[0]==='empresas'&&uuid.test(path[1])&&path[2]==='documentos'&&path[3]==='pdf'){
    if(req.method!=='POST'){json(405,{error:'Método no permitido'});return;}
    // El RPC valida pertenencia a la empresa con el JWT del usuario.
    await rpc('dte_emisor_leer',{p_empresa:path[1]},token);
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>2000000)throw Error('El documento PDF supera el tamaño permitido');chunks.push(chunk);}
    const {modelo}=JSON.parse(Buffer.concat(chunks).toString());validarModeloPdf(modelo);
    const pdf=await pdfRenderer(modelo,{supabaseUrl});
    const name=String(modelo.id.numeroControl||modelo.titulo).replace(/[^a-zA-Z0-9_-]/g,'_');
    res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${name}.pdf"`});res.end(pdf);return;
   }
   if(path.length===3&&path[0]==='empresas'&&uuid.test(path[1])&&path[2]==='credenciales'){
    const empresa=path[1],ctx=await rpc('dte_credenciales_estado',{p_empresa:empresa},token);
    if(req.method==='GET'){json(200,ctx);return;}
    if(!ctx.puede_configurar){json(403,{error:'Solo super owner y owner pueden configurar credenciales'});return;}
    if(req.method!=='POST'){json(405,{error:'Método no permitido'});return;}
    const loopback=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    const localOrigin=['localhost','127.0.0.1','[::1]'].includes(new URL(origin).hostname);
    if(!req.socket.encrypted&&!(loopback&&localOrigin)&&!(loopback&&trustLoopbackProxy&&req.headers['x-forwarded-proto']==='https')){json(400,{error:'La carga de credenciales requiere HTTPS o desarrollo local'});return;}
    if(!vault)throw Error('El servidor todavía no tiene llavero de cifrado');
    let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>400000)throw Error('La solicitud supera el límite permitido');chunks.push(chunk);}
    const b=JSON.parse(Buffer.concat(chunks).toString());if(!Number.isInteger(b.version)||b.version!==ctx.revision)throw Error('La configuración cambió. Actualizá antes de guardar');
    const allowed=['version','certificateBase64','user','password','signingPassword','publicPassword'];if(Object.keys(b).some(k=>!allowed.includes(k)))throw Error('Campos de credenciales no permitidos');
    for(const k of allowed.filter(k=>k!=='version'))if(b[k]!==undefined&&(typeof b[k]!=='string'||b[k].length>(k==='certificateBase64'?350000:2048)))throw Error('Campo de credenciales inválido');
    const row=await rpc('dte_credenciales_interno_leer',{p_empresa:empresa}),old=row?vault.open(empresa,row.revision,row.sobre):{};
    const c={nit:ctx.nit,user:b.user?.trim()||old.user||'',password:b.password||old.password||'',signingPassword:b.signingPassword||old.signingPassword||'',publicPassword:b.publicPassword||old.publicPassword||'',certificateBase64:b.certificateBase64||old.certificateBase64||''};
    const metadatos=validateCredentials(c),sobre=vault.seal(empresa,b.version+1,c);
    json(200,await rpc('dte_credenciales_interno_guardar',{p_empresa:empresa,p_actor:user.id,p_version:b.version,p_sobre:sobre,p_metadatos:metadatos}));return;
   }
   if(path.length===3&&path[0]==='empresas'&&uuid.test(path[1])&&path[2]==='emisor'){
    const args={p_empresa:path[1]};const ctx=await rpc('dte_emisor_leer',args,token);
    if(req.method==='GET'){json(200,ctx);return;}
    if(req.method==='POST'){
     let raw='',len=0;for await(const chunk of req){len+=chunk.length;if(len>20000)throw Error('Perfil demasiado grande');raw+=chunk;}const b=JSON.parse(raw);validateEmisor(b.perfil);
     json(200,await rpc('dte_emisor_guardar',{...args,p_version:b.version,p_perfil:b.perfil},token));return;
    }
   }
   // Nuevos DTE: almacenamiento fiscal separado. La sesión se valida ANTES de cualquier lectura service_role.
   if(path[0]==='empresas'&&uuid.test(path[1]||'')&&path[2]==='adicionales'){
    const empresa=path[1];
    const perfil=await rpc('dte_emisor_leer',{p_empresa:empresa},token);
    const emisorActual=perfil?.configuracion?.perfil;
    if(!emisorActual){throw Error('Configurá y autorizá el emisor fiscal para esta empresa');}
    validateEmisor(emisorActual);
    const rowId=path[3];
    if(path.length===3&&req.method==='GET'){
     const todos096=await rpc('dte_adicional_listar',{p_empresa:empresa});if(!Array.isArray(todos096))throw Error('Listado de adicionales no reconocido');const visibles096=[];for(const fila096 of todos096){try{await exigirTipo096(accesoCtx096,empresa,fila096.tipo_dte,'ver');visibles096.push(fila096);}catch(e){if(e.status!==403)throw e;}}json(200,visibles096);return;
    }
    const readBody=async()=>{const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>256000)throw Error('Solicitud demasiado extensa');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString()||'{}');};
    if(path.length===4&&rowId==='preparar'&&req.method==='POST'){
     const body=await readBody();let tipo=String(body.tipo_dte||'');let nota=null;
     if(body.borrador_id){if(!uuid.test(body.borrador_id))throw Error('Borrador inválido');const ctx=await rpc('notas_venta_contexto',{p_empresa:empresa,p_id:body.borrador_id},token);nota=ctx.nota;if(!nota)throw Error('Borrador no encontrado');if(nota.emision_id){const old=await rpc('dte_adicional_leer',{p_empresa:empresa,p_id:nota.emision_id});json(200,publicJob(old));return;}tipo=nota.tipo_dte;body.origen_factura_id=nota.origen_factura_id;}
     await exigirTipo096(accesoCtx096,empresa,tipo,'transmitir');
     if(!['05','06','14'].includes(tipo)||!uuid.test(body.idempotencia||''))throw Error('Tipo DTE o clave de emisión inválidos');
     let relacionado=null,originalTotal=null,origen=null;
     if(tipo!=='14'){
      if(!uuid.test(body.origen_factura_id||''))throw Error('Elegí el CCF procesado que se va a ajustar');
      origen=body.origen_factura_id;
      const ctx=await rpc('dte_contexto',{p_empresa:empresa,p_factura:origen},token);
      const old=ctx?.emision;
      if(ctx?.factura?.tipo_dte!=='03'||ctx?.factura?.emision_mh?.estado==='invalidada'||old?.estado!=='aceptado'||!old?.sello||old.documento?.identificacion?.tipoDte!=='03')throw Error('La NC/ND requiere un CCF original aceptado y sellado por MH');
      const d=old.documento;
      if(d.emisor?.nit!==emisorActual.nit)throw Error('NIT del emisor distinto del CCF original');
      originalTotal=d.resumen.totalPagar;
      relacionado={tipoDte:'03',codigoGeneracion:d.identificacion.codigoGeneracion,fecEmi:d.identificacion.fecEmi,totalPagar:originalTotal,receptor:d.receptor};
     }
     const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/El_Salvador',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
     const get=k=>parts.find(x=>x.type===k)?.value;
     const snapshot={emisor:emisorActual,fecha:`${get('year')}-${get('month')}-${get('day')}`,hora:`${get('hour')}:${get('minute')}:${get('second')}`,...(relacionado?{relacionado}:{})};
     const opciones=nota?opcionesNotaBorrador(nota):body.opciones||{};
     const preflight=buildExtraDocument({tipo_dte:tipo,ambiente:'00',numero_control:`DTE-${tipo}-${emisorActual.codEstable}${emisorActual.codPuntoVenta}-000000000000001`,codigo_generacion:'00000000-0000-4000-8000-000000000000',snapshot,opciones});
     const payload={p_empresa:empresa,p_tipo:tipo,p_origen:origen,p_idempotencia:body.idempotencia,
      p_hash:createHash('sha256').update(JSON.stringify({empresa,tipo,origen,opciones})).digest('hex'),
      p_snapshot:snapshot,p_opciones:opciones,p_total:preflight.resumen.totalPagar,p_original_total:originalTotal,p_actor:user.id};
     const job=await rpc('dte_adicional_preparar',payload);
     json(200,{...publicJob(job),vista_previa:buildExtraDocument(job)});return;
    }
    if(path.length>=4&&uuid.test(rowId||'')){
     const j=await rpc('dte_adicional_leer',{p_empresa:empresa,p_id:rowId});
     if(!j)throw Error('Documento no encontrado en esta empresa');
     await exigirTipo096(accesoCtx096,empresa,j.tipo_dte,req.method==='GET'?'ver':'transmitir');
     const action=path[4]||'contexto';
     if(req.method==='GET'&&action==='contexto'){json(200,publicJob(j));return;}
     if(req.method==='POST'&&['emitir','consultar'].includes(action)){
      const result=await processJob({job:j,consulta:action==='consultar',rpc:(n,a)=>rpc(n,a),mh,build:buildExtraDocument,names:{take:'dte_adicional_tomar',update:'dte_adicional_actualizar'}});
      json(200,publicJob(result));return;
     }
     if(req.method==='GET'&&['json','pdf'].includes(action)){
      if(!j.documento||!j.firmado)throw Error('El documento aún no está firmado');
      if(action==='json'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="${j.codigo_generacion.toUpperCase()}.json"`});res.end(JSON.stringify({...j.documento,respuestaHacienda:j.respuesta||null,firmaElectronica:j.firmado},null,2));return;}
      const pdf=await renderPdf(j);res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':`inline; filename="${j.codigo_generacion.toUpperCase()}.pdf"`});res.end(pdf);return;
     }
    }
    json(404,{error:'Ruta de DTE adicional no encontrada'});return;
   }
   if(path.length<4||path[0]!=='empresas'||path[2]!=='facturas'||!uuid.test(path[1])||!uuid.test(path[3])){json(404,{error:'Ruta no encontrada'});return;}
   const empresa=path[1],factura=path[3],action=path[4]||'contexto';const context=await rpc('dte_contexto',{p_empresa:empresa,p_factura:factura},token);
   let body={};if(req.method==='POST'){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>2*1024*1024)throw Error('La solicitud excede 2 MB');chunks.push(chunk);}body=JSON.parse(Buffer.concat(chunks).toString()||'{}');}

   if(req.method==='GET'&&action==='version'){json(200,{version:BACKEND_VERSION,ambiente:'00',invalidacion:true});return;}
   if(['invalidacion','invalidacion-enviar','invalidacion-json'].includes(action)){
    const info=await rpc('dte_invalidacion_contexto',{p_empresa:empresa,p_factura:factura},token);
    if(action==='invalidacion'&&req.method==='GET'){const cfg=await rpc('empresa_configuracion_unificada_leer',{p_empresa:empresa},token,'erp_core');json(200,{...info,codigos_emisor:codigosInvalidacion(context.emision,cfg)});return;}
    if(action==='invalidacion-enviar'&&req.method==='POST'){
     let job=info.invalidacion?.id&&info.invalidacion.estado!=='rechazado'?info.invalidacion:null;
     if(!job){
      let reemplazo=null;
      if(body.reemplazoId){if(!uuid.test(body.reemplazoId))throw Error('Elegí una factura de reemplazo');const rc=await rpc('dte_contexto',{p_empresa:empresa,p_factura:body.reemplazoId},token);reemplazo=rc.emision;}
      const cfg=await rpc('empresa_configuracion_unificada_leer',{p_empresa:empresa},token,'erp_core'),codes=codigosInvalidacion(context.emision,cfg);
      if(codes.bloqueado)throw Error(codes.motivos.join(' ')||'No se pudieron comprobar los códigos MH del emisor.');
      const documento=construirInvalidacion(context.emision,{...body,...codes},{codigo:randomUUID(),...horaSalvador(),reemplazo});
      job=await rpc('dte_invalidacion_preparar',{p_empresa:empresa,p_factura:factura,p_actor:user.id,p_documento:documento});
     }
     const result=await processJob({job,rpc:(n,a)=>rpc(n,a),mh:clienteInvalidacion(mh),build:j=>j.documento,names:{take:'dte_invalidacion_tomar',update:'dte_invalidacion_actualizar'}});
     json(200,publicJob(result));return;
    }
    if(action==='invalidacion-json'&&req.method==='GET'){
     const j=info.invalidacion;if(!j?.id)throw Error('No hay evento de invalidación');
     res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="invalidacion-${j.codigo_generacion.toUpperCase()}.json"`});
     res.end(JSON.stringify({evento:j.documento,respuestaHacienda:j.respuesta||null},null,2));return;
    }
    json(405,{error:'Método no permitido'});return;
   }
   if(action==='correo'&&req.method==='GET'){json(200,await correoDte.status(empresa,factura));return;}
   if(action==='correo'&&req.method==='POST'){json(200,await correoDte.enviar({empresa,factura,job:context.emision,token,manual:true,reenviarIntento:body.reenviarIntento}));return;}
   if(req.method==='GET'&&action==='contexto'){json(200,{...context,emision:publicJob(context.emision)});return;}
   if(req.method==='POST'&&action==='emisor'){validateEmisor(body.perfil);json(200,await rpc('dte_emisor_guardar',{p_empresa:empresa,p_version:body.version,p_perfil:body.perfil},token));return;}
   if(req.method==='POST'&&action==='preparar'){
    if(!context.configuracion)throw Error('Configurá el emisor');
    // Valida estructura y cálculo antes de consumir el correlativo.
    buildDocument({ambiente:'00',codigo_generacion:'00000000-0000-4000-8000-000000000000',numero_control:`DTE-${context.factura.tipo_dte}-${context.configuracion.perfil.codEstable}${context.configuracion.perfil.codPuntoVenta}-000000000000001`,snapshot:{factura:context.factura,emisor:context.configuracion.perfil,hora:'12:00:00'},opciones:body});
    const job=await rpc('dte_preparar',{p_empresa:empresa,p_factura:factura,p_opciones:body},token);json(200,{...publicJob(job),vista_previa:job.documento||buildDocument(job)});return;
   }
   if(req.method==='POST'&&['emitir','consultar'].includes(action)){
    if(!context.emision)throw Error('Prepará el DTE antes de enviarlo');const job=await processJob({job:context.emision,consulta:action==='consultar',rpc:(n,a)=>rpc(n,a),mh});
    let correo=null;if(job.estado==='aceptado'&&context.emision.estado!=='aceptado'){try{correo=await correoDte.enviar({empresa,factura,job,token});}catch(e){correo={estado:'revision',error:'DTE aceptado. No se pudo confirmar el registro del correo; revisá su estado antes de intentar nuevamente.'};}}
    json(200,{...publicJob(job),...(correo?{correo}: {})});return;
   }
   if(req.method==='GET'&&['json','pdf'].includes(action)){
    const j=context.emision;if(!j?.documento)throw Error('Aún no hay documento firmado');
    if(action==='json'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="${j.codigo_generacion.toUpperCase()}.json"`});res.end(JSON.stringify({...j.documento,...(j.respuesta?{respuestaHacienda:j.respuesta}:{}),firmaElectronica:j.firmado},null,2));return;}
    const pdf=await renderFacturaAtlas(j,{empresa,token});const name=String(j.numero_control||j.documento.identificacion.numeroControl||j.codigo_generacion).replace(/[^a-zA-Z0-9_-]/g,'_');res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':`inline; filename="${name}.pdf"`});res.end(pdf);return;
   }
   json(404,{error:'Operación no encontrada'});
  }catch(e){if(!res.headersSent)json(400,{error:(e instanceof SyntaxError?'Solicitud JSON inválida':String(e.message||'No se pudo procesar').slice(0,2000))});else res.end();}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const env=process.env;for(const key of ['SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','ERP_ORIGIN','DTE_KEYRING_FILE'])if(!env[key])throw Error('Falta configurar '+key);
 if(env.DTE_ENVIRONMENT!=='00')throw Error('Solo ambiente de pruebas 00 habilitado');
 const keyring=JSON.parse(fs.readFileSync(env.DTE_KEYRING_FILE,'utf8'));
 const server=makeServer({supabaseUrl:env.SUPABASE_URL,anonKey:env.SUPABASE_ANON_KEY,serviceKey:env.SUPABASE_SERVICE_ROLE_KEY,origin:env.ERP_ORIGIN,keyring,trustLoopbackProxy:env.TRUST_LOOPBACK_PROXY==='true'});server.requestTimeout=60000;server.listen(Number(env.PORT||8787),env.HOST||'127.0.0.1',()=>console.log(BACKEND_VERSION+' · pruebas 00 · invalidación MH habilitada. Producción deshabilitada.'));
}
