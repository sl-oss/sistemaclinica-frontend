// ATLAS_ACCESOS_REGISTRO_096
import { useState } from "react";
import { supabase } from "../../supabaseClient";
import AuthLayout, { Alerta, Boton, Campo, CampoClave } from "../../layouts/AuthLayout";

export default function RegisterPage({onRegister,onGoLogin,invitacion}) {
 const [nombre,setNombre]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [confirmar,setConfirmar]=useState(""); const [cargando,setCargando]=useState(false); const [error,setError]=useState(""); const [mensaje,setMensaje]=useState("");
 async function registrar(e){e.preventDefault();if(cargando)return;setError(""); if(password!==confirmar){setError("Las contraseñas no coinciden.");return;} setCargando(true);
 try {const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{nombre},...(new URLSearchParams(window.location.search).has('acceso')?{emailRedirectTo:window.location.origin+window.location.pathname+window.location.search}:{})}});
 if(error){setError(error.message||"No se pudo crear la cuenta.");return;} if(data.session && data.user)onRegister?.(data.user);else setMensaje("Revisá tu correo para confirmar tu cuenta y continuar con tu invitación.");
 }catch{setError("No se pudo conectar. Intentá nuevamente.");}finally{setCargando(false);}}
 return <AuthLayout><form onSubmit={registrar}><h1>Crear cuenta</h1><p className="au-sub">{invitacion?"Completá tus datos para continuar con tu invitación.":"Confirmá tu correo y abrí el enlace de invitación para acceder a las empresas autorizadas."}</p>{error&&<Alerta>{error}</Alerta>}{mensaje?<Alerta tipo="ok">{mensaje}</Alerta>:<>
 <Campo label="Nombre completo">{(id,aria)=><input id={id} value={nombre} onChange={e=>setNombre(e.target.value)} autoComplete="name" required {...aria}/>}</Campo>
 <Campo label="Correo electrónico">{(id,aria)=><input id={id} type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required {...aria}/>}</Campo>
 <CampoClave valor={password} onChange={setPassword} autoComplete="new-password" required/>
 <CampoClave label="Confirmar contraseña" valor={confirmar} onChange={setConfirmar} autoComplete="new-password" required/>
 <Boton type="submit" cargando={cargando}>Crear cuenta</Boton></>}<p className="au-alt">¿Ya tienes cuenta? <button type="button" className="au-link" onClick={onGoLogin}>Iniciar sesión</button></p></form></AuthLayout>;
}
