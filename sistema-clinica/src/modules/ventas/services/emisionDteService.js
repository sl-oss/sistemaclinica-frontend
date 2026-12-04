import {supabase} from '../../../supabaseClient';
const backend=()=>{const v=import.meta.env.VITE_DTE_API_URL;if(!v)throw Error('El servicio de emisión todavía no está habilitado. Contactá a soporte.');return v.replace(/\/$/,'');};
export async function solicitarDte(empresa,factura,action='contexto',body){
 const {data,error}=await supabase.auth.getSession();if(error||!data.session?.access_token)throw Error('Iniciá sesión nuevamente');
 const r=await fetch(`${backend()}/empresas/${encodeURIComponent(empresa)}/facturas/${encodeURIComponent(factura)}/${action}`,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+data.session.access_token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const d=await r.json();if(!r.ok)throw Error(d.error||'No se pudo procesar el DTE');return d;
}
export async function descargarDte(empresa,factura,tipo){
 const {data}=await supabase.auth.getSession();if(!data.session?.access_token)throw Error('Iniciá sesión nuevamente');
 const r=await fetch(`${backend()}/empresas/${encodeURIComponent(empresa)}/facturas/${encodeURIComponent(factura)}/${tipo}`,{headers:{Authorization:'Bearer '+data.session.access_token}});
 if(!r.ok){const e=await r.json();throw Error(e.error||'Documento no disponible');}return r.blob();
}
export async function configurarEmisorDte(empresa,body){
 const {data}=await supabase.auth.getSession();if(!data.session?.access_token)throw Error('Iniciá sesión nuevamente');
 const r=await fetch(`${backend()}/empresas/${encodeURIComponent(empresa)}/emisor`,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+data.session.access_token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const d=await r.json();if(!r.ok)throw Error(d.error||'No se pudo configurar el emisor');return d;
}
export async function configurarCredencialesDte(empresa,body){
 const url=new URL(backend());if(url.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw Error('El servicio de credenciales debe usar HTTPS');
 const {data,error}=await supabase.auth.getSession();if(error||!data.session?.access_token)throw Error('Iniciá sesión nuevamente');
 const r=await fetch(`${url.toString().replace(/\/$/,'')}/empresas/${encodeURIComponent(empresa)}/credenciales`,{method:body===undefined?'GET':'POST',cache:'no-store',headers:{Authorization:'Bearer '+data.session.access_token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const d=await r.json();if(!r.ok)throw Error(d.error||'No se pudieron guardar las credenciales');return d;
}

export async function leerAccesoCredenciales(empresa){const {data,error}=await supabase.schema('erp_facturacion').rpc('dte_credenciales_estado',{p_empresa:empresa});if(error)throw error;return data;}

// Documentos DTE de pruebas independientes del registro comercial de ventas:
// NC (05), ND (06) y factura de sujeto excluido (14).
export async function solicitarDteAdicional(empresa,documento='',accion='contexto',body){
 const {data,error}=await supabase.auth.getSession();
 if(error||!data.session?.access_token)throw Error('Iniciá sesión nuevamente');
 const suffix=documento?(documento==='preparar'?'/preparar':`/${encodeURIComponent(documento)}/${accion}`):'';
 const r=await fetch(`${backend()}/empresas/${encodeURIComponent(empresa)}/adicionales${suffix}`,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+data.session.access_token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const d=await r.json();if(!r.ok)throw Error(d.error||'No fue posible procesar el DTE adicional');return d;
}
export async function descargarDteAdicional(empresa,id,formato){
 if(!['pdf','json'].includes(formato))throw Error('Formato no permitido');
 const {data,error}=await supabase.auth.getSession();if(error||!data.session?.access_token)throw Error('Iniciá sesión nuevamente');
 const r=await fetch(`${backend()}/empresas/${encodeURIComponent(empresa)}/adicionales/${encodeURIComponent(id)}/${formato}`,{headers:{Authorization:'Bearer '+data.session.access_token}});
 if(!r.ok){const d=await r.json();throw Error(d.error||'Documento todavía no disponible');}return r.blob();
}
