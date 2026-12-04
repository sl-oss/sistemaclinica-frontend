import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from './fixtures.mjs';
import {buildExtraDocument,dineroEnLetras} from '../src/extra-document.mjs';
function job(t='05'){
 const old=fixture('03'),base=fixture(t);
 return {...base,tipo_dte:t,snapshot:{emisor:old.snapshot.emisor,fecha:'2026-11-12',hora:'12:30:00',relacionado:{tipoDte:'03',codigoGeneracion:old.codigo_generacion.toUpperCase(),fecEmi:'2026-11-10',totalPagar:113,receptor:old.opciones.receptor}},opciones:{condicionOperacion:1,observaciones:'Ajuste de prueba',items:[{tipoItem:2,uniMedida:99,descripcion:'Ajuste por servicio',cantidad:1,precioUni:100,montoDescu:0,tributacion:'gravada'}]}};
}
test('Nota de Crédito 05 valida v4, vincula CCF y calcula IVA',()=>{
 const x=buildExtraDocument(job('05'));
 assert.equal(x.identificacion.version,4);assert.equal(x.cuerpoDocumento[0].numeroDocumento,x.documentoRelacionado[0].numeroDocumento);assert.equal(x.resumen.totalPagar,113);assert.equal(x.resumen.totalIva,0);assert.equal(x.resumen.tributos[0].valor,13);assert.equal(x.receptor.tipoDocumento,'36');
});
test('Nota de Débito 06 valida v4 e incluye numPagoElectronico',()=>{
 const x=buildExtraDocument(job('06'));assert.equal(x.identificacion.tipoDte,'06');assert.equal(x.resumen.totalPagar,113);assert.equal(x.resumen.numPagoElectronico,null);
});
test('FSE 14 valida v2, permite retención y calcula total en letras',()=>{
 const x=job('14');x.snapshot={emisor:x.snapshot.emisor,fecha:'2026-11-12',hora:'12:30:00'};
 x.opciones={condicionOperacion:1,pagoCodigo:'01',reteRenta:10,receptor:{tipoDocumento:'13',numDocumento:'01234567-8',nombre:'PROVEEDOR DE PRUEBAS',direccion:x.snapshot.emisor.direccion},items:[{tipoItem:2,uniMedida:99,descripcion:'Servicio de prueba',cantidad:1,precioUni:100,montoDescu:0}]};
 const doc=buildExtraDocument(x);assert.equal(doc.resumen.totalPagar,90);assert.equal(doc.resumen.reteRenta,10);assert.equal(doc.identificacion.version,2);assert.equal(doc.cuerpoDocumento[0].compra,100);assert.match(dineroEnLetras(90),/NOVENTA/);
});
test('Notas invalidas o que superan importe original se rechazan',()=>{
 const x=job('05');x.opciones.items[0].precioUni=200;assert.throws(()=>buildExtraDocument(x),/excede/);
 x.opciones.items[0].precioUni=100;x.snapshot.relacionado=null;assert.throws(()=>buildExtraDocument(x),/CCF original/);
});

test('Las notas requieren motivo y el FSE no permite usar el NIT del emisor como proveedor',()=>{
 const note=job('05');note.opciones.observaciones='';assert.throws(()=>buildExtraDocument(note),/motivo/);
 const x=job('14');x.opciones.receptor={tipoDocumento:'36',numDocumento:x.snapshot.emisor.nit};
 assert.throws(()=>buildExtraDocument(x),/distinto de la empresa/);
});
