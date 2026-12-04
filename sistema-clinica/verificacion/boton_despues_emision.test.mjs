import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const source=fs.readFileSync(new URL('../src/modules/ventas/utils/estadoFiscalVenta.js',import.meta.url),'utf8');
const {mostrarRestablecerVenta}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const sale={id:'venta',estado:'generada',datos:{}};
test('No muestra botón ni texto de restablecimiento cuando MH procesó o invalidó',()=>{for(const estado of ['aceptado','invalidada'])assert.equal(mostrarRestablecerVenta({...sale,emision_mh:{estado}}),false);});
test('Sin emitir y con reserva sin envío conserva el botón',()=>{assert(mostrarRestablecerVenta(sale));assert(mostrarRestablecerVenta({...sale,emision_mh:{estado:'preparado',intentos:0}}));});
test('No muestra restablecimiento en un JSON fiscal importado ni en borrador',()=>{assert(!mostrarRestablecerVenta({...sale,estado:'importada'}));assert(!mostrarRestablecerVenta({...sale,datos:{resumen_dte:{}}}));assert(!mostrarRestablecerVenta({...sale,estado:'borrador'}));});
