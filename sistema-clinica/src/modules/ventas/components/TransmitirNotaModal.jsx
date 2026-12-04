import {corregirNotaRechazada} from '../services/corregirNotaRechazadaService';
import {useEffect,useRef,useState} from 'react';
import {solicitarDteAdicional,descargarDteAdicional} from '../services/emisionDteService';
import EmisionDteDialog,{ResultadoEmision} from '../../../shared/documentos/EmisionDteDialog';
export default function TransmitirNotaModal({empresaId,nota,onClose,onDone,onCorregida}){
 const working=useRef(false),live=useRef(true),[job,setJob]=useState(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(!!nota.emision_id),[error,setError]=useState('');
 const key=`atlas:nota:${empresaId}:${nota.id}`,request=useRef(null);
 if(!request.current){let stored;try{stored=localStorage.getItem(key);}catch{}request.current=stored||crypto.randomUUID();try{localStorage.setItem(key,request.current);}catch{}}
 useEffect(()=>{live.current=true;if(nota.emision_id)solicitarDteAdicional(empresaId,nota.emision_id).then(j=>{if(j.id!==nota.emision_id||j.tipo_dte!==nota.tipo_dte)throw Error('La emisión no coincide con la nota.');if(live.current)setJob(j);}).catch(e=>{if(live.current)setError(e.message);}).finally(()=>{if(live.current)setLoading(false);});return()=>{live.current=false;};},[]);
 async function task(fn){if(working.current||loading)return;working.current=true;setBusy(true);setError('');try{await fn();}catch(e){if(live.current)setError(e.message);}finally{working.current=false;if(live.current)setBusy(false);}}
 async function load(){const j=await solicitarDteAdicional(empresaId,job?.id||nota.emision_id);if(!j?.id||j.tipo_dte!==nota.tipo_dte)throw Error('La emisión no coincide con la nota.');if(live.current)setJob(j);return j;}
 const run=()=>task(async()=>{
  let j=job;
  if(!j){if(nota.emision_id)j=await load();else j=await solicitarDteAdicional(empresaId,'preparar','',{tipo_dte:nota.tipo_dte,borrador_id:nota.id,idempotencia:request.current});if(live.current)setJob(j);}
  if(!j?.id||j.tipo_dte!==nota.tipo_dte)throw Error('La emisión no fue confirmada.');
  if(!['aceptado','rechazado'].includes(j.estado)){
   const action=['incierto','enviando'].includes(j.estado)?'consultar':['preparado','firmado','error_previo'].includes(j.estado)?'emitir':null;
   if(!action)throw Error('Estado desconocido. Actualizá antes de continuar.');
   const next=await solicitarDteAdicional(empresaId,j.id,action,{});
   if(next.id!==j.id||next.tipo_dte!==nota.tipo_dte)throw Error('El servidor devolvió una emisión distinta.');
   if(live.current)setJob(next);
  }
  await onDone?.();
 });
 const json=()=>task(async()=>{const b=await descargarDteAdicional(empresaId,job.id,'json');if(!live.current)return;const url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=String(job.codigo_generacion||job.id).replace(/[^a-zA-Z0-9_-]/g,'_')+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 return <EmisionDteDialog titulo={`${nota.tipo_dte==='05'?'Nota de crédito':'Nota de débito'} · emisión de pruebas`} busy={busy} onClose={onClose}>
 {error&&<p role="alert" className="atlas-dte-error">{error}</p>}{loading?<p>Cargando emisión…</p>:job?<ResultadoEmision job={job} empresaId={empresaId} busy={busy} onTransmitir={run} onConsultar={run} onActualizar={()=>task(load)} onJson={json}/>:<><p>Se utilizarán el CCF relacionado y los datos guardados del borrador.</p><button type="button" className="atlas-dte-primary" disabled={busy} onClick={run}>{nota.emision_id?'Recuperar emisión':'Transmitir a Hacienda · pruebas'}</button></>}
 {job?.estado==='rechazado'&&onCorregida&&<div className="atlas-dte-actions"><button type="button" className="atlas-dte-primary" disabled={busy||loading} onClick={()=>task(async()=>{const nueva=await corregirNotaRechazada(empresaId,nota.id);try{localStorage.removeItem(`atlas:nota:${empresaId}:${nueva.id}`);}catch{}await onCorregida(nueva);})}>Crear borrador corregido</button><p>Conserva el rechazo original y crea una nueva nota para revisar y transmitir con otro correlativo y código de generación.</p></div>}
 </EmisionDteDialog>;
}
