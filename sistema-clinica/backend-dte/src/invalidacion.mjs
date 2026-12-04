import {crearAjvMh} from './ajv-mh.mjs';
import fs from 'node:fs';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
const ajv=crearAjvMh({allErrors:true,strict:false});addFormats(ajv);
const schema=JSON.parse(fs.readFileSync(new URL('../schemas/invalidacion-schema-v3.json',import.meta.url)));
const validate=ajv.compile(schema);
const identificaciones=['36','13','02','03','37'];
export function construirInvalidacion(original,opciones,{codigo,fecha,hora,reemplazo=null}){
 if(original?.estado!=='aceptado'||!original.sello||original.ambiente!=='00')throw Error('Solo se invalida un DTE procesado y sellado por Hacienda en pruebas');
 const d=original.documento,e=d?.emisor,r=d?.receptor||d?.sujetoExcluido||{};
 if(!d?.identificacion||d.identificacion.ambiente!=='00')throw Error('No se encontró el documento fiscal original');
 const tipo=Number(opciones.tipoAnulacion);
 if(![1,2,3].includes(tipo))throw Error('Seleccioná el tipo de invalidación');
 if(tipo!==2&&(!reemplazo||reemplazo.id===original.id||reemplazo.estado!=='aceptado'||reemplazo.ambiente!=='00'||reemplazo.documento?.emisor?.nit!==e.nit||reemplazo.tipo_dte!==original.tipo_dte))throw Error('Elegí un documento de reemplazo del mismo tipo, empresa y ambiente, procesado por MH');
 if(tipo===2&&opciones.reemplazoId)throw Error('La rescisión no lleva documento de reemplazo');
 const motivo=Object.fromEntries(['motivoAnulacion','nombreResponsable','tipDocResponsable','numDocResponsable','nombreSolicita','tipDocSolicita','numDocSolicita'].map(k=>[k,String(opciones[k]||'').trim()]));
 for(const k of ['tipDocResponsable','tipDocSolicita'])if(!identificaciones.includes(motivo[k]))throw Error('Elegí un tipo de documento de identidad válido');
 for(const k of ['nombreResponsable','nombreSolicita','motivoAnulacion'])if(motivo[k].length<3)throw Error('Completá el motivo y los nombres del responsable y solicitante');
 const documento={
  identificacion:{version:3,ambiente:'00',codigoGeneracion:codigo.toUpperCase(),fecEmi:fecha,horEmi:hora,fusion:null},
  emisor:{nit:e.nit,nombre:e.nombre,codEstableMH:e.codEstableMH||opciones.codEstableMH||'',codEstable:e.codEstable||null,codPuntoVentaMH:e.codPuntoVentaMH||opciones.codPuntoVentaMH||'',codPuntoVenta:e.codPuntoVenta||null,telefono:e.telefono,correo:e.correo},
  documento:{tipoDte:d.identificacion.tipoDte,codigoGeneracion:d.identificacion.codigoGeneracion,selloRecibido:original.sello,numeroControl:d.identificacion.numeroControl,fecEmi:d.identificacion.fecEmi,codigoGeneracionR:tipo===2?null:reemplazo.documento.identificacion.codigoGeneracion,tipoDocumento:r.tipoDocumento||(r.nit?'36':null),numDocumento:r.numDocumento||r.nit||null,nombre:r.nombre||null,telefono:r.telefono||null,correo:r.correo||null},
  motivo:{tipoAnulacion:tipo,...motivo}
 };
 if(!validate(documento))throw Error('Revisá la invalidación: '+validate.errors.slice(0,8).map(e=>`${e.instancePath||'/'} ${e.message}`).join('; '));
 return documento;
}
export function horaSalvador(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/El_Salvador',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now);
 const v=k=>parts.find(p=>p.type===k).value;return {fecha:`${v('year')}-${v('month')}-${v('day')}`,hora:`${v('hour')}:${v('minute')}:${v('second')}`};
}
export function clienteInvalidacion(mh){return {
 token:j=>mh.token(j),sign:(j,d)=>mh.sign(j,d),
 send:(j,token)=>mh.http('https://apitest.dtes.mh.gob.sv/fesv/anulardte',{method:'POST',headers:{'Content-Type':'application/json',Authorization:token,'User-Agent':'ATLAS-DTE/0.1'},body:JSON.stringify({ambiente:'00',idEnvio:j.intentos,version:3,documento:j.firmado})}),
 // No se interpreta la consulta de recepción del DTE como aceptación del evento.
 consult:()=>{throw Error('Verificá el evento de invalidación en MH con soporte; no se reenvía un resultado incierto');}
};}
