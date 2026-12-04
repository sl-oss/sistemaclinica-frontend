import AvisoStockVenta, { useVentaStock } from "./AvisoStockVenta";
import { useEffect, useRef, useState } from "react";
import ModalShell from "../../compras/components/ModalShell";
import ProductoVentaPicker from "./ProductoVentaPicker";
import { listProducts, listUnits } from "../../compras/services/comprasService";
import { postInvoiceStock } from "../services/facturasVentaService";

export default function VincularInventarioVentaModal({empresaId,invoice,onClose,onSaved}) {
 const [products,setProducts]=useState([]),[units,setUnits]=useState([]),[loading,setLoading]=useState(true);
 const [rows,setRows]=useState(()=>(invoice.datos.lineas||[]).map(l=>({tipo:"",producto_id:"",cantidad_stock:l.cantidad})));
 const [reviewed,setReviewed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const pending=useRef(false),[saved,setSaved]=useState(false);
 useEffect(()=>{let active=true;Promise.all([listProducts(empresaId),listUnits(empresaId)]).then(([p,u])=>{if(active){setProducts(p.filter(x=>x.activo&&x.se_puede_vender));setUnits(u);}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[empresaId]);
 const stockLines=rows.filter(r=>r.tipo!=="sin_inventario").map(r=>({...r,cantidad:r.cantidad_stock,unidad_medida_id:products.find(p=>p.id===r.producto_id)?.unidad_medida_id}));
 const stock=useVentaStock(empresaId,products,stockLines);
 const patch=(i,values)=>{setRows(old=>old.map((r,n)=>n===i?{...r,...values}:r));setReviewed(false);};
 const ready=reviewed&&rows.length>0&&rows.every(r=>r.tipo==="sin_inventario"||(r.producto_id&&Number.isFinite(Number(r.cantidad_stock))&&Number(r.cantidad_stock)>0));
 const save=async()=>{
  if(!ready||pending.current)return;pending.current=true;setBusy(true);setError("");
  try{await postInvoiceStock(empresaId,invoice.id,rows);setSaved(true);await onSaved();onClose();}
  catch(e){setError(e.message);pending.current=false;}finally{setBusy(false);}
 };
 return <ModalShell open title="Registrar salida de inventario" subtitle={invoice.datos.numero||invoice.numero} maxWidth="max-w-4xl" onClose={busy?()=>{}:onClose}
 footer={<button disabled={loading||busy||saved||!ready} onClick={save} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">{saved?"Salida registrada":busy?"Registrando...":"Confirmar salida"}</button>}>
  <p className="mb-4 text-sm text-slate-600">Esta acción descuenta existencias actuales. Si la venta ya fue descargada de inventario anteriormente, no registrés otra salida. Vinculá cada línea con el catálogo o marcala como servicio sin inventario.</p>
  <AvisoStockVenta stock={stock}/>
  {error&&<p role="alert" className="mb-3 text-sm text-rose-600">{error}</p>}
  {loading?<p>Cargando productos...</p>:<div className="space-y-3">{(invoice.datos.lineas||[]).map((l,i)=>{
   const p=products.find(p=>p.id===rows[i].producto_id),unit=units.find(u=>u.id===p?.unidad_medida_id);
   return <div key={i} className="grid items-start gap-3 rounded-xl bg-slate-50 p-3 md:grid-cols-3">
    <div><p className="text-sm font-bold">{l.descripcion}</p><p className="text-xs text-slate-500">Documento: {l.cantidad} · unidad {l.unidad_medida||"—"}</p>
     <label className="mt-2 flex gap-2 text-xs"><input type="checkbox" disabled={busy||saved} checked={rows[i].tipo==="sin_inventario"} onChange={e=>patch(i,{tipo:e.target.checked?"sin_inventario":"",producto_id:""})}/>Servicio / sin inventario</label></div>
    {rows[i].tipo!=="sin_inventario"&&<><ProductoVentaPicker products={products} value={rows[i].producto_id} disabled={busy||saved} onChange={p=>patch(i,{tipo:"producto",producto_id:p.id})}/>
     <label className="text-xs text-slate-500">Cantidad a descontar · {unit?.nombre||"unidad base del producto"}<input type="number" min="0.0001" step="0.0001" disabled={busy||saved||p?.tipo_producto==="servicio"} value={rows[i].cantidad_stock} onChange={e=>patch(i,{cantidad_stock:e.target.value})} className="mt-1 w-full border-0 bg-white p-2 text-sm outline-none"/>{p?.tipo_producto==="servicio"&&<span>Este producto es un servicio y no descuenta inventario.</span>}</label></>}
   </div>;
  })}</div>}
  <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" disabled={busy||saved} checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/>Revisé los productos, las cantidades en su unidad base y confirmé que esta salida no fue registrada antes.</label>
 </ModalShell>;
}
