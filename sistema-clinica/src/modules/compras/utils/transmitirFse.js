export function accionFse(job){
 if(!job)return 'emitir';
 if(job.archivada)throw Error('Esta reserva quedó archivada. Cerrá y abrí la emisión para usar el borrador corregido.');
 if(job.tipo_dte!=='14')throw Error('El documento no es una factura de sujeto excluido.');
 if(['aceptado','rechazado'].includes(job.estado))return null;
 if(['incierto','enviando'].includes(job.estado))return 'consultar';
 if(['preparado','firmado','error_previo'].includes(job.estado))return 'emitir';
 throw Error('Estado de emisión desconocido. Actualizá antes de transmitir.');
}
export async function transmitirFse({job,opciones,idempotencia,solicitar,onPrepared,onResult,record}){
 let actual=job;
 if(!actual){
  actual=await solicitar('preparar','',{tipo_dte:'14',origen_factura_id:null,idempotencia,opciones});
  if(!actual?.id||actual.tipo_dte!=='14')throw Error('El servidor no confirmó la reserva del FSE.');
  record(actual);
 }
 const action=accionFse(actual);
 if(action==='emitir')await onPrepared?.(actual);
 if(!action)return actual;
 const result=await solicitar(actual.id,action,{});
 if(result?.id!==actual.id||result?.tipo_dte!=='14'||!result.estado)throw Error('El servidor no confirmó el estado de este FSE. Actualizá antes de continuar.');
 record(result);await onResult?.(result);return result;
}
