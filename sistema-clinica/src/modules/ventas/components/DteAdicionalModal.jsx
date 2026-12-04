import {useEffect,useRef,useState} from 'react';
import {solicitarDte,solicitarDteAdicional,descargarDteAdicional} from '../services/emisionDteService';
import './emisionDte.css';

const nombres={'05':'Nota de crédito','06':'Nota de débito','14':'Factura de sujeto excluido'};
const linea=()=>({descripcion:'',cantidad:'1',precioUni:'0',montoDescu:'0',tipoItem:2,uniMedida:99,tributacion:'gravada'});
const blank=()=>({condicionOperacion:1,pagoCodigo:'01',reteRenta:0,observaciones:'',receptor:{tipoDocumento:'13',numDocumento:'',nombre:'',codActividad:null,descActividad:null,telefono:null,correo:null,direccion:{departamento:'',municipio:'',distrito:'',complemento:''}},items:[linea()]});
const money=n=>new Intl.NumberFormat('es-SV',{style:'currency',currency:'USD'}).format(Number(n||0));
const labels={'preparado':'Preparado','firmado':'Firmado','enviando':'Enviando','aceptado':'PROCESADO · MH','rechazado':'RECHAZADO · MH','incierto':'Pendiente de confirmar con MH','error_previo':'Error previo al envío'};
const btn='rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold hover:bg-slate-50 disabled:opacity-40';
const inp='w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-cyan-500';

export default function DteAdicionalModal({empresaId,tipoInicial='14',origenFacturaId=null,onClose,embedded=false,initialOptions=null,initialJobId=null,onPrepared,onUpdated}){
 const dialog=useRef(null),llave=useRef(crypto.randomUUID()),sending=useRef(false);
 const [tipo,setTipo]=useState(tipoInicial),[opciones,setOpciones]=useState(()=>initialOptions||blank()),[job,setJob]=useState(null),[vista,setVista]=useState(null),[historial,setHistorial]=useState([]),[cargando,setCargando]=useState(Boolean(origenFacturaId)),[error,setError]=useState(''),[ocupado,setOcupado]=useState(false),[confirmado,setConfirmado]=useState(false),[receptorOriginal,setReceptorOriginal]=useState('');
 useEffect(()=>{const d=dialog.current;if(!embedded)d?.showModal();return()=>{if(!embedded)d?.close();};},[]);
 useEffect(()=>{let live=true;
  solicitarDteAdicional(empresaId).then(list=>{if(live)setHistorial(Array.isArray(list)?list:[]);}).catch(e=>{if(live)setError(e.message);});
  if(initialJobId){setCargando(true);solicitarDteAdicional(empresaId,initialJobId).then(r=>{if(live){setJob(r);setOpciones(r.opciones||initialOptions||blank());setVista(r.documento||null);}}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setCargando(false);});}
  else if(origenFacturaId){setCargando(true);solicitarDte(empresaId,origenFacturaId).then(ctx=>{
   if(!live)return;const old=ctx.emision?.documento;
   if(ctx.factura?.tipo_dte!=='03'||ctx.emision?.estado!=='aceptado'||!ctx.emision?.sello||old?.identificacion?.tipoDte!=='03')throw Error('Primero tenés que emitir y recibir el CCF original en Hacienda');
   setReceptorOriginal(old.receptor?.nombre||'');
   const items=old.cuerpoDocumento.map(x=>({descripcion:x.descripcion,cantidad:String(x.cantidad),precioUni:String(x.precioUni),montoDescu:String(x.montoDescu),tipoItem:x.tipoItem,uniMedida:x.uniMedida,tributacion:Number(x.ventaGravada)>0?'gravada':Number(x.ventaExenta)>0?'exenta':'no_sujeta'}));
   setOpciones({...blank(),items,observaciones:`Ajuste del CCF ${old.identificacion.numeroControl}`});
  }).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setCargando(false);});
  }return()=>{live=false;};
 },[empresaId,origenFacturaId]);
 const change=(k,v)=>{setOpciones(o=>({...o,[k]:v}));};
 const contact=(k,v)=>setOpciones(o=>({...o,receptor:{...o.receptor,[k]:v}}));
 const address=(k,v)=>setOpciones(o=>({...o,receptor:{...o.receptor,direccion:{...o.receptor.direccion,[k]:v}}}));
 const item=(idx,k,v)=>setOpciones(o=>({...o,items:o.items.map((it,i)=>i===idx?{...it,[k]:v}:it)}));
 const task=async fn=>{if(sending.current)return;sending.current=true;setOcupado(true);setError('');try{await fn();}catch(e){setError(e.message);}finally{setOcupado(false);sending.current=false;}};
 const reload=async()=>{const list=await solicitarDteAdicional(empresaId);setHistorial(Array.isArray(list)?list:[]);};
 const send=()=>task(async()=>{
  if(!confirmado)throw Error('Confirmá que revisaste los datos del documento');
  const prepared=await solicitarDteAdicional(empresaId,'preparar','', {tipo_dte:tipo,origen_factura_id:origenFacturaId,idempotencia:llave.current,opciones});
  if(!prepared.id)throw Error('El servidor no devolvió el DTE preparado');
  setJob(prepared);setVista(prepared.vista_previa||null);await onPrepared?.(prepared);
  const result=await solicitarDteAdicional(empresaId,prepared.id,'emitir',{});
  setJob(result);await onUpdated?.(result);await reload();
 });
 const operate=action=>task(async()=>{const r=await solicitarDteAdicional(empresaId,job.id,action,{});setJob(r);await onUpdated?.(r);await reload();});
 const consultar=entry=>task(async()=>{const r=await solicitarDteAdicional(empresaId,entry.id);setJob(r);setVista(r.documento||null);});
 const archivo=tipoArchivo=>task(async()=>{const blob=await descargarDteAdicional(empresaId,job.id,tipoArchivo);const href=URL.createObjectURL(blob);const a=document.createElement('a');a.href=href;a.download=`${job.codigo_generacion}.${tipoArchivo}`;a.click();setTimeout(()=>URL.revokeObjectURL(href),2000);});
 const limpiar=()=>{setJob(null);setVista(null);setConfirmado(false);llave.current=crypto.randomUUID();setError('');if(tipo==='14')setOpciones(blank());};
 const totalEstimado=opciones.items.reduce((sum,x)=>{const n=Math.max(0,Number(x.cantidad)*Number(x.precioUni)-Number(x.montoDescu||0));return sum+n+(tipo==='14'||x.tributacion!=='gravada'?0:n*.13);},0)-(tipo==='14'?Number(opciones.reteRenta||0):0);
 const lista=historial.filter(x=>tipo==='14'?x.tipo_dte==='14':x.origen_factura_id===origenFacturaId);
 const Container=embedded?'section':'dialog';
 return <Container ref={dialog} className={embedded?"atlas-dte-page rounded-2xl border border-slate-200 bg-white p-5":"atlas-dte-dialog"} onCancel={e=>{e.preventDefault();if(!ocupado)onClose();}}>
  <header><div><small>ATLAS · HACIENDA · AMBIENTE 00</small><h2>{nombres[tipo]} (DTE-{tipo})</h2></div><button disabled={ocupado} onClick={onClose}>{embedded?'Volver a la factura':'Cerrar'}</button></header>
  <div className="atlas-dte-body space-y-4">
   <p className="atlas-dte-warning">PRUEBAS · El estado PROCESADO solo aparece si el Ministerio de Hacienda confirma un sello válido. No modifica las facturas, cobros ni libros comerciales.</p>
   {error&&<p role="alert" className="atlas-dte-error">{error}</p>}
   {cargando?<p>Validando documento original...</p>:<>
    {!job?<>
     {origenFacturaId?<div className="flex flex-wrap gap-2"><label className="text-xs font-bold">Documento fiscal<select className={inp} disabled={ocupado} value={tipo} onChange={e=>{setTipo(e.target.value);setConfirmado(false);}}><option value="05">Nota de crédito (05)</option><option value="06">Nota de débito (06)</option></select></label><p className="self-end text-xs text-slate-500">CCF de {receptorOriginal||'cliente registrado'}</p></div>:<p className="font-bold">Compra a sujeto excluido · DTE-14</p>}
     {tipo==='14'&&<div className="space-y-3"><h3 className="font-bold text-sm">Datos del sujeto excluido</h3><div className="atlas-dte-grid">
      <label>Tipo de documento<select disabled={ocupado} className={inp} value={opciones.receptor.tipoDocumento} onChange={e=>contact('tipoDocumento',e.target.value)}><option value="13">DUI</option><option value="36">NIT</option><option value="02">Pasaporte</option><option value="03">Carné residente</option><option value="37">Otro</option></select></label>
      {[['numDocumento','N.º de identificación'],['nombre','Nombre completo'],['codActividad','Código de actividad MH (opcional)'],['descActividad','Actividad económica (opcional)'],['telefono','Teléfono (opcional)'],['correo','Correo (opcional)']].map(([k,label])=><label key={k}>{label}<input className={inp} disabled={ocupado} value={opciones.receptor[k]||''} onChange={e=>contact(k,e.target.value)}/></label>)}
      {[['departamento','Departamento MH (2 dígitos)'],['municipio','Municipio MH (2 dígitos)'],['distrito','Distrito MH (2 dígitos)'],['complemento','Dirección completa']].map(([k,label])=><label key={k}>{label}<input className={inp} disabled={ocupado} value={opciones.receptor.direccion[k]||''} onChange={e=>address(k,e.target.value)}/></label>)}
     </div></div>}
     <h3 className="font-bold text-sm">Detalle del ajuste / compra</h3>
     {opciones.items.map((it,i)=><div key={i} className="rounded-xl border border-slate-200 p-3 space-y-2">
      <div className="flex items-center justify-between"><b className="text-xs">Línea {i+1}</b><button disabled={ocupado||!!initialOptions||opciones.items.length===1} className={btn} onClick={()=>change('items',opciones.items.filter((_,j)=>j!==i))}>Quitar</button></div>
      <label className="text-xs block">Descripción<input className={inp} disabled={ocupado||!!initialOptions} value={it.descripcion} onChange={e=>item(i,'descripcion',e.target.value)}/></label>
      <div className="atlas-dte-grid">
       {[['cantidad','Cantidad'],['precioUni','Precio unitario sin IVA'],['montoDescu','Descuento']].map(([k,label])=><label key={k}>{label}<input type="number" min="0" step="0.01" className={inp} disabled={ocupado||!!initialOptions} value={it[k]} onChange={e=>item(i,k,e.target.value)}/></label>)}
       <label>Tipo de ítem<select className={inp} value={it.tipoItem} disabled={ocupado||!!initialOptions} onChange={e=>item(i,'tipoItem',Number(e.target.value))}><option value="1">Bien</option><option value="2">Servicio</option><option value="3">Bien y servicio</option></select></label>
       <label>Unidad MH<input type="number" className={inp} min="1" max="99" disabled={ocupado||!!initialOptions} value={it.uniMedida} onChange={e=>item(i,'uniMedida',Number(e.target.value))}/></label>
       {tipo!=='14'&&<label>Tributación<select className={inp} disabled={ocupado||!!initialOptions} value={it.tributacion} onChange={e=>item(i,'tributacion',e.target.value)}><option value="gravada">Gravada 13%</option><option value="exenta">Exenta</option><option value="no_sujeta">No sujeta</option></select></label>}
      </div></div>)}
     <button className={btn} disabled={ocupado||!!initialOptions||opciones.items.length>=100} onClick={()=>change('items',[...opciones.items,linea()])}>+ Agregar línea</button>
     <div className="atlas-dte-grid">
      {tipo==='14'&&!initialOptions&&<label>Retención de renta ($)<input type="number" min="0" step="0.01" className={inp} disabled={ocupado} value={opciones.reteRenta} onChange={e=>change('reteRenta',e.target.value)}/><small>Ingresá el importe legal aplicable; no se aplica un porcentaje automáticamente.</small></label>}
      <label>Condición de operación<select className={inp} disabled={ocupado} value={opciones.condicionOperacion} onChange={e=>change('condicionOperacion',Number(e.target.value))}><option value="1">Contado</option><option value="2">Crédito</option><option value="3">Otra / mixta</option></select></label>
      {tipo==='14'&&!initialOptions&&<label>Forma de pago MH<select className={inp} disabled={ocupado} value={opciones.pagoCodigo} onChange={e=>change('pagoCodigo',e.target.value)}><option value="01">Efectivo</option><option value="02">Tarjeta de débito</option><option value="03">Tarjeta de crédito</option><option value="04">Cheque</option><option value="05">Transferencia</option><option value="99">Otros</option></select></label>}
      {tipo==='14'&&!initialOptions&&opciones.pagoCodigo!=='01'&&<label>Referencia de pago<input className={inp} disabled={ocupado} value={opciones.pagoReferencia||''} onChange={e=>change('pagoReferencia',e.target.value)}/></label>}
     </div>
     <label className="text-xs block">{tipo==='14'?'Observaciones':'Motivo del ajuste al CCF'}<textarea className={inp} rows={2} disabled={ocupado} value={opciones.observaciones} onChange={e=>change('observaciones',e.target.value)}/></label>
     {tipo==='14'&&initialOptions&&<p className="text-sm">Retención de renta tomada de los impuestos de compra: <b>{money(opciones.reteRenta)}</b></p>}
     <div className="rounded-xl bg-slate-50 p-3 flex items-center justify-between"><b>Total estimado</b><strong>{money(totalEstimado)}</strong></div>
     <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmado} disabled={ocupado} onChange={e=>setConfirmado(e.target.checked)}/>He revisado los datos fiscales, los importes y el documento relacionado. Autorizo transmisión al ambiente de pruebas MH.</label>
     <button className="atlas-dte-primary" disabled={ocupado||!confirmado} onClick={send}>{ocupado?'Enviando…':'Validar, firmar y transmitir a Hacienda · PRUEBAS'}</button>
    </>:<div className="space-y-3">
     <div><b>Estado: {job.estado==='aceptado'&&job.sello?'PROCESADO · MH':labels[job.estado]||job.estado}</b><p className="atlas-dte-code">{job.numero_control}<br/>{job.codigo_generacion}</p>{job.sello&&<p className="text-emerald-700 font-bold">Sello de recepción MH: {job.sello}</p>}{job.error&&<p className="atlas-dte-error">{job.error}</p>}</div>
     {['preparado','firmado','error_previo'].includes(job.estado)&&<button disabled={ocupado} className="atlas-dte-primary" onClick={()=>operate('emitir')}>Transmitir DTE preparado</button>}
     {['enviando','incierto'].includes(job.estado)&&<button disabled={ocupado} className={btn} onClick={()=>operate('consultar')}>Consultar recepción en Hacienda</button>}
     <button className={btn} disabled={ocupado} onClick={()=>task(async()=>setJob(await solicitarDteAdicional(empresaId,job.id)))}>Actualizar estado</button>
     {job.estado==='aceptado'&&job.sello&&<><button className={btn} disabled={ocupado} onClick={()=>archivo('json')}>Descargar JSON firmado</button><button className={btn} disabled={ocupado} onClick={()=>archivo('pdf')}>Descargar PDF</button></>}
     {vista&&<details><summary>Vista previa del JSON</summary><pre className="max-h-80 overflow-auto text-xs">{JSON.stringify(vista,null,2)}</pre></details>}
     {!initialOptions&&!initialJobId&&<button className={btn} disabled={ocupado||['incierto','enviando'].includes(job.estado)} onClick={limpiar}>Preparar otro DTE</button>}
    </div>}
    {!initialOptions&&!initialJobId&&lista.length>0&&<section className="space-y-2 border-t pt-4"><h3 className="font-bold text-sm">Documentos anteriores (pruebas)</h3>{lista.map(x=><button key={x.id} className="w-full text-left rounded-lg border px-3 py-2 text-xs" disabled={ocupado} onClick={()=>consultar(x)}><b>{nombres[x.tipo_dte]}</b> · {x.numero_control} · {x.estado==='aceptado'&&x.sello?'PROCESADO':labels[x.estado]||x.estado} · {money(x.importe_total)}</button>)}</section>}
   </>}
  </div>
 </Container>;
}
