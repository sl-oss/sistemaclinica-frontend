import {useState,useEffect,useRef} from 'react';
const groups=[{label:'Ventas',items:[['cotizaciones','Cotizaciones de venta'],['documentos','Facturas y notas']]},{label:'Operaciones',items:[['cuentas-por-cobrar','Cuentas por cobrar'],['cobros','Cobros recibidos']]},{label:'Configuración',items:[['terminos-pago','Términos de pago']]}];
export default function VentasHeader({activeView,onChange}){
 const[open,setOpen]=useState(null),root=useRef(null);
 useEffect(()=>{const close=e=>{if(!root.current?.contains(e.target))setOpen(null);},key=e=>{if(e.key==='Escape')setOpen(null);};document.addEventListener('pointerdown',close);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key);};},[]);
 return <nav ref={root} className="av091-nav" aria-label="Menú de ventas">{groups.map(g=><div key={g.label}><button type="button" aria-expanded={open===g.label} onClick={()=>setOpen(open===g.label?null:g.label)}>{g.label} <span aria-hidden="true">⌄</span></button>{open===g.label&&<div className="av091-nav-menu">{g.items.map(([id,label])=><button key={id} type="button" aria-current={activeView===id?'page':undefined} onClick={()=>{setOpen(null);onChange(id);}}>{label}</button>)}</div>}</div>)}</nav>;
}
