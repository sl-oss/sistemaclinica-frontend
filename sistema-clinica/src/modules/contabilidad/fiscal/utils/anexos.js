import {filasManuales,combinarRenta} from './rentaManual';
import {paisF14Valido,ingresoF14Valido} from './catalogosF14';
import {decimal as m,fecha,sinGuiones,digits,mes} from './numeros';
const texto=v=>String(v??'').trim().toUpperCase();
function req(ok,mensaje){if(!ok)throw new Error(mensaje);}
function montos(...v){return v.map(n=>{req(Number.isSafeInteger(n)&&n>=0,'Importe negativo o inválido en anexo');const s=m(n);req(s.length<=12,'Importe excede longitud');return s;});}
function identidad(d){if(d.tipo==='14'&&!d.dui&&!d.nit&&d.otroDocumento){req(d.otroDocumento.length<=14,'Otro documento de sujeto excluido supera 14 caracteres');return ['', ''];}req(d.dui.length===9||d.nit.length===14||d.nrc.length>0,'Falta documento fiscal del contacto');return [d.dui?'':d.nit||d.nrc,d.dui||''];}
export function clasificacion(d,renta=false){
 const x=d.config||{},fiscal=d.origen==='venta';
 if(fiscal){req(['1','2','3','4','12','13'].includes(x.operacion),'Falta tipo de operación renta');req(['1','2','3','4','5','6','7','8','9','10','12','13'].includes(x.ingreso),'Falta tipo de ingreso renta');return [x.operacion,x.ingreso];}
 const keys=['operacion','clasificacion','sector','costo'];
 const c=keys.map(k=>String(x[k]||''));
 if(c.every(v=>v==='8')||c.every(v=>v==='9'))return c;
 req(['1','2','3','4'].includes(c[0])&&['1','2'].includes(c[1])&&['1','2','3','4'].includes(c[2])&&/^[1-7]$/.test(c[3]),'Completá la clasificación de costo/gasto');
 req(c[1]!=='2'||['1','2','3'].includes(c[3]),'Gasto requiere tipo de costo/gasto 1, 2 o 3');
 req(c[1]!=='1'||['4','5','6','7'].includes(c[3]),'Costo requiere tipo de costo/gasto 4, 5, 6 o 7');
 req(c[2]==='1'||!['6','7'].includes(c[3]),'Costos indirectos y mano de obra corresponden al sector industria');
 // En F14, la clasificación 8 identifica las compras ya reportadas en F07.
 return renta?(c.every(v=>v==='9')?c:['8','8','8','8']):c;
}
function fiscal(d){req(d.tieneJson,'Falta JSON fiscal: una factura comercial generada no acredita recepción MH');req(/^[0-9a-f-]{36}$/i.test(d.codigo),'Código de generación incompleto');req(d.sello&&d.sello.length<=100,'Falta sello de recepción');req(d.control,'Falta número de control');}
// Una factura comercial anulada no es un DTE recibido por MH.
// Se conserva en los libros, a cero, pero no genera registros fiscales.
function comercialVentaAnulada(d){return d.origen==='venta'&&d.anulado&&!d.tieneJson;}
export function validarDocumento(d,periodo){
 const errors=[];const check=fn=>{try{fn();}catch(e){errors.push(e.message);}};
 if(!d.incluido||d.borrador||comercialVentaAnulada(d))return [];
 if(d.anulado){check(()=>fiscal(d));return errors;}
 check(()=>req(d.revisado,'Pendiente de revisión contable'));
 check(()=>fiscal(d));check(()=>req(d.nombre,'Falta nombre'));
 check(()=>req(!Number(d.json.resumen?.totalNoGravado||0),'Otros montos no gravados: requiere conciliación fiscal especial'));
 check(()=>req([d.gravada,d.exenta,d.noSujeta,d.iva,d.base,d.renta].every(n=>Number.isSafeInteger(n)&&n>=0),'Importes fiscales negativos o inválidos'));
 check(()=>clasificacion(d));
 check(()=>req(d.config.pac_incluir!==false||d.config.motivo_pac?.trim().length>=8,'Justificá la exclusión de la base PAC'));
 if(d.tipo==='14'||d.tipo!=='01')check(()=>identidad(d));
 check(()=>req(d.origen==='venta'?['01','03','05','06'].includes(d.tipo):['01','03','05','06','14'].includes(d.tipo),'Tipo de documento requiere tratamiento especial no habilitado'));
 // Este control corresponde a ventas del declarante, no a CCF recibidos en compras.
 if(d.origen==='venta'){
  check(()=>req(!d.json?.ventaTercero&&!d.json?.cuerpoDocumento?.some?.(l=>l.ventaTercero),'Venta por cuenta de terceros: requiere anexo especial'));
 }
 check(()=>req(!d.config.credito_porcentaje||Number(d.config.credito_porcentaje)===100,'Proporcionalidad: registrar ajuste sustentado de crédito no deducible'));
 check(()=>req(mes(d.fecha)===periodo||d.config.motivo_periodo?.trim().length>=8,'Documento anterior: justificá su inclusión en este período'));
 return [...new Set(errors)];
}
export function anexoDocumento(d){
 const [nit,dui]=identidad(d),x=clasificacion(d);const codigo=sinGuiones(d.codigo),control=sinGuiones(d.control);
 if(d.origen==='venta'){
 req(['03','05','06'].includes(d.tipo),'No corresponde al anexo 1');
 return [fecha(d.fecha),'4',d.tipo,control,d.sello,codigo,'',nit,texto(d.nombre),...montos(d.exenta,d.noSujeta,d.gravada,d.iva,0,0,d.base+d.iva),dui,...x,'1'];
 }
 if(d.tipo==='14')return [d.dui?'2':d.nit?'1':'3',d.dui||d.nit||d.otroDocumento,texto(d.nombre),fecha(d.fecha),d.sello,codigo,...montos(d.base,d.ivaRet),...x,'5'];
 req(['03','05','06'].includes(d.tipo),'Este documento no genera crédito fiscal en el anexo 3');
 return [fecha(d.fecha),'4',d.tipo,codigo,nit,texto(d.nombre),...montos(d.exenta+d.noSujeta,0,0,d.gravada,0,0,0,d.iva,d.base),dui,...x,'3'];
}
export function consumidorDiario(rows){
 const groups=new Map();
 for(const d of rows){const x=clasificacion(d);const k=[d.fecha,d.tipo,...x].join('|');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(d);}
 return [...groups.values()].map(ds=>{ds.sort((a,b)=>`${a.hora}|${a.control}`.localeCompare(`${b.hora}|${b.control}`));const first=ds[0],last=ds[ds.length-1];
 const sum=k=>ds.reduce((s,d)=>s+d[k],0);
 return [fecha(first.fecha),'4','01','N/A','N/A','N/A','N/A',sinGuiones(first.codigo),sinGuiones(last.codigo),'',...montos(sum('exenta'),0,sum('noSujeta'),sum('gravada')+sum('iva'),0,0,0,0,0,sum('base')+sum('iva')),...clasificacion(first),'2'];});
}
export function anexoRenta(rows,periodo){
 const groups=new Map();
 for(const d of rows){req(!['05','06'].includes(d.tipo),'Renta: nota de ajuste requiere conciliación de retención en F14');const x=d.config||{};req(['1','2'].includes(x.domicilio),'Renta: seleccioná domicilio');req(paisF14Valido(x.pais),'Renta: seleccioná un país del catálogo MH');req(ingresoF14Valido(x.codigo_renta),'Renta: seleccioná un código de ingreso del catálogo F14');req(!['60','70','71','72','81','83'].includes(String(x.codigo_renta))||d.renta===0,'Renta: el concepto elegido es sin retención y no corresponde al impuesto retenido del documento');
 req(Number.isSafeInteger(d.base)&&d.base>=d.renta,'Renta: base devengada inconsistente');
 let [nit,dui]=identidad(d);if(x.domicilio==='2'){nit=texto(x.nif||d.nit||d.otroDocumento);dui='';req(nit.length>0&&nit.length<=14,'No domiciliado: completá NIT/NIF hasta 14 caracteres');}else req(d.nit?.length===14||d.dui?.length===9,'Domiciliado F14 requiere NIT de 14 o DUI de 9 dígitos');const cls=clasificacion(d,true),nombre=texto(x.nombre_renta||d.nombre);
 req(nombre.length<=100&&!/[";]/.test(nombre),'Renta: nombre supera 100 caracteres o contiene comillas/separador');
 const key=JSON.stringify([x.domicilio,x.pais,nombre,nit,dui,x.codigo_renta,...cls]);
 const g=groups.get(key)||{head:[x.domicilio,x.pais,nombre,nit,dui,x.codigo_renta],base:0,renta:0,cls};
 g.base+=d.base;g.renta+=d.renta;groups.set(key,g);
 }
 return [...groups.values()].map(g=>[...g.head,...montos(g.base,0,g.renta,0,0,0,0,0,0,0,0,0),...g.cls,periodo.slice(5,7)+periodo.slice(0,4)]);
}
export function anexoComplemento(r,periodo){
 req(mes(r.fecha)===periodo,'Complemento fuera del período');req(r.nit?.length===14||r.dui?.length===9,'Complemento: NIT/DUI incompleto');req(r.serie&&r.documento,'Complemento: falta serie/sello o documento');
 const n=String(r.anexo),nit=r.dui?'':r.nit,dui=r.dui||'';
 if(n==='6')return [nit,fecha(r.fecha),texto(r.serie),sinGuiones(r.documento),...montos(r.base,r.importe),dui,n];
 if(['7','8'].includes(n)){req((n==='7'?['05','06','07']:['03','05','06','12']).includes(r.tipo),'Tipo de documento no permitido para este anexo');return [nit,fecha(r.fecha),r.tipo,texto(r.serie),sinGuiones(r.documento),...montos(r.base,r.importe),dui,n];}
 req(['9','10','11','12'].includes(n),'Anexo de complemento no admitido');req(r.resolucion,'Falta resolución / número de control');
 if(n==='11')return [nit,fecha(r.fecha),sinGuiones(r.resolucion),texto(r.serie),sinGuiones(r.documento),...montos(r.base,r.importe),dui,n];
 req((n==='9'?['03','05','06']:['05','06','07']).includes(r.tipo),'Tipo no permitido para retención / percepción efectuada');
 if(n==='12')return [nit,fecha(r.fecha),r.tipo,texto(r.serie),sinGuiones(r.resolucion),sinGuiones(r.documento),...montos(r.base,r.importe),dui,n];
 return [nit,fecha(r.fecha),r.tipo,sinGuiones(r.resolucion),texto(r.serie),sinGuiones(r.documento),...montos(r.base,r.importe),dui,n];
}
export function generarAnexo(tipo,documentos,datos,periodo){
 req(periodo>='2025-01','Este formato implementa períodos desde enero 2025');
 const ds=documentos.filter(d=>d.incluido&&!d.borrador&&!comercialVentaAnulada(d));
 const errores=ds.flatMap(d=>validarDocumento(d,periodo).map(e=>`${d.control||d.key}: ${e}`));
 req(!errores.length,errores.slice(0,8).join('\n'));
 const validos=ds.filter(d=>!d.anulado);let rows=[];
 if(tipo==='1')rows=validos.filter(d=>d.origen==='venta'&&['03','05','06'].includes(d.tipo)).map(anexoDocumento);
 else if(tipo==='2')rows=consumidorDiario(validos.filter(d=>d.origen==='venta'&&d.tipo==='01'));
 else if(tipo==='3')rows=validos.filter(d=>d.origen==='compra'&&['03','05','06'].includes(d.tipo)).map(anexoDocumento);
 else if(tipo==='5')rows=validos.filter(d=>d.origen==='compra'&&d.tipo==='14').map(anexoDocumento);
 else if(tipo==='renta')rows=combinarRenta([...anexoRenta(validos.filter(d=>d.origen==='compra'&&d.renta>0),periodo),...filasManuales(datos.renta_manuales||[],periodo,documentos)]);
 else if(tipo==='anulados')rows=ds.filter(d=>d.anulado&&d.origen==='venta').map(d=>[sinGuiones(d.control),'4','0','0',d.tipo,'D',d.sello,'0','0',texto(d.codigo)]);
 else rows=(datos.complementos||[]).filter(r=>!r.anulado&&String(r.anexo)===tipo).map(r=>anexoComplemento(r,periodo));
 req(rows.length,'No hay registros para este anexo');
 const counts={'1':20,'2':23,'3':21,'5':13,'6':8,'7':9,'8':9,'9':10,'10':10,'11':9,'12':10,'anulados':10,renta:23};
 for(const row of rows){req(row.length===counts[tipo],'Cantidad de columnas incorrecta');for(const value of row)req(!/[;\r\n"]/.test(String(value)),'Texto contiene punto y coma, comillas o salto de línea: corregí el documento original');}
 return rows;
}
export function csvMH(rows){return rows.map(r=>r.join(';')).join('\r\n')+'\r\n';}
export function descargar(nombre,texto,tipo='text/csv;charset=utf-8'){
 const url=URL.createObjectURL(new Blob([texto],{type:tipo}));const a=document.createElement('a');a.href=url;a.download=nombre;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
