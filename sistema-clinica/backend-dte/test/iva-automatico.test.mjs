import test from 'node:test';import assert from 'node:assert/strict';import {fixture} from './fixtures.mjs';import {buildDocument} from '../src/document.mjs';
for(const [label,perci,rete,total]of[['percepción',1,0,114],['retención',0,1,112]])test(`CCF ${label}: resumen MH y total correcto`,()=>{
 const j=fixture('03');j.snapshot.factura.total=total;j.snapshot.factura.datos.iva_automatico={version:1,iva_percibido:perci,iva_retenido:rete};j.opciones.totalLetras='TOTAL DE PRUEBA';
 const d=buildDocument(j);assert.equal(d.resumen.ivaPerci,perci);assert.equal(d.resumen.ivaRete,rete);assert.equal(d.resumen.montoTotalOperacion,113);assert.equal(d.resumen.totalPagar,total);
});
test('Bloquea ajuste superior al 1% o simultáneo',()=>{const j=fixture('03');j.snapshot.factura.datos.iva_automatico={version:1,iva_percibido:2,iva_retenido:0};assert.throws(()=>buildDocument(j),/ajustes automáticos/);j.snapshot.factura.datos.iva_automatico={version:1,iva_percibido:1,iva_retenido:1};assert.throws(()=>buildDocument(j),/ajustes automáticos/);});
