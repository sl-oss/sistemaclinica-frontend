import {solicitarDte} from './emisionDteService';
export async function solicitarInvalidacionMh(empresa,factura,action='invalidacion',body){
 try{return await solicitarDte(empresa,factura,action,body);}
 catch(e){
  if(/operaci[oó]n no encontrada|ruta no encontrada/i.test(e.message||''))throw Error('El servicio de facturación que está respondiendo no tiene habilitada la invalidación MH. Actualizá y reiniciá el backend de facturación, luego reintentá la carga.');
  throw e;
 }
}
