import test from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';
import {makeServer,BACKEND_VERSION} from '../src/server.mjs';
test('R2: la ruta GET de invalidación y la versión existen, autentican empresa y no contactan MH',async()=>{
 const empresa='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',factura='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';let reads=0;
 const fetcher=async(url,options)=>{const u=new URL(url);if(u.pathname==='/auth/v1/user')return new Response(JSON.stringify(options.headers.Authorization==='Bearer VALID'?{id:'user'}:{}),{status:options.headers.Authorization==='Bearer VALID'?200:401});
  assert.equal(u.hostname,'supabase.test');const p=JSON.parse(options.body);assert.equal(options.headers.Authorization,'Bearer VALID');
  if(p.p_empresa!==empresa)return new Response(JSON.stringify({message:'Sin acceso'}),{status:403});
  if(u.pathname.endsWith('/dte_contexto'))return new Response(JSON.stringify({factura:{id:factura},emision:{id:'emision',estado:'aceptado'}}));
  if(u.pathname.endsWith('/empresa_configuracion_unificada_leer'))return new Response(JSON.stringify({}));
  if(u.pathname.endsWith('/dte_invalidacion_contexto')){reads++;return new Response(JSON.stringify({emision:{id:'emision',estado:'aceptado'},invalidacion:null,reemplazos:[]}));}
  throw Error('RPC inesperada');
 };
 const server=makeServer({supabaseUrl:'https://supabase.test',anonKey:'anon',serviceKey:'service',origin:'http://erp.test',credentials:{},fetcher});server.listen(0,'127.0.0.1');await once(server,'listening');
 const route=`http://127.0.0.1:${server.address().port}/empresas/${empresa}/facturas/${factura}`,headers={Authorization:'Bearer VALID',Origin:'http://erp.test'};
 try{
  assert.equal((await fetch(route+'/invalidacion')).status,401);
  let r=await fetch(route+'/invalidacion',{headers});assert.equal(r.status,200);assert.equal((await r.json()).emision.estado,'aceptado');assert.equal(reads,1);assert.equal(r.headers.get('x-atlas-dte-version'),BACKEND_VERSION);
  r=await fetch(route+'/version',{headers});assert.deepEqual(await r.json(),{version:BACKEND_VERSION,ambiente:'00',invalidacion:true});
  r=await fetch(route.replace(empresa,'99999999-9999-4999-8999-999999999999')+'/invalidacion',{headers});assert.equal(r.status,400);assert.equal(reads,1);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
