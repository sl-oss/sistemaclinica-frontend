import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const load=async relative=>import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(new URL(relative,import.meta.url))).toString('base64'));
const {bloqueoRestablecerVenta,puedeRestablecerVenta}=await load('../src/modules/ventas/utils/estadoFiscalVenta.js');
const {accionFse}=await load('../src/modules/compras/utils/transmitirFse.js');
const sale={id:'venta',estado:'generada',datos:{}};
test('Venta comercial sin emitir permite entrar a borrador',()=>{assert.equal(bloqueoRestablecerVenta(sale), '');assert(puedeRestablecerVenta(sale));});
test('Reserva fiscal sin envío permite corregir la venta',()=>{for(const estado of ['preparado','firmado','error_previo'])assert.equal(bloqueoRestablecerVenta({...sale,emision_mh:{estado,intentos:0}}),'');});
test('Bloqueos explican cobros, DTE enviado y JSON importado',()=>{assert.match(bloqueoRestablecerVenta(sale,[{estado:'aplicado'}]),/cobros vigentes/);for(const estado of ['aceptado','rechazado','incierto','enviando','invalidada'])assert.match(bloqueoRestablecerVenta({...sale,emision_mh:{estado,intentos:1}}),/transmitir/);assert.match(bloqueoRestablecerVenta({...sale,estado:'importada',datos:{resumen_dte:{}}}),/importado/);});
test('FSE archivado nunca habilita transmisión; FSE preparado vigente sí',()=>{assert.throws(()=>accionFse({tipo_dte:'14',estado:'preparado',archivada:true}),/archivada/);assert.equal(accionFse({tipo_dte:'14',estado:'preparado'}),'emitir');});
