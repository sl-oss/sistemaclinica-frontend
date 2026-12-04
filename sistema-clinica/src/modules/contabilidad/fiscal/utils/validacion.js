import {erroresManuales} from './rentaManual';
import {validarDocumento,anexoRenta,anexoComplemento} from './anexos';
import {AJUSTES,calcular} from './calculos';
import {soportesDcl} from './documentos';
import {centavos,mes} from './numeros';
function referenciaDocumento(d){
 const origen=d.origen==='compra'?'Compras':d.origen==='venta'?'Ventas':'Documento';
 return `[${origen}] ${d.control||d.codigo||'Sin número de control'}`;
}
function referenciaComplemento(r,documentos){
 const key=String(r.origen_key||'').replace(/#dcl$/, '');
 const d=documentos.find(d=>d.key===key);
 return d?`${referenciaDocumento(d)} · Complemento ${r.documento||'sin número'}`:`[Complementos IVA] ${r.documento||'Sin número'}`;
}
export function erroresPeriodo(documentos,datos,periodo,declarados=[]){
 const errors=erroresManuales(datos.renta_manuales||[],periodo,documentos);const codes=new Set();
 for(const d of documentos){
 if(d.borrador)continue;
 if(!d.incluido){if(mes(d.fecha)===periodo&&!d.config.motivo_exclusion?.trim())errors.push(`${referenciaDocumento(d)}: justificá la exclusión fiscal`);continue;}
 for(const e of validarDocumento(d,periodo))errors.push(`${referenciaDocumento(d)}: ${e}`);
 const exists=declarados.find(c=>c.key===d.key&&c.periodo!==periodo);if(exists)errors.push(`${referenciaDocumento(d)}: ya incluido en período cerrado ${exists.periodo}`);
 const key=d.origen+':'+d.codigo;if(d.codigo&&codes.has(key))errors.push(`${referenciaDocumento(d)}: código duplicado`);codes.add(key);
 if(d.anulado)continue;
 if(d.renta>0&&d.origen==='compra'){try{anexoRenta([d],periodo);}catch(e){errors.push(`${referenciaDocumento(d)}: ${e.message}`);}}
 for(const [anexo,importe,label] of [['8',d.origen==='compra'?d.ivaPer:0,'percepción IVA'],['7',d.origen==='venta'?d.ivaRet:0,'retención IVA recibida'],['12',d.origen==='compra'&&d.tipo==='14'?d.ivaRet:0,'retención IVA 13 %'],['10',d.origen==='compra'&&d.tipo!=='14'?d.ivaRet:0,'retención IVA 1 % efectuada'],['9',d.origen==='venta'?d.ivaPer:0,'percepción IVA efectuada']]){
 if(importe>0){const matches=(datos.complementos||[]).filter(r=>!r.anulado&&r.origen_key===d.key&&String(r.anexo)===anexo);if(!matches.length)errors.push(`${referenciaDocumento(d)}: completá el soporte de ${label} en Complementos`);else if(matches.reduce((s,r)=>s+r.importe,0)!==importe)errors.push(`${referenciaDocumento(d)}: ${label} no cuadra con el importe del JSON`);}
 }
 }
 for(const [key,label] of AJUSTES){const a=datos.ajustes?.[key];if(a?.monto){try{if(centavos(a.monto)<0)throw new Error('monto negativo');if(!a.soporte?.trim())throw new Error('falta referencia / motivo');}catch(e){errors.push(`${label}: ${e.message}`);}}}
 const seen=new Set();for(const r of datos.complementos||[]){if(r.anulado)continue;try{anexoComplemento(r,periodo);const key=[r.anexo,r.nit,r.dui,r.documento].join(':');if(seen.has(key))throw new Error('Complemento duplicado');seen.add(key);if(!r.soporte?.trim())throw new Error('Falta soporte del complemento');}catch(e){errors.push(`${referenciaComplemento(r,documentos)}: ${e.message}`);}}
 for(const r of datos.renta_manuales||[]){if(!r.anulado&&r.operacion!=='9'&&datos.sector_empresa_actual&&r.sector!==String(datos.sector_empresa_actual))errors.push(`F14 manual ${r.nombre}: revisá el sector actualizado de la empresa`);}
 const t=calcular(documentos,datos);if(t.credito_fiscal<0)errors.push('Los ajustes no pueden dejar crédito fiscal negativo');if(t.montos_a_favor<0)errors.push('Montos a favor negativos: conciliá las notas de ajuste');if(t.renta<0)errors.push('Retención de renta negativa: conciliar notas de ajuste');
 if(![1.75,0.3,0.75].includes(Number(datos.tasa_pac)))errors.push('Tasa PAC inválida');
 if((datos.ajustes?.renta_otras?.monto||0)>0)errors.push('Otras retenciones se incluyen en el resumen, pero falta su detalle F14: no cerrar ni exportar hasta incorporarlo');
 for(const r of soportesDcl(documentos,datos.complementos||[]))errors.push(`${referenciaComplemento(r,documentos)}: incorporá y revisá el anticipo del DCL vinculado`);
 return errors;
}
