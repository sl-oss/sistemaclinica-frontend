import DocumentoVistaModal from '../../../shared/documentos/DocumentoVistaModal';
import {useEffect,useRef,useState} from 'react';
import EmisionDteDialog from '../../../shared/documentos/EmisionDteDialog';
import {descargarDte} from '../services/emisionDteService';
import {solicitarInvalidacionMh} from '../services/invalidacionMhService';
import './emisionDte.css';
const docs=[['13','DUI'],['36','NIT'],['02','Pasaporte'],['03','Carné de residente'],['37','Otro']];
const initial={tipoAnulacion:2,motivoAnulacion:'',nombreResponsable:'',tipDocResponsable:'13',numDocResponsable:'',nombreSolicita:'',tipDocSolicita:'13',numDocSolicita:'',reemplazoId:'',codEstableMH:'',codPuntoVentaMH:''};
export default function InvalidarDteMhModal({empresaId,facturaId,onClose,onUpdated}){
 const [pdfOpen,setPdfOpen]=useState(false),[refreshMessage,setRefreshMessage]=useState('');
 const [ctx,setCtx]=useState(null),[form,setForm]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const alive=useRef(true),working=useRef(false),notify=useRef(onUpdated);notify.current=onUpdated;
 useEffect(()=>{alive.current=true;setCtx(null);setError('');
  solicitarInvalidacionMh(empresaId,facturaId,'invalidacion').then(c=>{if(!alive.current)return;setCtx(c);const r=c.emision?.documento?.receptor||{};setForm({...initial,nombreSolicita:r.nombre||'',tipDocSolicita:r.tipoDocumento||(r.nit?'36':'13'),numDocSolicita:r.numDocumento||r.nit||''});}).catch(e=>{if(alive.current)setError(e.message);});
  return()=>{alive.current=false;};
 },[empresaId,facturaId]);
 const event=ctx?.invalidacion?.id?ctx.invalidacion:null,emision=ctx?.emision;
 const frozen=!!event&&event.estado!=='rechazado';
 const update=(key,value)=>setForm(f=>({...f,[key]:value,...(key==='tipoAnulacion'?{reemplazoId:''}:{})}));
 async function task(fn){if(working.current)return;working.current=true;setBusy(true);setError('');try{await fn();}catch(e){if(alive.current)setError(e.message);}finally{working.current=false;if(alive.current)setBusy(false);}}
 const reload=()=>task(async()=>{setRefreshMessage('');const c=await solicitarInvalidacionMh(empresaId,facturaId,'invalidacion');if(alive.current){setCtx(c);setRefreshMessage(c.codigos_emisor?.bloqueado||c.codigos_emisor?.faltantes?.length?(c.codigos_emisor?.motivos?.join(' ')||'Está respondiendo una versión anterior del backend. Reiniciá el servicio actualizado y reintentá la lectura.'):'Datos de empresa actualizados. Códigos MH cargados.');notify.current?.(c.invalidacion);}});
 const enviar=()=>task(async()=>{const j=await solicitarInvalidacionMh(empresaId,facturaId,'invalidacion-enviar',form);if(alive.current){setCtx(c=>({...c,invalidacion:j}));notify.current?.(j);}});
 const download=()=>task(async()=>{const b=await descargarDte(empresaId,facturaId,'invalidacion-json');if(!alive.current)return;const url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=`invalidacion-${event.codigo_generacion}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);});
 if(pdfOpen&&event?.estado==='aceptado'&&event.sello)return <DocumentoVistaModal empresaId={empresaId} documento={emision.documento} sello={emision.sello} invalidacion={event} onClose={()=>setPdfOpen(false)}/>;
 return <EmisionDteDialog titulo="Invalidar ante Hacienda" busy={busy} onClose={onClose} footer="Evento de invalidación · versión 3 · ambiente de pruebas 00">
  {error&&<p role="alert" className="atlas-dte-error">{error}</p>}
  {!ctx?<><p>{error?'No se pudo cargar la invalidación.':'Cargando documento…'}</p><button type="button" disabled={busy} onClick={reload}>Reintentar carga</button></>:<>
  <p className="atlas-dte-code"><b>{emision?.numero_control}</b><br/>{emision?.documento?.receptor?.nombre}</p>
  {event&&<section aria-live="polite"><h3>{({aceptado:'INVALIDACIÓN PROCESADA POR MH',rechazado:'INVALIDACIÓN RECHAZADA',incierto:'RESULTADO PENDIENTE DE CONFIRMAR',enviando:'ENVÍO PENDIENTE DE CONFIRMAR',preparado:'Evento preparado',firmado:'Evento firmado',error_previo:'No enviado · revisar configuración'})[event.estado]||event.estado}</h3>
   {event.sello&&<p className="atlas-dte-code">Sello del evento: {event.sello}</p>}{event.error&&<p className="atlas-dte-error">{event.error}</p>}
   {event.respuesta&&<><p>{event.respuesta.descripcionMsg}</p>{Array.isArray(event.respuesta.observaciones)&&<ul>{event.respuesta.observaciones.map((o,i)=><li key={i}>{typeof o==='string'?o:JSON.stringify(o)}</li>)}</ul>}<details><summary>Respuesta completa de Hacienda</summary><pre>{JSON.stringify(event.respuesta,null,2)}</pre></details></>}
   {['incierto','enviando'].includes(event.estado)&&<p className="atlas-dte-warning">No se reenviará el evento. Verificá su resultado en Hacienda con soporte antes de continuar.</p>}
   <div className="atlas-dte-actions">{event.estado==='aceptado'&&event.sello&&<button type="button" disabled={busy} onClick={()=>setPdfOpen(true)}>Ver y descargar PDF invalidado</button>}<button type="button" disabled={busy} onClick={reload}>Actualizar estado</button><button type="button" disabled={busy} onClick={download}>Descargar evento y respuesta JSON</button></div>
  </section>}
  {(!frozen||['preparado','firmado','error_previo'].includes(event?.estado))&&<>
   {!frozen&&<form id="invalidar-dte-mh" onSubmit={e=>{e.preventDefault();enviar();}}>
    <div className="atlas-dte-grid"><label>Tipo de invalidación<select value={form.tipoAnulacion} disabled={busy} onChange={e=>update('tipoAnulacion',Number(e.target.value))}><option value={2}>2 · Rescindir la operación</option><option value={1}>1 · Error en la información del DTE</option><option value={3}>3 · Otro motivo</option></select></label>
    {form.tipoAnulacion!==2&&<label>Documento que lo reemplaza<select required value={form.reemplazoId} disabled={busy} onChange={e=>update('reemplazoId',e.target.value)}><option value="">Seleccionar DTE procesado</option>{(ctx.reemplazos||[]).map(r=><option key={r.id} value={r.id}>{r.numero} · {r.cliente}</option>)}</select></label>}
    <label>Motivo<textarea required minLength={3} maxLength={200} value={form.motivoAnulacion} disabled={busy} onChange={e=>update('motivoAnulacion',e.target.value)}/></label></div>
    {['Responsable','Solicita'].map((who)=><fieldset key={who} disabled={busy}><legend>{who==='Responsable'?'Persona responsable de la invalidación':'Persona que solicita la invalidación'}</legend><div className="atlas-dte-grid">
     <label>Nombre completo<input required minLength={3} maxLength={100} value={form['nombre'+who]} onChange={e=>update('nombre'+who,e.target.value)}/></label>
     <label>Tipo de documento<select value={form['tipDoc'+who]} onChange={e=>update('tipDoc'+who,e.target.value)}>{docs.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
     <label>Número de documento<input required maxLength={20} value={form['numDoc'+who]} onChange={e=>update('numDoc'+who,e.target.value)}/></label>
    </div></fieldset>)}
    {ctx.codigos_emisor?.bloqueado||ctx.codigos_emisor?.faltantes?.length>0?<p className="atlas-dte-warning">{ctx.codigos_emisor?.motivos?.join(' ')||'Está respondiendo una versión anterior del backend. Reiniciá el servicio actualizado y reintentá la lectura.'}</p>:<p className="atlas-dte-code">Establecimiento MH: {ctx.codigos_emisor?.codEstableMH||emision?.documento?.emisor?.codEstableMH} · Punto de venta MH: {ctx.codigos_emisor?.codPuntoVentaMH||emision?.documento?.emisor?.codPuntoVentaMH}</p>}
    <button type="button" disabled={busy} onClick={reload}>{busy?'Actualizando…':'Actualizar datos de empresa'}</button>{refreshMessage&&<p role="status">{refreshMessage}</p>}
   </form>}
   <p className="atlas-dte-warning">Se enviará un evento firmado a Hacienda. La factura solo se mostrará invalidada por MH cuando el evento sea procesado con sello.</p>
   <button type={frozen?'button':'submit'} form={frozen?undefined:'invalidar-dte-mh'} onClick={frozen?enviar:undefined} className="atlas-dte-primary" disabled={busy||emision?.estado!=='aceptado'||(!frozen&&(ctx.codigos_emisor?.bloqueado||ctx.codigos_emisor?.faltantes?.length>0))}>{busy?'Procesando…':frozen?'Reintentar evento preparado':'Firmar y transmitir invalidación'}</button>
  </>}
  </>}
 </EmisionDteDialog>;
}
