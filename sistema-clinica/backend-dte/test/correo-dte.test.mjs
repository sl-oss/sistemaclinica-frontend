import {test} from 'node:test';import assert from 'node:assert/strict';import {crearCorreoDte} from '../src/correo-dte.mjs';
const empresa='empresa',factura='factura',job={id:'emision',empresa_id:empresa,estado:'aceptado',sello:'sello',firmado:'firma',codigo_generacion:'ABC',numero_control:'DTE-01',documento:{identificacion:{codigoGeneracion:'ABC',ambiente:'00'},receptor:{correo:'cliente@example.com'},emisor:{nombre:'Empresa'}}};
function setup(mode='ok'){
 let row=null,emails=0;const response=(data,status=200)=>new Response(JSON.stringify(data),{status});
 const fetcher=async(url,opts)=>{if(url.pathname.includes('/functions/')){emails++;const p=JSON.parse(opts.body);assert.equal(p.to[0],'cliente@example.com');assert.equal(p.attachments.length,2);assert.equal(p.attachments[0].filename,'DTE-01.pdf');assert.equal(Buffer.from(p.attachments[0].contentBase64,'base64').toString(),'%PDF-test');assert.equal(p.subject.startsWith('[PRUEBAS]'),true);if(mode==='network')throw Error('network');if(mode==='error')return response({error:'Sin cuenta',dteRetryable:true},500);return response({ok:true,messageId:'gmail-id'});}
  const b=opts.body?JSON.parse(opts.body):null;
  if(opts.method==='GET')return response(row?[row]:[]);
  if(opts.method==='POST'){if(row)return response({code:'23505'},409);row={...b};return response([row]);}
  if(url.searchParams.get('estado')!=='eq.'+row.estado||url.searchParams.get('intentos')!=='eq.'+row.intentos)return response([]);row={...row,...b};return response([row]);};
 const correo=crearCorreoDte({base:new URL('https://example.com'),serviceKey:'service',anonKey:'anon',fetcher,renderPdf:async(j,c)=>{assert.equal(j.id,'emision');assert.equal(c.empresa,empresa);assert.equal(c.token,'token');return Buffer.from('%PDF-test');}});return {correo,emails:()=>emails,mode:m=>mode=m};
}
const args={empresa,factura,job,token:'token'};
test('accepted sends once with PDF and JSON; repeated attempt is suppressed',async()=>{const s=setup();assert.equal((await s.correo.enviar(args)).estado,'enviado');assert.equal((await s.correo.enviar({...args,manual:true})).estado,'enviado');assert.equal(s.emails(),1);});
test('definite failure can retry manually',async()=>{const s=setup('error');assert.equal((await s.correo.enviar(args)).estado,'error');assert.equal((await s.correo.enviar(args)).estado,'error');s.mode('ok');assert.equal((await s.correo.enviar({...args,manual:true})).estado,'enviado');assert.equal(s.emails(),2);});
test('uncertain network failure is not resent',async()=>{const s=setup('network');assert.equal((await s.correo.enviar(args)).estado,'incierto');assert.equal((await s.correo.enviar({...args,manual:true})).estado,'incierto');assert.equal(s.emails(),1);});
test('unaccepted or wrong company rejected',async()=>{const s=setup();await assert.rejects(s.correo.enviar({...args,job:{...job,estado:'rechazado'}}));await assert.rejects(s.correo.enviar({...args,empresa:'otra'}));assert.equal(s.emails(),0);});
test('no recipient never contacts Gmail',async()=>{const s=setup();assert.equal((await s.correo.enviar({...args,job:{...job,documento:{...job.documento,receptor:{}}}})).estado,'error');assert.equal(s.emails(),0);});
test('parallel calls claim once',async()=>{const s=setup();await Promise.all([s.correo.enviar(args),s.correo.enviar(args)]);assert.equal(s.emails(),1);});

test('explicit resend of confirmed attempt only; concurrent or stale confirmations do not resend twice',async()=>{const s=setup();await s.correo.enviar(args);await Promise.all([s.correo.enviar({...args,manual:true,reenviarIntento:1}),s.correo.enviar({...args,manual:true,reenviarIntento:1})]);assert.equal(s.emails(),2);await s.correo.enviar({...args,manual:true,reenviarIntento:1});assert.equal(s.emails(),2);});
