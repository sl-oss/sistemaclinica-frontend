import {useMemo,useState} from 'react';
export default function CuentaSuperiorPicker({cuentas,value,onChange,disabled}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[limite,setLimite]=useState(8);
 const elegida=cuentas.find(c=>c.id===value);
 const rows=useMemo(()=>cuentas.filter(c=>`${c.codigo} ${c.nombre}`.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es'))).sort((a,b)=>a.codigo.localeCompare(b.codigo,'es',{numeric:true})),[cuentas,query]);
 return <div className="cc-picker"><label>Cuenta superior</label><button type="button" aria-label="Cuenta superior" disabled={disabled} aria-expanded={open} onClick={()=>{setOpen(!open);setQuery('');setLimite(8);}}>{elegida?`${elegida.codigo} · ${elegida.nombre}`:'Sin cuenta superior (raíz)'} <span aria-hidden="true">⌄</span></button>
 {open&&<div className="cc-picker-panel"><input autoFocus aria-label="Buscar cuenta superior" placeholder="Buscar código o nombre…" value={query} onChange={e=>{setQuery(e.target.value);setLimite(8);}} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false);}}}/><div className="cc-picker-options"><button type="button" onClick={()=>{onChange(null);setOpen(false);}}>Sin cuenta superior (raíz)</button>{rows.slice(0,limite).map(c=><button type="button" key={c.id} onClick={()=>{onChange(c);setOpen(false);}}><b>{c.codigo}</b> · {c.nombre}{!c.activo?' · Inactiva':''}</button>)}</div>{rows.length>limite&&<button type="button" onClick={()=>setLimite(n=>n+20)}>Ver más ({rows.length-limite})</button>}<button type="button" onClick={()=>setOpen(false)}>Cerrar selector</button></div>}
 </div>;
}
