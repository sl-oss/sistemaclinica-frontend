import {useEffect,useRef,useState} from 'react';
import {supabase} from '../../../supabaseClient';
export default function LogoEmpresaField({empresaId,logoUrl,version,disabled,onSaved}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');const file=useRef(null),lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function guardarLogo(image){
  if(lock.current||disabled)return;lock.current=true;setBusy(true);setError('');
  try{
   let ruta=null,url=null;
   if(image){
    if(!['image/png','image/jpeg','image/webp'].includes(image.type))throw Error('Elegí una imagen PNG, JPG o WebP.');
    if(image.size>2*1024*1024)throw Error('El logo debe pesar como máximo 2 MB.');
    const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[image.type];
    ruta=`${empresaId}/${crypto.randomUUID()}.${ext}`;
    const {error}=await supabase.storage.from('empresa-logos').upload(ruta,image,{contentType:image.type,upsert:false});if(error)throw error;
    url=supabase.storage.from('empresa-logos').getPublicUrl(ruta).data.publicUrl;
   }
   const {data,error}=await supabase.schema('erp_core').rpc('empresa_logo_guardar',{p_empresa:empresaId,p_ruta:ruta,p_url:url,p_version:version});if(error)throw error;
   if(alive.current)onSaved?.(data.empresa);
  }catch(e){setError(e.message||'No se pudo guardar el logo.');}
  finally{lock.current=false;setBusy(false);if(file.current)file.current.value='';}
 }
 return <section className="mb-5 flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="flex h-20 w-24 items-center justify-center rounded-lg border bg-white">{logoUrl?<img src={logoUrl} alt="Logo de la empresa" className="max-h-full max-w-full object-contain"/>:<span className="text-xs text-slate-400">Sin logo</span>}</div><div className="flex-1"><h2 className="text-sm font-bold text-[#052E2B]">Logo de la empresa</h2><p className="my-1 text-xs text-slate-500">Se utiliza en la vista previa y PDF de los documentos. PNG, JPG o WebP · máximo 2 MB.</p><input ref={file} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy||disabled} onChange={e=>{if(e.target.files?.[0])guardarLogo(e.target.files[0]);}} className="max-w-full text-xs" aria-label="Subir logo de la empresa"/>{logoUrl&&<button type="button" disabled={busy||disabled} onClick={()=>guardarLogo(null)} className="ml-3 text-xs text-rose-700 disabled:opacity-50">Quitar logo</button>}{busy&&<p role="status" className="mt-2 text-xs">Guardando logo…</p>}{error&&<p role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}</div></section>;
}
