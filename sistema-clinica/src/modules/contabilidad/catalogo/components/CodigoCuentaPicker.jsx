import {useEffect,useId,useRef,useState} from 'react';
import '../styles/codigoCuenta.css';
export default function CodigoCuentaPicker({value,analisis,onChange,disabled}){
 const [open,setOpen]=useState(false),[limite,setLimite]=useState(8),input=useRef(null),root=useRef(null),id=useId();
 useEffect(()=>{setLimite(8);},[value]);
 useEffect(()=>{if(!open)return;const outside=e=>{if(!root.current?.contains(e.target))setOpen(false);};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[open]);
 const elegir=c=>{onChange(c);setOpen(true);input.current?.focus();};
 const {codigo,valido,exacta,padre,error,relacionadas,siguiente,actual}=analisis;
 return <div className="cc-code-picker" ref={root} onKeyDown={e=>{if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();setOpen(false);}}}>
 <label htmlFor={id}>Código</label><div className="cc-code-input-row"><input id={id} ref={input} autoFocus autoComplete="off" required maxLength={32} disabled={disabled} value={value} placeholder="Escribí el código, por ejemplo 11040110" aria-label="Código de cuenta" aria-invalid={!!error} aria-describedby={id+'-info'} aria-expanded={open} aria-controls={id+'-options'} onFocus={()=>setOpen(true)} onChange={e=>{onChange(e.target.value);setOpen(true);}} onKeyDown={e=>{if(e.key==='Enter'&&open){e.preventDefault();setOpen(false);}}}/>{codigo&&<span className={`cc-code-availability ${error?'cc-code-taken':''}`}>{exacta?'Ocupado':error?'Revisar':actual?'Código actual':valido?'Disponible':'Revisar'}</span>}<button type="button" aria-label="Ver cuentas relacionadas" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(v=>!v)}>⌄</button></div>
 <div id={id+'-info'} className="cc-code-info">{error?<p role="status" className="cc-code-error">{error}</p>:codigo&&valido?<p className="cc-code-free">{actual?'Conservás el código actual.':'Código disponible en el catálogo cargado.'}</p>:<p>Escribí para ver códigos registrados y detectar la ubicación.</p>}<p>{padre?<>Cuenta superior detectada: <b>{padre.codigo} · {padre.nombre}</b></>:<>Cuenta superior: <b>Sin superior (raíz)</b></>}</p></div>
 {open&&<div className="cc-code-results" id={id+'-options'} role="region" aria-label="Códigos relacionados">
 {exacta&&<div className="cc-code-exact"><b>{exacta.codigo} · {exacta.nombre}</b><small>Ocupada{!exacta.activo?' · Inactiva':''}{!exacta.admite_movimientos?' · Completá el código para crear debajo de esta agrupadora.':''}</small></div>}
 {siguiente&&<button type="button" className="cc-code-next" onClick={()=>elegir(siguiente)}><b>Usar {siguiente}</b><small>Siguiente código libre con la misma longitud</small></button>}
 <h3>{analisis.mismaRama?'Otras cuentas bajo la misma superior':codigo?'Cuentas que coinciden con el código':'Cuentas principales'}</h3>
 <div className="cc-code-options">{relacionadas.slice(0,limite).map(c=><button type="button" key={c.id} onClick={()=>elegir(c.codigo)}><span><b>{c.codigo}</b> · {c.nombre}</span><small>{c.admite_movimientos?'Movimiento':'Agrupadora'} · Código ocupado{!c.activo?' · Inactiva':''}</small></button>)}</div>
 {!relacionadas.length&&<p className="cc-code-no-results">Sin otras coincidencias. Podés continuar escribiendo tu código.</p>}
 <div className="cc-code-results-footer">{relacionadas.length>limite&&<button type="button" onClick={()=>setLimite(n=>n+20)}>Ver más ({relacionadas.length-limite})</button>}<button type="button" onClick={()=>setOpen(false)}>Cerrar opciones</button></div>
 </div>}
 </div>;
}
