import {parseSupplierInvoiceJson} from './parseSupplierInvoiceJson';
export const normalizarNit=v=>String(v??'').replace(/[^0-9]/g,'');
export async function leerArchivoDte(file){
 const bytes=await file.arrayBuffer();
 let text;
 try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
 catch{text=new TextDecoder('windows-1252').decode(bytes);}
 let data;try{data=JSON.parse(text.replace(/^\uFEFF/,''));}catch{throw new Error('No se pudo leer el JSON. Revisá el formato del archivo.');}
 if(!data||Array.isArray(data)||typeof data!=='object')throw new Error('El archivo no contiene un objeto DTE.');
 return data;
}
export function validarCompraEmpresa(json,empresa){
 const documentos=[empresa?.nit,empresa?.dui].map(normalizarNit).filter(Boolean);
 const propio=v=>{const x=normalizarNit(v);return !!x&&documentos.includes(x);};
 if(!documentos.length)throw new Error('Configurá el NIT/DUI de la empresa activa antes de importar.');
 const tipo=String(json?.identificacion?.tipoDte||'');
 if(['14','07'].includes(tipo)){
  if(!propio(json.emisor?.nit))throw new Error('El documento no fue emitido por la empresa activa como compradora o agente de retención.');
  const proveedor=tipo==='14'?json.sujetoExcluido:json.receptor;
  const numero=proveedor?.nit||(['13','36'].includes(String(proveedor?.tipoDocumento))?proveedor?.numDocumento:'');
  if(propio(numero))throw new Error('La empresa activa no puede ser también el proveedor.');
  return [];
 }
 if(propio(json.emisor?.nit))throw new Error('El emisor es la empresa activa. Este documento no corresponde a una compra recibida.');
 const r=json.receptor||{},documento=r.nit||(['13','36'].includes(String(r.tipoDocumento))?r.numDocumento:'');
 if(normalizarNit(documento)&&!propio(documento))throw new Error('El NIT/DUI del receptor pertenece a otra empresa.');
 if(!normalizarNit(documento))return ['El JSON no informa NIT/DUI del receptor. Verificá que el documento corresponda a esta empresa.'];
 return [];
}
export function prepararBorradorDte(parsed){
 if(parsed.soloLectura)throw new Error('El DCL es una liquidación: no se convierte automáticamente en factura por pagar.');
 const h=parsed.header,json=h.json_original,tipo=h.tipo_dte;
 let ivaAsignado=0;
 const baseIva=parsed.lines.reduce((a,l)=>a+Number(l.venta_gravada||0),0);
 const ultimaGravada=parsed.lines.reduce((last,l,i)=>l.venta_gravada>0?i:last,-1);
 const lines=parsed.lines.map((l,i)=>{
   const bruto=l.cantidad*l.precio_unitario;
   const iva=tipo==='01'?Number(json.cuerpoDocumento[i].ivaItem||0):['03','05','06'].includes(tipo)&&l.venta_gravada>0?(i===ultimaGravada?Math.round((h.iva_total-ivaAsignado)*100)/100:Math.round(h.iva_total*l.venta_gravada/baseIva*100)/100):0;
   if(['03','05','06'].includes(tipo))ivaAsignado+=iva;
   const neto=tipo==='01'?Math.round((l.total_linea-iva)*100)/100:l.total_linea;
   const total=['03','05','06'].includes(tipo)?Math.round((l.total_linea+iva)*100)/100:l.total_linea;
   return {...l,id:crypto.randomUUID(),tipo_linea:'producto',producto_codigo:l.codigo||'',producto_nombre:l.descripcion||'',descuento_porcentaje:bruto?l.descuento/bruto*100:0,impuesto_ids:[],impuestos_snapshot:[],
     subtotal:neto,impuesto_total:iva,total,total_linea:total,
     metadata:{...l.metadata,iva_incluido:tipo==='01',lectura_dte:{subtotal:neto,impuesto_total:iva,total,descuento_total:l.descuento}}};
 });
 return {...h,id:null,numero_factura_fisica:h.codigo_generacion||h.numero_control||'',lineas:lines,
   metadata:{json_original:json,lectura_json_snapshot:true,totales_json:{subtotal:h.subtotal,descuento:h.descuento_total,impuestos:h.iva_total,total:h.total_pagar,total_gravado:h.total_gravado,monto_total_operacion:h.monto_total_operacion,iva_retenido:h.iva_retenido,iva_percibido:h.iva_percibido,renta_retenida:h.renta_retenida},
   documento_detectado:parsed.tipoDocumento,documentos_relacionados:json.documentoRelacionado||[],signo_fiscal:tipo==='05'?-1:1}};
}
export function analizarDte(json,empresa){
 const parsed=parseSupplierInvoiceJson(json,{empresaId:empresa.id});
 const avisos=validarCompraEmpresa(json,empresa);
 if(!parsed.header.codigo_generacion||!parsed.header.fecha_emision)throw new Error('Falta código de generación o fecha de emisión.');
 return {parsed,avisos};
}

export function compararDclCcf(dcl,ccf){
 if(dcl.header.tipo_dte!=='09'||ccf.header.tipo_dte!=='03')throw new Error('La liquidación se vincula con un CCF (03).');
 const a=dcl.jsonOriginal,b=ccf.header.json_original;
 if(normalizarNit(a.emisor?.nit)!==normalizarNit(b.emisor?.nit)||normalizarNit(a.receptor?.nit)!==normalizarNit(b.receptor?.nit))throw new Error('El DCL y el CCF no coinciden en emisor y receptor.');
 const l=dcl.liquidacion;
 if(Math.abs(Number(l.comision)-ccf.header.subtotal)>0.011||Math.abs(Number(l.ivaComision)-ccf.header.iva_total)>0.011)throw new Error('La comisión o su IVA no coinciden entre el DCL y el CCF.');
 return a.identificacion.fecEmi===b.identificacion.fecEmi?[]:['Las fechas de emisión son distintas: revisá la relación antes de confirmarla.'];
}
export function calculoDteImportado(form){
 const t=form.metadata?.totales_json;
 if(!form.metadata?.lectura_json_snapshot||!t)return null;
 return {lines:form.lineas.map(line=>({...line,...(line.metadata?.lectura_dte||{})})),totals:{...t,impuestosIncluidos:form.tipo_dte==='01'?t.impuestos:0,impuestosNoIncluidos:form.tipo_dte==='01'?0:t.impuestos}};
}
