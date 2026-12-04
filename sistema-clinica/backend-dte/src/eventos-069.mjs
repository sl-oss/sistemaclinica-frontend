import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {crearAjvMh} from './ajv-mh.mjs';
import addFormats from 'ajv-formats';
import {buildDocument} from './document.mjs';
import {buildExtraDocument} from './extra-document.mjs';
import {processJob} from './process.mjs';
import {construirInvalidacion,horaSalvador,clienteInvalidacion} from './invalidacion.mjs';
import {codigosInvalidacion} from './codigos-invalidacion.mjs';
const ajv=crearAjvMh({allErrors:true,strict:false});addFormats(ajv);
const schema=name=>ajv.compile(JSON.parse(fs.readFileSync(new URL('../schemas/'+name,import.meta.url))));
const eventoValid=schema('contingencia-schema-v4.json'),validators=new Map();
const schemas={'01':'fe-fc-v2.json','03':'fe-ccf-v4.json','05':'fe-nc-v4.json','06':'fe-nd-v4.json','14':'fe-fse-v2.json'};
// Installed schema filenames may differ; select by official identification constants instead.
function validarDoc(d){const tipo=d.identificacion.tipoDte;let v=validators.get(tipo);if(!v){for(const name of fs.readdirSync(new URL('../schemas/',import.meta.url)).filter(n=>n.endsWith('.json'))){let s;try{s=JSON.parse(fs.readFileSync(new URL('../schemas/'+name,import.meta.url)));}catch{continue;}const i=s.properties?.identificacion?.properties;if((i?.tipoDte?.const===tipo||i?.tipoDte?.enum?.includes(tipo))&&i?.version?.const===d.identificacion.version){v=ajv.compile(s);break;}}if(!v)throw Error('No se encontró el esquema MH instalado para DTE '+tipo);validators.set(tipo,v);}if(!v(d))throw Error('Documento en contingencia: '+ajv.errorsText(v.errors));}
const hh=/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
const fecha=/^\d{4}-\d{2}-\d{2}$/;
export function normalizarHoraEvento(h){const s=String(h||'').trim();return /^\d{2}:\d{2}$/.test(s)?s+':00':s;}
function instante(f,h){h=normalizarHoraEvento(h);if(!fecha.test(f||''))throw Error('Completá una fecha válida de contingencia (AAAA-MM-DD)');if(!hh.test(h||''))throw Error('Completá una hora válida de contingencia (HH:MM o HH:MM:SS)');if(!Number.isFinite(Date.parse(f+'T'+h+'-06:00')))throw Error('Fecha de contingencia inválida');return Date.parse(f+'T'+h+'-06:00');}
export function incidenteValido(x){const tipo=Number(x.tipoContingencia);if(![1,2,3,4,5].includes(tipo))throw Error('Elegí el motivo del catálogo MH');const motivo=String(x.motivoContingencia||'').trim();if(motivo.length>500||(tipo===5&&motivo.length<5))throw Error('Describí el motivo de contingencia (5 a 500 caracteres)');const inicio=instante(x.fInicio,x.hInicio);if(inicio>Date.now())throw Error('El inicio de contingencia no puede ser futuro');return {fInicio:x.fInicio,hInicio:normalizarHoraEvento(x.hInicio),tipoContingencia:tipo,motivoContingencia:motivo||null};}
export function documentoContingente(j,incidente){
 if(j.ambiente!=='00'||!['01','03','05','06','14'].includes(j.tipo_dte)||j.firmado||Number(j.intentos)!==0||!['preparado','error_previo'].includes(j.estado))throw Error('Solo documentos preparados, sin firma ni intentos de transmisión, pueden generarse en contingencia');
 const doc=j.tipo_dte==='01'||j.tipo_dte==='03'?buildDocument(j):buildExtraDocument(j),i=doc.identificacion;
 const inicio=instante(incidente.fInicio,incidente.hInicio),emision=instante(i.fecEmi,i.horEmi);
 if(emision<inicio||emision>Date.now()+60000)throw Error('La fecha/hora del documento debe estar dentro de la contingencia. No se cambia la fecha fiscal ni se convierte un envío anterior');
 Object.assign(i,{tipoModelo:2,tipoOperacion:2,tipoContingencia:incidente.tipoContingencia,motivoContin:incidente.motivoContingencia});validarDoc(doc);return doc;
}
export function construirEventoContingencia(jobs,opciones,perfil,codigo=randomUUID(),now=new Date()){
 const inc=incidenteValido(opciones),fin=instante(opciones.fFin,opciones.hFin),inicio=instante(inc.fInicio,inc.hInicio);
 if(fin<inicio||fin>now.getTime()||now.getTime()-fin>86400000)throw Error('Revisá inicio y fin: el evento se transmite dentro de las 24 horas posteriores al fin de la falla');
 if(!jobs.length||jobs.length>1000||new Set(jobs.map(j=>j.codigo_generacion)).size!==jobs.length)throw Error('Seleccioná entre 1 y 1000 documentos distintos');
 const nit=jobs[0].documento.emisor.nit,e=jobs[0].documento.emisor,codes=codigosInvalidacion(jobs[0],perfil);
 if(codes.faltantes.length)throw Error('Completá los códigos MH en Configuración de empresa → Numeración electrónica');
 for(const j of jobs){const d=j.documento,i=d?.identificacion;if(!j.firmado||j.ambiente!=='00'||d.emisor.nit!==nit||d.emisor.codEstable!==e.codEstable||d.emisor.codPuntoVenta!==e.codPuntoVenta||i.tipoModelo!==2||i.tipoOperacion!==2||i.tipoContingencia!==inc.tipoContingencia||(i.motivoContin||null)!==inc.motivoContingencia||instante(i.fecEmi,i.horEmi)<inicio||instante(i.fecEmi,i.horEmi)>fin)throw Error('Los documentos deben corresponder al mismo emisor, establecimiento, punto, motivo e intervalo');}
 const {fecha,hora}=horaSalvador(now);
 const doc={identificacion:{version:4,ambiente:'00',codigoGeneracion:codigo.toUpperCase(),fTransmision:fecha,hTransmision:hora},emisor:{nit,nombre:e.nombre,nombreResponsable:String(opciones.nombreResponsable||'').trim(),tipoDocResponsable:String(opciones.tipoDocResponsable||''),numeroDocResponsable:String(opciones.numeroDocResponsable||'').trim(),tipoEstablecimiento:e.tipoEstablecimiento||perfil.configuracion?.perfil?.tipoEstablecimiento||'02',codEstableMH:codes.codEstableMH,codPuntoVentaMH:codes.codPuntoVentaMH,telefono:e.telefono,correo:e.correo},detalleDTE:jobs.map((j,k)=>({noItem:k+1,tipoDoc:j.tipo_dte,codigoGeneracion:j.codigo_generacion.toUpperCase()})),motivo:{...inc,fFin:opciones.fFin,hFin:normalizarHoraEvento(opciones.hFin)}};
 if(!['36','13','02','03','37'].includes(doc.emisor.tipoDocResponsable))throw Error('Seleccioná el tipo de documento del responsable');
 if(!eventoValid(doc))throw Error('Evento de contingencia: '+ajv.errorsText(eventoValid.errors));return doc;
}
export function resultadoContingencia(job,response){
 const d=response?.data?.body&&typeof response.data.body==='object'?response.data.body:response?.data;
 if(!d||typeof d!=='object'||(d.ambiente!==undefined&&d.ambiente!=='00')||(d.codigoGeneracion!==undefined&&d.codigoGeneracion!==job.codigo_generacion.toUpperCase()))return {estado:'incierto',respuesta:d||null,error:'Respuesta no vinculable al evento enviado'};
 if(response.ok&&d.estado==='RECIBIDO'&&typeof d.selloRecibido==='string'&&d.selloRecibido.trim())return {estado:'aceptado',respuesta:d};
 if(d.estado==='RECHAZADO')return {estado:'rechazado',respuesta:d};
 return {estado:'incierto',respuesta:d,error:'MH no confirmó la recepción del evento; verificá en Hacienda antes de reenviar'};
}
export async function procesarEventoContingencia({job,rpc,mh}){
 let current=await rpc('evento_tomar_069',{p_empresa:job.empresa_id,p_id:job.id,p_consulta:false});if(current.terminal)return current;const lease=current.lease;
 const update=async(estado,data={})=>current=await rpc('evento_actualizar_069',{p_empresa:job.empresa_id,p_id:job.id,p_lease:lease,p_estado:estado,...data});
 try{
  if(!current.firmado){const firmado=await mh.sign(current,current.documento);await update('firmado',{p_documento:current.documento,p_firmado:firmado});}
  const token=await mh.token(current);await update('enviando');
  const response=await mh.http('https://apitest.dtes.mh.gob.sv/fesv/contingencia',{method:'POST',headers:{'Content-Type':'application/json',Authorization:token,'User-Agent':'ATLAS-DTE/0.1'},body:JSON.stringify({nit:current.snapshot.emisor.nit,documento:current.firmado})});
  const result=resultadoContingencia(current,response);return await update(result.estado,{p_respuesta:result.respuesta||null,p_error:result.error||null});
 }catch(e){return update(current.estado==='enviando'?'incierto':'error_previo',{p_error:current.estado==='enviando'?'Resultado incierto del evento. Verificá en MH; no se reenvía automáticamente.':String(e.message).slice(0,1000)});}
}
const safe=j=>{if(!j)return null;const {firmado,lease,lease_hasta,...out}=j;return out;};
export async function atenderEventos069({req,res,path,user,token,rpc,mh,json}){
 if(path[0]!=='empresas'||path[2]!=='eventos-mh')return false;
 const empresa=path[1];if(!/^[\da-f-]{36}$/i.test(empresa||''))throw Error('Empresa inválida');
 const ctx=await rpc('eventos_contexto_069',{p_empresa:empresa},token); // membership BEFORE service calls
 const perfil=await rpc('dte_emisor_leer',{p_empresa:empresa},token),action=path[3];
 const body=async()=>{let b='',n=0;for await(const c of req){n+=c.length;if(n>200000)throw Error('Solicitud demasiado extensa');b+=c;}return JSON.parse(b||'{}');};
 if(!action&&req.method==='GET'){json(200,{...ctx,datos_empresa:{perfil:perfil.configuracion?.perfil||null,configuracion_fiscal:perfil.empresa?.configuracion_fiscal||{},nombreResponsable:perfil.empresa?.representante_legal||''}});return true;}
 if(action==='generar'&&req.method==='POST'){
  const b=await body(),inc=incidenteValido(b.incidente),j=await rpc('evento_fuente_069',{p_empresa:empresa,p_origen:b.origen,p_id:b.id});if(!j)throw Error('Documento no encontrado');
  const d=documentoContingente(j,inc),firmado=await mh.sign(j,d);
  json(200,safe(await rpc('contingencia_firmar_069',{p_empresa:empresa,p_origen:b.origen,p_id:b.id,p_expected:j,p_documento:d,p_firmado:firmado,p_incidente:inc,p_actor:user.id})));return true;
 }
 if(action==='preparar'&&req.method==='POST'){
  const b=await body();if(!/^[\da-f-]{36}$/i.test(b.idempotencia||''))throw Error('Clave de preparación inválida');let doc,snapshot,origen=null,items=[];
  if(b.clase==='contingencia'){
   items=b.items;if(!Array.isArray(items)||!items.length||items.length>1000)throw Error('Seleccioná documentos de la cola');
   const jobs=[];for(const x of items){if(!ctx.cola.some(q=>q.origen===x.origen&&q.origen_id===x.id&&!q.eventoid))throw Error('Documento no disponible en la cola');jobs.push(await rpc('evento_fuente_069',{p_empresa:empresa,p_origen:x.origen,p_id:x.id}));}
   doc=construirEventoContingencia(jobs,b.opciones,perfil);snapshot={emisor:jobs[0].snapshot.emisor};
  }else if(b.clase==='invalidacion_fse'){
   origen=b.id;const original=await rpc('evento_fuente_069',{p_empresa:empresa,p_origen:'adicional',p_id:origen});if(original?.tipo_dte!=='14')throw Error('Seleccioná un FSE de esta empresa');
   let reemplazo=null;if(b.opciones?.reemplazoId)reemplazo=await rpc('evento_fuente_069',{p_empresa:empresa,p_origen:'adicional',p_id:b.opciones.reemplazoId});
   if(reemplazo&&ctx.eventos.some(e=>e.clase==='invalidacion_fse'&&e.origen_id===reemplazo.id&&e.estado==='aceptado'))throw Error('El FSE de reemplazo está invalidado');
   const codes=codigosInvalidacion(original,perfil);if(codes.faltantes.length)throw Error('Faltan códigos MH de establecimiento o punto de venta en la configuración de empresa');
   doc=construirInvalidacion(original,{...b.opciones,...codes},{codigo:randomUUID(),...horaSalvador(),reemplazo});snapshot={emisor:original.snapshot.emisor};
  }else throw Error('Evento inválido');
  json(200,safe(await rpc('evento_guardar_069',{p_empresa:empresa,p_clase:b.clase,p_origen:origen,p_key:b.idempotencia,p_documento:doc,p_snapshot:snapshot,p_items:items,p_actor:user.id})));return true;
 }
 if(action==='documento'&&path[4]&&path[5]&&path[6]==='json'&&req.method==='GET'){
  const q=ctx.cola.find(q=>q.origen===path[4]&&q.origen_id===path[5]);if(!q)throw Error('Documento fuera de la cola de esta empresa');
  const j=await rpc('evento_fuente_069',{p_empresa:empresa,p_origen:q.origen,p_id:q.origen_id});if(!j?.firmado||!j.documento)throw Error('Documento todavía no firmado');
  res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="${j.codigo_generacion}.json"`});res.end(JSON.stringify({...j.documento,firmaElectronica:j.firmado,respuestaHacienda:j.respuesta||null},null,2));return true;
 }
 if(action==='documento'&&path[4]&&path[5]&&req.method==='POST'){
  const origen=path[4],id=path[5],q=ctx.cola.find(q=>q.origen===origen&&q.origen_id===id),event=ctx.eventos.find(e=>e.id===q?.eventoid);
  if(!q||event?.estado!=='aceptado'||!event.sello)throw Error('Primero debe procesarse el evento de contingencia con sello MH');
  const j=await rpc('evento_fuente_069',{p_empresa:empresa,p_origen:origen,p_id:id}),b=await body(),consulta=b.consultar===true;
  json(200,safe(await processJob({job:j,consulta,rpc,mh,names:origen==='venta'?{take:'dte_trabajo_tomar',update:'dte_trabajo_actualizar'}:{take:'dte_adicional_tomar',update:'dte_adicional_actualizar'}})));return true;
 }
 if(action==='fse'&&path[4]&&req.method==='GET'){
  const j=await rpc('evento_fuente_069',{p_empresa:empresa,p_origen:'adicional',p_id:path[4]});if(j?.tipo_dte!=='14')throw Error('FSE no encontrado');
  const eventos=ctx.eventos.filter(e=>e.clase==='invalidacion_fse'&&e.origen_id===j.id);json(200,{emision:safe(j),eventos,codigos:codigosInvalidacion(j,perfil),nombreResponsable:perfil.empresa?.representante_legal||''});return true;
 }
 const j=await rpc('evento_leer_069',{p_empresa:empresa,p_id:action});if(!j)throw Error('Evento no encontrado');
 if(req.method==='GET'&&path[4]==='json'){
  res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="evento-${j.codigo_generacion}.json"`});res.end(JSON.stringify({evento:j.documento,firmaElectronica:j.firmado,respuestaHacienda:j.respuesta},null,2));return true;
 }
 if(req.method==='POST'&&path[4]==='transmitir'){
  const result=j.clase==='contingencia'?await procesarEventoContingencia({job:j,rpc,mh}):await processJob({job:j,rpc,mh:clienteInvalidacion(mh),build:x=>x.documento,names:{take:'evento_tomar_069',update:'evento_actualizar_069'}});
  json(200,safe(result));return true;
 }
 if(req.method==='GET'&&!path[4]){json(200,safe(j));return true;}throw Error('Operación de evento no encontrada');
}
