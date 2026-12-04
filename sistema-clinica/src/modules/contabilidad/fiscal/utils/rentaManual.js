import {paisF14Valido,ingresoF14Valido} from './catalogosF14';
import {decimal,digits} from './numeros';
export const MONTOS_F14=[['devengado','Monto devengado'],['bonificaciones','Bonificaciones y gratificaciones'],['retenido','Impuesto retenido'],['aguinaldo_exento','Aguinaldo exento'],['aguinaldo_gravado','Aguinaldo gravado'],['afp','AFP'],['isss','ISSS'],['inpep','INPEP'],['ipsfa','IPSFA'],['cefafa','CEFAFA'],['bienestar','Bienestar Magisterial'],['isss_ivm','ISSS / IVM']];
export const SIN_RETENCION_F14=['60','70','71','72','81','83'];
const req=(ok,m)=>{if(!ok)throw new Error(m);};
const texto=v=>String(v??'').trim().toUpperCase();
export function validarManual(r,periodo){
 req(r&&typeof r==='object','Registro manual inválido');req(r.periodo===periodo,'Registro manual de otro período');
 req(typeof r.id==='string'&&r.id.length>0,'Falta identificador del registro');
 req(['manual_planilla','manual_otro','manual_ccf','manual_factura'].includes(r.origen),'Origen manual inválido');
 req(['1','2'].includes(r.domicilio),'Seleccioná el domicilio');req(paisF14Valido(r.pais),'Seleccioná un país del catálogo MH');
 req(ingresoF14Valido(r.codigo_renta),'Seleccioná un código de ingreso del catálogo MH');
 const nombre=texto(r.nombre);req(nombre.length>0&&nombre.length<=100&&!/[;"\r\n]/.test(nombre),'Nombre requerido, hasta 100 caracteres y sin comillas, punto y coma o saltos de línea');
 const nit=String(r.nit||''),dui=String(r.dui||'');
 req(!(nit&&dui),'Usá NIT/NIF o DUI, no ambos');
 if(r.domicilio==='1')req(/^\d{14}$/.test(nit)||/^\d{9}$/.test(dui),'Domiciliado: NIT de 14 o DUI de 9 dígitos');
 else req(nit.length>0&&nit.length<=14&&!/[;"\r\n]/.test(nit)&&!dui,'No domiciliado: completá NIT/NIF de hasta 14 caracteres y dejá DUI vacío');
 req(String(r.referencia||'').trim().length>=3,'Indicá una referencia de planilla o soporte');
 for(const [k,label] of MONTOS_F14){const v=r[k];req(Number.isSafeInteger(v)&&v>=0,`${label}: importe inválido`);req(decimal(v).length<=12,`${label}: excede la longitud del anexo`);}
 req(r.devengado+r.bonificaciones+r.aguinaldo_exento+r.aguinaldo_gravado>0,'Ingresá los montos devengados');
 req(r.retenido<=r.devengado+r.bonificaciones+r.aguinaldo_exento+r.aguinaldo_gravado,'La retención no puede superar los ingresos informados');
 req(!SIN_RETENCION_F14.includes(r.codigo_renta)||r.retenido===0,'El código seleccionado corresponde a ingresos sin retención');
 if(['manual_ccf','manual_factura'].includes(r.origen)){
 req(/^\d{4}-\d{2}-\d{2}$/.test(r.fecha_documento||'')&&new Date(r.fecha_documento+'T00:00:00Z').toISOString().slice(0,10)===r.fecha_documento,'Indicá una fecha válida del documento');
 req(String(r.detalle_servicio||'').trim().length>=3,'Indicá el detalle del servicio');
 req(MONTOS_F14.every(([k])=>['devengado','retenido'].includes(k)||r[k]===0),'Una retención de compra no debe contener importes de planilla');
 }
 const c=['operacion','clasificacion','sector','costo'].map(k=>String(r[k]||''));
 if(!c.every(v=>v==='9')){
 req(['1','2','3','4'].includes(c[0])&&['1','2'].includes(c[1])&&['1','2','3','4'].includes(c[2])&&/^[1-7]$/.test(c[3]),'Completá la clasificación de costo/gasto');
 req(c[1]!=='2'||['1','2','3'].includes(c[3]),'Gasto requiere tipo 1, 2 o 3');req(c[1]!=='1'||['4','5','6','7'].includes(c[3]),'Costo requiere tipo 4, 5, 6 o 7');req(c[2]==='1'||!['6','7'].includes(c[3]),'Mano de obra y costos indirectos corresponden a industria');
 }
 return [r.domicilio,r.pais,nombre,nit,dui,r.codigo_renta,...MONTOS_F14.map(([k])=>decimal(r[k])),...c,periodo.slice(5,7)+periodo.slice(0,4)];
}
export function erroresManuales(registros=[],periodo,documentos=[]){
 const errors=[],ids=new Set(),refs=new Set(),compras=new Set();
 for(const r of registros){
 if(ids.has(r.id))errors.push('F14 manual: identificador duplicado');ids.add(r.id);
 if(r.anulado){if(!String(r.motivo_anulacion||'').trim())errors.push('F14 manual: falta motivo de anulación');continue;}
 try{validarManual(r,periodo);
 if(r.compra_key){
 if(!['manual_ccf','manual_factura'].includes(r.origen))throw new Error('La compra vinculada requiere origen CCF o factura de compra');
 const d=documentos.find(d=>d.key===r.compra_key&&d.origen==='compra');
 if(!d||d.borrador||d.anulado||!['01','03'].includes(d.tipo))throw new Error('La compra vinculada ya no está disponible o confirmada; actualizá y revisá el soporte');
 if(d.renta>0)throw new Error('La compra vinculada ya tiene renta retenida; no debe registrarse dos veces');
 if((d.tipo==='03'?'manual_ccf':'manual_factura')!==r.origen)throw new Error('El tipo de compra no coincide con el soporte vinculado');
 if((r.dui?digits(d.dui)!==r.dui:digits(d.nit)!==r.nit))throw new Error('La identificación del proveedor no coincide con la compra vinculada');
 if(compras.has(r.compra_key))throw new Error('Esta compra ya está vinculada a otro registro manual F14 del período');
 compras.add(r.compra_key);
 }
 const identity=r.dui||r.nit,key=[r.domicilio,identity,r.codigo_renta,String(r.referencia).trim().toUpperCase()].join('|');
 if(refs.has(key))throw new Error('Referencia duplicada para la misma persona y código');refs.add(key);
 if(documentos.some(d=>d.incluido&&!d.borrador&&!d.anulado&&d.origen==='compra'&&d.renta>0&&(r.dui?digits(d.dui)===r.dui:digits(d.nit)===r.nit)&&String(d.config?.codigo_renta)===r.codigo_renta))throw new Error('La misma persona y código ya tienen retención en compras; revisá el origen antes de duplicarla');
 }catch(e){errors.push(`F14 manual ${r.nombre||r.referencia||''}: ${e.message}`);}}
 return errors;
}
export function filasManuales(registros,periodo,documentos=[]){const errors=erroresManuales(registros,periodo,documentos);req(!errors.length,errors.join('\n'));return registros.filter(r=>!r.anulado).map(r=>validarManual(r,periodo));}
export function combinarRenta(rows){
 const groups=new Map();for(const r of rows){const key=JSON.stringify([...r.slice(0,6),...r.slice(18)]);if(!groups.has(key))groups.set(key,r.slice());else{const prev=groups.get(key);for(let i=6;i<18;i++){const cents=Math.round(Number(prev[i])*100)+Math.round(Number(r[i])*100);prev[i]=decimal(cents);}}}
 for(const row of groups.values())for(let i=6;i<18;i++)req(row[i].length<=12,'La suma por persona y código excede la longitud de una columna F14');
 return [...groups.values()];
}
