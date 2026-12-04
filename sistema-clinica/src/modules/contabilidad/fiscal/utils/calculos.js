import {centavos as c,sum} from './numeros';
export const AJUSTES=[['remanente_iva','Remanente anterior de crédito fiscal'],['excedente_retenciones_iva','Excedente anterior de retenciones IVA'],['credito_sujeto_excluido_enterado','Crédito por retención IVA 13 % ya enterada'],['credito_no_deducible','Crédito fiscal no deducible / proporcionalidad'],['excedente_pac','Excedente anterior PAC / renta aplicable'],['pac_otras_bases','Otros ingresos incluidos en base PAC'],['pac_base_excluida','Ingresos excluidos de la base PAC'],['renta_otras','Otras retenciones de renta documentadas']];
export function calcular(documentos,datos={}){
 const validos=documentos.filter(d=>d.incluido&&!d.anulado&&!d.borrador),compras=validos.filter(d=>d.origen==='compra'),ventas=validos.filter(d=>d.origen==='venta');
 const firmados=(rows,key)=>rows.reduce((a,d)=>a+(d.tipo==='05'?-1:1)*Number(d[key]||0),0);
 const cc=compras.filter(d=>!['14','01'].includes(d.tipo)),fcf=compras.filter(d=>d.tipo==='01'),se=compras.filter(d=>d.tipo==='14'),cons=ventas.filter(d=>d.tipo==='01'),con=ventas.filter(d=>d.tipo!=='01');
 const ajustes=datos.ajustes||{},a=k=>c(ajustes[k]?.monto||0);
 const adicionales=(datos.complementos||[]).filter(r=>!r.anulado),monto=k=>adicionales.filter(r=>String(r.anexo)===k).reduce((s,r)=>s+(r.tipo==='05'?-1:1)*r.importe,0);
 const t={compras_gravadas:firmados(cc,'gravada'),compras_exentas:firmados(cc,'exenta')+firmados(cc,'noSujeta'),compras_sujeto_excluido:firmados(se,'base'),compras_fcf:firmados(fcf,'base')+firmados(fcf,'iva'),
 ventas_ccf:firmados(con,'base'),ventas_fcf:firmados(cons,'base'),debito_ccf:firmados(con,'iva'),debito_fcf:firmados(cons,'iva'),
 credito_compras:firmados(cc.filter(d=>['03','05','06','11','12','13'].includes(d.tipo)),'iva'),
 renta:firmados(compras,'renta')+a('renta_otras')+(datos.renta_manuales||[]).filter(r=>!r.anulado).reduce((s,r)=>s+Number(r.retenido||0),0),
 anticipos_iva:monto('6'),retenciones_iva:monto('7'),percepciones_iva:monto('8'),iva_por_enterar:monto('9')+monto('10')+monto('11')+monto('12')};
 // Las percepciones de compras se reconocen una vez; el complemento enlazado sustituye la suma automática.
 t.percepciones_iva+=compras.filter(d=>!adicionales.some(r=>r.origen_key===d.key&&String(r.anexo)==='8')).reduce((a,d)=>a+(d.tipo==='05'?-1:1)*d.ivaPer,0);
 t.compras_totales=t.compras_gravadas+t.compras_exentas+t.compras_sujeto_excluido+t.compras_fcf;
 t.ventas_totales=t.ventas_ccf+t.ventas_fcf;
 t.debito=t.debito_ccf+t.debito_fcf;
 t.credito_fiscal=t.credito_compras+a('remanente_iva')+a('credito_sujeto_excluido_enterado')-a('credito_no_deducible');
 t.montos_a_favor=a('excedente_retenciones_iva')+t.anticipos_iva+t.retenciones_iva+t.percepciones_iva;
 t.credito=t.credito_fiscal+t.montos_a_favor;
 const saldoAntesRet=t.debito-t.credito_fiscal;
 t.remanente_siguiente=Math.max(-saldoAntesRet,0);
 const impuestoAntesRet=Math.max(saldoAntesRet,0);
 t.iva_determinado=Math.max(impuestoAntesRet-t.montos_a_favor,0);
 t.excedente_retenciones_siguiente=Math.max(t.montos_a_favor-impuestoAntesRet,0);
 t.iva_total=t.iva_determinado+t.iva_por_enterar;
 t.base_pac=ventas.filter(d=>d.config?.pac_incluir!==false).reduce((a,d)=>a+(d.tipo==='05'?-1:1)*d.base,0)+a('pac_otras_bases')-a('pac_base_excluida');
 t.pac_computado=Math.round(Math.max(t.base_pac,0)*Number(datos.tasa_pac??1.75)/100);
 t.pac=Math.max(t.pac_computado-a('excedente_pac'),0);t.excedente_pac_siguiente=Math.max(a('excedente_pac')-t.pac_computado,0);
 t.pac_renta=t.pac+t.renta;t.total=t.iva_total+t.pac_renta;
 return t;
}
export const RENGLONES=[['compras_gravadas','Compras internas gravadas'],['compras_exentas','Compras internas exentas / no sujetas'],['compras_fcf','Compras FCF como costo sin crédito fiscal'],['compras_sujeto_excluido','Compras a sujeto excluido'],['compras_totales','Compras totales'],['ventas_ccf','Ventas con CCF y ajustes'],['ventas_fcf','Ventas a consumidor final (sin IVA)'],['ventas_totales','Ventas totales'],['debito_ccf','IVA débito por CCF y ajustes'],['debito_fcf','IVA débito por consumidor final'],['debito','Total débito fiscal'],['credito_compras','Crédito fiscal de compras'],['anticipos_iva','Anticipo IVA 2 % recibido'],['retenciones_iva','Retención IVA 1 % recibida'],['percepciones_iva','Percepción IVA recibida'],['credito','Total créditos y montos a favor'],['iva_determinado','IVA determinado'],['remanente_siguiente','Remanente de crédito fiscal próximo período'],['excedente_retenciones_siguiente','Excedente de retenciones / anticipos próximo período'],['iva_por_enterar','Retenciones / percepciones / anticipos IVA efectuados'],['iva_total','Total IVA a pagar'],['base_pac','Base pago a cuenta'],['pac_computado','PAC determinado'],['pac','PAC después de excedente aplicado'],['renta','Retenciones de renta'],['pac_renta','Pago a cuenta y retenciones'],['total','Total a pagar IVA + PAC + renta']];
