import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../../supabaseClient";
import { ErpActionsMenu, ErpListPage } from "../../../ui/erp";

export default function SalidasPage({empresaActiva}) {
 const empresaId=typeof empresaActiva==="object"?empresaActiva?.id:empresaActiva;
 const [reload,setReload]=useState(0),[rows,setRows]=useState([]),[search,setSearch]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [selected,setSelected]=useState(null),[lines,setLines]=useState([]),[detailLoading,setDetailLoading]=useState(false),[detailError,setDetailError]=useState("");
 useEffect(()=>{let active=true;setRows([]);setError("");setLoading(true);
  if(!empresaId){setLoading(false);return;}
  supabase.schema("erp_core").from("inventario_operaciones").select("*").eq("empresa_id",empresaId).eq("tipo_operacion","entrega").order("created_at",{ascending:false})
  .then(({data,error})=>{if(!active)return;if(error)setError(error.message);else setRows(data||[]);setLoading(false);});
  return()=>{active=false;};
 },[empresaId,reload]);
 useEffect(()=>{let active=true;setLines([]);setDetailError("");
  if(!selected)return;setDetailLoading(true);
  supabase.schema("erp_core").from("inventario_operacion_lineas").select("*").eq("empresa_id",empresaId).eq("inventario_operacion_id",selected.id).order("orden")
  .then(({data,error})=>{if(!active)return;if(error)setDetailError(error.message);else setLines(data||[]);setDetailLoading(false);});
  return()=>{active=false;};
 },[empresaId,selected]);
 const visible=useMemo(()=>rows.filter(r=>[r.codigo,r.recibir_de_nombre,r.documento_origen_numero,r.estado].join(" ").toLowerCase().includes(search.toLowerCase())),[rows,search]);
 const date=v=>v?new Intl.DateTimeFormat("es-SV",{day:"numeric",month:"short",year:"numeric"}).format(new Date(v+"T00:00:00")):"—";
 const columns=[
  {key:"codigo",header:"Salida",render:r=><button className="font-bold text-emerald-700" onClick={()=>setSelected(r)}>{r.codigo}</button>},
  {key:"recibir_de_nombre",header:"Cliente"},
  {key:"documento_origen_numero",header:"Factura"},
  {key:"fecha_efectiva",header:"Fecha",render:r=>date(r.fecha_efectiva)},
  {key:"estado",header:"Estado",render:r=>r.estado==="completado"?"Completada":r.estado},
  {key:"acciones",header:"Acción",align:"right",render:r=><ErpActionsMenu label={r.codigo} actions={[{key:"ver",label:"Ver detalle",icon:"◉",onClick:()=>setSelected(r)}]}/>},
 ];
 return <><ErpListPage toolbar={{eyebrow:"INVENTARIO",title:"Salidas",searchValue:search,onSearchChange:setSearch,primaryLabel:"Actualizar",onPrimary:()=>setReload(n=>n+1),primaryDisabled:loading||!empresaId,countLabel:visible.length+" salidas",message:error}}
 table={{columns,rows:visible,loading,emptyText:"Las salidas se registran desde las facturas de venta.",onRowDoubleClick:r=>setSelected(r)}}/>
 {selected&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onClick={e=>{if(e.target===e.currentTarget)setSelected(null);}}>
  <section role="dialog" aria-modal="true" aria-label="Detalle de salida" className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5">
   <div className="mb-4 flex justify-between gap-3"><div><h2 className="text-xl font-bold">{selected.codigo}</h2><p className="text-xs text-slate-500">{selected.documento_origen_numero} · {selected.recibir_de_nombre} · {date(selected.fecha_efectiva)}</p></div><button onClick={()=>setSelected(null)} className="text-sm font-bold">Cerrar</button></div>
   {detailError?<p role="alert" className="text-sm text-rose-600">{detailError}</p>:detailLoading?<p>Cargando...</p>:<div className="space-y-2">{lines.map(l=><div key={l.id} className="flex justify-between gap-3 rounded-lg bg-slate-50 p-3 text-sm"><span>{l.producto_nombre}</span><span className="shrink-0 font-bold">{Number(l.cantidad_recibida)} {l.unidad_medida_nombre}</span></div>)}</div>}
   <p className="mt-4 text-xs text-slate-500">Las reversiones por invalidación se conservan como recepciones vinculadas a esta salida.</p>
  </section>
 </div>}</>;
}
