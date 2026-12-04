import {useEffect,useRef,useState} from 'react';
import {solicitarDte} from '../services/emisionDteService';

const labels={
 pendiente:'Pendiente de envío',
 enviando:'Envío iniciado; confirmación pendiente',
 enviado:'Correo enviado',
 error:'No se pudo enviar',
 incierto:'Resultado incierto: revisar historial de correo',
 revision:'Revisar estado del correo'
};

function MailIcon(){
 return (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
   <path d="M3 5.75A1.75 1.75 0 0 1 4.75 4h10.5A1.75 1.75 0 0 1 17 5.75v8.5A1.75 1.75 0 0 1 15.25 16H4.75A1.75 1.75 0 0 1 3 14.25v-8.5Z" stroke="currentColor" strokeWidth="1.5"/>
   <path d="m4 6 6 4 6-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
 );
}

export default function CorreoDteEstado({empresaId,facturaId,initial,compact=false}){
 const [estado,setEstado]=useState(initial||null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[open,setOpen]=useState(false);
 const lock=useRef(false),scope=useRef(''),boxRef=useRef(null);const key=`${empresaId}:${facturaId}`;scope.current=key;
 useEffect(()=>{let active=true;setEstado(initial||null);setError('');solicitarDte(empresaId,facturaId,'correo').then(r=>{if(active)setEstado(r);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[empresaId,facturaId,initial]);
 useEffect(()=>{if(!compact||!open)return;const close=e=>{if(!boxRef.current?.contains(e.target))setOpen(false);};const esc=e=>{if(e.key==='Escape')setOpen(false);};document.addEventListener('mousedown',close);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('mousedown',close);document.removeEventListener('keydown',esc);};},[compact,open]);
 async function run(send,reenviarIntento){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{const r=await solicitarDte(empresaId,facturaId,'correo',send?(reenviarIntento===undefined?{}:{reenviarIntento}):undefined);if(scope.current===key)setEstado(r);}catch(e){if(scope.current===key){setError(e.message);setEstado(null);}}finally{lock.current=false;if(scope.current===key)setBusy(false);}}
 const canSend=['pendiente','error','enviado'].includes(estado?.estado);
 function enviar(){if(estado?.estado==='enviado'){if(!window.confirm('Este DTE ya fue enviado. ¿Enviar otra vez al receptor con el PDF ATLAS? No se retransmitirá a Hacienda.'))return;return run(true,estado.intentos);}return run(true);} 
 
 if(compact){
  const tone=estado?.estado==='error'
   ? 'border-rose-200 bg-rose-50 text-rose-700'
   : estado?.estado==='enviado'
    ? 'border-emerald-200 bg-emerald-700 text-white'
    : 'border-slate-200 bg-white text-slate-700';
  const caption=busy
   ? 'Procesando…'
   : estado?.estado==='error'
    ? 'Correo con error'
    : estado?.estado==='enviado'
     ? 'Correo enviado'
     : 'Correo';
  return <div ref={boxRef} className="relative">
   <button type="button" onClick={()=>setOpen(v=>!v)} className={`inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-bold shadow-sm transition hover:opacity-95 ${tone}`}>
    <MailIcon/>
    <span>{caption}</span>
   </button>
   {open&&<div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
    <div className="mb-3 border-b border-slate-100 pb-3">
     <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Correo del DTE</p>
     <p className="mt-1 text-sm font-semibold text-slate-800">{estado?labels[estado.estado]||estado.estado:'Estado del correo sin confirmar'}</p>
     {estado?.destinatario&&<p className="mt-1 break-all text-xs text-slate-500">{estado.destinatario}</p>}
     {(error||estado?.error)&&<p role="alert" className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-800">{error||estado.error}</p>}
    </div>
    <div className="flex flex-col gap-2">
     <button type="button" disabled={busy||!canSend} onClick={()=>enviar()} className="rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{busy?'Procesando…':estado?.estado==='error'?'Reintentar envío':estado?.estado==='enviado'?'Reenviar factura':'Enviar factura por correo'}</button>
     <button type="button" disabled={busy} onClick={()=>run(false)} className="rounded-xl border border-emerald-700 px-3 py-2 text-xs font-bold text-emerald-800 disabled:opacity-40">Actualizar correo</button>
    </div>
    {['incierto','enviando','revision'].includes(estado?.estado)&&<p className="mt-3 text-xs text-amber-800">Revisá el historial de Gmail antes de solicitar a soporte liberar el intento. No se retransmite el DTE.</p>}
   </div>}
  </div>;
 }
 
 return <div className={compact?'flex flex-wrap items-center gap-2':'my-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-sm'}>
 <div className="min-w-0"><p role="status" className="text-xs font-bold text-emerald-800">{estado?labels[estado.estado]||estado.estado:'Estado del correo sin confirmar'}</p>{estado?.destinatario&&<p className="break-all text-xs text-slate-600">{estado.destinatario}</p>}{(error||estado?.error)&&<p role="alert" className="max-w-md text-xs text-amber-800">{error||estado.error}</p>}</div>
 <div className="flex flex-wrap gap-2 mt-1"><button type="button" disabled={busy||!canSend} onClick={enviar} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{busy?'Procesando…':estado?.estado==='error'?'Reintentar envío':estado?.estado==='enviado'?'Reenviar factura':'Enviar factura por correo'}</button><button type="button" disabled={busy} onClick={()=>run(false)} className="rounded-lg border border-emerald-700 px-3 py-2 text-xs font-bold text-emerald-800 disabled:opacity-40">Actualizar correo</button></div>
 {['incierto','enviando','revision'].includes(estado?.estado)&&<p className="text-xs text-amber-800">Revisá el historial de Gmail antes de solicitar a soporte liberar el intento. No se retransmite el DTE.</p>}
 </div>;
}
