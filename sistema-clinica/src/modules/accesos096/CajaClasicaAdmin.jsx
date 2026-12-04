import {useEffect,useState} from 'react';
import {supabase} from '../../supabaseClient';
async function rpc(n,args={}){const {data,error}=await supabase.rpc(n,args);if(error)throw error;return data;}
export default function CajaClasicaAdmin(){
 const [rows,setRows]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function cargar(){setBusy(true);setError('');try{setRows(await rpc('atlas_beta_admin_listar')||[]);}catch(e){setError(e.message);}finally{setBusy(false);}}
 useEffect(()=>{cargar();},[]);
 async function cambiar(r){if(!window.confirm(`${r.habilitado?'Revocar':'Reactivar'} el acceso clásico de ${r.email||r.user_id} en ${r.empresa}?`))return;setBusy(true);setError('');try{await rpc('atlas_beta_admin_cambiar',{p_empresa:r.empresa_id,p_usuario:r.user_id,p_habilitado:!r.habilitado});await cargar();}catch(e){setError(e.message);setBusy(false);}}
 return <section className="ac96-card"><h2>Caja General clásica · usuarios beta</h2><p className="ac96-hint">Solo se administran autorizaciones históricas existentes. El acceso efectivo requiere contrato, membresía y permiso vigentes.</p><button disabled={busy} onClick={cargar}>Actualizar</button>{error&&<p className="ac96-error" role="alert">{error}</p>}{busy&&<p role="status">Consultando…</p>}<div className="ac96-scroll"><table><thead><tr><th>Empresa</th><th>Usuario</th><th>Membresía</th><th>Autorización</th><th>Acción</th></tr></thead><tbody>{rows.map(r=><tr key={`${r.empresa_id}-${r.user_id}`}><td>{r.empresa}</td><td>{r.email||r.user_id}</td><td>{r.membresia_activa?'Activa':'Inactiva'}</td><td>{r.habilitado?'Habilitada':'Revocada'}</td><td><button disabled={busy||!r.habilitado&&!r.membresia_activa} onClick={()=>cambiar(r)}>{r.habilitado?'Revocar':'Reactivar'}</button></td></tr>)}</tbody></table></div>{!busy&&!rows.length&&!error&&<p>No existen autorizaciones históricas.</p>}</section>;
}
