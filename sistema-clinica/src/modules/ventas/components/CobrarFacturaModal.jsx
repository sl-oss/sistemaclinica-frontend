import { useEffect, useRef, useState } from "react";
import ModalShell from "../../compras/components/ModalShell";
import { collectSalesInvoice, listSalesPaymentMethods } from "../services/facturasVentaService";
import { money } from "../utils/ventasConstants";
export default function CobrarFacturaModal({empresaId,invoice,saldo,onClose,onSaved}){
 const now=new Date(),fecha=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
 const [methods,setMethods]=useState([]),[form,setForm]=useState({metodo:"",monto:saldo,fecha,referencia:"",request_id:crypto.randomUUID()}),[busy,setBusy]=useState(false),[error,setError]=useState("");const pending=useRef(false);
 useEffect(()=>{let active=true;listSalesPaymentMethods(empresaId).then(x=>{if(active)setMethods(x);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[empresaId]);
 const method=methods.find(m=>m.id===form.metodo),ready=method&&Number(form.monto)>0&&Number(form.monto)<=saldo&&form.fecha&&(!method.requiere_referencia||form.referencia.trim());
 const save=async()=>{if(!ready||pending.current)return;pending.current=true;setBusy(true);setError("");let done=false;try{await collectSalesInvoice(empresaId,invoice.id,form);done=true;await onSaved();onClose();}catch(e){setError(done?"Cobro guardado. Cerrá y recargá la factura para actualizar el saldo.":e.message);}finally{if(!done)pending.current=false;setBusy(false);}};
 return <ModalShell open title="Cobrar venta" subtitle={`Saldo pendiente: ${money(saldo)}`} onClose={busy?()=>{}:onClose} maxWidth="max-w-lg" footer={<button disabled={busy||pending.current||!ready} onClick={save} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy?"Guardando...":"Aplicar cobro"}</button>}>
 {error&&<p className="mb-3 text-sm text-rose-600">{error}</p>}<div className="space-y-3">{[["metodo","Método de cobro"],["monto","Monto"],["fecha","Fecha"],["referencia","Referencia"]].map(([key,label])=><label key={key} className="block text-xs font-bold">{label}{key==="metodo"?<select disabled={busy} value={form.metodo} onChange={e=>setForm({...form,metodo:e.target.value})} className="mt-1 w-full rounded-lg bg-slate-50 p-2"><option value="">Seleccionar método</option>{methods.map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select>:<input disabled={busy} type={key==="fecha"?"date":key==="monto"?"number":"text"} step={key==="monto"?"0.01":undefined} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})} className="mt-1 w-full rounded-lg bg-slate-50 p-2"/>}</label>)}</div>
 </ModalShell>;
}
