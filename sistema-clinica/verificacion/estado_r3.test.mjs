import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const text=fs.readFileSync(new URL('../src/modules/ventas/utils/estadoFiscalVenta.js',import.meta.url));const {mostrarRestablecerVenta,resumenResultadoMh,combinarEstadoMh}=await import('data:text/javascript;base64,'+text.toString('base64'));
const sale={id:'venta',estado:'generada',datos:{}};
test('Oculta el bloque después de cualquier envío, aun antes de refrescar BD',()=>{for(const estado of ['enviando','incierto','rechazado','aceptado','invalidada'])assert(!mostrarRestablecerVenta({...sale,emision_mh:resumenResultadoMh({id:'job',estado,intentos:1})}));});
test('Permite restablecer solamente sin envío',()=>{assert(mostrarRestablecerVenta(sale));assert(mostrarRestablecerVenta({...sale,emision_mh:{estado:'preparado',intentos:0}}));});
test('Una lectura vieja no revierte procesado o invalidado',()=>{const accepted={estado:'aceptado'},invalid={estado:'invalidada'};assert.equal(combinarEstadoMh({estado:'preparado'},accepted),accepted);assert.equal(combinarEstadoMh(invalid,accepted),invalid);assert.equal(combinarEstadoMh(accepted,{estado:'preparado'}),accepted);});
