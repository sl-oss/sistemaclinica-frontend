import {useEffect,useId,useRef,useState} from 'react';
import {TIPOS} from '../utils/cuentas';
import '../styles/buscadorCuentas.css';
const ESTADOS=[['todos','Todos los estados'],['activos','Activas'],['inactivos','Inactivas']];
export default function BuscadorCuentas({query,onQuery,tipo,onTipo,estado,onEstado}){
 const [open,setOpen]=useState(false),root=useRef(null),input=useRef(null),toggle=useRef(null),id=useId();
 useEffect(()=>{if(!open)return;const fuera=e=>{if(!root.current?.contains(e.target))setOpen(false);};document.addEventListener('pointerdown',fuera);return()=>document.removeEventListener('pointerdown',fuera);},[open]);
 const limpiar=()=>{onQuery('');onTipo('todos');onEstado('todos');setOpen(false);input.current?.focus();};

 return <div className="cc-search" ref={root} onKeyDown={e=>{if(e.key==='Escape'&&open){e.preventDefault();setOpen(false);toggle.current?.focus();}}}>
 <div className="cc-search-shell">
 {tipo!=='todos'&&<span className="cc-search-chip"><span>{TIPOS.find(([k])=>k===tipo)?.[1]||tipo}</span><button type="button" aria-label="Quitar filtro de tipo" onClick={()=>onTipo('todos')}>×</button></span>}
 {estado!=='todos'&&<span className="cc-search-chip"><span>{ESTADOS.find(([k])=>k===estado)?.[1]||estado}</span><button type="button" aria-label="Quitar filtro de estado" onClick={()=>onEstado('todos')}>×</button></span>}
 <input ref={input} className="cc-search-input" type="search" aria-label="Buscar cuentas" placeholder="Buscar código, nombre o descripción…" autoComplete="off" value={query} onChange={e=>onQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();setOpen(false);}}}/>
 {query&&<button type="button" className="cc-search-clear" aria-label="Limpiar búsqueda" onClick={()=>{onQuery('');input.current?.focus();}}>×</button>}
 <button ref={toggle} type="button" className="cc-search-toggle" aria-label="Filtros de cuentas" aria-expanded={open} aria-controls={id} aria-haspopup="dialog" onClick={()=>setOpen(v=>!v)}><span aria-hidden="true">⌄</span></button>
 </div>
 {open&&<div id={id} role="dialog" aria-label="Filtros del catálogo" className="cc-search-panel"><div className="cc-search-options"><section><h3>Tipo de cuenta</h3>{[['todos','Todos los tipos'],...TIPOS].map(([key,label])=><button type="button" key={key} aria-pressed={tipo===key} onClick={()=>onTipo(key)}><span aria-hidden="true">{tipo===key?'✓':''}</span>{label}</button>)}</section><section><h3>Estado</h3>{ESTADOS.map(([key,label])=><button type="button" key={key} aria-pressed={estado===key} onClick={()=>onEstado(key)}><span aria-hidden="true">{estado===key?'✓':''}</span>{label}</button>)}</section></div><footer><button type="button" onClick={limpiar}>Limpiar filtros</button><button type="button" onClick={()=>{setOpen(false);input.current?.focus();}}>Cerrar filtros</button></footer></div>}
 </div>;
}
