import React,{useEffect,useState} from 'react';
import {supabase} from '../../supabaseClient';
import {sesion096} from '../accesos096/accesosService';
import '../accesos096/accesos096.css';
export default function SeleccionarEmpresaPage({onEntrarEmpresa}){
 const [data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{sesion096().then(setData).catch(e=>setError(e.message));},[]);
 const entrar=async id=>{try{
  // Revalida al entrar: localStorage no autoriza accesos.
  const s=await sesion096();const m=s.empresas.find(x=>x.empresa_id===id);if(!m)throw Error('El acceso a esta empresa ya no está activo.');
  localStorage.setItem('empresa',JSON.stringify(m.empresa));localStorage.setItem('rol',m.rol);localStorage.setItem('permisos',JSON.stringify(m.permisos||{}));localStorage.setItem('empresa_usuario_id',String(m.id));
  localStorage.setItem('empresas_seleccionadas_ids',JSON.stringify([id]));
  window.dispatchEvent(new CustomEvent('empresaActivaActualizada',{detail:m.empresa}));onEntrarEmpresa?.();
 }catch(e){setError(e.message);}};
 return <main className="ac96"><header className="ac96-head"><div><small>ATLAS / MIS EMPRESAS</small><h1>Seleccioná una empresa</h1></div><button onClick={async()=>{await supabase.auth.signOut();localStorage.removeItem('empresa');window.location.reload();}}>Cerrar sesión</button></header>{error&&<p className="ac96-error" role="alert">{error}</p>}<div className="ac96-company-grid" style={{marginTop:20}}>{data?.empresas.map(m=><article className="ac96-card" key={m.empresa_id}><h2>{m.empresa.nombre}</h2><p>{m.rol==='owner'?'Owner · administración de esta empresa':'Colaborador · permisos asignados'}</p><button className="primary" onClick={()=>entrar(m.empresa_id)}>Entrar a la empresa</button></article>)}</div>{data&&!data.empresas.length&&<p className="ac96-empty">No tenés empresas activas. Pedile al owner que te invite o al superowner que active el contrato.</p>}</main>;
}
