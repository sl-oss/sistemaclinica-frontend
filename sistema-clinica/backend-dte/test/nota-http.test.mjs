import test from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';
import {makeServer} from '../src/server.mjs';import {fixture} from './fixtures.mjs';import {buildDocument} from '../src/document.mjs';

test('HTTP notas guardadas: prepara desde servidor, ignora opciones editadas en la solicitud y emite',async()=>{
 const original=fixture('03'),emisor=original.snapshot.emisor;
 const originalDoc=buildDocument(original);
 const originId='11111111-1111-4111-8111-111111111111';
 const idempotencias=['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','cccccccc-cccc-4ccc-8ccc-cccccccccccc'];
 const jobs=new Map(),sent=[];
 const response=d=>new Response(JSON.stringify(d),{headers:{'Content-Type':'application/json'}});
 let idx=0;
 const fetcher=async(url,opt={})=>{
  const u=new URL(url);
  if(u.pathname==='/auth/v1/user')return opt.headers.Authorization==='Bearer TOKEN'?response({id:'user'}):new Response('{}',{status:401});
  if(u.pathname.startsWith('/rest/v1/rpc/')){
   const name=u.pathname.split('/').pop(),p=JSON.parse(opt.body);
   if(p.p_empresa!==original.empresa_id)return new Response(JSON.stringify({message:'Empresa ajena'}),{status:403});
   if(name==='dte_emisor_leer')return response({configuracion:{perfil:emisor,empresa_id:p.p_empresa},puede_editar:true});
   if(name==='notas_venta_contexto')return response({nota:{id:p.p_id,version:1,tipo_dte:p.p_id==='55555555-5555-4555-8555-555555555555'?'05':'06',origen_factura_id:originId,datos:{observaciones:'Ajuste',condicion_operacion:1,lineas:[{descripcion:'Ajuste guardado',cantidad:1,precio_unitario:100,descuento:0,tipo_producto:'servicio',codigo_unidad_mh:99,impuestos_snapshot:[{importe:13,calculo:'porcentaje',incluido_precio_modo:'no_incluido'}]}]}}});
   if(name==='dte_contexto')return response({factura:{tipo_dte:'03',id:originId},emision:{estado:'aceptado',sello:'SELLO ORIGINAL',documento:originalDoc}});
   if(name==='dte_adicional_listar')return response([...jobs.values()].map(j=>({id:j.id,empresa_id:j.empresa_id,tipo_dte:j.tipo_dte,numero_control:j.numero_control,codigo_generacion:j.codigo_generacion,estado:j.estado,sello:j.sello,importe_total:j.importe_total,origen_factura_id:j.origen_factura_id})));
   if(name==='dte_adicional_preparar'){
    const tipo=p.p_tipo;if(tipo!=='14'){assert.equal(p.p_total,113);assert.equal(p.p_opciones.items[0].descripcion,'Ajuste guardado');assert.equal(p.p_opciones.nota_borrador_version,1);}const id=`dddddddd-dddd-4ddd-8ddd-00000000000${++idx}`;
    const j={id,empresa_id:p.p_empresa,ambiente:'00',tipo_dte:tipo,numero_control:`DTE-${tipo}-M001P001-00000000000000${idx}`,codigo_generacion:`eeeeeeee-eeee-4eee-8eee-00000000000${idx}`,snapshot:p.p_snapshot,opciones:p.p_opciones,origen_factura_id:p.p_origen,importe_total:p.p_total,intentos:0,estado:'preparado',sello:null};jobs.set(id,j);return response(j);
   }
   if(name==='dte_adicional_leer')return response(jobs.get(p.p_id)||null);
   if(name==='dte_adicional_tomar'){const j=jobs.get(p.p_id);return response({...j,terminal:j.estado==='aceptado',lease:'test-lease'});}
   if(name==='dte_adicional_actualizar'){
    const j=jobs.get(p.p_id);Object.assign(j,{estado:p.p_estado,documento:p.p_documento||j.documento,firmado:p.p_firmado||j.firmado,respuesta:p.p_respuesta||j.respuesta,error:p.p_error||null,sello:p.p_respuesta?.selloRecibido||j.sello,intentos:j.intentos+(p.p_estado==='enviando'?1:0)});return response({...j,lease:'test-lease'});
   }
   throw Error('RPC sin simular: '+name);
  }
  if(u.hostname==='firma'){const b=JSON.parse(opt.body);return response({status:'OK',body:'a.'+Buffer.from(JSON.stringify(b.dteJson)).toString('base64url')+'.b'});}
  if(u.pathname==='/seguridad/auth')return response({status:'OK',body:{token:'Bearer MH_TEST'}});
  if(u.pathname==='/fesv/recepciondte'){
   const b=JSON.parse(opt.body);sent.push(b);return response({ambiente:'00',codigoGeneracion:b.codigoGeneracion,estado:'PROCESADO',selloRecibido:'SELLO PRUEBAS '+b.tipoDte});
  }
  throw Error('No debe llamar red real: '+u.toString());
 };
 const server=makeServer({supabaseUrl:'https://supabase.test',anonKey:'anon',serviceKey:'service',origin:'http://erp.test',credentials:{[original.empresa_id]:{nit:emisor.nit,user:'test',password:'test',signingPassword:'test'}},signerUrl:'http://firma/firmar',fetcher});server.listen(0,'127.0.0.1');await once(server,'listening');
 const base=`http://127.0.0.1:${server.address().port}/empresas/${original.empresa_id}/adicionales`;
 const headers={Authorization:'Bearer TOKEN',Origin:'http://erp.test','Content-Type':'application/json'};
 const post=async(url,obj)=>{const r=await fetch(url,{method:'POST',headers,body:JSON.stringify(obj)});const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d;};
 try{
  const fseOptions={condicionOperacion:1,pagoCodigo:'01',reteRenta:10,receptor:{tipoDocumento:'13',numDocumento:'01234567-8',nombre:'PERSONA DE PRUEBA',direccion:emisor.direccion},items:[{descripcion:'Servicio de prueba',cantidad:1,precioUni:100,montoDescu:0,tipoItem:2,uniMedida:99}]};
  const noteOptions={condicionOperacion:1,observaciones:'Ajuste de pruebas',items:[{descripcion:'Ajuste de prueba',cantidad:1,precioUni:100,montoDescu:0,tipoItem:2,uniMedida:99,tributacion:'gravada'}]};
  for(const [i,tipo] of ['14','05','06'].entries()){
   const prepared=await post(base+'/preparar',{idempotencia:idempotencias[i],...(tipo==='14'?{}:{borrador_id:tipo==='05'?'55555555-5555-4555-8555-555555555555':'66666666-6666-4666-8666-666666666666'}),tipo_dte:tipo,origen_factura_id:tipo==='14'?null:originId,opciones:tipo==='14'?fseOptions:noteOptions});
   assert.equal(prepared.vista_previa.identificacion.tipoDte,tipo);
   const aceptado=await post(base+'/'+prepared.id+'/emitir',{});assert.equal(aceptado.estado,'aceptado');assert.match(aceptado.sello,/SELLO PRUEBAS/);assert(!('firmado' in aceptado));
   const copia=await post(base+'/'+prepared.id+'/emitir',{});assert.equal(copia.estado,'aceptado');
   const json=await fetch(base+'/'+prepared.id+'/json',{headers});assert.equal(json.status,200);const contenido=await json.json();assert.equal(contenido.identificacion.tipoDte,tipo);assert.equal(contenido.respuestaHacienda.estado,'PROCESADO');
   const pdf=await fetch(base+'/'+prepared.id+'/pdf',{headers});assert.equal(pdf.status,200);assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
  }
  assert.equal(sent.length,3);assert.deepEqual(sent.map(x=>[x.tipoDte,x.version]),[['14',2],['05',4],['06',4]]);
  const forbidden=await fetch(base.replace(original.empresa_id,'ffffffff-ffff-4fff-8fff-ffffffffffff'),{headers});assert.equal(forbidden.status,400);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
