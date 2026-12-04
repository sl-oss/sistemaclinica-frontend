import test from 'node:test';import assert from 'node:assert/strict';
import {construirInvalidacion,clienteInvalidacion,horaSalvador} from '../src/invalidacion.mjs';
import {buildDocument} from '../src/document.mjs';import {processJob} from '../src/process.mjs';import {outcome} from '../src/mh.mjs';import {fixture} from './fixtures.mjs';
const opciones={tipoAnulacion:2,motivoAnulacion:'Operación rescindida',nombreResponsable:'Responsable de pruebas',tipDocResponsable:'13',numDocResponsable:'00000000-0',nombreSolicita:'Solicitante de pruebas',tipDocSolicita:'13',numDocSolicita:'00000000-0',codEstableMH:'M001',codPuntoVentaMH:'P001'};
const id={codigo:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',fecha:'2026-11-14',hora:'12:00:00'};
const original=tipo=>{const j=fixture(tipo);j.estado='aceptado';j.sello='A'.repeat(40);j.documento=buildDocument(j);return j;};
test('Invalidación v3 oficial: conserva emisor, receptor, identidad y sello originales; rescisión sin reemplazo',()=>{
 for(const tipo of ['01','03']){const j=original(tipo),d=construirInvalidacion(j,opciones,id);assert.equal(d.identificacion.version,3);assert.equal(d.documento.codigoGeneracion,j.documento.identificacion.codigoGeneracion);assert.equal(d.documento.codigoGeneracionR,null);assert.equal(d.documento.selloRecibido,j.sello);assert(!('montoIva' in d.documento));assert(!('tipoEstablecimiento' in d.emisor));}
});
test('Bloquea producción, sin procesar, sello inexistente o inválido y responsable omitido',()=>{
 const j=original();for(const p of [{ambiente:'01'},{estado:'rechazado'},{sello:null},{sello:'corto'}])assert.throws(()=>construirInvalidacion({...j,...p},opciones,id));
 assert.throws(()=>construirInvalidacion(j,{...opciones,nombreResponsable:''},id));
 assert.throws(()=>construirInvalidacion(j,{...opciones,codEstableMH:''},id));
});
test('Corrección/otros exige reemplazo procesado del mismo tipo y emisor; rescisión no lo acepta',()=>{
 const j=original('03'),r=structuredClone(j);r.id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';r.codigo_generacion=r.id;r.documento.identificacion.codigoGeneracion=r.id.toUpperCase();
 assert.throws(()=>construirInvalidacion(j,{...opciones,tipoAnulacion:1},id),/reemplazo/);
 assert.equal(construirInvalidacion(j,{...opciones,tipoAnulacion:1},{...id,reemplazo:r}).documento.codigoGeneracionR,r.id.toUpperCase());
 r.tipo_dte='01';assert.throws(()=>construirInvalidacion(j,{...opciones,tipoAnulacion:3},{...id,reemplazo:r}),/reemplazo/);
 assert.throws(()=>construirInvalidacion(j,{...opciones,reemplazoId:r.id},{...id,reemplazo:r}),/rescisión/);
});
test('Envío al servicio oficial de invalidación usa evento firmado y versión 3; no confunde consulta de DTE',async()=>{
 let sent;const c=clienteInvalidacion({http:async(url,options)=>{sent={url,body:JSON.parse(options.body)};return {ok:true};}});
 await c.send({intentos:1,firmado:'jws'},'Bearer token');assert.equal(sent.url,'https://apitest.dtes.mh.gob.sv/fesv/anulardte');assert.deepEqual(sent.body,{ambiente:'00',idEnvio:1,version:3,documento:'jws'});assert.throws(()=>c.consult(),/no se reenvía/);
});
test('Timeout queda incierto, conserva UUID y firma y no permite un segundo envío ciego',async()=>{
 const o=original(),doc=construirInvalidacion(o,opciones,id);let j={id:'id',empresa_id:o.empresa_id,codigo_generacion:id.codigo,estado:'preparado',snapshot:o.snapshot,documento:doc,intentos:0},sends=0;
 const rpc=async(name,a)=>{if(name==='take'){if(j.estado==='incierto')throw Error('No se reenvía');return {...j,lease:'lease'};}j={...j,estado:a.p_estado,firmado:a.p_firmado||j.firmado,intentos:j.intentos+(a.p_estado==='enviando'?1:0)};return j;};
 const mh={sign:async()=> 'jws',token:async()=> 'tok',send:async()=>{sends++;throw Error('timeout');}};
 let result=await processJob({job:j,rpc,mh,build:j=>j.documento,names:{take:'take',update:'update'}});assert.equal(result.estado,'incierto');assert.equal(result.firmado,'jws');await assert.rejects(()=>processJob({job:j,rpc,mh,build:j=>j.documento,names:{take:'take',update:'update'}}));assert.equal(sends,1);
});
test('Respuesta fiscal de otro evento/ambiente o sin sello nunca confirma invalidación',()=>{
 const job={codigo_generacion:id.codigo},d={ambiente:'00',codigoGeneracion:id.codigo.toUpperCase(),estado:'PROCESADO',selloRecibido:'B'.repeat(40)};
 assert.equal(outcome(job,{data:d}).estado,'aceptado');for(const p of [{ambiente:'01'},{codigoGeneracion:'OTRO'},{selloRecibido:null}])assert.equal(outcome(job,{data:{...d,...p}}).estado,'incierto');
 assert.deepEqual(horaSalvador(new Date('2026-11-14T05:30:10Z')),{fecha:'2026-11-13',hora:'23:30:10'});
});

test('API: autentica empresa, transmite invalidación una vez y devuelve respuesta sin credenciales ni lease',async()=>{
 const {makeServer}=await import('../src/server.mjs');const {once}=await import('node:events');const j=original('03'),empresa=j.empresa_id,factura='ffffffff-ffff-4fff-8fff-ffffffffffff';let job=null,sends=0;
 const response=(x,status=200)=>new Response(JSON.stringify(x),{status});
 const fetcher=async(url,opt={})=>{const u=new URL(url);
  if(u.pathname==='/auth/v1/user')return opt.headers.Authorization==='Bearer VALID'?response({id:'actor'}):response({},401);
  if(u.pathname.startsWith('/rest/v1/rpc/')){
   const name=u.pathname.split('/').at(-1),a=JSON.parse(opt.body);
   if(name==='dte_contexto'){assert.equal(opt.headers.Authorization,'Bearer VALID');if(a.p_empresa!==empresa)return response({message:'Sin acceso'},403);return response({factura:{id:factura},emision:j});}
   if(name==='dte_invalidacion_contexto')return response({emision:j,invalidacion:job,reemplazos:[]});
   if(name==='empresa_configuracion_unificada_leer'){assert.equal(opt.headers['Content-Profile'],'erp_core');return response({configuracion:{perfil:j.snapshot.emisor},empresa:{configuracion_fiscal:{codEstableMH:'M001',codPuntoVentaMH:'P001'}}});}
   assert.equal(opt.headers.Authorization,'Bearer service');
   if(name==='dte_invalidacion_preparar'){assert.equal(a.p_actor,'actor');job={id:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',empresa_id:empresa,codigo_generacion:a.p_documento.identificacion.codigoGeneracion,documento:a.p_documento,snapshot:j.snapshot,estado:'preparado',intentos:0};return response(job);}
   if(name==='dte_invalidacion_tomar'){if(job.estado==='aceptado')return response({...job,terminal:true});job={...job,lease:'lease'};return response(job);}
   if(name==='dte_invalidacion_actualizar'){job={...job,estado:a.p_estado,firmado:a.p_firmado||job.firmado,intentos:job.intentos+(a.p_estado==='enviando'?1:0),respuesta:a.p_respuesta||job.respuesta,sello:a.p_respuesta?.selloRecibido||job.sello};return response(job);}
   throw Error('RPC inesperada '+name);
  }
  if(u.hostname==='firmador'){const d=JSON.parse(opt.body).dteJson;return response({status:'OK',body:'header.'+Buffer.from(JSON.stringify(d)).toString('base64url')+'.signature'});}
  if(u.pathname==='/seguridad/auth')return response({status:'OK',body:{token:'Bearer MH_TOKEN'}});
  if(u.pathname==='/fesv/anulardte'){sends++;assert.equal(JSON.parse(opt.body).version,3);return response({ambiente:'00',codigoGeneracion:job.codigo_generacion,estado:'PROCESADO',selloRecibido:'B'.repeat(40),descripcionMsg:'Invalidación recibida y procesada'});}
  throw Error('Red no prevista');
 };
 const server=makeServer({supabaseUrl:'https://supabase.test',anonKey:'anon',serviceKey:'service',origin:'http://erp.test',credentials:{[empresa]:{nit:j.snapshot.emisor.nit,user:'user',password:'secret',signingPassword:'private'}},signerUrl:'http://firmador/',fetcher});server.listen(0,'127.0.0.1');await once(server,'listening');
 const base=`http://127.0.0.1:${server.address().port}/empresas/${empresa}/facturas/${factura}`,headers={Authorization:'Bearer VALID',Origin:'http://erp.test','Content-Type':'application/json'};
 try{
  assert.equal((await fetch(base+'/invalidacion')).status,401);
  assert.equal((await fetch(base.replace(empresa,'99999999-9999-4999-8999-999999999999')+'/invalidacion',{headers})).status,400);
  const send=()=>fetch(base+'/invalidacion-enviar',{method:'POST',headers,body:JSON.stringify(opciones)});
  let r=await send();assert.equal(r.status,200);const result=await r.json();assert.equal(result.estado,'aceptado');assert(!('lease' in result));assert(!('firmado' in result));assert(!JSON.stringify(result).includes('secret'));
  await send();assert.equal(sends,1);
  r=await fetch(base+'/invalidacion-json',{headers});assert.equal((await r.json()).respuestaHacienda.estado,'PROCESADO');
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
