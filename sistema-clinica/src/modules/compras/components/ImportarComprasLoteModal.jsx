import {useEffect,useRef,useState} from 'react';
import {supabase} from '../../../supabaseClient';
import ModalShell from './ModalShell';
import {prepararLote,candidatoDcl,importarPareja,MAX_ARCHIVOS_COMPRA} from '../services/importacionComprasLote';
const money=n=>Number(n||0).toLocaleString('es-SV',{style:'currency',currency:'USD'});
export default function ImportarComprasLoteModal({empresaId,onClose,onDone}){
 const [rows,setRows]=useState([]),[errores,setErrores]=useState([]),[busy,setBusy]=useState(false),[revisado,setRevisado]=useState(false);
 const lock=useRef(false),alive=useRef(true),stop=useRef(false);
 const [avance,setAvance]=useState(null),[pagina,setPagina]=useState(0),[deteniendo,setDeteniendo]=useState(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;stop.current=true;};},[]);
 const documentos=rows.filter(r=>!r.parsed.soloLectura),dcls=rows.filter(r=>r.parsed.soloLectura);
 const editable=r=>!['importada','existente'].includes(r.status);
 async function preparar(files){
  if(lock.current)return;lock.current=true;setBusy(true);setRows([]);setErrores([]);setRevisado(false);setPagina(0);setAvance(null);stop.current=false;setDeteniendo(false);
  try{
   const {data:empresa,error}=await supabase.from('empresas').select('id,nit,nombre').eq('id',empresaId).single();if(error)throw error;
   const lote=await prepararLote(files,empresa,{onProgress:p=>{if(alive.current)setAvance(p);},shouldStop:()=>!alive.current});if(alive.current){setRows(lote.filas);setErrores(lote.errores);setAvance(null);}
  }catch(e){if(alive.current)setErrores([e.message]);}finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 function actualizar(request,patch){if(!alive.current)return;setRows(current=>current.map(r=>r.request===request?{...r,...patch}:r));}
 async function guardar(){
  if(lock.current||!revisado)return;lock.current=true;setBusy(true);stop.current=false;setDeteniendo(false);const total=documentos.filter(editable).length;let actual=0;setAvance({fase:'importacion',actual,total});
  try{
   for(const row of documentos){
    if(stop.current||!alive.current)break;
    if(!editable(row))continue;
    try{
     const dcl=row.dclId?dcls.find(d=>d.parsed.header.codigo_generacion===row.dclId):null;
     if(row.dclId&&!dcl)throw new Error('El DCL seleccionado no está disponible.');
     if(dcl&&documentos.filter(r=>r.dclId===row.dclId).length!==1)throw new Error('El mismo DCL está seleccionado para más de un CCF.');
     actualizar(row.request,{status:'importando',error:''});
     const id=await importarPareja(empresaId,row,dcl,revisado);
     actualizar(row.request,{status:'importada',facturaId:id,error:''});
    }catch(e){actualizar(row.request,{status:'error',error:e.message});}finally{if(alive.current)setAvance({fase:'importacion',actual:++actual,total});}
   }
   try{if(alive.current)await onDone?.();}catch(e){if(alive.current)setErrores(p=>[...p,`Terminó el lote, pero no se pudo refrescar el listado: ${e.message}`]);}
  }finally{lock.current=false;if(alive.current){setBusy(false);setDeteniendo(false);}}
 }
 return <ModalShell open title="Importar JSON y PDF" subtitle="Cargá hasta 1000 archivos juntos. El código de generación se comprueba dentro de cada PDF." maxWidth="max-w-6xl" onClose={busy?undefined:onClose}
 footer={<div className="flex flex-wrap justify-end gap-3">{busy&&avance?.fase==='importacion'&&<button type="button" disabled={deteniendo} onClick={()=>{stop.current=true;setDeteniendo(true);}} className="px-3 py-2 text-xs text-amber-700">{deteniendo?'Terminando pareja actual…':'Pausar después de esta pareja'}</button>}<button type="button" disabled={busy} onClick={onClose} className="px-4 py-2 text-xs font-bold">Cerrar</button><button type="button" disabled={busy||!revisado||!documentos.some(editable)} onClick={guardar} className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-black text-white disabled:opacity-40">{busy?'Procesando…':documentos.some(r=>r.status==='importada')?'Continuar / reintentar pendientes':'Importar borradores'}</button></div>}>
 <label className="ac091-upload block rounded-xl border-2 border-dashed border-slate-200 p-4 text-sm font-bold">Seleccionar archivos JSON y PDF · hasta {MAX_ARCHIVOS_COMPRA}<input className="mt-2 block w-full text-xs" type="file" multiple accept=".json,.pdf,application/json,application/pdf" disabled={busy} onChange={e=>preparar([...e.target.files])}/></label>
 <p className="my-3 text-xs text-slate-500">Se guardan como borradores con sus adjuntos. El DCL se vincula al CCF de comisión y no genera una segunda compra.</p>
 {avance&&<div className="my-3 rounded-xl bg-cyan-50 p-3 text-xs text-cyan-900" role="status"><p className="mb-2 font-bold">{avance.fase==='lectura'?'Leyendo archivos':avance.fase==='verificacion'?'Comprobando documentos existentes':'Importando parejas'}: {avance.actual} / {avance.total}</p><div role="progressbar" aria-label="Avance del lote" aria-valuemin={0} aria-valuemax={avance.total||1} aria-valuenow={avance.actual} className="h-2 overflow-hidden rounded-full bg-cyan-100"><div className="h-full bg-cyan-600" style={{width:`${avance.total?Math.round(avance.actual/avance.total*100):0}%`}}/></div></div>}
 <p className="my-3 text-xs text-slate-500">{documentos.length} documentos · {documentos.filter(r=>r.status==='importada').length} importados · {documentos.filter(r=>r.status==='existente').length} existentes · {documentos.filter(r=>r.status==='error').length} con error. Las parejas se procesan de una en una para limitar el uso de memoria.</p>
 {errores.length>0&&<div className="my-3 max-h-40 overflow-auto rounded-xl bg-rose-50 p-3" role="alert">{errores.map((e,i)=><p key={i} className="text-xs text-rose-700">{e}</p>)}</div>}
 <div className="ac091-import-table overflow-auto"><table className="w-full text-xs"><thead><tr>{['Documento / proveedor','JSON y PDF','Importe','DCL relacionado','Resultado'].map(s=><th key={s} className="p-2 text-left">{s}</th>)}</tr></thead><tbody>
 {documentos.slice(pagina*25,(pagina+1)*25).map(row=>{const opciones=dcls.filter(d=>candidatoDcl(row,d));return <tr key={row.request} className="border-t border-slate-100"><td className="p-2"><b>{row.parsed.tipoDocumento} · {row.parsed.header.proveedor_nombre}</b><p className="break-all text-slate-500">{row.parsed.header.codigo_generacion}</p><p>{row.parsed.header.fecha_emision}</p>{row.avisos.map(a=><p key={a} className="text-amber-700">{a}</p>)}</td><td className="max-w-48 break-all p-2">{row.file.name}<br/>{row.pdf.name}</td><td className="whitespace-nowrap p-2 font-black">{money(row.parsed.header.total_pagar)}</td><td className="p-2">{opciones.length>0?<><select disabled={busy||!editable(row)} value={row.dclId} onChange={e=>actualizar(row.request,{dclId:e.target.value,confirmado:false})} className="w-52 rounded-lg border border-slate-200 p-2"><option value="">Sin DCL</option>{opciones.map(d=><option key={d.request} value={d.parsed.header.codigo_generacion}>{d.parsed.header.fecha_emision} · {d.parsed.header.codigo_generacion}</option>)}</select>{row.dclId&&<label className="mt-2 flex gap-2"><input disabled={busy||!editable(row)} type="checkbox" checked={row.confirmado} onChange={e=>actualizar(row.request,{confirmado:e.target.checked})}/>Confirmo la relación y revisé las fechas.</label>}</>:<span className="text-slate-400">Sin pareja compatible</span>}</td><td className="p-2"><b>{row.status==='existente'?'Ya existe':row.status}</b><p className="text-rose-700">{row.error}</p></td></tr>;})}
 {!documentos.length&&<tr><td colSpan="5" className="p-4 text-center text-slate-400">Seleccioná archivos para preparar las parejas.</td></tr>}
 </tbody></table></div>
 {documentos.length>25&&<div className="my-3 flex items-center justify-between gap-2 text-xs"><button type="button" disabled={pagina===0} onClick={()=>setPagina(p=>p-1)}>Anterior</button><span>Página {pagina+1} de {Math.ceil(documentos.length/25)} · se importan todas las páginas</span><button type="button" disabled={(pagina+1)*25>=documentos.length} onClick={()=>setPagina(p=>p+1)}>Siguiente</button></div>}
 {dcls.length>0&&<details className="mt-4 rounded-xl bg-slate-50 p-3" open><summary className="cursor-pointer font-bold">DCL detectados ({dcls.length})</summary>{dcls.map(d=><div key={d.request} className="mt-2 border-t p-2 text-xs"><b>{d.parsed.header.proveedor_nombre}</b> · {d.parsed.header.fecha_emision}<p className="break-all">{d.parsed.header.codigo_generacion}</p><p>Comisión {money(d.parsed.liquidacion.comision)} · IVA comisión {money(d.parsed.liquidacion.ivaComision)} · IVA percibido {money(d.parsed.liquidacion.ivaPercibido)} · Líquido {money(d.parsed.liquidacion.liquidoApagar)}</p><p>{documentos.some(r=>r.dclId===d.parsed.header.codigo_generacion)?'Seleccionado como respaldo del CCF.':'Sin vincular: no se importará solo.'}</p></div>)}</details>}
 <label className="mt-4 flex gap-2 text-xs font-bold"><input disabled={busy||!documentos.length} type="checkbox" checked={revisado} onChange={e=>setRevisado(e.target.checked)}/>Revisé las parejas JSON/PDF, los receptores y las relaciones CCF/DCL seleccionadas.</label>
 </ModalShell>;
}
