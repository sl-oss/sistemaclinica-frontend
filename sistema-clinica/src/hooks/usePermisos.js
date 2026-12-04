import {useEffect,useState} from 'react';
import {rpc096} from '../modules/accesos096/accesosService';
// Los roles y permisos del navegador no conceden privilegios.
const prefix={ventas:'ventas.facturas',citas:'citas',pacientes:'pacientes',atencion_clinica:'atencion_clinica',inventario:'inventario.productos',contactos:'contactos',caja:'caja',caja_chica:'caja_chica',reportes:'reportes',dashboard:'dashboard',configuracion:'configuracion'};
export default function usePermisos(){
 const [empresa,setEmpresa]=useState(()=>{try{return JSON.parse(localStorage.getItem('empresa')||'null')?.id||null;}catch{return null;}}),[ctx,setCtx]=useState(null);
 useEffect(()=>{const h=()=>{try{setEmpresa(JSON.parse(localStorage.getItem('empresa')||'null')?.id||null);}catch{setEmpresa(null);}};window.addEventListener('empresaActivaActualizada',h);window.addEventListener('storage',h);return()=>{window.removeEventListener('empresaActivaActualizada',h);window.removeEventListener('storage',h);};},[]);
 useEffect(()=>{let live=true;setCtx(null);if(empresa)rpc096('accesos_contexto_096',{p_empresa:empresa}).then(x=>{if(live)setCtx(x);}).catch(()=>{});return()=>{live=false;};},[empresa]);
 const tienePermiso=key=>{
  if(!ctx||!key)return false;
  if(key.includes(':'))return ctx.permisos?.[key]===true;
  if(key.startsWith('usuarios_'))return ctx.owner===true;
  for(const p of Object.keys(prefix).sort((a,b)=>b.length-a.length))if(key.startsWith(p+'_')){const action=key.slice(p.length+1);return ctx.permisos?.[prefix[p]+':'+action]===true;}
  return false;
 };
 return {tienePermiso,tieneRolAdmin:()=>ctx?.owner===true};
}
