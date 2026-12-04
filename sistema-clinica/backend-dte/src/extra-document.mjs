// DTE de pruebas: 05 Nota de Crédito, 06 Nota de Débito y 14 Sujeto Excluido.
// No modifica el motor FCF/CCF ni permite transmisión fuera del ambiente 00.
import Decimal from 'decimal.js';
import {validateDocument,validateEmisor} from './document.mjs';
import {validarDireccionMh} from './geografia.mjs';
Decimal.set({precision:40,rounding:Decimal.ROUND_HALF_UP});
const decimal=(value)=>{const d=new Decimal(value??0);if(!d.isFinite()||d.isNegative())throw Error('Importe/cantidad negativa o inválida');return d;};
const n=(d,places=2)=>Number(new Decimal(d).toDecimalPlaces(places).toString());
const cents=(d)=>new Decimal(d).toDecimalPlaces(2);
const suma=(items,key)=>items.reduce((a,x)=>a.plus(x[key]||0),new Decimal(0));
const words0=['CERO','UNO','DOS','TRES','CUATRO','CINCO','SEIS','SIETE','OCHO','NUEVE','DIEZ','ONCE','DOCE','TRECE','CATORCE','QUINCE','DIECISÉIS','DIECISIETE','DIECIOCHO','DIECINUEVE','VEINTE','VEINTIUNO','VEINTIDÓS','VEINTITRÉS','VEINTICUATRO','VEINTICINCO','VEINTISÉIS','VEINTISIETE','VEINTIOCHO','VEINTINUEVE'];
const dezenas=['','','','TREINTA','CUARENTA','CINCUENTA','SESENTA','SETENTA','OCHENTA','NOVENTA'];
const centenas=['','CIENTO','DOSCIENTOS','TRESCIENTOS','CUATROCIENTOS','QUINIENTOS','SEISCIENTOS','SETECIENTOS','OCHOCIENTOS','NOVECIENTOS'];
function mil(n){if(n<30)return words0[n];if(n<100)return dezenas[Math.floor(n/10)]+(n%10?' Y '+words0[n%10]:'');if(n===100)return 'CIEN';return centenas[Math.floor(n/100)]+(n%100?' '+mil(n%100):'');}
function enteros(n){if(n<1000)return mil(n);if(n<1000000)return (n<2000?'MIL':mil(Math.floor(n/1000))+' MIL')+(n%1000?' '+mil(n%1000):'');if(n<1000000000)return (n<2000000?'UN MILLÓN':enteros(Math.floor(n/1000000))+' MILLONES')+(n%1000000?' '+enteros(n%1000000):'');throw Error('Total superior al máximo en letras');}
export function dineroEnLetras(total){const d=cents(decimal(total));const i=d.floor().toNumber();const c=d.minus(i).mul(100).toNumber();return `${enteros(i).replace(/\bUNO$/,'UN').replace(/VEINTIUNO$/,'VEINTIÚN')} ${String(c).padStart(2,'0')}/100 DÓLARES`;}
const required=(v,label)=>{if(!String(v??'').trim())throw Error('Completá '+label);return String(v).trim();};
const issuerKeys=['nit','nrc','nombre','codActividad','descActividad','nombreComercial','direccion','telefono','correo'];
const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj?.[k]??null]));
function fechaHora(snapshot){const {fecha,hora}=snapshot;if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)||!/^\d{2}:\d{2}:\d{2}$/.test(hora))throw Error('Fecha/hora salvadoreña inválida');return {fecEmi:fecha,horEmi:hora};}
function identificacion(job,t){return {version:t==='14'?2:4,ambiente:'00',tipoDte:t,numeroControl:job.numero_control,codigoGeneracion:job.codigo_generacion.toUpperCase(),tipoModelo:1,tipoOperacion:1,tipoContingencia:null,motivoContin:null,...fechaHora(job.snapshot),tipoMoneda:'USD',...(t!=='14'?{fusion:null}:{})};}
function ensureLines(o){if(!Array.isArray(o.items)||o.items.length<1||o.items.length>100)throw Error('Ingresá de 1 a 100 líneas');}
function lineBase(x,i){const qty=decimal(x.cantidad),precio=decimal(x.precioUni),des=decimal(x.montoDescu);if(qty.isZero()||qty.decimalPlaces()>8||precio.decimalPlaces()>8||des.decimalPlaces()>8)throw Error('Cantidad, precio o descuento excede 8 decimales en línea '+(i+1));const bruto=qty.mul(precio),neto=bruto.minus(des);if(neto.isNegative())throw Error('El descuento excede el precio de la línea '+(i+1));const tipoItem=Number(x.tipoItem??2),uniMedida=Number(x.uniMedida??99);if(![1,2,3].includes(tipoItem)||!Number.isInteger(uniMedida)||uniMedida<1||uniMedida>99)throw Error('Tipo de artículo o unidad MH inválido en línea '+(i+1));return {numItem:i+1,tipoItem,cantidad:n(qty,8),codigo:null,uniMedida,descripcion:required(x.descripcion,'descripción de línea '+(i+1)),precioUni:n(precio,8),montoDescu:n(des,8),neto:n(neto,8)};}
function validTotal(o,t,calculated){if(o.totalEsperado!==undefined&&Math.abs(Number(o.totalEsperado)-n(calculated))>.001)throw Error('Los totales cambiaron desde que se preparó el formulario '+t);if(!new Decimal(calculated).gt(0))throw Error('El documento debe tener total positivo');}
export function buildExtraDocument(job){
 if(job.ambiente!=='00')throw Error('Este servicio solo admite pruebas 00');
 const t=String(job.tipo_dte||''),e=job.snapshot?.emisor,o=job.opciones||{};
 if(!['05','06','14'].includes(t))throw Error('Tipo DTE adicional no permitido');
 if(!e||!job.snapshot)throw Error('Falta perfil fiscal del emisor');
 validateEmisor(e);ensureLines(o);
 if(![1,2,3].includes(Number(o.condicionOperacion)))throw Error('Seleccioná condición de operación');
 const id=identificacion(job,t);
 const baseEmisor=pick(e,issuerKeys);
 if(t==='14'){
  const receptor=o.receptor||{};
  const doc=required(receptor.numDocumento,'identificación del sujeto excluido');
  const tipo=required(receptor.tipoDocumento,'tipo de identificación del sujeto excluido');
  if(tipo==='36'&&doc.replace(/\D/g,'')===e.nit.replace(/\D/g,''))throw Error('El sujeto excluido debe ser distinto de la empresa emisora');
  if(!['13','36','02','03','37'].includes(tipo))throw Error('Tipo de identificación de sujeto excluido no admitido');
  if(tipo==='13'&&!/^\d{8}-?\d$/.test(doc))throw Error('DUI de sujeto excluido inválido');
  if(tipo==='36'&&!/^\d{14}$/.test(doc))throw Error('NIT de sujeto excluido inválido');
  if(Boolean(receptor.codActividad)!==Boolean(receptor.descActividad))throw Error('Actividad económica del sujeto excluido: ingresá código y descripción, o dejá ambos vacíos');
  validarDireccionMh(receptor.direccion,'Sujeto excluido');
  const rows=o.items.map((x,i)=>{const {neto,...item}=lineBase(x,i);return {...item,compra:neto};});
  const totalCompra=cents(suma(rows.map(x=>({...x,importe:n(decimal(x.cantidad).mul(x.precioUni))})),'importe'));
  const totalDescu=cents(suma(rows,'montoDescu'));const subTotal=cents(suma(rows,'compra'));
  const reteRenta=cents(decimal(o.reteRenta??0));if(reteRenta.gt(subTotal))throw Error('Retención de renta mayor que la compra');
  const pagar=subTotal.minus(reteRenta);validTotal(o,t,pagar);
  const codigoPago=String(o.pagoCodigo||'01');if(!['01','02','03','04','05','08','09','11','12','13','14','99'].includes(codigoPago))throw Error('Forma de pago MH desconocida');
  if(codigoPago==='99'&&!String(o.pagoReferencia||'').trim())throw Error('El pago Otros requiere referencia');
  const pagos=String(o.condicionOperacion)==='2'?null:[{codigo:codigoPago,montoPago:n(pagar),referencia:o.pagoReferencia||null,plazo:null,periodo:null}];
  const docFse={identificacion:id,emisor:{...pick(e,['nit','nrc','nombre','codActividad','descActividad','direccion','telefono','codEstable','codPuntoVenta','correo'])},receptor:{tipoDocumento:tipo,numDocumento:doc,nombre:required(receptor.nombre,'nombre sujeto excluido'),codActividad:receptor.codActividad||null,descActividad:receptor.descActividad||null,direccion:receptor.direccion,telefono:receptor.telefono||null,correo:receptor.correo||null},cuerpoDocumento:rows,resumen:{totalCompra:n(totalCompra),descu:0,totalDescu:n(totalDescu),subTotal:n(subTotal),reteRenta:n(reteRenta),totalPagar:n(pagar),totalLetras:dineroEnLetras(pagar),condicionOperacion:Number(o.condicionOperacion),pagos,observaciones:o.observaciones||null},apendice:null};
  return validateDocument(docFse);
 }
 required(o.observaciones,'motivo del ajuste de la nota');
 const original=job.snapshot?.relacionado;
 if(!original||original.tipoDte!=='03'||!original.codigoGeneracion||!original.fecEmi)throw Error('Las notas requieren un CCF original procesado');
 const receptorBase=original.receptor;
 if(!receptorBase?.nit||!receptorBase?.nrc)throw Error('El CCF original no contiene receptor fiscal válido');
 // Normativa MH V2, campos 100 y 146: totalIva es exclusivo del ajuste IVA de CR (07).
 // Estas notas ajustan CCF (03): IVA trasladado solo en tributo 20; totalIva va a cero.
 const lineas=o.items.map((x,i)=>{
  const {neto,...base}=lineBase(x,i),tributacion=String(x.tributacion||'gravada');
  if(!['gravada','exenta','no_sujeta'].includes(tributacion))throw Error('Elegí tributación de cada línea');
  return {...base,numeroDocumento:original.codigoGeneracion.toUpperCase(),codTributo:null,ventaNoSuj:tributacion==='no_sujeta'?neto:0,ventaExenta:tributacion==='exenta'?neto:0,ventaGravada:tributacion==='gravada'?neto:0,tributos:tributacion==='gravada'?['20']:null,noGravado:0,ivaPerci:0,totalIva:0,ivaRete:0};
 });
 const gravada=cents(suma(lineas,'ventaGravada')),exenta=cents(suma(lineas,'ventaExenta')),noSuj=cents(suma(lineas,'ventaNoSuj')),sub=gravada.plus(exenta).plus(noSuj);const iva=cents(lineas.reduce((total,l)=>total.plus(decimal(l.ventaGravada).mul('0.13').toDecimalPlaces(8)),new Decimal(0)));const pagar=sub.plus(iva);
 validTotal(o,t,pagar);
 const originalTotal=cents(decimal(original.totalPagar));
 if(t==='05'&&pagar.gt(originalTotal))throw Error('La nota de crédito excede el total del CCF original');
 const receptor=pick(receptorBase,['nrc','nombre','codActividad','descActividad','nombreComercial','direccion','telefono','correo']);
 const r={tipoDocumento:'36',numDocumento:receptorBase.nit,...receptor};
 const resumen={totalNoSuj:n(noSuj),totalExenta:n(exenta),totalGravada:n(gravada),subTotalVentas:n(sub),totalDescu:n(cents(suma(lineas,'montoDescu'))),tributos:iva.gt(0)?[{codigo:'20',descripcion:'Impuesto al Valor Agregado 13%',valor:n(iva)}]:null,ivaPerci:0,totalIva:0,ivaRete:0,montoTotalOperacion:n(pagar),totalNoGravado:0,totalPagar:n(pagar),totalLetras:dineroEnLetras(pagar),condicionOperacion:Number(o.condicionOperacion),observaciones:o.observaciones||null,codigoRetencionMH:null,...(t==='06'?{numPagoElectronico:null}:{})};
 return validateDocument({identificacion:id,documentoRelacionado:[{tipoDocumento:'03',tipoGeneracion:2,numeroDocumento:original.codigoGeneracion.toUpperCase(),fechaEmision:original.fecEmi}],emisor:baseEmisor,receptor:r,ventaTercero:null,cuerpoDocumento:lineas,resumen,apendice:null});
}
