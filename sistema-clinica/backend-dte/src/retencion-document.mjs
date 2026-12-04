import {crearAjvMh} from './ajv-mh.mjs';
import {direccionProveedorRetencion} from './retencion-contacto.mjs';
import Decimal from 'decimal.js';
import Ajv from 'ajv';import addFormats from 'ajv-formats';import fs from 'node:fs';
const ajv=crearAjvMh({allErrors:true,strict:false,multipleOfPrecision:8});addFormats(ajv);
const validate=ajv.compile(JSON.parse(fs.readFileSync(new URL('../schemas/fe-cr-v2.json',import.meta.url))));
const clean=v=>String(v??'').replace(/[ -]/g,'');
export function prepararRetencion(ctx,emisor,fecha,hora){
 const f=ctx.compra,j=f.metadata?.json_original||{},d=j.documento||j.dteJson||j;
 if(!['confirmado','confirmada','pagada','pagado','parcial'].includes(String(f.estado_documento||f.estado).toLowerCase()))throw Error('Confirmá la compra antes de emitir su comprobante de retención.');
 if(String(f.tipo_dte||d.identificacion?.tipoDte)!=='03')throw Error('Seleccioná una compra de crédito fiscal CCF.');
 if(ctx.categoria_empresa!=='grande')throw Error('Configurá la empresa como gran contribuyente para este flujo de retención del 1%.');
 const p=d.emisor;if(!p)throw Error('Esta compra no conserva el JSON fiscal original del proveedor. Importá/asociá el JSON del CCF antes de emitir la retención.');
 const documentosEmpresa=[emisor.nit,ctx.documentos_empresa?.nit,ctx.documentos_empresa?.dui].map(clean).filter(Boolean);
 if(!documentosEmpresa.includes(clean(d.receptor?.nit||d.receptor?.numDocumento)))throw Error('El CCF de compra no fue emitido al NIT/DUI de esta empresa.');
 const base=new Decimal(d.resumen?.totalGravada??0).toDecimalPlaces(2);
 if(!base.isFinite()||base.lt(100)||base.gte('100000000000'))throw Error('La base gravada sin IVA debe ser al menos $100 para este flujo de retención del 1%.');
 if(p.nit&&clean(p.nit)===clean(emisor.nit))throw Error('El proveedor no puede ser el mismo emisor.');
 if(ctx.categoria_proveedor==='grande')throw Error('El proveedor está clasificado como gran contribuyente; revisá si corresponde retenerle.');
 if(!['mediano','pequeno'].includes(ctx.categoria_proveedor))throw Error('Configurá en el contacto del proveedor su categoría IVA: mediano o pequeño.');
 if(!d.identificacion?.codigoGeneracion||!d.identificacion?.fecEmi)throw Error('Falta la identificación del CCF relacionado.');
 if(d.identificacion.fecEmi>fecha)throw Error('El CCF relacionado tiene una fecha posterior al comprobante.');
 const receptor={tipoDocumento:'36',numDocumento:clean(p.nit),nrc:clean(p.nrc)||null,nombre:p.nombre,nombreComercial:p.nombreComercial||null,codActividad:p.codActividad,descActividad:p.descActividad,direccion:direccionProveedorRetencion(ctx,p),telefono:p.telefono||null,correo:p.correo||null};
 const monto=base.mul('.01').toDecimalPlaces(2,Decimal.ROUND_HALF_UP).toNumber();
 return {emisor,fecha,hora,receptor,base:base.toNumber(),retenido:monto,relacionado:{tipoDte:'03',tipoGeneracion:2,numeroDocumento:String(d.identificacion.codigoGeneracion).toUpperCase(),fechaEmision:d.identificacion.fecEmi},descripcion:`Retención IVA 1% sobre CCF ${d.identificacion.numeroControl||d.identificacion.codigoGeneracion}`};
}
export function buildRetencion(job){
 if(job.ambiente!=='00'||job.tipo_dte!=='07')throw Error('Retención disponible únicamente en pruebas 00.');
 const s=job.snapshot,e=s.emisor;
 const emisor=Object.fromEntries(['nit','nrc','nombre','codActividad','descActividad','nombreComercial','direccion','codEstable','codPuntoVenta','telefono','correo'].map(k=>[k,e[k]??null]));
 const doc={identificacion:{version:2,ambiente:'00',tipoDte:'07',numeroControl:job.numero_control,codigoGeneracion:job.codigo_generacion.toUpperCase(),tipoModelo:1,tipoOperacion:1,tipoContingencia:null,motivoContin:null,fecEmi:s.fecha,horEmi:s.hora,tipoMoneda:'USD'},emisor,receptor:s.receptor,cuerpoDocumento:[{numItem:1,...s.relacionado,montoSujetoGrav:s.base,codigoRetencionMH:'22',ivaRetenido:s.retenido,descripcion:s.descripcion}],resumen:{totalSujetoRetencion:s.base,totalIva:0,totalIvaRetenido:s.retenido,totalLetras:null,observaciones:null},apendice:null};
 if(!validate(doc))throw Error('Comprobante de retención: '+validate.errors.slice(0,8).map(e=>e.instancePath+' '+e.message).join('; '));
 if(new Decimal(s.base).mul('.01').toDecimalPlaces(2,Decimal.ROUND_HALF_UP).toNumber()!==s.retenido)throw Error('El monto retenido no coincide con el 1% de la base.');
 return doc;
}
