import { useState } from "react";
import { supabase } from "../../supabaseClient";
import AuthLayout, { Alerta, Boton, Campo, CampoClave } from "../../layouts/AuthLayout";

export default function LoginPage({onLogin,onGoRegister,onGoForgotPassword}) {
 const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [cargando,setCargando]=useState(false); const [error,setError]=useState(""); const [caps,setCaps]=useState(false);
 async function iniciarSesion(e){
  e.preventDefault(); if(cargando)return; setError(""); setCargando(true);
  try { const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
   if(error){setError(error.code === "email_not_confirmed" ? "Confirmá tu correo antes de iniciar sesión." : error.status === 429 ? "Demasiados intentos. Intentá más tarde." : "No se pudo iniciar sesión. Revisá tu correo y contraseña.");return;}
   onLogin?.(data.user);
  } catch {setError("No se pudo conectar. Intentá nuevamente.");} finally {setCargando(false);}
 }
 return <AuthLayout><form onSubmit={iniciarSesion}><h1>Inicia sesión</h1><p className="au-sub">Bienvenido de nuevo. Entra para seguir con tu trabajo.</p>
 {error && <Alerta>{error}</Alerta>}
 <Campo label="Correo electrónico">{(id,aria)=><input id={id} type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="tucorreo@empresa.com" required {...aria}/>}</Campo>
 <CampoClave valor={password} onChange={setPassword} required onKeyUp={e=>setCaps(e.getModifierState("CapsLock"))} onKeyDown={e=>setCaps(e.getModifierState("CapsLock"))} onBlur={()=>setCaps(false)} derecha={<button type="button" className="au-link" onClick={onGoForgotPassword}>¿Olvidaste tu contraseña?</button>}/>
 {caps && <p className="au-note" role="status">Bloq Mayús está activado.</p>}
 <Boton type="submit" cargando={cargando}>Iniciar sesión</Boton><p className="au-alt">¿Aún no tienes cuenta? <button type="button" className="au-link" onClick={onGoRegister}>Crear cuenta con invitación</button></p></form></AuthLayout>;
}
