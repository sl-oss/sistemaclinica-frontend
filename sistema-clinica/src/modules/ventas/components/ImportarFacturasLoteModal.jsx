import { useEffect, useRef, useState } from "react";
import ModalShell from "../../compras/components/ModalShell";
import { readVentaJson } from "../services/parseVentaDte";
import { readInvoicePdf } from "../services/pdfVentaReader";
import { importSalesInvoice } from "../services/facturasVentaService";
import { money } from "../utils/ventasConstants";
export const MAX_ARCHIVOS_VENTA=1000;
export default function ImportarFacturasLoteModal({ empresaId, onClose, onDone }) {
 const [rows,setRows]=useState([]),[errors,setErrors]=useState([]),[busy,setBusy]=useState(false),[review,setReview]=useState(false);const pending=useRef(false),alive=useRef(true),stop=useRef(false);
 const [progress,setProgress]=useState(null),[page,setPage]=useState(0),[stopping,setStopping]=useState(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;stop.current=true;};},[]);
 const prepare=async files=>{
  if(pending.current)return;pending.current=true;setBusy(true);setRows([]);setReview(false);setErrors([]);setPage(0);setProgress({phase:"lectura",done:0,total:files.length});stop.current=false;setStopping(false);let read=0;const issues=[],jsons=[],pdfs=[];
  try{
   if(files.length>MAX_ARCHIVOS_VENTA)throw Error(`Seleccioná máximo ${MAX_ARCHIVOS_VENTA} archivos por lote (hasta 500 parejas).`);
   for(const file of files){if(!alive.current)return;try{if(/\.json$/i.test(file.name)){if(file.size>10*1024*1024)throw Error("JSON máximo 10 MB");jsons.push({file,parsed:await readVentaJson(file)});}else if(/\.pdf$/i.test(file.name)){pdfs.push({file,...await readInvoicePdf(file)});}else issues.push(`${file.name}: formato no admitido`);}catch(e){issues.push(`${file.name}: ${e.message}`);}if(alive.current)setProgress({phase:"lectura",done:++read,total:files.length});if(read%10===0)await new Promise(r=>setTimeout(r,0));}
   const codes=new Map();for(const j of jsons){codes.set(j.parsed.codigo_generacion,(codes.get(j.parsed.codigo_generacion)||0)+1);}
   const used=new Set(),matched=[];
   for(const j of jsons){const found=pdfs.filter(p=>p.codes.includes(j.parsed.codigo_generacion));if(codes.get(j.parsed.codigo_generacion)>1){issues.push(`${j.file.name}: JSON duplicado en el lote`);continue;}if(found.length!==1){issues.push(`${j.file.name}: ${found.length?"más de un PDF coincide":"no hay PDF con el mismo código de generación"}`);continue;}if(used.has(found[0].file)){issues.push(`${j.file.name}: PDF compartido por más de una factura`);continue;}used.add(found[0].file);matched.push({...j,pdf:found[0].file,invalidada:found[0].invalidada,status:"pendiente",error:""});}
   for(const p of pdfs)if(!used.has(p.file))issues.push(`${p.file.name}: sin pareja única; revisá el código dentro del PDF`);
   if(alive.current){setRows(matched);setProgress(null);}
  }catch(e){issues.push(e.message);}finally{pending.current=false;if(alive.current){setErrors(issues);setBusy(false);}}
 };
 const upload=async()=>{
  if(pending.current||!review)return;pending.current=true;setBusy(true);stop.current=false;setStopping(false);const total=rows.filter(r=>r.status!=="importada").length;let done=0;setProgress({phase:"importacion",done,total});
  try{for(let i=0;i<rows.length;i++){if(stop.current||!alive.current)break;if(rows[i].status==="importada")continue;const row=rows[i];try{await importSalesInvoice(empresaId,row.parsed,row.file,row.pdf,null,{invalidada:row.invalidada,evidencia:row.invalidada?"PDF original indica DTE INVALIDADO":""});if(alive.current)setRows(current=>current.map((r,n)=>n===i?{...r,status:"importada",error:""}:r));}catch(e){if(alive.current)setRows(current=>current.map((r,n)=>n===i?{...r,status:"error",error:e.message}:r));}finally{if(alive.current)setProgress({phase:"importacion",done:++done,total});}}try{if(alive.current)await onDone?.();}catch(e){if(alive.current)setErrors(current=>[...current,`Las importaciones terminaron, pero no se pudo actualizar el listado: ${e.message}`]);}}finally{pending.current=false;if(alive.current){setBusy(false);setStopping(false);}}
 };
 return <ModalShell open title="Importar facturas en lote" subtitle="Hasta 1,000 archivos juntos. Cada PDF se empareja con su JSON por el código de generación." onClose={busy?()=>{}:onClose} maxWidth="max-w-5xl" footer={<div className="flex flex-wrap justify-end gap-2">{busy&&progress?.phase==="importacion"&&<button type="button" disabled={stopping} onClick={()=>{stop.current=true;setStopping(true);}} className="px-3 py-2 text-xs text-amber-700">{stopping?"Terminando pareja actual…":"Pausar después de esta pareja"}</button>}<button disabled={busy} onClick={onClose} className="px-4 py-2 text-sm">Cerrar</button><button disabled={busy||!review||!rows.some(r=>r.status!=="importada")} onClick={upload} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy?"Procesando...":"Importar pendientes"}</button></div>}>
 <p className="mb-3 text-xs text-slate-500">Seleccioná todos los JSON y PDF juntos (máximo 1,000 archivos). Se procesan de una en una y se conserva el resultado de cada pareja mientras este modal esté abierto.</p>
 <input disabled={busy} multiple type="file" accept=".json,.pdf" onChange={e=>prepare(Array.from(e.target.files||[]))} className="mb-4 w-full text-sm"/>
 {progress&&<div className="mb-3 rounded-xl bg-cyan-50 p-3 text-xs text-cyan-900" role="status"><p className="mb-2 font-bold">{progress.phase==='lectura'?'Leyendo archivos':'Importando parejas'}: {progress.done} / {progress.total}</p><div role="progressbar" aria-label="Avance de importación" aria-valuemin={0} aria-valuemax={progress.total||1} aria-valuenow={progress.done} className="h-2 overflow-hidden rounded-full bg-cyan-100"><div className="h-full bg-cyan-600" style={{width:`${progress.total?Math.round(progress.done/progress.total*100):0}%`}}/></div></div>}
 <p className="mb-3 text-xs text-slate-500">{rows.length} parejas · {rows.filter(r=>r.status==='importada').length} importadas · {rows.filter(r=>r.status==='error').length} con error. Se importan todas las páginas.</p>
 {errors.map((e,i)=><p key={i} className="mb-1 text-xs text-rose-600">{e}</p>)}
 <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr>{["Cliente / código","PDF","Estado fiscal registrado","Importe","Resultado"].map(x=><th key={x} className="p-2 text-left">{x}</th>)}</tr></thead><tbody>{rows.slice(page*25,(page+1)*25).map((r,i)=><tr key={r.parsed.codigo_generacion} className="border-t"><td className="p-2"><b>{r.parsed.cliente_nombre}</b><p className="break-all">{r.parsed.codigo_generacion}</p></td><td className="max-w-48 break-words p-2">{r.pdf.name}</td><td className="p-2">{r.invalidada?"Invalidada (según PDF)":"Vigente"}</td><td className="p-2">{money(r.invalidada?0:r.parsed.total)}</td><td className="p-2">{r.status}<p className="text-rose-600">{r.error}</p></td></tr>)}</tbody></table></div>
 {rows.length>25&&<div className="mt-3 flex items-center justify-between gap-2 text-xs"><button type="button" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Anterior</button><span>Página {page+1} de {Math.ceil(rows.length/25)}</span><button type="button" disabled={(page+1)*25>=rows.length} onClick={()=>setPage(p=>p+1)}>Siguiente</button></div>}
 <label className="mt-4 flex gap-2 text-xs"><input disabled={busy||!rows.length} type="checkbox" checked={review} onChange={e=>setReview(e.target.checked)}/>Revisé las parejas y los estados de invalidación. Los PDF sin texto legible no se importan automáticamente.</label>
 </ModalShell>;
}
