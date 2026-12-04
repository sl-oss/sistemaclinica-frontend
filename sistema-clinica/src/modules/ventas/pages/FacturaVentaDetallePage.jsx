import {tieneContenidoBorrador089} from '../services/borradoresVenta089';
import EventosMhAcciones from '../../../shared/documentos/EventosMhAcciones';
import PdfInvalidadoVentaModal from '../components/PdfInvalidadoVentaModal';
import {solicitarDte} from '../services/emisionDteService';
import '../styles/estadosMh.css';
import InvalidarDteMhModal from '../components/InvalidarDteMhModal';
import RestablecerFacturaModal from '../../../shared/documentos/RestablecerFacturaModal';
import {restablecerFacturaVenta} from '../services/restablecerFacturaVenta';
import {estadoFiscalVenta,bloqueoRestablecerVenta,mostrarRestablecerVenta,resumenResultadoMh,combinarEstadoMh} from '../utils/estadoFiscalVenta';
import '../styles/atlasVenta.css';
import {condicionPagoFactura} from '../utils/opcionesDteAutomaticas';
import EmisionDteModal from "../components/EmisionDteModal";
import DteAdicionalModal from "../components/DteAdicionalModal";
import InvalidarFacturaVentaModal from "../components/InvalidarFacturaVentaModal";
import VincularInventarioVentaModal from "../components/VincularInventarioVentaModal";
import FacturaBorradorEditor from "../components/FacturaBorradorEditor";
import CobrarFacturaModal from "../components/CobrarFacturaModal";
import CorreoDteEstado from "../components/CorreoDteEstado";
import { useEffect, useRef, useState } from "react";
import { getSalesInvoice, updateInvoiceDraft, importSalesInvoice, getImportedFiles, saveCommercialInvoice, invalidateCommercialInvoice, listInvoicePayments, connectInvoiceAccounting } from "../services/facturasVentaService";
import { readVentaJson } from "../services/parseVentaDte";
import { money } from "../utils/ventasConstants";
const input="w-full border-0 bg-transparent py-2 text-sm outline-none";
export default function FacturaVentaDetallePage({empresaActiva,facturaId,cotizacionId,openPayment=false,onBack,onCreated,onOpenPayment,onOpenNota}) {
 const empresaId=typeof empresaActiva==="object"?empresaActiva?.id:empresaActiva;
 const scopeKey=`${empresaId}:${facturaId}`,scopeRef=useRef(scopeKey);scopeRef.current=scopeKey;
 const [emisionOpen,setEmisionOpen]=useState(false),[invalidacionMhOpen,setInvalidacionMhOpen]=useState(false),[resetOpen,setResetOpen]=useState(false);
 const [notaDteOpen,setNotaDteOpen]=useState(false);
 const [emisionLocal,setEmisionLocal]=useState(null),[pdfInvalidadoOpen,setPdfInvalidadoOpen]=useState(false);
 useEffect(()=>{setEmisionLocal(null);setPdfInvalidadoOpen(false);},[empresaId,facturaId]);
 const [previewOpen,setPreviewOpen]=useState(false);
 const [stockOpen,setStockOpen]=useState(false),[paymentsReady,setPaymentsReady]=useState(false);
 const [payments,setPayments]=useState([]),[paymentOpen,setPaymentOpen]=useState(openPayment),[invalidating,setInvalidating]=useState(false);
 const [invoice,setInvoice]=useState(null),[parsed,setParsed]=useState(null),[jsonFile,setJsonFile]=useState(null),[pdfFile,setPdfFile]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>{let active=true;if(invoice?.id&&invoice.estado==='generada'&&!invoice.datos?.resumen_dte)solicitarDte(empresaId,facturaId).then(c=>{if(active&&scopeRef.current===scopeKey&&c.emision?.id)setEmisionLocal(prev=>combinarEstadoMh(prev,resumenResultadoMh(c.emision)));}).catch(()=>{});return()=>{active=false;};},[empresaId,facturaId,invoice?.id,invoice?.estado]);
 useEffect(()=>{let active=true; setInvoice(null);setMessage("");if(!facturaId||!empresaId)return;setBusy(true);getSalesInvoice(empresaId,facturaId).then(data=>{if(active)setInvoice(data);}).catch(e=>{if(active)setMessage(e.message);}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[empresaId,facturaId]);
 const refresh=async()=>{const [f,p]=await Promise.all([getSalesInvoice(empresaId,facturaId),listInvoicePayments(empresaId,facturaId)]);if(scopeRef.current!==scopeKey)return;setInvoice(f);setPayments(p);};
 useEffect(()=>{let active=true;setPayments([]);setPaymentsReady(false);if(facturaId&&empresaId)listInvoicePayments(empresaId,facturaId).then(p=>{if(active){setPayments(p);setPaymentsReady(true);}}).catch(e=>{if(active)setMessage(e.message);});return()=>{active=false;};},[empresaId,facturaId]);
 const saldo=Math.max(0,Number(invoice?.total||0)-payments.filter(p=>["aplicado","conciliado"].includes(p.estado)).reduce((s,p)=>s+Number(p.monto),0));
 const read=async(file)=>{setJsonFile(file);setParsed(null);setMessage("");if(!file)return;try{setParsed(await readVentaJson(file));}catch(e){setMessage(e.message);}};
 const act=async(task)=>{setBusy(true);setMessage("");try{await task();}catch(e){setMessage(e.message);}finally{setBusy(false);}};

 if(notaDteOpen)return <DteAdicionalModal embedded key={`nota-${empresaId}-${facturaId}`} empresaId={empresaId} origenFacturaId={facturaId} tipoInicial="05" onClose={()=>setNotaDteOpen(false)}/>;
 const datos=invoice?.datos || parsed;
 const mh=combinarEstadoMh(invoice?.emision_mh,emisionLocal);
 const visibleInvoice=invoice?{...invoice,emision_mh:mh}:invoice;
 const showContingencia=Boolean(invoice?.estado==='generada'&&!invoice?.datos?.resumen_dte&&!['aceptado','invalidada'].includes(mh?.estado||''));
 const showCorreoDte=Boolean(facturaId&&mh?.estado==='aceptado');
 const bloqueoBorrador=bloqueoRestablecerVenta(visibleInvoice,payments);
 const fiscalChanged=(job)=>{const m=resumenResultadoMh(job);if(m&&scopeRef.current===scopeKey)setEmisionLocal(prev=>combinarEstadoMh(prev,m));return refresh().catch(e=>{if(scopeRef.current===scopeKey)setMessage('El resultado quedó guardado. No se pudo actualizar la vista: '+e.message);});};
 const invalidacionChanged=(event)=>{if(event?.estado==='aceptado'&&event.sello)setEmisionLocal(prev=>({...invoice?.emision_mh,...prev,estado:'invalidada',invalidacion_estado:'aceptado',invalidacion_sello:event.sello}));return fiscalChanged();};
 return <div className="atlas-sale-page space-y-3">
  <section className="atlas-sale-header flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4"><div><p className="atlas-sale-eyebrow">ATLAS · VENTAS</p><h1 className="text-2xl font-black">{invoice?.datos?.resumen_dte ? invoice.datos.numero : invoice?.numero || "Importar JSON + PDF"}</h1><p className="atlas-sale-state text-xs text-slate-500" data-state={invoice?.estado} data-mh={mh?.estado}>{estadoFiscalVenta(visibleInvoice)}</p></div><div className="atlas-sale-header-actions flex gap-2" style={{justifyContent:'flex-end',gap:8,marginLeft:'auto'}}>
   {showContingencia&&<EventosMhAcciones key={empresaId} empresaId={empresaId}/>}
   {showCorreoDte&&<CorreoDteEstado empresaId={empresaId} facturaId={facturaId} initial={mh?.correo} compact/>}
   {invoice?.estado==="borrador"&&<button disabled={busy||!tieneContenidoBorrador089(invoice)} title={tieneContenidoBorrador089(invoice)?"Guardar borrador":"Ingresá un cliente, producto, concepto u observación"} onClick={()=>act(async()=>{const savedId089=await updateInvoiceDraft(empresaId,invoice);if(savedId089&&savedId089!==facturaId){if(!onCreated)throw Error("La factura se guardó. Volvé al listado para abrirla.");onCreated(savedId089);return;}await refresh();setMessage("Borrador guardado.");})} className="atlas-sale-secondary rounded-xl px-4 py-2 text-sm font-bold">Guardar borrador</button>}
   {invoice?.datos?.resumen_dte&&<button disabled={busy} onClick={()=>setPreviewOpen(true)} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white">Ver PDF y descargas</button>}
   {invoice?.estado==="borrador"&&<button disabled={busy} onClick={()=>act(async()=>{const savedId089=await saveCommercialInvoice(empresaId,invoice,true);if(savedId089&&savedId089!==facturaId){if(!onCreated)throw Error("La factura se guardó. Volvé al listado para abrirla.");onCreated(savedId089);return;}await refresh();})} className="atlas-sale-primary rounded-xl px-4 py-2 text-sm font-bold text-white">Generar factura</button>}
   {["generada","importada"].includes(invoice?.estado)&&<><button disabled={busy||!paymentsReady||saldo<=0} onClick={()=>setPaymentOpen(true)} className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Cobrar venta</button>{!mh&&<button disabled={busy||!paymentsReady} onClick={()=>{setMessage("");setInvalidating(true);}} className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-bold text-rose-600">Invalidar en ERP</button>}</>}
   {mostrarRestablecerVenta(visibleInvoice)&&<div className="flex max-w-sm flex-col items-start gap-1"><button disabled={busy||!paymentsReady||!!bloqueoBorrador} type="button" title={bloqueoBorrador||'Editar cliente, fecha y productos'} onClick={()=>{setMessage('');setResetOpen(true);}} className="atlas-sale-secondary rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-50">Restablecer a borrador</button>{bloqueoBorrador&&<small className="max-w-xs text-xs text-amber-800">{bloqueoBorrador}</small>}</div>}
   {mh&&['aceptado','invalidada'].includes(mh.estado)&&<button disabled={busy} type="button" onClick={()=>setInvalidacionMhOpen(true)} className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-bold text-rose-700">{mh.estado==='invalidada'?'Ver invalidación MH':'Invalidar ante MH'}</button>}
   {!facturaId&&<button disabled={busy||!parsed||!pdfFile||!empresaId} onClick={()=>act(async()=>{const id=await importSalesInvoice(empresaId,parsed,jsonFile,pdfFile,cotizacionId);onCreated(id);})} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy?"Importando...":"Registrar factura"}</button>}
   {invoice?.estado==='generada'&&!invoice?.datos?.resumen_dte&&mh?.estado!=='invalidada'&&<button disabled={busy} type="button" onClick={()=>setEmisionOpen(true)} className="rounded-xl px-4 py-2 text-sm font-bold text-white" style={{background:'#047857'}}>{mh?.estado==='aceptado'?'Ver emisión MH':mh?'Estado / transmitir':'Transmitir'}</button>}
   {invoice?.tipo_dte==='03'&&mh?.estado!=='invalidada'&&['generada','importada'].includes(invoice.estado)&&<button disabled={busy} type="button" onClick={()=>onOpenNota?onOpenNota({tipo:'05',origen:facturaId}):setNotaDteOpen(true)} className="rounded-xl border border-emerald-700 px-4 py-2 text-sm font-bold text-emerald-700">Nota de crédito / débito</button>}
   {mh?.estado==='invalidada'&&<button type="button" disabled={busy} onClick={()=>setPdfInvalidadoOpen(true)} className="rounded-xl bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700">Ver PDF invalidado</button>}
   <button disabled={busy} onClick={onBack} className="px-4 py-2 text-sm">Volver</button></div></section>
  {emisionOpen&&<EmisionDteModal key={`${empresaId}:${facturaId}`} empresaId={empresaId} facturaId={facturaId} onUpdated={fiscalChanged} onClose={()=>{setEmisionOpen(false);fiscalChanged();}}/>}
  {invalidacionMhOpen&&<InvalidarDteMhModal key={`${empresaId}:${facturaId}`} empresaId={empresaId} facturaId={facturaId} onUpdated={invalidacionChanged} onClose={()=>{setInvalidacionMhOpen(false);fiscalChanged();}}/>}
  {resetOpen&&<RestablecerFacturaModal detalle="La factura volverá a ser editable: cliente, fecha, productos e importes. Se revertirá su salida de inventario y se anulará temporalmente la cuenta por cobrar. Una reserva fiscal sin envío quedará archivada sin reutilizar su correlativo." onClose={()=>setResetOpen(false)} onConfirm={async()=>{await restablecerFacturaVenta(empresaId,facturaId);if(scopeRef.current!==scopeKey)return;setEmisionLocal(null);setInvoice(f=>({...f,estado:'borrador',emision_mh:null,salida_inventario_id:null,inventario_procesado:false}));try{await refresh();setMessage('Factura en borrador. Ya podés editar cliente, fecha y detalle.');}catch(e){setMessage('Factura restablecida. Recargá para consultar los datos actualizados: '+e.message);}}}/>}
  {pdfInvalidadoOpen&&<PdfInvalidadoVentaModal empresaId={empresaId} facturaId={facturaId} onClose={()=>setPdfInvalidadoOpen(false)}/>}
  {message&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{message}</p>}
  {!facturaId&&<section className="grid gap-4 rounded-2xl border bg-white p-4 md:grid-cols-2"><label className="text-xs font-bold">JSON del DTE<input disabled={busy} type="file" accept=".json,application/json" onChange={e=>read(e.target.files?.[0])} className={input}/></label><label className="text-xs font-bold">PDF correspondiente<input disabled={busy} type="file" accept=".pdf,application/pdf" onChange={e=>setPdfFile(e.target.files?.[0]||null)} className={input}/></label><p className="text-xs text-slate-500 md:col-span-2">{cotizacionId && "Esta factura quedará vinculada a la cotización confirmada. "}Verificá que el PDF corresponde al número de control del JSON seleccionado.</p></section>}
  {invoice?.estado==="borrador"&&<FacturaBorradorEditor empresaId={empresaId} invoice={invoice} onChange={setInvoice} disabled={busy} tiposDocumento={[{value:"01",label:"Consumidor final (FCF)"},{value:"03",label:"Crédito fiscal (CCF)"},{value:"05",label:"Nota de crédito"},{value:"06",label:"Nota de débito"}]} onTipoDocumento={tipo=>{if(["05","06"].includes(tipo)){onOpenNota?.({tipo});}else setInvoice(f=>({...f,tipo_dte:tipo}));}}/> }
  {datos&&invoice?.estado!=="borrador"&&<><section className="grid gap-4 rounded-2xl border bg-white p-4 md:grid-cols-3"><div><p className="text-xs text-slate-500">Cliente</p><p className="text-sm font-bold">{datos.cliente_nombre}</p><p className="text-xs">{datos.cliente_documento} · NRC {datos.cliente_nrc||"—"}</p></div><div><p className="text-xs text-slate-500">Dirección</p><p className="text-sm">{datos.cliente_direccion||"—"}</p></div><div><p className="text-xs text-slate-500">Condición de pago</p><p className="text-sm font-semibold">{({1:"Contado",2:"Crédito",3:"Otra / mixta"})[condicionPagoFactura(datos)]||"Sin configurar"}</p><p className="mt-2 text-xs text-slate-500">Tipo / Términos de pago</p><p className="text-sm">{(invoice?.tipo_dte||datos.tipo_dte)==="03"?"Crédito fiscal (CCF)":"Consumidor final (FCF)"} · {datos.termino_pago_nombre||(["", "Contado", "Crédito", "Otro"][datos.resumen_dte?.condicionOperacion]||"—")}</p></div>
   <label className="text-xs text-slate-500">Fecha<input disabled={busy||invoice?.estado!=="borrador"} type="date" value={invoice?.fecha||datos.fecha||""} onChange={e=>setInvoice({...invoice,fecha:e.target.value})} className={input}/></label><div className="md:col-span-2"><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Identificación del documento</p><div className="grid gap-x-5 gap-y-3 rounded-xl bg-slate-50 px-4 py-3 lg:grid-cols-3"><div><p className="mb-1 text-[10px] font-bold uppercase text-slate-500">Número de control</p><p className="break-words text-xs font-medium text-slate-700">{mh?.numero_control||(datos.resumen_dte ? datos.numero : "Se asigna al emitir el DTE")}</p></div><div><p className="mb-1 text-[10px] font-bold uppercase text-slate-500">Código de generación</p><p className="break-all text-xs font-medium text-slate-700">{mh?.codigo_generacion||datos.codigo_generacion || "Pendiente de emisión"}</p></div><div><p className="mb-1 text-[10px] font-bold uppercase text-slate-500">Sello de recepción</p><p className="break-all text-xs font-medium text-slate-600">{mh?.sello||datos.sello_recepcion || (invoice?.estado === "borrador" ? "Pendiente de recepción" : "No incluido en el JSON")}</p></div></div></div></section>
   <section className="overflow-x-auto rounded-2xl border bg-white"><table className="w-full text-sm"><thead className="bg-slate-950 text-white"><tr>{["Producto / servicio","Unidad","Cantidad","Precio","Descuento"].map(label=><th key={label} className="p-3 text-left">{label}</th>)}</tr></thead><tbody>{(datos.lineas||[]).map((l,i)=><tr key={i} className="border-t"><td className="p-3">{l.descripcion}</td><td className="p-3">{l.unidad_medida}</td><td className="p-3">{l.cantidad}</td><td className="p-3">{money(l.precio_unitario)}</td><td className="p-3">{money(l.descuento)}</td></tr>)}</tbody></table></section>
   <section className="flex flex-wrap justify-between gap-4 rounded-2xl border bg-white p-4"><label className="flex-1 text-xs text-slate-500">Observaciones<textarea rows={3} placeholder={invoice?.estado === "borrador" ? "Observaciones" : "Sin observaciones en el JSON"} disabled={busy||invoice?.estado!=="borrador"} value={datos.observaciones||""} onChange={e=>setInvoice({...invoice,datos:{...datos,observaciones:e.target.value}})} className={input}/></label><div className="min-w-64 text-right"><p className="text-xs text-slate-500">Total factura</p><p className="text-2xl font-black">{money(invoice?.total??datos.total)}</p>{datos.resumen_dte&&<p className="mt-2 text-xs text-slate-500">{invoice?.estado === "invalidada" ? `Importe original del JSON: ${money(datos.total_original ?? datos.total)} · Invalidación registrada en ERP` : "Total conservado del JSON original."}</p>}</div></section>
  </>}
  {invoice&&["generada","importada"].includes(invoice.estado)&&<section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 text-sm">
   <div><p className="font-bold">Inventario y cuentas por cobrar</p><p className="text-xs text-slate-500">{invoice.cuenta_por_cobrar_id?"Cuenta por cobrar vinculada":"Factura anterior pendiente de conectar a CxC"} · {invoice.inventario_procesado?(invoice.salida_inventario_id?"Salida registrada":"Sin productos de inventario"):"Inventario pendiente de revisión"}</p></div>
   <div className="flex flex-wrap gap-2">{!invoice.cuenta_por_cobrar_id&&<button disabled={busy} onClick={()=>act(async()=>{await connectInvoiceAccounting(empresaId,facturaId);await refresh();})} className="rounded-xl bg-slate-100 px-4 py-2 font-bold">Conectar a CxC</button>}
   {!invoice.inventario_procesado&&<button disabled={busy} onClick={()=>setStockOpen(true)} className="rounded-xl bg-slate-100 px-4 py-2 font-bold">Registrar salida</button>}</div>
  </section>}
  {stockOpen&&invoice&&<VincularInventarioVentaModal empresaId={empresaId} invoice={invoice} onClose={()=>setStockOpen(false)} onSaved={refresh}/>}
  {invoice&&invoice.estado!=="borrador"&&<section className="rounded-2xl border bg-white p-4"><div className="mb-3 flex justify-between"><h2 className="text-sm font-bold">Cobros registrados</h2><p className="text-sm font-bold">Saldo: {money(saldo)}</p></div>{payments.length?payments.map(p=><div key={p.id} className="flex flex-wrap justify-between gap-2 border-t py-2 text-xs"><span>{p.fecha} · {p.metodo_nombre} · {p.referencia||"Sin referencia"}</span><div className="flex items-center gap-3"><span>{money(p.monto)} · {p.estado_visible||p.estado}</span><button type="button" onClick={()=>{if(onOpenPayment)onOpenPayment(p);else window.dispatchEvent(new CustomEvent('contabilidad:navigate',{detail:{pantalla:'contabilidad_Pagos_CXC',pagoId:p.id,action:'ver_pago'}}));}} className="rounded-lg bg-emerald-50 px-3 py-1.5 font-bold text-emerald-700 hover:bg-emerald-100">Ver cobro</button></div></div>):<p className="text-xs text-slate-500">Sin cobros.</p>}</section>}
  {previewOpen&&invoice&&<FacturaArchivosModal empresaId={empresaId} facturaId={facturaId} numero={invoice.datos?.numero||invoice.numero} onClose={()=>setPreviewOpen(false)}/>}
  {paymentOpen&&paymentsReady&&invoice&&["generada","importada"].includes(invoice.estado)&&<CobrarFacturaModal empresaId={empresaId} invoice={invoice} saldo={saldo} onClose={()=>setPaymentOpen(false)} onSaved={refresh}/>}
  {invalidating&&invoice&&<InvalidarFacturaVentaModal key={`${empresaId}:${facturaId}`} invoice={invoice} payments={payments}
   onClose={()=>setInvalidating(false)} onConfirm={motivo=>invalidateCommercialInvoice(empresaId,facturaId,motivo)}
   onSaved={async()=>{if(scopeRef.current!==scopeKey)return;setInvoice(current=>current?{...current,estado:'invalidada',total:0}:current);setInvalidating(false);try{await refresh();}catch(e){setMessage('La invalidación quedó registrada, pero no se pudo actualizar la vista: '+e.message);}}}/>}

 </div>;
}

function FacturaArchivosModal({empresaId,facturaId,numero,onClose}) {
 const [files,setFiles]=useState(null),[pdfUrl,setPdfUrl]=useState(""),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 useEffect(()=>{
  let active=true,url="";
  setLoading(true);setError("");setFiles(null);setPdfUrl("");
  getImportedFiles(empresaId,facturaId).then(data=>{
   if(!active)return;
   if(data.pdf_path)url=URL.createObjectURL(new Blob([data.pdf_path],{type:"application/pdf"}));
   setFiles(data);setPdfUrl(url);
  }).catch(e=>{if(active)setError(e.message||"No se pudieron cargar los archivos.");})
    .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;if(url)URL.revokeObjectURL(url);};
 },[empresaId,facturaId]);
 useEffect(()=>{
  const previous=document.activeElement;
  const overflow=document.body.style.overflow;document.body.style.overflow="hidden";
  const closeButton=document.getElementById("factura-archivos-cerrar");closeButton?.focus();
  const handleKey=e=>{
   if(e.key==="Escape"){e.preventDefault();onClose();}
   if(e.key==="Tab"){
    const dialog=document.getElementById("factura-archivos-dialog");
    const nodes=Array.from(dialog?.querySelectorAll('button:not(:disabled), iframe')||[]);
    const first=nodes[0],last=nodes[nodes.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
   }
  };
  document.addEventListener("keydown",handleKey);
  return()=>{document.body.style.overflow=overflow;document.removeEventListener("keydown",handleKey);previous?.focus();};
 },[onClose]);
 const download=(key,extension)=>{
  if(!files?.[key])return;
  const url=URL.createObjectURL(files[key]),anchor=document.createElement("a");
  anchor.href=url;anchor.download=String(numero||"factura").replace(/[\/\\:*?"<>|]/g,"_")+"."+extension;
  document.body.appendChild(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
 };
 return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
  <section id="factura-archivos-dialog" role="dialog" aria-modal="true" aria-labelledby="factura-archivos-titulo" className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
   <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 p-4">
    <div className="min-w-0"><h2 id="factura-archivos-titulo" className="text-base font-bold">Vista previa del PDF</h2><p className="break-all text-xs text-slate-500">{numero}</p></div>
    <div className="flex flex-wrap items-center gap-2">
     <button type="button" disabled={loading||!files?.json_path} onClick={()=>download("json_path","json")} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-40">Descargar JSON</button>
     <button id="factura-archivos-cerrar" type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-bold text-slate-600">Cerrar</button>
    </div>
   </header>
   <div className="min-h-0 flex-1 bg-slate-100">
    {loading?<p role="status" className="p-6 text-center text-sm text-slate-500">Cargando PDF...</p>:error?<p role="alert" className="p-6 text-center text-sm text-rose-600">{error}</p>:pdfUrl?<iframe title={"PDF de factura "+numero} src={pdfUrl} className="h-full w-full border-0"/>:<p className="p-6 text-center text-sm text-slate-500">No hay un PDF disponible para esta factura.</p>}
   </div>
  </section>
 </div>;
}
