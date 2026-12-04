import {useId,useMemo,useState} from 'react';
const normal=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export default function CatalogoMhPicker({label,value,onChange,options=[]}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[all,setAll]=useState(false);const id=useId();
 const selected=options.find(([k])=>k===String(value??''));
 const filtered=useMemo(()=>options.filter(([k,n])=>normal(`${k} ${n}`).includes(normal(query.trim()))),[options,query]);
 const rows=all?filtered:filtered.slice(0,8);
 return <div className="fiscal-field relative"><span id={id+'-label'}>{label}</span><button type="button" aria-labelledby={id+'-label'} aria-expanded={open} aria-controls={id+'-list'} aria-haspopup="listbox" className="w-full text-left whitespace-normal" onClick={()=>{setOpen(v=>!v);setQuery('');setAll(false);}} style={{whiteSpace:'normal',textAlign:'left',minHeight:38}}>{selected?`${selected[0]} · ${selected[1]}`:value?`Código ${value} no válido · seleccionar…`:'Seleccionar…'} <span aria-hidden="true">⌄</span></button>
 {open&&<><button type="button" aria-label={'Cerrar '+label} onClick={()=>setOpen(false)} className="fixed inset-0 z-30" style={{background:'transparent',cursor:'default'}}/><div className="absolute left-0 right-0 top-full z-40 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"><input autoFocus aria-label={'Buscar '+label} placeholder="Buscar código o nombre…" value={query} onChange={e=>{setQuery(e.target.value);setAll(false);}} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false);}}} className="w-full"/>
 <ul id={id+'-list'} role="listbox" aria-labelledby={id+'-label'} style={{maxHeight:210,overflowY:'auto',marginTop:6}}>{rows.map(([k,name])=><li key={k} role="option" aria-selected={String(value)===k}><button type="button" className="w-full text-left" style={{whiteSpace:'normal',textAlign:'left',background:String(value)===k?'#ecfeff':'white',fontSize:12}} onClick={()=>{onChange(k);setOpen(false);}}><b>{k}</b> · {name}</button></li>)}</ul>
 {!rows.length&&<p className="text-xs text-slate-500 p-2">Sin coincidencias.</p>}{!all&&filtered.length>rows.length&&<button type="button" className="w-full" onClick={()=>setAll(true)}>Ver más ({filtered.length})</button>}</div></>}
 </div>;
}
