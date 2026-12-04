import {useEffect,useRef,useState} from 'react';
import ModalShell from './ModalShell';
import {cargarDestinoCompra,confirmarCompraConDestino} from '../services/destinoCompraService';
import {confirmSupplierInvoice} from '../services/facturasProveedorService';
import {esNotaCompra,confirmarNotaCompra} from '../services/notasCompraService';
const importada=f=>!!f.metadata?.json_original&&!f.pedido_compra_id&&!esNotaCompra(f);
const ref=f=>f.numero_control||f.numero_factura_fisica||f.codigo_generacion;
export function prepararLineasRecepcion(datos){
 const items=datos.factura.metadata?.json_original?.cuerpoDocumento||[];
 return (datos.factura.factura_proveedor_lineas||[]).map(l=>{
  const p=datos.productos.find(p=>p.id===l.producto_id);
  const matches=datos.unidades.filter(u=>String(u.codigo_mh).padStart(3,'0')===String(items[Number(l.num_item)-1]?.uniMedida||'').padStart(3,'0'));
  const unidad=datos.unidades.find(u=>u.id===l.unidad_medida_id)||(matches.length===1?matches[0]:null)||datos.unidades.find(u=>u.id===p?.unidad_medida_id);
  const elegible=!!p?.activo&&['bien_fisico','ambos'].includes(p.tipo_producto)&&Number(l.tipo_item)!==2&&Number(l.cantidad)>0;
  return {...l,elegible,incluir:elegible,unidad:unidad?.id||''};
 });
}
export default function ConfirmarComprasLoteModal({empresaId,facturas,onClose,onDone}){
 const [rows,setRows]=useState(()=>facturas.filter(f=>f.estado_documento==='borrador').map(f=>({f,incluir:true,destino:'',estado:'pendiente',lineas:[],unidades:[],preparada:false,error:''}))),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),stop=useRef(false),alive=useRef(true),rowsRef=useRef(rows);rowsRef.current=rows;
 const patch=(id,v)=>setRows(xs=>xs.map(r=>r.f.id===id?{...r,...v}:r));
 useEffect(()=>{let valid=true;alive.current=true;(async()=>{
  for(const f of facturas){if(!valid)break;if(f.estado_documento!=='borrador'||!importada(f))continue;
   try{const d=await cargarDestinoCompra(empresaId,f.id);if(valid)patch(f.id,{lineas:prepararLineasRecepcion(d),unidades:d.unidades,preparada:true});}catch(e){if(valid)patch(f.id,{error:e.message});}
  }if(valid)setLoading(false);
 })();return()=>{valid=false;alive.current=false;stop.current=true;};},[empresaId]);
 function validar(r){if(!r.destino)return 'Elegí el destino';if(r.destino==='inventario_venta'){const ls=r.lineas.filter(l=>l.incluir&&l.elegible);if(!r.preparada||!ls.length)return 'Seleccioná productos físicos para recibir';if(ls.some(l=>!l.unidad))return 'Falta unidad de medida en productos seleccionados';}return '';}
 async function procesar(){if(lock.current)return;lock.current=true;stop.current=false;setBusy(true);setError('');
  try{for(const r of rowsRef.current){if(stop.current||!alive.current)break;if(!r.incluir||r.estado==='confirmada'||r.destino==='omitir')continue;
   const problema=validar(r);if(problema){patch(r.f.id,{estado:'error',error:problema});continue;}
   patch(r.f.id,{estado:'procesando',error:''});
   try{let result;if(esNotaCompra(r.f)){result=await confirmarNotaCompra(empresaId,r.f.id,[],true);}else if(importada(r.f)){result=await confirmarCompraConDestino(empresaId,r.f.id,r.destino,r.destino==='inventario_venta'?r.lineas.filter(l=>l.incluir&&l.elegible).map(l=>({linea_id:l.id,unidad_medida_id:l.unidad})):[]);}else result=await confirmSupplierInvoice(empresaId,r.f.id);
    if(alive.current)patch(r.f.id,{estado:'confirmada',error:'',recepcion:result.codigo||'',tieneRecepcion:!!result.recepcion_id});
   }catch(e){if(alive.current)patch(r.f.id,{estado:'error',error:e.message});}
  }}finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 async function cerrar(){if(lock.current)return;try{await onDone?.();onClose();}catch(e){setError(`El lote ya fue procesado. No se pudo actualizar el listado: ${e.message}`);}}
 const marcadas=rows.filter(r=>r.incluir);
 const hechas=rows.filter(r=>r.estado==='confirmada').length;
 const linea=(id,lid,v)=>setRows(xs=>xs.map(r=>r.f.id===id?{...r,lineas:r.lineas.map(l=>l.id===lid?{...l,...v}:l)}:r));
 return <ModalShell open title="Confirmar borradores · destino por factura" subtitle={`${marcadas.length} marcadas · ${hechas} confirmadas`} maxWidth="max-w-5xl" onClose={busy?undefined:cerrar} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} onClick={cerrar} className="px-4 py-2 text-xs">Cerrar y actualizar</button>{busy?<button type="button" onClick={()=>{stop.current=true;}} className="rounded-xl bg-amber-50 px-4 py-2 text-xs">Detener después de la actual</button>:<button type="button" disabled={loading||!rows.some(r=>r.incluir&&r.estado!=='confirmada'&&r.destino&&r.destino!=='omitir')} onClick={procesar} className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white disabled:opacity-40">Confirmar pendientes</button>}</div>}>
 <p className="mb-3 rounded-xl bg-cyan-50 p-3 text-xs">Solo se procesan borradores. Marcá las facturas que querés confirmar y elegí el destino de cada una. Podés mezclar gastos e inventario en el mismo lote. Las recepciones se crean en borrador: confirmalas en Inventario cuando corresponda para ingresar existencias. No se registran pagos. Cada factura se procesa de forma independiente y los errores no detienen las demás.</p>
 <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3 text-xs">
 <label className="flex items-center gap-2"><input type="checkbox" aria-label="Marcar todos los borradores del modal" disabled={busy||loading} checked={rows.filter(r=>r.estado!=='confirmada').length>0&&rows.filter(r=>r.estado!=='confirmada').every(r=>r.incluir)} onChange={e=>setRows(xs=>xs.map(r=>r.estado==='confirmada'?r:{...r,incluir:e.target.checked}))}/>Marcar todos</label>
 <label className="flex flex-wrap items-center gap-2">Destino para las compras JSON marcadas<select aria-label="Destino común para borradores marcados" value="" disabled={busy||loading} onChange={e=>{const destino=e.target.value;if(destino)setRows(xs=>xs.map(r=>r.incluir&&importada(r.f)&&r.estado!=='confirmada'?{...r,destino}:r));}} className="max-w-full rounded-lg border border-slate-200 bg-white p-2"><option value="">Aplicar destino…</option><option value="compra_gasto">Solo gasto / compra sin inventario</option><option value="inventario_venta">Inventario para venta · crear recepciones</option></select></label>
 </div>
 {loading&&<p role="status" className="mb-3 text-sm">Cargando productos y unidades…</p>}
 {rows.map(r=><article key={r.f.id} className="mb-3 rounded-xl border border-slate-200 p-3 text-xs"><div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><label className="flex items-center gap-2"><input type="checkbox" aria-label={`Incluir borrador ${ref(r.f)}`} checked={r.incluir} disabled={busy||r.estado==='confirmada'} onChange={e=>patch(r.f.id,{incluir:e.target.checked})}/><b>{r.f.proveedor_nombre}</b></label><p className="break-all text-slate-500">{ref(r.f)}</p></div><label className="flex flex-wrap items-center gap-2 font-semibold">Destino de esta factura<select aria-label={`Destino ${ref(r.f)}`} disabled={!r.incluir||busy||r.estado==='confirmada'} value={r.destino} onChange={e=>patch(r.f.id,{destino:e.target.value,estado:'pendiente'})} className="max-w-full rounded-lg border border-slate-200 p-2"><option value="">Elegir destino…</option>{esNotaCompra(r.f)?<option value="nota_fiscal">Nota: solo registro fiscal, aplicación al CCF pendiente</option>:importada(r.f)?<><option value="compra_gasto">Solo gasto / compra sin inventario</option><option value="inventario_venta">Inventario para venta · crear recepción</option></>:<option value="normal">Confirmar manual / pedido sin nueva recepción</option>}<option value="omitir">Omitir por ahora</option></select></label></div>
 {r.incluir&&r.destino==='inventario_venta'&&<details className="mt-2" open={r.lineas.some(l=>l.incluir&&l.elegible&&!l.unidad)}><summary className="cursor-pointer font-bold">Revisar productos y unidades ({r.lineas.filter(l=>l.incluir&&l.elegible).length} seleccionados)</summary>{r.lineas.map(l=><label key={l.id} className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2"><input type="checkbox" disabled={busy||r.estado==='confirmada'||!l.elegible} checked={l.incluir} onChange={e=>linea(r.f.id,l.id,{incluir:e.target.checked})}/><span className="min-w-0 flex-1 break-words">{l.descripcion||l.codigo} · Cant. {Number(l.cantidad)}{!l.elegible&&' · sin recepción: servicio o producto no vinculado'}</span><select aria-label={`Unidad ${ref(r.f)} ${l.num_item}`} disabled={busy||r.estado==='confirmada'||!l.elegible} value={l.unidad} onChange={e=>linea(r.f.id,l.id,{unidad:e.target.value})} className="max-w-full rounded-lg border border-slate-200 p-2"><option value="">Unidad…</option>{r.unidades.map(u=><option key={u.id} value={u.id}>{u.nombre}</option>)}</select></label>)}</details>}
 <p role="status" className={`mt-2 ${r.estado==='error'?'text-rose-700':'text-slate-500'}`}>{r.estado==='confirmada'?`Confirmada${r.tieneRecepcion?` · recepción ${r.recepcion} en borrador`:''}`:r.estado}{r.error&&` · ${r.error}`}</p></article>)}
 {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
 </ModalShell>;
}
