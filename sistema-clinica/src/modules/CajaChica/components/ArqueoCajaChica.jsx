import { useState } from "react";
import { money, numero, limpiarDecimalInput } from "../utils/cajaChicaUtils";

export default function ArqueoCajaChica({model}) {
 const {billetes,monedas,setCantidadBillete,setCantidadMoneda,totalBilletes,totalMonedas,totalEfectivoDisponible,fondoCajaChica}=model;
 const [editando,setEditando]=useState(false),[nuevoFondo,setNuevoFondo]=useState("");
 const reposicion=Math.max(0,Math.round((numero(fondoCajaChica)-numero(totalEfectivoDisponible))*100)/100);
 const excedente=Math.max(0,Math.round((numero(totalEfectivoDisponible)-numero(fondoCajaChica))*100)/100);
 const groups=[{name:"Billetes",items:billetes,set:setCantidadBillete,total:totalBilletes},{name:"Monedas",items:monedas,set:setCantidadMoneda,total:totalMonedas}];
 return <section className="cc-panel cc-count-panel">
  <div className="cc-panel-heading"><div><h2>Conteo de efectivo</h2><p>Ingresá la cantidad de cada denominación.</p></div></div>
  <div className="cc-count-columns">{groups.map(group=><div key={group.name}>
   <h3>{group.name}</h3>
   <div className="cc-count-list">{group.items.map((item,i)=><label className="cc-denomination" key={item.denom}>
    <span><b>$ {Number(item.denom)<1?Number(item.denom).toFixed(2):item.denom}</b><small>$ {money(numero(item.denom)*numero(item.cantidad))}</small></span>
    <input aria-label={"Cantidad de "+group.name.toLowerCase()+" de "+item.denom} type="text" inputMode="numeric" value={item.cantidad} onFocus={e=>e.target.select()} onChange={e=>group.set(i,e.target.value)}/>
   </label>)}</div>
   <div className="cc-count-subtotal"><span>Total</span><b>$ {money(group.total)}</b></div>
  </div>)}</div>
  <div className="cc-count-total"><span>Total contado<small>Billetes + monedas</small></span><b>$ {money(totalEfectivoDisponible)}</b></div>
  <div className="cc-fund-setting"><div><span>Fondo asignado</span><strong>$ {money(numero(fondoCajaChica))}</strong></div><button type="button" onClick={()=>{setNuevoFondo(String(fondoCajaChica));setEditando(true);}}>Editar fondo</button></div>
  {editando&&<div className="cc-fund-editor"><label>Fondo fijo de esta empresa<input autoFocus type="text" inputMode="decimal" value={nuevoFondo} onChange={e=>setNuevoFondo(limpiarDecimalInput(e.target.value))}/></label><div><button type="button" disabled={model.guardandoFondo} onClick={async()=>{if(await model.guardarFondoEmpresa(nuevoFondo))setEditando(false);}}>{model.guardandoFondo?"Guardando…":"Guardar fondo"}</button><button type="button" disabled={model.guardandoFondo} onClick={()=>setEditando(false)}>Cancelar</button></div>{model.errorFondo&&<p role="alert">{model.errorFondo}</p>}</div>}
  <div className="cc-refill"><span>{excedente>0?"Efectivo sobre el fondo":"Reposición sugerida"}</span><strong>$ {money(excedente||reposicion)}</strong><small>{excedente>0?"El efectivo contado supera el fondo asignado.":"Fondo asignado menos efectivo contado. No registra un ingreso."}</small></div>
 </section>;
}
