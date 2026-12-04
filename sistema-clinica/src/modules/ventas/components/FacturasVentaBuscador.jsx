import {useEffect,useLayoutEffect,useRef,useState} from 'react';
export const FILTROS_VENTAS_INICIALES={texto:'',campo:'todos',estado:'',tipo:'',desde:'',hasta:''};
const campos=[['todos','Todos los datos'],['cliente','Cliente / NIT / NRC'],['documento','Número / código / sello'],['productos','Productos y servicios'],['cobros','Cobros y referencias'],['importe','Importes y saldo'],['fechas','Fechas']];
const estados=[['','Todos'],['borrador','Borradores'],['generada','Generadas'],['importada','DTE importados'],['invalidada','Invalidadas']];
const tipos=[['','Todos'],['01','FCF · Consumidor final'],['03','CCF · Crédito fiscal'],['05','NC · Nota de crédito'],['06','ND · Nota de débito']];
export default function FacturasVentaBuscador({value,onChange}){
 const [open,setOpen]=useState(false),[panelStyle,setPanelStyle]=useState({width:720,left:0}),root=useRef(null),input=useRef(null);
 const patch=changes=>onChange({...value,...changes});
 useLayoutEffect(()=>{
  if(!open||!root.current?.getBoundingClientRect)return;
  const position=()=>{const r=root.current.getBoundingClientRect(),width=Math.min(720,window.innerWidth-32);setPanelStyle({width,left:Math.max(16-r.left,Math.min(0,window.innerWidth-16-r.left-width))});};
  position();window.addEventListener('resize',position);return()=>window.removeEventListener('resize',position);
 },[open]);
 useEffect(()=>{
  const outside=e=>{if(root.current&&!root.current.contains(e.target))setOpen(false);};
  const key=e=>{if(e.key==='Escape')setOpen(false);};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};
 },[]);
 const chips=[value.estado&&['estado',estados.find(([id])=>id===value.estado)?.[1]],value.tipo&&['tipo',({'01':'FCF','03':'CCF','05':'NC','06':'ND'})[value.tipo]||value.tipo],value.campo!=='todos'&&['campo',campos.find(([id])=>id===value.campo)?.[1]],value.desde&&['desde','Desde '+value.desde],value.hasta&&['hasta','Hasta '+value.hasta]].filter(Boolean);
 return <div ref={root} className={`relative min-w-0 flex-1 ${open?'z-40':''}`}>
  <div className="flex min-h-11 items-center gap-2 border-b-2 border-slate-200 px-1 transition focus-within:border-cyan-400">
   <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="shrink-0 text-slate-400" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
   <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 py-1">
    {chips.map(([key,label])=><span key={key} className="inline-flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-1 text-[10px] font-bold text-cyan-800">{label}<button type="button" aria-label={'Quitar filtro '+label} onClick={()=>patch({[key]:key==='campo'?'todos':''})} className="px-1 text-cyan-600">×</button></span>)}
    <input ref={input} type="search" value={value.texto} onChange={e=>patch({texto:e.target.value})} onFocus={()=>setOpen(true)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();setOpen(false);}if(e.key==='Escape')setOpen(false);}} aria-label="Buscar facturas de venta" placeholder="Cliente, documento, producto, importe, referencia…" className="min-w-[140px] flex-1 bg-transparent py-1 text-sm text-slate-700 outline-none placeholder:text-slate-400"/>
   </div>
   <button type="button" aria-label="Filtros de facturas" aria-expanded={open} aria-controls="filtros-facturas-venta" onClick={()=>setOpen(v=>!v)} className="shrink-0 rounded px-2 py-2 text-slate-400 hover:bg-slate-50 hover:text-cyan-700"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 4h18l-7 8v7l-4 2v-9z"/></svg></button>
  </div>
  {open&&<div id="filtros-facturas-venta" style={{...panelStyle,maxWidth:'calc(100vw - 32px)'}} className="absolute top-full mt-1 grid max-h-[65vh] grid-cols-1 gap-0 overflow-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl sm:grid-cols-3">
   <div className="p-2"><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Buscar en</p>{campos.map(([id,label])=><button type="button" key={id} aria-pressed={value.campo===id} onClick={()=>{patch({campo:id});input.current?.focus();}} className={`block w-full rounded-lg px-3 py-2 text-left text-xs ${value.campo===id?'bg-cyan-50 font-bold text-cyan-700':'text-slate-600 hover:bg-slate-50'}`}>{label}</button>)}</div>
   <div className="border-t border-slate-100 p-2 sm:border-l sm:border-t-0"><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Estado</p>{estados.map(([id,label])=><button type="button" key={id} aria-pressed={value.estado===id} onClick={()=>patch({estado:id})} className={`block w-full rounded-lg px-3 py-2 text-left text-xs ${value.estado===id?'bg-cyan-50 font-bold text-cyan-700':'text-slate-600 hover:bg-slate-50'}`}>{label}</button>)}</div>
   <div className="border-t border-slate-100 p-2 sm:border-l sm:border-t-0"><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Documento</p>{tipos.map(([id,label])=><button type="button" key={id} aria-pressed={value.tipo===id} onClick={()=>patch({tipo:id})} className={`block w-full rounded-lg px-3 py-2 text-left text-xs ${value.tipo===id?'bg-violet-50 font-bold text-violet-700':'text-slate-600 hover:bg-slate-50'}`}>{label}</button>)}
    <p className="mb-2 mt-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">Fecha de factura</p>{[['desde','Desde'],['hasta','Hasta']].map(([key,label])=><label key={key} className="mb-2 block text-[10px] text-slate-500">{label}<input type="date" value={value[key]} onChange={e=>patch({[key]:e.target.value})} className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-cyan-400"/></label>)}
   </div>
   <div className="flex justify-between border-t border-slate-100 p-2 sm:col-span-3"><button type="button" onClick={()=>{onChange({...FILTROS_VENTAS_INICIALES});input.current?.focus();setOpen(false);}} className="rounded-lg px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-50">Limpiar filtros</button><button type="button" onClick={()=>setOpen(false)} className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white">Listo</button></div>
  </div>}
 </div>;
}
