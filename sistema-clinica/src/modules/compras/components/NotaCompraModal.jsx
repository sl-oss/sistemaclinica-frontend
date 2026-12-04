import {useEffect,useRef,useState} from 'react';
import ModalShell from './ModalShell';
import {cargarCcfNota,confirmarNotaCompra,anularNotaCompra} from '../services/notasCompraService';
const money=v=>Number(v||0).toLocaleString('es-SV',{style:'currency',currency:'USD'});
export default function NotaCompraModal({empresaId,factura,anular=false,onClose,onDone}){
 const [rows,setRows]=useState([]),[montos,setMontos]=useState({}),[solo,setSolo]=useState(false),[motivo,setMotivo]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(!anular),[busy,setBusy]=useState(false),[guardada,setGuardada]=useState(false);
 const lock=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const credito=factura.tipo_dte==='05',label=credito?'Nota de crédito':'Nota de débito';
 useEffect(()=>{let alive=true;if(anular)return;
  cargarCcfNota(empresaId,factura).then(data=>{if(!alive)return;setRows(data);if(data.length===1&&data[0].factura)setMontos({[data[0].factura.id]:String(factura.total_pagar)});}).catch(e=>alive&&setError(e.message)).finally(()=>alive&&setLoading(false));return()=>{alive=false;};
 },[empresaId,factura.id,anular]);
 const suma=rows.reduce((s,r)=>s+Math.round(Number(montos[r.factura?.id]||0)*100),0);
 const listo=anular?motivo.trim().length>=3:solo||(rows.length>0&&rows.every(r=>r.factura?.estado_documento==='confirmada'&&Number(montos[r.factura.id])>0)&&suma===Math.round(Number(factura.total_pagar)*100));
 async function guardar(){if(lock.current||!listo||guardada)return;lock.current=true;setBusy(true);setError('');
  try{const r=anular?await anularNotaCompra(empresaId,factura.id,motivo.trim()):await confirmarNotaCompra(empresaId,factura.id,solo?[]:rows.map(r=>({factura_id:r.factura.id,monto:Number(montos[r.factura.id])})),solo);
   if(!mounted.current)return;setGuardada(true);try{await onDone(r);onClose();}catch(e){setError(`La operación quedó registrada. Cerrá y actualizá el listado: ${e.message}`);}
  }catch(e){if(mounted.current)setError(e.message);}finally{if(mounted.current)setBusy(false);lock.current=false;}
 }
 return <ModalShell open title={`${anular?'Anular':factura.estado_documento==='confirmada'?'Aplicar':'Confirmar'} ${label.toLowerCase()}`} subtitle="Compras · ajustes del proveedor" onClose={busy?undefined:onClose} maxWidth="max-w-2xl" footer={<div className="flex justify-end gap-2"><button type="button" disabled={busy} onClick={onClose} className="px-4 py-2 text-xs font-bold">Cerrar</button><button type="button" onClick={guardar} disabled={busy||loading||!listo||guardada} className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white disabled:opacity-40">{busy?'Procesando…':anular?'Anular nota':solo?'Confirmar solo registro fiscal':'Aplicar y confirmar'}</button></div>}>
 <div className={`mb-4 rounded-xl p-4 ${credito?'bg-rose-50':'bg-cyan-50'}`}><p className="text-xs font-bold">{factura.proveedor_nombre}</p><p className="my-1 break-all text-sm font-black">{factura.numero_control}</p><p className="text-lg font-black">{credito?'−':'+'}{money(factura.total_pagar)}</p><p className="text-xs">{credito?'Disminuye la compra y su crédito fiscal IVA.':'Aumenta la compra y su crédito fiscal IVA.'}</p></div>
 {anular?<><p className="mb-3 text-sm">Se revertirá la aplicación al saldo del CCF. Esta acción es interna y no transmite una invalidación al MH.</p><label className="block text-xs font-bold">Motivo<textarea value={motivo} onChange={e=>setMotivo(e.target.value)} maxLength={2000} disabled={busy||guardada} className="mt-2 min-h-24 w-full rounded-xl border border-slate-200 p-3"/></label></>:<>
 <p className="mb-3 text-xs text-slate-500">El CCF conserva sus valores originales. La nota ajusta su cuenta por pagar, sin crear pagos ni mover inventario. Si la compra ya estaba pagada, la diferencia queda identificada como saldo a favor con el proveedor.</p>
 {loading?<p>Cargando CCF relacionados…</p>:rows.map((r,i)=><div key={i} className="mb-3 rounded-xl bg-slate-50 p-3"><p className="break-all text-xs font-bold">{r.factura?.numero_control||r.relacion.numeroDocumento}</p><p className="mt-1 text-xs text-slate-500">{r.relacion.fechaEmision} · {r.error||r.factura?.estado_documento}</p>{r.factura&&<label className="mt-2 flex items-center justify-between gap-3 text-xs">Importe a {credito?'descontar':'sumar'}<input type="number" min="0.01" step="0.01" value={montos[r.factura.id]||''} disabled={solo||busy||guardada} onChange={e=>setMontos(v=>({...v,[r.factura.id]:e.target.value}))} className="w-36 rounded-lg border border-slate-200 px-3 py-2 text-right"/></label>}</div>)}
 {!solo&&<p className="mb-3 text-xs font-bold">Aplicado: {money(suma/100)} / {money(factura.total_pagar)}</p>}
 {factura.estado_documento!=='confirmada'&&<label className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs"><input type="checkbox" checked={solo} disabled={busy||guardada} onChange={e=>setSolo(e.target.checked)}/><span>Confirmar solo el registro fiscal por ahora. No modifica cuentas por pagar; la aplicación financiera quedará pendiente y podrá hacerse desde esta nota después.</span></label>}
 </>}
 {error&&<p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
 </ModalShell>;
}
