import {ANEXOS} from './catalogos';
import {fecha} from './numeros';
export const TITULOS={liquidacion:'Cálculo de IVA y pago a cuenta',compras:'Libro de compras',ccf:'Ventas a contribuyentes',fcf:'Ventas a consumidor final',renta:'Retenciones de renta',complementos:'Complementos de IVA',anexos:'Control de anexos MH',ajustes:'Ajustes y configuración'};
export const HOJAS={compras:'Compras',ccf:'Ventas contribuyentes',fcf:'Consumidor final',renta:'Renta retenida',complementos:'Complementos IVA',anexos:'Control anexos'};
export function nombreEmpresa(e){return typeof e==='string'?e:e?.nombre||'Empresa activa';}
export function filasLibro(documentos){
 return documentos.map(d=>{const signo=d.tipo==='05'?-1:1;const n=k=>(d.anulado?0:signo*Number(d[k]||0))/100;const credito=d.origen==='compra'&&!['01','14'].includes(d.tipo)?n('iva'):0;
 return [fecha(d.fecha),d.control,d.codigo,d.nombre,d.nit||d.dui||d.nrc||'',d.tipo,d.estado,n('gravada'),n('exenta')+n('noSujeta'),n('iva'),credito,n('renta'),n('total'),d.incluido&&!d.borrador&&!d.anulado?'Sí':'No',d.revisado?'Revisado':'Pendiente'];});
}
export const COLUMNAS_LIBRO=['Fecha','Número de control','Código de generación','Contacto','NIT / DUI / NRC','Tipo DTE','Estado','Base gravada','Exenta / no sujeta','IVA documento','Crédito fiscal compras','Renta retenida','Total documento','Incluido en cálculo','Revisión'];
export function datosSeccion(tab,documentos,datos,errores=[]){
 if(tab==='renta')return {headers:['Documento / período','Persona / identificación','Código MH','Origen','Devengado','Bonificaciones','Aguinaldo total','Renta retenida','Referencia'],rows:[
 ...documentos.filter(d=>d.origen==='compra'&&d.renta>0).map(d=>[d.control,`${d.nombre} · ${d.dui||d.nit}`,d.config?.codigo_renta||'',d.anulado?'Compra invalidada':'Compra',d.anulado?0:(d.tipo==='05'?-1:1)*d.base/100,0,0,d.anulado?0:(d.tipo==='05'?-1:1)*d.renta/100,d.codigo]),
 ...(datos.renta_manuales||[]).map(r=>[r.periodo,`${r.nombre} · ${r.dui||r.nit}`,r.codigo_renta,r.anulado?'Manual anulado':r.origen==='manual_planilla'?'Manual / Planilla':'Manual / Otra retención',r.anulado?0:r.devengado/100,r.anulado?0:r.bonificaciones/100,r.anulado?0:(r.aguinaldo_exento+r.aguinaldo_gravado)/100,r.anulado?0:r.retenido/100,r.referencia])],monetarias:[4,5,6,7]};
 if(['compras','ccf','fcf','renta'].includes(tab)){
 const ds=documentos.filter(d=>tab==='compras'?d.origen==='compra':tab==='renta'?d.origen==='compra'&&d.renta>0:d.origen==='venta'&&(tab==='fcf'?d.tipo==='01':d.tipo!=='01'));
 return {headers:COLUMNAS_LIBRO,rows:filasLibro(ds),monetarias:[7,8,9,10,11,12]};
 }
 if(tab==='complementos')return {headers:['Anexo','Fecha','Agente NIT / DUI','Documento','Base sujeta','Importe','Soporte','Estado'],rows:(datos.complementos||[]).map(r=>[String(r.anexo),fecha(r.fecha),r.nit||r.dui,r.documento,r.base/100,r.importe/100,r.soporte,r.anulado?'Anulado':'Vigente']),monetarias:[4,5]};
 return {headers:['Anexo','Descripción'],rows:ANEXOS.map(([k,v])=>[k,v]).concat(errores.map(e=>['Observación',e])),monetarias:[]};
}
