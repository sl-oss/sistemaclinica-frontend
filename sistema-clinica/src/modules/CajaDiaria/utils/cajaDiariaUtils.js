export const DENOMINACIONES=['100','50','20','10','5','1','0.25','0.10','0.05','0.01'];
export const dinero=v=>new Intl.NumberFormat('es-SV',{style:'currency',currency:'USD'}).format(Number(v)||0);
export const hoy=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/El_Salvador',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const contado=conteo=>DENOMINACIONES.reduce((a,d)=>a+Math.round(Number(d)*100)*(Number(conteo?.[d])||0),0)/100;
export function exportarCorteCSV(detalle){
 const {caja:c,resumen:r,remesas}=detalle;
 const rows=[['CORTE DE CAJA',c.fecha,c.estado],['Apertura usuario',c.abierta_por],['Cierre usuario',c.cerrada_por],['Fecha/hora cierre',c.cerrada_at],['Saldo inicial',r.saldo_inicial],['Cobros en efectivo',r.cobros_efectivo],['Pagos en efectivo',r.pagos_efectivo],['Otros ingresos',r.otros_ingresos],['Otras salidas',r.otras_salidas],['Remesas confirmadas durante la caja',r.remesas_confirmadas],['Efectivo esperado',r.esperado],['Efectivo contado',r.contado],['Fondos de terceros pendientes al momento del corte',r.fondos_terceros_al_corte??'Corte anterior a separación'],[],['Denominación','Cantidad','Total'],...DENOMINACIONES.map(d=>[d,c.conteo?.[d]||0,Number(d)*(c.conteo?.[d]||0)]),[],['Método','Tipo','Operación','Total'],...(r.metodos||[]).map(m=>[m.metodo,m.metodo_tipo,m.tipo,m.monto]),[],['Fuente','Documento','Cliente / proveedor','Método','Operación','Monto','Referencia'],...(r.pagos||[]).map(p=>[p.fuente,p.documento,p.cliente,p.metodo,p.tipo,p.monto,p.referencia]),[],['Movimiento','Concepto','Referencia','Monto','Estado'],...(r.movimientos||[]).map(m=>[m.tipo,m.concepto,m.referencia,m.monto,m.anulado?'Anulado':'Vigente']),[],['Remesa','Banco','Monto','Estado','Fecha depósito'],...(remesas||[]).map(m=>[m.numero,m.banco,m.monto,m.estado,m.fecha_deposito]),[],['Observaciones',c.notas],
[],['FONDOS DE TERCEROS · saldo actual',detalle.fondos_terceros?.saldo_pendiente||0],
['Recibido de terceros en este corte',detalle.fondos_terceros?.recibido_en_corte||0],
['Fecha','Paciente','Beneficiaria','Concepto','Recibido','Entregado','Pendiente'],
...(detalle.fondos_terceros?.registros||[]).map(f=>[f.fecha,f.paciente_ingreso_nombre,f.beneficiaria,f.concepto_ingreso_nombre,f.monto,f.entregado,f.pendiente]),
[],['Fecha/hora entrega','Movimiento','Recibido por','Monto','Referencia','Registrado por'],
...(detalle.fondos_terceros?.entregas||[]).map(e=>[e.registrado_at,e.movimiento_id,e.recibido_por,e.monto,e.referencia,e.registrado_por])];
 const safe=v=>{let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 const blob=new Blob(['\uFEFF'+rows.map(row=>row.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Corte_caja_${c.fecha}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
