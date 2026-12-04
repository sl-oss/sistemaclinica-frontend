import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listStockBalances } from "../../../shared/Generales/Inventario/services/existenciasInventarioService";
import { stockWarnings } from "../../../shared/Generales/Inventario/services/disponibilidadInventario";

export function useVentaStock(empresaId,products,lines) {
 const [state,setState]=useState({empresa:null,balances:[],loading:true,error:""});
 const version=useRef(0);
 const refresh=useCallback(async()=>{
  const token=++version.current;
  if(!empresaId){setState({empresa:null,balances:[],loading:false,error:""});return;}
  setState(s=>({...s,loading:true,error:""}));
  try{const balances=await listStockBalances(empresaId);if(token===version.current)setState({empresa:empresaId,balances,loading:false,error:""});}
  catch(e){if(token===version.current)setState(s=>({...s,loading:false,error:e.message||"No se pudieron consultar las existencias."}));}
 },[empresaId]);
 const productKey=[...new Set((lines||[]).map(l=>l.producto_id).filter(Boolean))].sort().join(",");
 useEffect(()=>{refresh();return()=>{version.current++;};},[refresh,productKey]);
 useEffect(()=>{const reload=()=>refresh();window.addEventListener("focus",reload);return()=>window.removeEventListener("focus",reload);},[refresh]);
 const warnings=useMemo(()=>state.empresa===empresaId&&!state.loading&&!state.error?stockWarnings(products,lines,state.balances):[],[empresaId,products,lines,state]);
 return {...state,warnings,refresh};
}
export default function AvisoStockVenta({stock,cotizacion=false}) {
 return <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <span className={stock.error?"text-rose-600":"text-slate-500"}>{stock.loading?"Consultando existencias...":stock.error?"No se pudo verificar inventario: "+stock.error:stock.warnings.length?"Revisá las existencias antes de vender.":"Existencias consultadas. Se volverán a validar al generar la factura."}</span>
   <button type="button" disabled={stock.loading} onClick={stock.refresh} className="shrink-0 font-bold text-cyan-700 disabled:opacity-50">Actualizar existencias</button>
  </div>
  {stock.warnings.length>0&&<div role="alert" className="mt-2 space-y-1 font-semibold text-amber-800">{stock.warnings.map((w,i)=><p key={w.id+"-"+i}>⚠ {w.message}</p>)}{cotizacion&&<p className="font-normal">Podés guardar la cotización; no reserva ni descuenta inventario.</p>}</div>}
 </div>;
}
