import {useEffect,useRef,useState} from 'react';
import {supabase} from '../../../supabaseClient';
export default function CompraDocumentosModal({attachments,onClose}){
 const [selected,setSelected]=useState(()=>attachments.find(a=>a.tipo_archivo==='pdf')||attachments[0]);
 const [downloading,setDownloading]=useState(false);
 const [url,setUrl]=useState(''),[error,setError]=useState('');const dialog=useRef(null);
 useEffect(()=>{dialog.current?.showModal();return()=>dialog.current?.close();},[]);
 useEffect(()=>{let active=true;setUrl('');setError('');
 supabase.storage.from(selected.storage_bucket||'compras-documentos').createSignedUrl(selected.storage_path,600).then(({data,error})=>{if(!active)return;if(error)setError(error.message);else setUrl(data.signedUrl);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[selected]);
 async function downloadJson(){
 const file=attachments.find(a=>a.tipo_archivo==='json'&&a.codigo_generacion===selected.codigo_generacion)||attachments.find(a=>a.tipo_archivo==='json');
 if(!file)return;setDownloading(true);
 try{const {data,error}=await supabase.storage.from(file.storage_bucket||'compras-documentos').createSignedUrl(file.storage_path,600);if(error)throw error;
 const response=await fetch(data.signedUrl);if(!response.ok)throw new Error('No se pudo descargar el JSON');
 const objectUrl=URL.createObjectURL(await response.blob());const a=document.createElement('a');a.href=objectUrl;a.download=file.nombre_archivo||'factura.json';a.click();setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
 }catch(e){setError(e.message);}finally{setDownloading(false);}
 }
 return <dialog ref={dialog} onCancel={onClose} className="m-auto w-[95vw] max-w-6xl rounded-2xl p-0 backdrop:bg-slate-900/50"><div className="flex h-[85vh] flex-col bg-white"><header className="flex flex-wrap items-center gap-3 border-b p-4"><h2 className="mr-auto font-bold">Documentos de la compra</h2><select aria-label="Documento" value={attachments.indexOf(selected)} onChange={e=>setSelected(attachments[Number(e.target.value)])} className="max-w-xs rounded-lg bg-slate-50 p-2 text-sm">{attachments.map((a,i)=><option key={i} value={i}>{a.nombre_archivo||a.tipo_archivo}</option>)}</select>{attachments.some(a=>a.tipo_archivo==='json')&&<button disabled={downloading} onClick={downloadJson} className="rounded-lg bg-cyan-50 px-3 py-2 text-sm text-cyan-800">{downloading?'Descargando…':'Descargar JSON'}</button>}<button onClick={onClose} aria-label="Cerrar documentos" className="px-3 py-2">✕</button></header>{error?<p role="alert" className="p-4 text-red-700">{error}</p>:url?<iframe title="Vista previa del documento" src={url} className="min-h-0 flex-1 border-0"/>:<p className="p-4">Cargando documento…</p>}</div></dialog>;
}
