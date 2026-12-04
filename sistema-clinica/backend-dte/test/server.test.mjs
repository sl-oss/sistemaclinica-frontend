import test from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';import {makeServer} from '../src/server.mjs';import {fixture} from './fixtures.mjs';
test('API HTTP: autentica, prepara, firma, transmite una vez, consulta y descarga PDF/JSON; rechaza CORS y tenant ajeno',async()=>{
 const j=fixture(),calls=[];let job=null;const factura={...j.snapshot.factura,id:'dddddddd-dddd-4ddd-8ddd-dddddddddddd'},perfil=j.snapshot.emisor;
 const ok=d=>new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}});
 const fetcher=async(url,opt={})=>{
  const u=new URL(url);calls.push({host:u.hostname,path:u.pathname});
  if(u.pathname==='/auth/v1/user')return opt.headers.Authorization==='Bearer VALID'?ok({id:'user'}):new Response('{}',{status:401});
  if(u.pathname.startsWith('/rest/v1/rpc/')){
   const n=u.pathname.split('/').pop(),a=JSON.parse(opt.body);
   if(a.p_empresa!==j.empresa_id)return new Response(JSON.stringify({message:'Sin acceso'}),{status:403});
   if(n==='dte_contexto')return ok({factura,configuracion:{perfil,version:1},contacto:null,catalogos:[],unidades:[],emision:job});
   if(n==='dte_preparar'){job={...j,factura_id:factura.id,estado:'preparado',intentos:0,opciones:a.p_opciones};return ok(job);}
   if(n==='dte_trabajo_tomar'){if(job.estado==='aceptado')return ok({...job,terminal:true});job={...job,lease:'lease'};return ok(job);}
   if(n==='dte_trabajo_actualizar'){job={...job,estado:a.p_estado,documento:a.p_documento||job.documento,firmado:a.p_firmado||job.firmado,respuesta:a.p_respuesta||job.respuesta,sello:a.p_respuesta?.selloRecibido||job.sello,intentos:job.intentos+(a.p_estado==='enviando'?1:0)};return ok(job);}
   throw Error('RPC inesperada '+n);
  }
  if(u.hostname==='firmador'){const b=JSON.parse(opt.body);assert.equal(b.passwordPri,'sign-secret');return ok({status:'OK',body:'header.'+Buffer.from(JSON.stringify(b.dteJson)).toString('base64url')+'.signature'});}
  if(u.pathname==='/seguridad/auth'){assert.equal(new URLSearchParams(opt.body).get('pwd'),'mh-secret');return ok({status:'OK',body:{token:'Bearer MH_TOKEN'}});}
  if(u.pathname==='/fesv/recepciondte'){const body=JSON.parse(opt.body);assert.equal(body.version,2);assert.equal(body.tipoDte,'01');assert.equal(body.ambiente,'00');assert.equal(body.codigoGeneracion,j.codigo_generacion.toUpperCase());return ok({ambiente:'00',codigoGeneracion:j.codigo_generacion.toUpperCase(),estado:'PROCESADO',selloRecibido:'SELLO_SIMULADO'});}
  throw Error('Red no esperada');
 };
 const server=makeServer({supabaseUrl:'https://supabase.test',anonKey:'anon',serviceKey:'service',origin:'http://erp.test',credentials:{[j.empresa_id]:{nit:perfil.nit,user:'u',password:'mh-secret',signingPassword:'sign-secret'}},signerUrl:'http://firmador/firmardocumento/',fetcher});
 server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port,route=`/empresas/${j.empresa_id}/facturas/${factura.id}`;
 const headers={Authorization:'Bearer VALID',Origin:'http://erp.test','Content-Type':'application/json'};
 try{
  assert.equal((await fetch(base+route)).status,401);
  assert.equal((await fetch(base+route,{headers:{...headers,Origin:'http://ajeno.test'}})).status,403);
  assert.equal((await fetch(base+route,{headers:{...headers,Authorization:'Bearer FORGED'}})).status,401);
  assert.equal((await fetch(base+route.replace(j.empresa_id,'ffffffff-ffff-4fff-8fff-ffffffffffff'),{headers})).status,400);
  let r=await fetch(base+route+'/preparar',{method:'POST',headers,body:JSON.stringify(j.opciones)});assert.equal(r.status,200);assert.equal((await r.json()).numero_control,j.numero_control);
  r=await fetch(base+route+'/emitir',{method:'POST',headers,body:'{}'});let accepted=await r.json();assert.equal(accepted.estado,'aceptado');assert(!Object.hasOwn(accepted,'firmado'));assert(!Object.hasOwn(accepted,'lease'));
  await fetch(base+route+'/emitir',{method:'POST',headers,body:'{}'});assert.equal(calls.filter(c=>c.path==='/fesv/recepciondte').length,1);
  r=await fetch(base+route+'/json',{headers});const json=await r.json();assert.equal(json.respuestaHacienda.selloRecibido,'SELLO_SIMULADO');assert(!JSON.stringify(json).includes('mh-secret'));
  r=await fetch(base+route+'/pdf',{headers});assert.equal(r.headers.get('content-type'),'application/pdf');assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
