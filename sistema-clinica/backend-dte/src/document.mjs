import {crearAjvMh} from './ajv-mh.mjs';
import {erroresDireccionMh,validarDireccionMh} from './geografia.mjs';
import Decimal from 'decimal.js';
import Ajv from 'ajv';import addFormats from 'ajv-formats';import fs from 'node:fs';
Decimal.set({precision:40,rounding:Decimal.ROUND_HALF_UP});
const ajv=crearAjvMh({allErrors:true,strict:false,multipleOfPrecision:8});addFormats(ajv);
const schemas=Object.fromEntries([['01','fe-f-v2.json'],['03','fe-ccf-v4.json'],['05','fe-nc-v4.json'],['06','fe-nd-v4.json'],['14','fe-fse-v2.json']].map(([t,n])=>[t,JSON.parse(fs.readFileSync(new URL('../schemas/'+n,import.meta.url)))]));
const emisorValidator=ajv.compile(schemas['01'].properties.emisor);
export function validateEmisor(e){
 const messages=[];
 const labels={nit:'NIT',nrc:'NRC',nombre:'Razón social',nombreComercial:'Nombre comercial',codActividad:'Actividad económica / código MH',descActividad:'Giro / actividad económica',telefono:'Teléfono',correo:'Correo electrónico',codEstable:'Establecimiento',codPuntoVenta:'Punto de venta',direccion:'Dirección fiscal',departamento:'Departamento',municipio:'Municipio',distrito:'Distrito',complemento:'Dirección / complemento'};
 if(!emisorValidator(e))for(const x of emisorValidator.errors){const key=x.params.missingProperty||x.instancePath.split('/').filter(Boolean).pop(),label=labels[key]||'Dato fiscal';let message;
  if(x.keyword==='required')message=`${label}: completá este campo.`;
  else if(x.keyword==='minLength')message=`${label}: debe tener al menos ${x.params.limit} caracteres.`;
  else if(x.keyword==='maxLength')message=`${label}: admite hasta ${x.params.limit} caracteres.`;
  else message=`${label}: revisá el valor ingresado.`;
  messages.push(message);
 }
 for(const k of ['departamento','municipio','distrito','complemento'])if(!String(e?.direccion?.[k]||'').trim())messages.push(`${labels[k]}: completá este campo.`);
 if(!/^(?:\d{9}|\d{14})$/.test(e?.nit||''))messages.push('NIT: ingresá 9 dígitos para DUI homologado o 14 dígitos para NIT.');
 if(!/^\d{5,6}$/.test(e?.codActividad||''))messages.push('Actividad económica: elegí un código MH válido del catálogo.');
 if(!/^[MBSP]\d{3}$/.test(e?.codEstable||''))messages.push('Establecimiento: usá una letra M, B, S o P seguida de 3 dígitos.');
 if(!/^P\d{3}$/.test(e?.codPuntoVenta||''))messages.push('Punto de venta: usá P seguida de 3 dígitos.');
 messages.push(...erroresDireccionMh(e?.direccion,'Emisor'));
 if(messages.length)throw Error('Revisá los datos de empresa antes de emitir: '+[...new Set(messages)].slice(0,10).join(' '));return e;
}
const validators=Object.fromEntries(Object.entries(schemas).map(([t,s])=>[t,ajv.compile(s)]));
const D=v=>{const n=new Decimal(v??0);if(!n.isFinite()||n.isNegative())throw Error('Importe o cantidad inválida');return n;};
const n=(v,p=2)=>Number(new Decimal(v).toDecimalPlaces(p).toString());
export function validateDocument(doc){const fn=validators[doc?.identificacion?.tipoDte];if(!fn||!fn(doc))throw Error('Estructura MH: '+(fn?.errors||[]).slice(0,12).map(e=>e.instancePath+' '+e.message).join('; '));return doc;}
export function buildDocument(job){
 if(job.ambiente!=='00')throw Error('Este paquete solo habilita ambiente de pruebas 00');
 const {factura:f,emisor:e,hora}=job.snapshot,o=job.opciones,t=f.tipo_dte,isFcf=t==='01';
 if(!['01','03'].includes(t)||f.estado!=='generada')throw Error('Factura comercial no disponible');
 if(!Array.isArray(f.datos?.lineas)||f.datos.lineas.length!==o.items?.length)throw Error('Revisá las líneas fiscales');
 if(!['1','2','3'].includes(String(o.condicionOperacion)))throw Error('Seleccioná contado, crédito u otra condición');
 for(const [name,parte] of [['Emisor',e],['Receptor',o.receptor]]){
  const dir=parte?.direccion;if(dir){validarDireccionMh(dir,name); for(const k of ['departamento','municipio','distrito','complemento'])if(!String(dir[k]||'').trim())throw Error('Estructura MH: '+name+' requiere '+k);}
 }
 validateEmisor(e);
 const lines=f.datos.lineas.map((l,i)=>{
  const opt={...o.items[i],...(l.tributacion_dte?{tributacion:l.tributacion_dte}:{})};if(!['gravada','exenta','no_sujeta'].includes(opt.tributacion))throw Error('Indicá tributación de línea '+(i+1));
  if(![1,2,3].includes(Number(opt.tipoItem)))throw Error('Primera fase: bienes, servicios y ambos');
  const qty=D(l.cantidad);if(qty.isZero()||qty.decimalPlaces()>8)throw Error('Cantidad inválida');
  let precio=D(l.precio_unitario),descu=D(l.descuento),neto=qty.mul(precio).toDecimalPlaces(2).sub(descu);
  if(neto.isNegative()||precio.decimalPlaces()>8||descu.decimalPlaces()>2)throw Error('Revisá precio/descuento de línea '+(i+1));
  const taxes=l.impuestos_snapshot||l.metadata?.impuestos_snapshot||[];
  if(!Array.isArray(taxes))throw Error('Revisá los impuestos de la línea');if(opt.tributacion==='gravada'&&taxes.length!==1)throw Error('Primera fase: un IVA del 13% por línea; otros tributos requieren adaptación');
  let inc=false;
  if(opt.tributacion==='gravada'){
   const tax=taxes[0];if(!tax||String(tax.calculo||'porcentaje')!=='porcentaje'||!D(tax.importe??tax.porcentaje??tax.tasa).eq(13))throw Error('La línea gravada necesita IVA del 13% en la factura comercial');
   inc=['true','incluido','predeterminado'].includes(String(tax.incluido_precio_modo??tax.incluido_precio??'predeterminado').toLowerCase());
  }else if(taxes.some(t=>!D(t.importe??t.porcentaje??t.tasa).isZero()))throw Error('Una línea exenta o no sujeta no puede llevar un impuesto con importe distinto de cero');
  let fiscalPrecio=precio,fiscalDescu=descu;
  if(opt.tributacion==='gravada'){
   if(isFcf&&!inc){fiscalPrecio=precio.mul('1.13').toDecimalPlaces(8);fiscalDescu=descu.mul('1.13').toDecimalPlaces(8);}
   if(!isFcf&&inc){fiscalPrecio=precio.div('1.13').toDecimalPlaces(8);fiscalDescu=descu.div('1.13').toDecimalPlaces(8);}
  }
  const venta=qty.mul(fiscalPrecio).sub(fiscalDescu).toDecimalPlaces(8);
  const row={numItem:i+1,tipoItem:Number(opt.tipoItem),numeroDocumento:null,codigo:null,codTributo:null,cantidad:n(qty,8),uniMedida:Number(opt.uniMedida),descripcion:String(l.descripcion||''),precioUni:n(fiscalPrecio,8),montoDescu:n(fiscalDescu,8),ventaNoSuj:opt.tributacion==='no_sujeta'?n(venta,8):0,ventaExenta:opt.tributacion==='exenta'?n(venta,8):0,ventaGravada:opt.tributacion==='gravada'?n(venta,8):0,tributos:opt.tributacion==='gravada'&&!isFcf?['20']:null,psv:0,noGravado:0};
  if(isFcf)row.ivaItem=opt.tributacion==='gravada'?n(venta.mul(13).div(113)):0;
  return row;
 });
 const sum=k=>lines.reduce((s,l)=>s.plus(l[k]||0),new Decimal(0)).toDecimalPlaces(2);
 const gravada=sum('ventaGravada'),exenta=sum('ventaExenta'),noSuj=sum('ventaNoSuj'),subtotal=gravada.plus(exenta).plus(noSuj),iva=isFcf?sum('ivaItem'):gravada.mul('.13').toDecimalPlaces(2),baseOperacion=isFcf?subtotal:subtotal.plus(iva);
 const a=f.datos.iva_automatico?.version===1?f.datos.iva_automatico:null;
 const perci=D(a?.iva_percibido||0),rete=D(a?.iva_retenido||0);
 if((perci.gt(0)||rete.gt(0))&&(isFcf||perci.gt(0)&&rete.gt(0)||perci.gt(gravada.mul('.01').toDecimalPlaces(2))||rete.gt(gravada.mul('.01').toDecimalPlaces(2))))throw Error('Revisá los ajustes automáticos del 1% antes de transmitir');
 const total=baseOperacion.plus(perci).minus(rete);
 if(!total.eq(D(f.total)))throw Error(`El cálculo fiscal (${total.toFixed(2)}) no coincide con la factura comercial (${D(f.total).toFixed(2)}). Revisá impuestos o redondeos antes de emitir`);
 if(!String(o.totalLetras||'').trim())throw Error('Completá el total en letras');
 const emisor=Object.fromEntries(['nit','nrc','nombre','codActividad','descActividad','nombreComercial','direccion','telefono','correo','codEstable','codPuntoVenta'].map(k=>[k,e[k]??null]));
 const receptor=o.receptor;if(!receptor||!String(receptor.nombre||'').trim())throw Error('Revisá la identificación del cliente');
 if(t==='03'&&(!/^(\d{9}|\d{14})$/.test(receptor.nit||'')||!receptor.nrc))throw Error('CCF requiere NIT y NRC del receptor');
 if(isFcf&&Boolean(receptor.tipoDocumento)!==Boolean(receptor.numDocumento))throw Error('Completá tipo y número de identificación del receptor');
 let pago;
 const codigosPago=['01','02','03','04','05','08','09','11','12','13','14','99'];
 if(Array.isArray(o.pagos)){
  if(!o.pagos.length||o.pagos.length>100)throw Error('Revisá las formas de pago de la factura');
  pago=o.pagos.map(p=>{if(!codigosPago.includes(p.codigo))throw Error('Configurá el código MH del método de pago');const monto=D(p.montoPago);if(monto.lte(0)||monto.decimalPlaces()>2)throw Error('Los importes por forma de pago deben ser positivos y tener hasta 2 decimales');
   const credito=p.codigo==='13';if(credito&&(!['01','02','03'].includes(p.plazo)||!Number.isInteger(Number(p.periodo))||Number(p.periodo)<=0))throw Error('El pago a crédito necesita plazo y período válidos');
   const referencia=p.codigo==='01'?null:String(p.referencia||'').trim()||null;if(p.codigo==='99'&&!referencia)throw Error('La forma de pago Otros requiere indicar el medio');
   return {codigo:p.codigo,montoPago:n(monto),referencia,plazo:credito?p.plazo:null,periodo:credito?Number(p.periodo):null};});
  if(!pago.reduce((sum,p)=>sum.plus(p.montoPago),new Decimal(0)).eq(total))throw Error('La suma de formas de pago y crédito no coincide con el total de la factura');
  if(String(o.condicionOperacion)==='1'&&pago.some(p=>p.codigo==='13'))throw Error('Una factura de contado no puede incluir saldo a crédito');
  if(String(o.condicionOperacion)==='2'&&pago.some(p=>p.codigo!=='13'))throw Error('Hay un abono: revisá la condición mixta de la factura');
 }else{
  // Compatibilidad para documentos preparados antes de esta actualización.
  pago=String(o.condicionOperacion)==='2'?null:[{codigo:o.pagoCodigo,montoPago:n(total),referencia:o.pagoCodigo==='01'?null:o.pagoReferencia||null,plazo:null,periodo:null}];
  if(pago&&!codigosPago.includes(o.pagoCodigo))throw Error('Seleccioná código de pago MH');
 }

 return validateDocument({identificacion:{version:isFcf?2:4,ambiente:'00',tipoDte:t,numeroControl:job.numero_control,codigoGeneracion:job.codigo_generacion.toUpperCase(),tipoModelo:1,tipoOperacion:1,tipoContingencia:null,motivoContin:null,fecEmi:String(f.fecha).slice(0,10),horEmi:hora,tipoMoneda:'USD'},documentoRelacionado:null,emisor,receptor,otrosDocumentos:null,ventaTercero:null,cuerpoDocumento:lines,resumen:{totalNoSuj:n(noSuj),totalExenta:n(exenta),totalGravada:n(gravada),subTotalVentas:n(subtotal),descuNoSuj:0,descuExenta:0,descuGravada:0,porcentajeDescuento:0,totalDescu:n(lines.reduce((s,l)=>s.plus(l.montoDescu),new Decimal(0))),tributos:!isFcf&&iva.gt(0)?[{codigo:'20',descripcion:'Impuesto al Valor Agregado 13%',valor:n(iva)}]:null,subTotal:n(subtotal),ivaRete:n(rete),...(!isFcf?{ivaPerci:n(perci)}:{totalIva:n(iva)}),montoTotalOperacion:n(baseOperacion),totalNoGravado:0,totalPagar:n(total),totalLetras:String(o.totalLetras).trim().toUpperCase(),saldoFavor:0,condicionOperacion:Number(o.condicionOperacion),pagos:pago,numPagoElectronico:null,observaciones:f.datos.observaciones||null},apendice:null});
}
