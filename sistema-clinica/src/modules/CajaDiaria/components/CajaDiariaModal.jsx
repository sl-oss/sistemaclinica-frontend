import {useEffect,useRef} from 'react';
export default function CajaDiariaModal({title,children,onClose,busy}){
 const ref=useRef(null),prior=useRef(null);
 useEffect(()=>{prior.current=document.activeElement;const d=ref.current;d.showModal();return()=>{d.close();prior.current?.focus?.();};},[]);
 return <dialog ref={ref} className="cd-dialog" aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)onClose();}}><header><h2>{title}</h2><button type="button" disabled={busy} aria-label="Cerrar" onClick={onClose}>×</button></header>{children}</dialog>;
}
