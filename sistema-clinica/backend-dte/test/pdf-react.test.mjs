import test from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';
import {makeServer} from '../src/server.mjs';import {validarModeloPdf} from '../src/pdf-react.mjs';
import {renderDocumento,css} from '../generated/documento-template.mjs';
const empresa='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const model=tipo=>({tipo,fiscal:!['cotizacion','pedido'].includes(tipo),titulo:'DOCUMENTO DE PRUEBA',emisor:{nombre:'EMPRESA PRUEBA'},receptor:{nombre:'CLIENTE PRUEBA'},id:{ambiente:'00',codigoGeneracion:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',numeroControl:'DTE-'+tipo,selloRecepcion:'SELLO',fechaEmision:'2026-11-13',moneda:'USD'},items:[{n:1,cantidad:1,descripcion:'Línea de ejemplo',precioUnitario:100,descuento:0,compra:100,ventaGravada:100}],sums:[['Base',100]],pagos:[],relacionados:[],total:100,totalLetras:'CIEN DÓLARES'});
test('La plantilla PDF usa las mismas tarjetas y QR que FacturaDTE para los siete tipos',()=>{
 for(const t of ['01','03','05','06','14','cotizacion','pedido']){const m=model(t);validarModeloPdf(m);const html=renderDocumento(m);assert(html.includes('dte-head'));assert(html.includes('dte-card'));assert(html.includes('dte-pay'));assert(html.includes('Línea de ejemplo'));assert.equal(html.includes('<small>Consulta MH</small>'),m.fiscal);assert(html.includes('dte-atlas-brand'));}
 assert(css.includes('#D1FAE5'));assert(css.includes('.dte-party'));assert(css.includes('size:letter;margin:0'));
 assert.throws(()=>validarModeloPdf({...model('01'),items:Array(1001).fill({})}),/incompletos/);
});
test('Descarga PDF: autentica y comprueba empresa antes de llamar al renderer; rechaza datos inválidos',async()=>{
 let renders=0;
 const fetcher=async(url,opt)=>{const u=new URL(url);if(u.pathname==='/auth/v1/user')return new Response(JSON.stringify({id:'user'}));const p=JSON.parse(opt.body);assert.equal(opt.headers.Authorization,'Bearer TOKEN');return new Response(JSON.stringify(p.p_empresa===empresa?{}:{message:'Empresa ajena'}),{status:p.p_empresa===empresa?200:403});};
 const server=makeServer({supabaseUrl:'https://supabase.test',anonKey:'anon',serviceKey:'service',origin:'http://erp.test',credentials:{},fetcher,pdfRenderer:async m=>{renders++;assert.equal(m.tipo,'14');return Buffer.from('%PDF-1.7\nMOCK');}});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const url=`http://127.0.0.1:${server.address().port}/empresas/${empresa}/documentos/pdf`;
 try{
  const send=(u,m,token=true)=>fetch(u,{method:'POST',headers:{Origin:'http://erp.test','Content-Type':'application/json',...(token?{Authorization:'Bearer TOKEN'}:{})},body:JSON.stringify({modelo:m})});
  let r=await send(url,model('14'),false);assert.equal(r.status,401);assert.equal(renders,0);
  r=await send(url.replace(empresa,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),model('14'));assert(!r.ok);assert.equal(renders,0);
  r=await send(url,{tipo:'14'});assert(!r.ok);assert.equal(renders,0);
  r=await send(url,model('14'));assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/pdf');assert.match(await r.text(),/^%PDF/);assert.equal(renders,1);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
