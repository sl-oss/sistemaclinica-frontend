import { useState } from "react";
import { supabase } from "../../supabaseClient";
import AuthLayout, { Alerta, Boton, Campo, CampoClave } from "../../layouts/AuthLayout";

export default function ResetPasswordPage({onGoLogin}) {
 const [password,setPassword]=useState("");const [confirmar,setConfirmar]=useState("");const [mensaje,setMensaje]=useState(false);const [error,setError]=useState("");const [cargando,setCargando]=useState(false);
 async function guardar(e){e.preventDefault();if(cargando)return;setError("");if(password!==confirmar){setError("Las contraseñas no coinciden.");return;}setCargando(true);try{const {error}=await supabase.auth.updateUser({password});if(error){setError(error.message||"No se pudo actualizar la contraseña.");return;}setMensaje(true);}catch{setError("No se pudo conectar. Intentá nuevamente.");}finally{setCargando(false);}}
 return <AuthLayout><form onSubmit={guardar}><h1>{mensaje?"Contraseña actualizada":"Nueva contraseña"}</h1><p className="au-sub">{mensaje?"Tu contraseña fue actualizada correctamente.":"Elegí una nueva contraseña para tu cuenta."}</p>{error&&<Alerta>{error}</Alerta>}{!mensaje&&<><CampoClave label="Nueva contraseña" valor={password} onChange={setPassword} autoComplete="new-password" required/><CampoClave label="Confirmar contraseña" valor={confirmar} onChange={setConfirmar} autoComplete="new-password" required/><Boton type="submit" cargando={cargando}>Actualizar contraseña</Boton></>}<p className="au-alt"><button type="button" className="au-link" onClick={onGoLogin}>Volver al inicio de sesión</button></p></form></AuthLayout>;
}
