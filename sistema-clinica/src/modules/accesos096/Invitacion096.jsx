import React,{useEffect,useState} from 'react';
import {supabase} from '../../supabaseClient';
import {rpc096} from './accesosService';
import './accesos096.css';
// Conserva el login/registro existente. Nunca revela el correo invitado antes de autenticar.
export default function Invitacion096({children}){
 const token=new URLSearchParams(window.location.search).get('acceso');
 const [user,setUser]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  if(!token)return;
  let alive=true;supabase.auth.getUser().then(({data})=>{if(alive)setUser(data?.user||null);});
  const {data}=supabase.auth.onAuthStateChange((_event,session)=>{if(alive)setUser(session?.user||null);});
  return()=>{alive=false;data.subscription.unsubscribe();};
 },[token]);
 if(!token)return children;
 if(!user)return <><div className="ac96" style={{minHeight:0,padding:12}}>Tenés una invitación de ATLAS. Iniciá sesión o registrate con el correo invitado. Después de confirmar tu correo, volvé a abrir este enlace.</div>{children}</>;
 const aceptar=async()=>{setBusy(true);setError('');try{await rpc096('accesos_aceptar_096',{p_token:token});const u=new URL(window.location.href);u.searchParams.delete('acceso');window.location.assign(u.href);}catch(e){setError(e.message);setBusy(false);}};
 return <main className="ac96"><section className="ac96-card" style={{maxWidth:600,margin:'50px auto',padding:24}}><small>ATLAS / ACCESOS</small><h1>Aceptar invitación</h1><p>Estás conectado como <b>{user.email}</b>. Se agregarán únicamente los accesos incluidos en tu invitación.</p>{error&&<p role="alert" className="ac96-error">{error}</p>}<div className="ac96-tools"><button className="primary" disabled={busy} onClick={aceptar}>{busy?'Validando…':'Aceptar acceso'}</button><button onClick={async()=>{await supabase.auth.signOut();window.location.reload();}}>Usar otra cuenta</button><button onClick={()=>{const u=new URL(window.location.href);u.searchParams.delete('acceso');window.location.assign(u.href);}}>Cancelar</button></div></section></main>;
}
