import {useEffect,useState,useCallback} from 'react';
import {rpc096} from '../modules/accesos096/accesosService';
// Para botones nuevos. Supabase aplica la misma autorización al ejecutar la operación.
export default function useAccesos096(empresa){
 const [ctx,setCtx]=useState(null),[error,setError]=useState(null);
 const cargar=useCallback(()=>{setCtx(null);setError(null);return rpc096('accesos_contexto_096',{p_empresa:empresa}).then(setCtx).catch(setError);},[empresa]);
 useEffect(()=>{if(!empresa)return;let live=true;rpc096('accesos_contexto_096',{p_empresa:empresa}).then(x=>{if(live)setCtx(x);}).catch(e=>{if(live)setError(e);});return()=>{live=false;setCtx(null);};},[empresa]);
 return {cargando:!ctx&&!error,error,actualizar:cargar,puede:(recurso,accion='ver')=>ctx?.permisos?.[recurso+':'+accion]===true};
}
