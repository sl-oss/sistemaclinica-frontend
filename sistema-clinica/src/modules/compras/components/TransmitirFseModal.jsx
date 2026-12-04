import EmisionDteDialog,{ResultadoEmision} from '../../../shared/documentos/EmisionDteDialog';
import {useEffect,useRef,useState} from 'react';
import {solicitarDteAdicional,descargarDteAdicional} from '../../ventas/services/emisionDteService';
import {accionFse,transmitirFse} from '../utils/transmitirFse';
const money=n=>Number(n||0).toLocaleString('es-SV',{style:'currency',currency:'USD'});
function leer(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function guardar(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{/* La reserva también se vincula a la compra. */}}
export default function TransmitirFseModal({empresaId,compraId,opciones,initialJobId,onPrepared,onUpdated,onClose}){
 const lock=useRef(false),live=useRef(true);
 const key=`atlas:fse:reserva:${empresaId}:${compraId}`;
 const reserva=useRef(null);if(!reserva.current){const old=leer(key);reserva.current={idempotencia:old?.idempotencia||crypto.randomUUID(),jobId:initialJobId||old?.jobId||null};guardar(key,reserva.current);}
 const [job,setJob]=useState(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(!!reserva.current.jobId),[error,setError]=useState('');
 const solicitar=(id='',action='contexto',body)=>solicitarDteAdicional(empresaId,id,action,body);
 useEffect(()=>{live.current=true;let active=true;
  if(reserva.current.jobId)solicitar(reserva.current.jobId).then(j=>{if(!active)return;if(j.archivada){reserva.current={idempotencia:crypto.randomUUID(),jobId:null};guardar(key,reserva.current);setJob(null);return;}accionFse(j);if(j?.id!==reserva.current.jobId)throw Error('No se pudo recuperar el FSE reservado.');setJob(j);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;live.current=false;};
 },[]); // Una instancia por empresa/compra; no se transmite al abrir.
 function record(j){reserva.current.jobId=j.id;guardar(key,reserva.current);if(live.current)setJob(j);}
 async function run(){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{
  let current=job;
  if(!current&&reserva.current.jobId){current=await solicitar(reserva.current.jobId);accionFse(current);record(current);}
  await transmitirFse({job:current,opciones,idempotencia:reserva.current.idempotencia,solicitar,onPrepared,onResult:onUpdated,record});
 }catch(e){if(live.current)setError(e.message);}finally{lock.current=false;if(live.current)setBusy(false);}}
 async function descargarJson(){
  if(lock.current||!job?.id)return;
  lock.current=true;setBusy(true);setError('');
  let url;
  try{
   const blob=await descargarDteAdicional(empresaId,job.id,'json');
   if(!live.current)return;
   url=URL.createObjectURL(blob);
   const link=document.createElement('a');
   const codigo=job.documento?.identificacion?.codigoGeneracion||job.codigo_generacion||job.numero_control||job.id;
   link.href=url;link.download=String(codigo).replace(/[^a-zA-Z0-9_-]/g,'_')+'.json';
   document.body.appendChild(link);link.click();link.remove();
  }catch(e){if(live.current)setError(e.message||'No se pudo descargar el JSON del FSE.');}
  finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),1000);lock.current=false;if(live.current)setBusy(false);}
 }
 const options=job?.opciones||opciones;
 const renta=Number(options?.reteRenta||0),bruto=(options?.items||[]).reduce((s,l)=>s+Number(l.cantidad)*Number(l.precioUni)-Number(l.montoDescu||0),0);
 async function actualizar(){if(lock.current||!reserva.current.jobId)return;lock.current=true;setBusy(true);setError('');try{const j=await solicitar(reserva.current.jobId);accionFse(j);if(j.id!==reserva.current.jobId)throw Error('La emisión recuperada no coincide.');record(j);await onUpdated?.(j);}catch(e){if(live.current)setError(e.message);}finally{lock.current=false;if(live.current)setBusy(false);}}
 return <EmisionDteDialog titulo="Factura de sujeto excluido · emisión de pruebas" busy={busy} onClose={onClose}>
 {error&&<p role="alert" className="atlas-dte-error">{error}</p>}
 {loading?<p>Cargando emisión…</p>:<><p><b>{options?.receptor?.nombre||'Sujeto excluido'}</b></p><p>Retención: {money(renta)} · Total: <b>{money(job?.importe_total??bruto-renta)}</b></p>{job?<ResultadoEmision job={job} empresaId={empresaId} busy={busy} onTransmitir={run} onConsultar={run} onActualizar={actualizar} onJson={descargarJson}/>:<><p>Se usarán los datos guardados de la compra y las credenciales de esta empresa.</p><button type="button" className="atlas-dte-primary" disabled={busy} onClick={run}>{reserva.current.jobId?'Recuperar emisión':'Transmitir a Hacienda · pruebas'}</button></>}</>}
 </EmisionDteDialog>;
}
