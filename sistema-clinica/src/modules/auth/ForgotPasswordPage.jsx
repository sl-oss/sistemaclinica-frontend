import { useState } from "react";
import { supabase } from "../../supabaseClient";
import AuthLayout, { Alerta, Boton, Campo, CampoClave } from "../../layouts/AuthLayout";

export default function ForgotPasswordPage({onGoLogin}) {
 const [email,setEmail]=useState("");const [mensaje,setMensaje]=useState(false);const [error,setError]=useState("");const [cargando,setCargando]=useState(false);
 async function enviar(e){e.preventDefault();if(cargando)return;setError("");setCargando(true);try{const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin});if(error){setError("No se pudo procesar la solicitud. Intentá nuevamente más tarde.");return;}setMensaje(true);}catch{setError("No se pudo conectar. Intentá nuevamente.");}finally{setCargando(false);}}
 return <AuthLayout><form onSubmit={enviar}><h1>{mensaje?"Revisá tu correo":"Recuperar contraseña"}</h1><p className="au-sub">{mensaje?"Si existe una cuenta asociada, recibirás un enlace de recuperación.":"Ingresá tu correo para solicitar un enlace de recuperación."}</p>{error&&<Alerta>{error}</Alerta>}{!mensaje&&<><Campo label="Correo electrónico">{(id,aria)=><input id={id} type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required {...aria}/>}</Campo><Boton type="submit" cargando={cargando}>Enviar enlace</Boton></>}<p className="au-alt"><button type="button" className="au-link" onClick={onGoLogin}>← Volver al inicio de sesión</button></p></form></AuthLayout>;
}
