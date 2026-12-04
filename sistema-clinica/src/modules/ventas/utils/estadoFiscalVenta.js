export function estadoFiscalVenta(invoice){
 const m=invoice?.emision_mh;
 if(m?.estado){const names={preparado:'DTE preparado · sin transmitir',firmado:'DTE firmado · sin transmitir',enviando:'Envío a MH · pendiente de confirmar',incierto:'MH · resultado pendiente de confirmar',error_previo:'No enviado · revisar configuración',aceptado:'PROCESADO por MH',rechazado:'RECHAZADO por MH',invalidada:'INVALIDADA por MH'};
  const invalidando=['enviando','incierto'].includes(m.invalidacion_estado)?' · invalidación pendiente de confirmar':m.invalidacion_estado==='rechazado'?' · invalidación rechazada':'';
  return (names[m.estado]||m.estado)+invalidando+' · pruebas 00';
 }
 return ({borrador:'Borrador pendiente de emisión fiscal',generada:'Generada en ERP · pendiente de emisión fiscal',importada:'Documento fiscal importado',invalidada:'Invalidada en ERP'})[invoice?.estado]||'Sin documento';
}
export function puedeRestablecerVenta(invoice){
 const m=invoice?.emision_mh;
 return invoice?.estado==='generada'&&!invoice?.datos?.resumen_dte&&(!m||Number(m.intentos)===0&&['preparado','firmado','error_previo'].includes(m.estado));
}
export function bloqueoRestablecerVenta(invoice,payments=[]){
 if(!invoice?.id)return 'Guardá primero la factura.';
 if(invoice.estado==='borrador')return '';
 if(invoice.datos?.resumen_dte||invoice.estado==='importada')return 'Es un documento fiscal importado; el JSON original no se modifica.';
 if(invoice.estado!=='generada')return 'Solo se restablecen facturas comerciales generadas sin emitir.';
 if(!puedeRestablecerVenta(invoice))return 'El DTE ya se intentó transmitir. Revisá su resultado o invalidación ante MH.';
 if(payments.some(p=>['aplicado','conciliado'].includes(p.estado)))return 'Tiene cobros vigentes. Resolvé o anulá esos cobros antes de editar.';
 return '';
}
export function mostrarRestablecerVenta(invoice){
 if(!invoice?.id||invoice.estado==='borrador')return false;
 // Un documento fiscal procesado no vuelve a borrador ni muestra ese botón.
 if(Number(invoice.emision_mh?.intentos)>0||['aceptado','invalidada','enviando','incierto','rechazado'].includes(invoice.emision_mh?.estado))return false;
 if(invoice.emision_mh?.sello||invoice.datos?.sello_recepcion||invoice.datos?.resumen_dte||invoice.estado==='importada')return false;
 return true;
}
export function resumenResultadoMh(job){
 if(!job?.id||!job.estado)return null;
 return {emision_id:job.id,estado:job.estado,ambiente:job.ambiente||'00',intentos:Number(job.intentos||0),sello:job.sello||null,numero_control:job.numero_control,codigo_generacion:job.codigo_generacion?.toUpperCase(),error:job.error||null,actualizado_at:job.actualizado_at};
}
export function combinarEstadoMh(a,b){
 if(!a)return b;if(!b)return a;
 const rank={preparado:1,error_previo:2,firmado:3,enviando:4,incierto:5,rechazado:6,aceptado:7,invalidada:8};
 return (rank[a.estado]||0)>(rank[b.estado]||0)?a:b;
}
