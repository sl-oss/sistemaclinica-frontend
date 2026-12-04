import {useEffect,useRef,useState} from 'react';
import {supabase} from '../../../supabaseClient';
const money=v=>Number(v||0).toLocaleString('es-SV',{style:'currency',currency:'USD'});
const names={preparado:'Preparado',firmado:'Firmado',error_previo:'Error previo al envío',enviando:'Pendiente de confirmar',incierto:'Pendiente de confirmar',aceptado:'PROCESADO por MH',rechazado:'RECHAZADO por MH'};
async function api(empresa,path='',body,download=false){
 const url=import.meta.env.VITE_DTE_API_URL;if(!url)throw Error('Configurá el servicio DTE.');
 const {data,error}=await supabase.auth.getSession();if(error||!data.session?.access_token)throw Error('Iniciá sesión nuevamente.');
 const r=await fetch(url.replace(/\/$/,'')+'/empresas/'+encodeURIComponent(empresa)+'/retenciones'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+data.session.access_token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 if(!r.ok){const e=await r.json();throw Error(e.error||'No se pudo completar la operación.');}return download?r.blob():r.json();
}
export default function ComprobantesRetencionPage({empresaActiva}){
 const empresa=typeof empresaActiva==='object'?empresaActiva?.id:empresaActiva;
 const [rows,setRows]=useState([]),[history,setHistory]=useState([]),[search,setSearch]=useState(''),[compra,setCompra]=useState(null),[job,setJob]=useState(null),[ctx,setCtx]=useState(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),generation=useRef(0),key=useRef(crypto.randomUUID());
 async function load(){if(!empresa)return;setLoading(true);try{const d=await api(empresa);setRows(d.compras||[]);setHistory(d.historial||[]);}catch(e){setError(e.message);}finally{setLoading(false);}}
 useEffect(()=>{load();return()=>{generation.current++;};},[empresa]);
 async function choose(row,id){if(lock.current)return;const tick=++generation.current;setError('');setCompra(row);setCtx(null);setJob(null);setLoading(true);key.current=crypto.randomUUID();try{
  const [c,j]=await Promise.all([api(empresa,'?compra='+row.id),id||row.emision?.id?api(empresa,'/'+(id||row.emision.id)):Promise.resolve(null)]);
  if(generation.current===tick){setCtx(c);setJob(j);}
 }catch(e){if(generation.current===tick)setError(e.message);}finally{if(generation.current===tick)setLoading(false);}}
 async function run(){if(lock.current||!compra)return;lock.current=true;setBusy(true);setError('');try{
  let j=job;if(!j){j=await api(empresa,'/preparar',{compra_id:compra.id,idempotencia:key.current});setJob(j);}else{j=await api(empresa,'/'+j.id);setJob(j);}
  if(!['aceptado','rechazado'].includes(j.estado)){
   const action=['enviando','incierto'].includes(j.estado)?'consultar':'emitir';j=await api(empresa,'/'+j.id+'/'+action,{});setJob(j);
  }
  await load();
 }catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}}
 async function download(){setBusy(true);setError('');try{const blob=await api(empresa,'/'+job.id+'/json',undefined,true),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=job.codigo_generacion+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}catch(e){setError(e.message);}finally{setBusy(false);}}
 const j=ctx?.compra?.metadata?.json_original||{},d=j.documento||j.dteJson||j;
 const base=job?.snapshot?.base??Number(d.resumen?.totalGravada||0),amount=job?.snapshot?.retenido??Math.round((base*.01+Number.EPSILON)*100)/100;
 const final=['aceptado','rechazado'].includes(job?.estado),pending=['enviando','incierto'].includes(job?.estado);
 const filtered=rows.filter(r=>[r.numero_factura,r.proveedor_nombre,r.fecha_emision,r.emision?.numero_control].join(' ').toLocaleLowerCase().includes(search.toLocaleLowerCase()));
 return <section className="space-y-4 text-sm text-[#052E2B]">
  <header className="flex flex-wrap items-center gap-5 rounded-2xl border border-emerald-100 bg-white p-5"><div><p className="text-[10px] font-bold tracking-widest text-emerald-700">ATLAS · COMPRAS</p><h1 className="text-xl font-bold">Comprobantes de retención</h1><p className="mt-1 text-xs text-slate-500">DTE 07 · IVA retenido 1% · Pruebas 00</p></div><input aria-label="Buscar compras" className="min-w-48 flex-1 border-b border-emerald-200 px-3 py-2 outline-none focus:border-emerald-700" placeholder="Buscar proveedor, CCF o referencia…" value={search} onChange={e=>setSearch(e.target.value)}/><button disabled={busy||loading} onClick={load} className="rounded-lg bg-emerald-50 px-4 py-2">Actualizar</button></header>
  {error&&<p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-700">{error}</p>}
  <p className="rounded-xl bg-amber-50 p-3 text-xs">Ambiente de pruebas 00, sin valor tributario. Seleccioná un CCF de compra confirmado con su JSON fiscal. La emisión del comprobante no registra pagos ni descuenta otra vez el 1% de la cuenta por pagar.</p>
  {compra&&<div className="rounded-2xl border border-emerald-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">{compra.proveedor_nombre}</h2><p className="text-xs text-slate-500">CCF {compra.numero_factura}</p></div><button disabled={busy} onClick={()=>{generation.current++;setCompra(null);setJob(null);setCtx(null);setLoading(false);}}>Cerrar detalle</button></div>
   {loading?<p className="py-4">Cargando documento…</p>:<><div className="my-4 grid gap-3 sm:grid-cols-3">{[['Base sin IVA',base],['Retención · 1%',amount],['Código MH','22']].map(([label,value])=><div key={label} className="rounded-xl bg-emerald-50 p-3"><p className="text-xs">{label}</p><b className="mt-1 block text-lg">{label==='Código MH'?value:money(value)}</b></div>)}</div>
   {job&&<div className="space-y-2 rounded-xl bg-slate-50 p-4"><b>{job.estado==='aceptado'&&!job.sello?'Falta confirmar sello MH':names[job.estado]||job.estado}</b><p className="break-all text-xs">{job.numero_control}<br/>{job.codigo_generacion}</p>{job.sello&&<p className="break-all"><b>Sello:</b> {job.sello}</p>}{job.error&&<p className="text-rose-700">{job.error}</p>}{job.respuesta?.descripcionMsg&&<p>{job.respuesta.descripcionMsg}</p>}{job.respuesta?.observaciones?.map((o,i)=><p key={i} className="text-rose-700">{typeof o==='string'?o:JSON.stringify(o)}</p>)}{job.respuesta&&<details><summary>Ver respuesta de Hacienda</summary><pre className="overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(job.respuesta,null,2)}</pre></details>}</div>}
   <div className="mt-4 flex flex-wrap justify-end gap-2">{job?.documento&&<button disabled={busy} onClick={download} className="rounded-lg border border-emerald-700 px-4 py-2">Descargar JSON</button>}{!final&&<button disabled={busy||loading||!ctx} onClick={run} className="rounded-lg bg-[#047857] px-4 py-2 font-semibold text-white disabled:opacity-50">{busy?'Procesando…':pending?'Consultar resultado MH':'Transmitir retención'}</button>}{job?.estado==='rechazado'&&<button disabled={busy} onClick={()=>{key.current=crypto.randomUUID();setJob(null);setError('');}} className="rounded-lg border px-4 py-2">Preparar nueva emisión corregida</button>}</div></>}
  </div>}
  <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full min-w-[650px] text-left"><thead className="bg-[#052E2B] text-white"><tr>{['Fecha','CCF / referencia','Proveedor','Retención MH',''].map((t,i)=><th key={i} className="px-4 py-3">{t}</th>)}</tr></thead><tbody>{filtered.map(r=><tr key={r.id} className="border-b border-slate-100"><td className="px-4 py-3">{r.fecha_emision}</td><td className="px-4 py-3">{r.numero_factura}</td><td className="px-4 py-3 font-semibold">{r.proveedor_nombre}</td><td className="px-4 py-3">{names[r.emision?.estado]||'Sin emitir'}</td><td className="px-4 py-3"><button disabled={busy||loading} onClick={()=>choose(r)} className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">{r.emision?'Ver emisión':'Emitir 1%'}</button></td></tr>)}{!filtered.length&&<tr><td colSpan={5} className="p-5">{loading?'Cargando…':'Sin CCF confirmados que coincidan con la búsqueda.'}</td></tr>}</tbody></table></div>
  {history.length>0&&<details className="rounded-xl bg-white p-4"><summary>Historial de emisiones · {history.length}</summary><div className="mt-3 space-y-2">{history.map(h=><button key={h.id} disabled={busy||loading} className="block w-full rounded-lg bg-slate-50 p-3 text-left" onClick={()=>{const row=rows.find(r=>r.id===h.compra_id);if(row)choose(row,h.id);else setError('La compra ya no está en la lista de CCF confirmados. Revisá su estado antes de continuar.');}}>{h.numero_control} · {names[h.estado]}</button>)}</div></details>}
 </section>;
}
