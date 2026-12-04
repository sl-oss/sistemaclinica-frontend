import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {money} from '../utils/ventasConstants';

export default function InvalidarFacturaVentaModal({invoice,payments=[],onClose,onConfirm,onSaved}){
 const dialog=useRef(null),pending=useRef(false),[motivo,setMotivo]=useState(''),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false),[error,setError]=useState('');
 const active=payments.filter(p=>['aplicado','conciliado'].includes(p.estado));
 useEffect(()=>{const node=dialog.current;if(node?.showModal&&!node.open)node.showModal();return()=>{if(node?.open)node.close();};},[]);
 const close=()=>{if(!pending.current||saved)onClose();};
 const confirm=async()=>{
  if(pending.current||motivo.trim().length<3||active.length)return;
  pending.current=true;setBusy(true);setError('');let done=false;
  try{await onConfirm(motivo.trim());done=true;setSaved(true);await onSaved();}
  catch(e){setError(done?'La invalidación quedó registrada. Cerrá y actualizá la factura para ver el resultado.':e.message||'No se pudo invalidar la factura.');}
  finally{if(!done)pending.current=false;setBusy(false);}
 };
 if(typeof document==='undefined')return null;
 return createPortal(<dialog ref={dialog} aria-labelledby="invalidar-venta-titulo" onCancel={e=>{e.preventDefault();close();}}
  style={{width:'calc(100% - 2rem)',maxWidth:560}} className="m-auto overflow-hidden rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm">
  <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5"><div className="flex gap-3"><span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-xl font-bold text-rose-600">!</span><div><p className="text-[10px] font-bold uppercase tracking-widest text-rose-600">Factura de venta</p><h2 id="invalidar-venta-titulo" className="mt-1 text-lg font-black">Invalidar en el ERP</h2></div></div><button type="button" aria-label="Cerrar invalidación" disabled={busy} onClick={close} className="rounded-lg px-2 py-1 text-xl text-slate-400 hover:bg-slate-50">×</button></header>
  <div className="max-h-[65vh] space-y-4 overflow-y-auto px-6 py-5">
   <div className="flex items-start justify-between gap-4 rounded-xl bg-slate-50 p-3"><div className="min-w-0"><p className="break-words text-sm font-bold">{invoice.datos?.numero||invoice.numero}</p><p className="mt-1 break-words text-xs text-slate-500">{invoice.cliente_nombre}</p></div><strong className="shrink-0 text-sm">{money(invoice.total)}</strong></div>
   {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
   {active.length>0&&<p role="alert" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Esta factura tiene {active.length} cobro(s) activo(s). Revisalos y resolvé su anulación o devolución antes de invalidar la factura.</p>}
   <label className="block text-xs font-bold text-slate-600">Motivo de invalidación <span className="text-rose-500">*</span><textarea autoFocus disabled={busy||saved} rows={4} maxLength={2000} value={motivo} onChange={e=>setMotivo(e.target.value)} placeholder="Ej. Documento emitido por error. Indicá el motivo o la referencia de la invalidación." className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-sm font-normal outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-50"/></label>
   <p className="text-xs leading-relaxed text-slate-500">La cuenta por cobrar quedará anulada. Si registraste una salida de inventario, se reintegrarán esas cantidades: confirmá que corresponde devolverlas a existencias.</p>
   <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">Esta acción registra la invalidación en el ERP. No transmite una invalidación a Hacienda; para un DTE importado, indicá el motivo o evidencia del trámite realizado con el proveedor.</p>
  </div>
  <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4"><button type="button" disabled={busy} onClick={close} className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600">{saved?'Cerrar':'Cancelar'}</button><button type="button" disabled={busy||saved||motivo.trim().length<3||active.length>0} onClick={confirm} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-40">{busy?'Invalidando…':saved?'Invalidación registrada':'Confirmar invalidación'}</button></footer>
 </dialog>,document.body);
}
