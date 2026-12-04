import {extraerSelloRecepcion} from '../../../../shared/dte/lecturaDte';
import {predeterminadosDocumento} from './predeterminadosFiscal';
import {centavos as c,digits,mes} from './numeros';
const obj=v=>{if(typeof v==='string'){try{return JSON.parse(v);}catch{return {};}}return v||{};};
const iva=s=>(s.tributos||[]).filter(t=>String(t.codigo)==='20').reduce((a,t)=>a+c(t.valor),0);
export function normalizarDocumento(row,origen){
 const data=obj(row.datos),meta=obj(row.metadata),j=obj(origen==='venta'?row.json_fiscal:meta.json_original);
 const i=j.identificacion||{},s=j.resumen||{},tipo=String(i.tipoDte||row.tipo_dte||'');
 const parte=(origen==='venta'?j.receptor:tipo==='14'?j.sujetoExcluido:j.emisor)||{};
 const estado=String(row.estado_documento||row.estado||'borrador').toLowerCase();
 const borrador=estado==='borrador',anulado=['invalidada','anulada','anulado','cancelada'].includes(estado);
 const tieneJson=!!i.tipoDte;
 let gravada=c(s.totalGravada??row.total_gravado??0),exenta=c(s.totalExenta??row.total_exento??0),noSujeta=c(s.totalNoSuj??row.total_no_sujeto??0);
 let impuesto=tieneJson?(tipo==='01'?c(s.totalIva??(j.cuerpoDocumento||[]).reduce((a,l)=>a+Number(l.ivaItem||0),0)):iva(s)):c(row.iva_total||0);
 if(tipo==='14'){gravada=0;exenta=c(s.totalCompra??s.subTotal??row.subtotal??0);noSujeta=0;impuesto=0;}
 if(tieneJson&&tipo!=='14'){gravada-=c(s.descuGravada||0);exenta-=c(s.descuExenta||0);noSujeta-=c(s.descuNoSuj||0);}
 if(tipo==='01')gravada-=impuesto;
 // Los importes del JSON ya contienen descuentos: no se vuelven a restar.
 const renta=c(s.reteRenta??row.renta_retenida??0),ivaRet=c(s.ivaRete1??s.ivaRete??row.iva_retenido??0),ivaPer=c(s.ivaPerci1??s.ivaPerci??row.iva_percibido??0);
 const documento={key:`${origen}:${row.id}`,id:row.id,origen,tipo,estado,borrador,anulado,tieneJson,
 fecha:String(i.fecEmi||row.fecha_emision||row.fecha||'').slice(0,10),hora:i.horEmi||row.hora_emision||'',
 codigo:i.codigoGeneracion||row.codigo_generacion||data.codigo_generacion||'',control:i.numeroControl||row.numero_control||data.numero||row.numero||row.numero_factura_fisica||'',
 sello:extraerSelloRecepcion(j)||row.sello_recepcion||data.sello_recepcion||'',
 nombre:parte.nombre||row.proveedor_nombre||row.cliente_nombre||'',nit:digits(parte.nit||(parte.tipoDocumento==='36'?parte.numDocumento:'')||row.proveedor_nit||''),
 dui:digits(parte.tipoDocumento==='13'?parte.numDocumento:row.proveedor_documento_tipo==='13'?row.proveedor_documento_numero:''),nrc:digits(parte.nrc||row.proveedor_nrc||''),
 otroDocumento:parte.numDocumento||'',gravada,exenta,noSujeta,iva:impuesto,renta,ivaRet,ivaPer,
 total:c(s.totalPagar??s.totalCompra??row.total_pagar??row.total??0),base:gravada+exenta+noSujeta,
 json:j,metadata:meta};
 if(documento.nit.length===9&&!documento.dui){documento.dui=documento.nit;documento.nit='';}
 documento.firma=JSON.stringify([tipo,estado,documento.fecha,documento.codigo,documento.control,documento.sello,documento.nombre,documento.nit,documento.dui,gravada,exenta,noSujeta,impuesto,renta,ivaRet,ivaPer,documento.total]);
 return documento;
}
export function pendienteAnterior(d,periodo,contexto={}){
 const emision=mes(d.fecha);const indice=p=>Number(p.slice(0,4))*12+Number(p.slice(5,7));
 const distancia=indice(periodo)-indice(emision);
 if(d.origen!=='compra'||!['03','06'].includes(d.tipo)||!d.tieneJson||d.borrador||d.anulado||distancia<1||distancia>3)return false;
 if(!(contexto.periodos_cerrados||[]).includes(emision))return false;
 return !(contexto.declarados||[]).some(x=>x.key===d.key||(x.origen===d.origen&&d.codigo&&String(x.codigo).toUpperCase()===String(d.codigo).toUpperCase()));
}
export function construirDocumentos(fuentes,periodo,clasificaciones={},contexto={}){
 return [...(fuentes.compras||[]).map(r=>({...normalizarDocumento(r,'compra'),predeterminados:predeterminadosDocumento(r,'compra',contexto)})),...(fuentes.ventas||[]).map(r=>({...normalizarDocumento(r,'venta'),predeterminados:predeterminadosDocumento(r,'venta',contexto)}))]
 .map(d=>{
 const config={...d.predeterminados.config,...(clasificaciones[d.key]||{})};
 const especial=['8','9'].find(v=>[config.operacion,config.clasificacion,config.costo].every(k=>k===v));
 if(d.origen==='compra')config.sector=especial||String(contexto.empresa?.sector_fiscal||'');
 const pendiente_anterior=pendienteAnterior(d,periodo,contexto);
 if(pendiente_anterior&&config.incluir==null)config.incluir=true;
 const firma=firmaFiscal(d,config);
 const actual=mes(d.fecha)===periodo;
 return {...d,pendiente_anterior,firma_documento:d.firma,empresa_nit:digits(contexto.empresa?.nit||''),sector_empresa:String(contexto.empresa?.sector_fiscal||''),firma,config,incluido:!d.borrador&&(actual?config.incluir!==false:config.incluir===true),revisado:config.revisado===true&&config.firma===firma};
 })
 .sort((a,b)=>`${a.fecha}${a.hora}${a.control}`.localeCompare(`${b.fecha}${b.hora}${b.control}`));
}
export function obtenerRetenciones(documentos){return documentos.filter(d=>d.incluido&&!d.anulado&&d.origen==='compra'&&d.renta>0);}
export function soportesDcl(documentos,existentes=[]){
 const rows=[];
 for(const d of documentos.filter(d=>d.incluido&&!d.anulado&&!d.borrador&&d.origen==='compra')){
 const original=d.metadata?.dcl_relacionado?.json_original;
 const l=original?.cuerpoDocumento,i=original?.identificacion;
 if(!i||i.tipoDte!=='09'||!l||Number(l.ivaPercibido||0)<=0)continue;
 const key=d.key+'#dcl';if(existentes.some(r=>!r.anulado&&r.origen_key===key))continue;
 rows.push({id:crypto.randomUUID(),anexo:'6',fecha:i.fecEmi,nit:digits(original.emisor?.nit),dui:'',serie:extraerSelloRecepcion(original)||'',documento:i.codigoGeneracion,resolucion:i.numeroControl,tipo:'09',base:c(l.montoSujetoPercepcion),importe:c(l.ivaPercibido),soporte:'DCL vinculado al CCF '+d.control,origen_key:key});
 }
 return rows;
}

export function firmaFiscal(d,config){
 const campos=['operacion','clasificacion','sector','costo','ingreso','codigo_renta','domicilio','pais','nif','nombre_renta','pac_incluir'];
 return (d.firma_documento||d.firma.split('|fiscal:')[0])+'|fiscal:'+JSON.stringify(campos.map(k=>config[k]??null));
}
export function firmarRevision(d,nueva){
 const config={...d.config,...nueva};
 if(d.origen==='compra')config.sector=['8','9'].find(v=>[config.operacion,config.clasificacion,config.costo].every(k=>k===v))||d.sector_empresa||'';
 return {...config,revisado:true,firma:firmaFiscal(d,config)};
}
