import {esProductoVenta} from '../utils/esProductoVenta';
import DocumentoVistaModal from '../../../shared/documentos/DocumentoVistaModal';
import AvisoStockVenta, { useVentaStock } from "../components/AvisoStockVenta";
import CotizacionAccionModal from "../components/CotizacionAccionModal";
import CotizacionCorreoModal from "../components/CotizacionCorreoModal";
import { changeQuoteState } from "../services/facturasVentaService";
import ProductoVentaPicker, { getProductSalePrice } from "../components/ProductoVentaPicker";
import UnidadMedidaPicker from "../../compras/components/UnidadMedidaPicker";
import ImpuestosCompraPicker from "../../compras/components/ImpuestosCompraPicker";
import { listUnits, listProducts } from "../../compras/services/comprasService";
import { calculateLine } from "../../compras/utils/calculosCompra";
import { useEffect, useMemo, useState } from "react";
import TerminoPagoPicker from "../../compras/components/TerminoPagoPicker";
import { listPaymentTerms, paymentTermOptions } from "../../compras/services/terminosPagoService";
import FechaVentaField from "../components/FechaVentaField";
import { getQuote, saveQuote, listSalesContacts, listSalesTaxes } from "../services/ventasService";
import { money } from "../utils/ventasConstants";

const empresaIdOf = (value) => (typeof value === "object" ? value?.id : value);
const emptyLine = () => ({ descripcion: "", cantidad: 1, unidad_medida: "Unidad", precio_unitario: 0, descuento: 0, unidad_medida_id: null, impuesto_ids: [], impuestos_snapshot: [] });
const fieldStyle = { height: "36px" };
const fieldClass = "h-8 w-full border-0 bg-transparent px-0 text-sm font-semibold text-slate-800 outline-none shadow-none placeholder:text-slate-400 focus:ring-0 disabled:text-slate-400";
const labelClass = "mb-0.5 block text-[10px] font-black uppercase tracking-[0.08em] text-slate-500";
const initialForm = () => {
  const now = new Date();
  const fecha = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return { fecha, fecha_vencimiento: "", cliente_id: null, cliente_nombre: "", cliente_documento: "", cliente_nrc: "", cliente_correo: "", cliente_telefono: "", cliente_direccion: "", termino_pago_id: null, termino_pago_nombre: "", dias_credito: 0, referencia: "", estado: "borrador", observaciones: "", lineas: [emptyLine()] };
};

function ClientePicker({ contacts, form, disabled, onChange, onCreate }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const visible = contacts.filter((contact) => [contact.nombre, contact.nit, contact.nrc, contact.correo_electronico, contact.correo].filter(Boolean).join(" ").toLowerCase().includes(search.toLowerCase()));
  return <div className="relative">
    <span className={labelClass}>Cliente</span>
    <button type="button" disabled={disabled} onClick={() => setOpen(!open)} className={`${fieldClass} flex items-center justify-between text-left`} style={fieldStyle}>
      <span className="truncate">{form.cliente_nombre || "Seleccionar cliente"}</span><span className="ml-3 text-[10px] text-slate-400">▾</span>
    </button>
    {open && !disabled && <>
      <button type="button" aria-label="Cerrar selector de clientes" onClick={() => setOpen(false)} className="fixed inset-0 z-30 cursor-default" />
      <div className="absolute left-0 top-full z-40 mt-2 w-full min-w-[280px] rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
        <input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar cliente..." className="mb-2 h-9 w-full rounded-lg bg-slate-50 px-3 text-sm outline-none" />
        <div className="max-h-60 overflow-y-auto">{visible.map((contact) => <button key={contact.id} type="button" onClick={() => { onChange(contact); setOpen(false); }} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-50"><span className="block text-sm font-bold text-slate-800">{contact.nombre}</span><span className="text-xs text-slate-400">{contact.nit || contact.correo_electronico || contact.correo || "Sin documento"}</span></button>)}
          {!visible.length && <p className="p-3 text-sm text-slate-500">No hay clientes que coincidan.</p>}
        </div>
        {onCreate && <button type="button" onClick={() => { setOpen(false); onCreate(); }} className="mt-2 w-full rounded-lg bg-cyan-50 px-3 py-2 text-left text-sm font-bold text-cyan-700">Abrir Contactos</button>}
      </div>
    </>}
  </div>;
}

export default function CotizacionVentaDetallePage({ empresaActiva, cotizacionId, onBack, onOpenContacts, onInvoiceCreated, onUploadInvoice }) {
  const empresaId = empresaIdOf(empresaActiva);
  const [editing, setEditing] = useState(false);
  const [emailOpen,setEmailOpen] = useState(false);
  const [workflowBusy,setWorkflowBusy] = useState(false);
  const [formatoOpen,setFormatoOpen]=useState(false);
  const [actionModal, setActionModal] = useState(null);
  const [savedSnapshot,setSavedSnapshot] = useState("");
  const [form, setForm] = useState(initialForm);
  const quoteId = cotizacionId || form.id;
  const [contacts, setContacts] = useState([]);
  const [products, setProducts] = useState([]);
  const [units, setUnits] = useState([]);
  const [taxes, setTaxes] = useState([]);
  const stock=useVentaStock(empresaId,products,form.lineas);
  const [paymentTerms, setPaymentTerms] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(Boolean(cotizacionId));
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState("");
  const locked = (Boolean(quoteId) && !editing) || workflowBusy || emailOpen || Boolean(actionModal) || loadError || loading || saving || ["enviada", "convertida", "cancelada", "aceptada", "rechazada", "vencida"].includes(form.estado);

  useEffect(() => {
    let mounted = true;
    setForm(initialForm()); setMessage(""); setContacts([]); setPaymentTerms([]); setUnits([]); setTaxes([]); setProducts([]); setLoadError(false);
    setEditing(false); setSavedSnapshot(""); setLoading(Boolean(cotizacionId));
    if (!empresaId) { setLoading(false); return () => { mounted = false; }; }
    listProducts(empresaId).then((data) => { if (mounted) setProducts(data.filter((product) => product.activo !== false)); }).catch((error) => { if (mounted) setMessage(`Error cargando productos: ${error.message}`); });
    listUnits(empresaId).then((data) => { if (mounted) setUnits(data); }).catch((error) => { if (mounted) setMessage(`Error cargando unidades: ${error.message}`); });
    listSalesTaxes().then((data) => { if (mounted) setTaxes(data); }).catch((error) => { if (mounted) setMessage(`Error cargando impuestos: ${error.message}`); });
    listPaymentTerms(empresaId).then((data) => { if (mounted) setPaymentTerms(data); }).catch((error) => { if (mounted) setMessage(`No se pudieron cargar los términos de pago: ${error.message}`); });
    listSalesContacts(empresaId).then((data) => { if (mounted) setContacts(data); }).catch((error) => { if (mounted) setMessage(`No se pudieron cargar los clientes: ${error.message}`); });
    if (cotizacionId) getQuote(empresaId, cotizacionId)
      .then((data) => { if (mounted) { const loaded={ ...initialForm(), ...data, lineas: data.lineas || [] }; setForm(loaded); setSavedSnapshot(JSON.stringify(loaded)); } })
      .catch((error) => { if (mounted) { setLoadError(true); setMessage(error.message); } })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [empresaId, cotizacionId]);

  const calculatedLines = useMemo(() => form.lineas.map((line) => {
    const base = Number(line.cantidad || 0) * Number(line.precio_unitario || 0);
    const calculated = calculateLine({ ...line, tipo_linea: "producto", descuento_porcentaje: base > 0 ? Number(line.descuento || 0) / base * 100 : 0 });
    return { ...line, venta_gravada: calculated.subtotal, impuesto: calculated.impuesto_total, total: calculated.total, impuesto_incluido: calculated.impuesto_incluido_total, impuesto_adicional: calculated.impuesto_no_incluido_total };
  }), [form.lineas]);
  const subtotal = calculatedLines.reduce((sum, line) => sum + Number(line.cantidad || 0) * Number(line.precio_unitario || 0), 0);
  const discounts = calculatedLines.reduce((sum, line) => sum + Number(line.descuento || 0), 0);
  const taxTotal = calculatedLines.reduce((sum, line) => sum + Number(line.impuesto || 0), 0);
  const extraTaxes = calculatedLines.reduce((sum, line) => sum + Number(line.impuesto_adicional || 0), 0);
  const taxableBase = calculatedLines.reduce((sum, line) => sum + Number(line.venta_gravada || 0), 0);
  const total = calculatedLines.reduce((sum, line) => sum + Number(line.total || 0), 0);
  const patch = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const updateLine = (index, key, value) => setForm((current) => ({ ...current, lineas: current.lineas.map((line, i) => i === index ? { ...line, [key]: value } : line) }));

  const handleSave = async () => {
    if (!empresaId || locked) return;
    const lines = calculatedLines.filter((line) => line.descripcion.trim());
    if (!form.cliente_nombre.trim()) { setMessage("Seleccioná o ingresá el cliente."); return; }
    if (!form.fecha || (form.fecha_vencimiento && form.fecha_vencimiento < form.fecha)) { setMessage("Revisá la fecha de cotización y su vigencia."); return; }
    if (!lines.length) { setMessage("Agregá al menos una línea."); return; }
    if (lines.some((line) => !Number.isFinite(Number(line.cantidad)) || Number(line.cantidad) <= 0 || !Number.isFinite(Number(line.precio_unitario)) || Number(line.precio_unitario) < 0 || !Number.isFinite(Number(line.descuento)) || Number(line.descuento) < 0 || Number(line.descuento) > Number(line.cantidad) * Number(line.precio_unitario))) { setMessage("Revisá cantidades, precios y descuentos de las líneas."); return; }
    setSaving(true); setMessage("");
    try {
      const id = await saveQuote(empresaId, { ...form, id: cotizacionId || form.id, subtotal: taxableBase, total_gravado: taxableBase, total, lineas: lines });
      const data = await getQuote(empresaId, id);
      const loaded = { ...initialForm(), ...data, lineas: data.lineas || [] };
      setForm(loaded); setSavedSnapshot(JSON.stringify(loaded)); setEditing(false); setMessage("Cotización guardada.");
    } catch (error) { setMessage(error.message || "No se pudo guardar la cotización."); }
    finally { setSaving(false); }
  };

  const runWorkflow = async (task) => {
    setWorkflowBusy(true); setMessage("");
    try { await task(); }
    catch (error) { setMessage(error.message || "No se pudo completar la operación."); }
    finally { setWorkflowBusy(false); }
  };
  const reloadQuote = async () => {
    const data=await getQuote(empresaId,quoteId);
    const loaded={...initialForm(),...data,lineas:data.lineas||[]};
    setForm(loaded);setSavedSnapshot(JSON.stringify(loaded));
  };
  return <div className="av091-quote-form space-y-3">{formatoOpen&&<DocumentoVistaModal documento={{...form,lineas:calculatedLines}} tipo="cotizacion" empresa={empresaActiva} totals={{subtotal,descuentos:discounts,impuestos:taxTotal,total}} onClose={()=>setFormatoOpen(false)}/>}
    <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div><p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">COTIZACIÓN DE VENTA</p><div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-black text-slate-950">{form.numero || "Nueva cotización"}</h1><span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black uppercase text-slate-600">{form.estado}</span></div></div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{(!quoteId || editing) && <button type="button" disabled={locked || !empresaId} onClick={handleSave} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-black text-white shadow-sm disabled:opacity-50">{saving ? "Guardando..." : "Guardar cotización"}</button>}{quoteId && !loadError && !loading && <>
      {form.estado === "borrador" && <button disabled={loading || saving || workflowBusy || editing} onClick={() => {
        if(JSON.stringify(form)!==savedSnapshot){setMessage("Guardá los cambios antes de enviar la cotización.");return;}
        setEmailOpen(true);
      }} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white">Enviar cotización</button>}
      {["borrador", "enviada"].includes(form.estado) && <button disabled={saving || workflowBusy || emailOpen} onClick={() => runWorkflow(async () => {
        await changeQuoteState(empresaId, quoteId, "borrador"); await reloadQuote(); setEditing(true);
      })} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600">Restablecer a borrador</button>}
      {form.estado === "enviada" && <button disabled={workflowBusy || emailOpen} onClick={() => runWorkflow(async () => {
        await changeQuoteState(empresaId, quoteId, "cancelada"); await reloadQuote(); setEditing(false);
      })} className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-bold text-rose-600">Cancelar cotización</button>}
      {form.estado === "enviada" && <button disabled={workflowBusy || emailOpen} onClick={() => setActionModal("confirmar")} className="rounded-xl bg-cyan-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Confirmar</button>}
      {form.estado === "aceptada" && <><button disabled={workflowBusy} onClick={() => setActionModal("crear")} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white">Crear factura</button><button disabled={workflowBusy} onClick={() => setActionModal("subir")} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700">Subir factura</button></>}
</>}<button type="button" onClick={()=>setFormatoOpen(true)} className="rounded-xl border px-4 py-2 text-sm font-bold">Ver PDF</button><button type="button" disabled={saving} onClick={onBack} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-600">Volver</button></div>
      </div>

      {message && <div role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800">{message}</div>}
      {loading && <p className="mt-3 text-sm text-slate-500">Cargando cotización...</p>}
    </section>
    {actionModal && <CotizacionAccionModal key={actionModal} action={actionModal} quote={form} empresaId={empresaId} onClose={() => setActionModal(null)} onConfirmed={reloadQuote} onInvoiceCreated={id => { setActionModal(null); onInvoiceCreated?.(id); }} />}
    <CotizacionCorreoModal open={emailOpen} onClose={()=>setEmailOpen(false)} quote={form} empresa={empresaActiva} onSent={reloadQuote}/>
    <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm [&_input]:!border-0 [&_input]:!bg-transparent [&_input]:!shadow-none [&_button]:!shadow-none">
      <div className="av091-quote-fields">
        <div className="w-full sm:w-[145px]"><span className={labelClass}>Número</span><div className="flex h-8 items-center text-sm font-semibold text-slate-400">{form.numero || "Se asignará al guardar"}</div></div>
        <div className="w-full sm:w-[270px]"><ClientePicker contacts={contacts} form={form} disabled={locked} onCreate={onOpenContacts} onChange={(contact) => setForm((current) => ({ ...current, cliente_id: contact.id, cliente_nombre: contact.nombre || "", cliente_documento: contact.numero_documento || contact.nit || contact.dui || "", cliente_nrc: contact.nrc || "", cliente_correo: contact.correo_electronico || contact.correo || "", cliente_telefono: contact.telefono || "", cliente_direccion: contact.direccion_completa || contact.direccion || [contact.calle, contact.complemento_direccion, contact.ciudad, contact.estado_provincia].filter(Boolean).join(", ") }))} /></div>
        <div className="w-full sm:w-[180px]">
          <TerminoPagoPicker
            options={paymentTermOptions(paymentTerms).concat(form.termino_pago_id && !paymentTerms.some((term) => term.id === form.termino_pago_id) ? [{ value: form.termino_pago_id, label: form.termino_pago_nombre || "Término guardado (inactivo)" }] : [])}
            value={form.termino_pago_id || ""}
            disabled={locked}
            onChange={(value) => {
              const term = paymentTerms.find((item) => item.id === value);
              setForm((current) => ({ ...current, termino_pago_id: term?.id || null, termino_pago_nombre: term?.nombre || "", dias_credito: Number(term?.dias_credito || 0) }));
            }}
          />
          {form.termino_pago_id && <p className="text-[10px] font-semibold leading-3 text-slate-400">{Number(form.dias_credito || 0) === 0 ? "Contado" : `${form.dias_credito} días de crédito`}</p>}
        </div>
        <div className="w-full sm:w-[190px] [&>div]:!flex-col [&>div]:!items-start [&>div]:!gap-0 [&>div]:!py-0 [&>div>div]:!ml-0 [&>div>div]:!w-full [&_label]:!text-[10px] [&_label]:!font-black [&_label]:!uppercase [&_label]:!text-slate-500 [&_input]:!w-full [&_input]:!h-8 [&_input]:!text-left"><FechaVentaField label="Fecha de cotización" value={form.fecha} onChange={(value) => patch("fecha", value)} disabled={locked} /></div>
        <div className="w-full sm:w-[190px] [&>div]:!flex-col [&>div]:!items-start [&>div]:!gap-0 [&>div]:!py-0 [&>div>div]:!ml-0 [&>div>div]:!w-full [&_label]:!text-[10px] [&_label]:!font-black [&_label]:!uppercase [&_label]:!text-slate-500 [&_input]:!w-full [&_input]:!h-8 [&_input]:!text-left"><FechaVentaField label="Válida hasta" value={form.fecha_vencimiento} onChange={(value) => patch("fecha_vencimiento", value)} disabled={locked} placeholder="Sin fecha definida" /></div>

      </div><details className="av091-quote-more"><summary>Más datos del cliente y referencia</summary><div className="av091-quote-fields">        <label className="w-full sm:w-[180px]"><span className={labelClass}>Referencia del cliente</span><input disabled={locked} value={form.referencia || ""} onChange={(event) => patch("referencia", event.target.value)} placeholder="Referencia / solicitud" className={fieldClass} style={fieldStyle} /></label>
        <label className="w-full sm:w-[260px]"><span className={labelClass}>Nombre del cliente</span><input disabled={locked} value={form.cliente_nombre || ""} onChange={(event) => setForm((current) => ({ ...current, cliente_id: null, cliente_nombre: event.target.value }))} placeholder="Cliente / receptor" className={fieldClass} style={fieldStyle} /></label>
        <label className="w-full sm:w-[560px]"><span className={labelClass}>Dirección del cliente</span><input disabled={locked} value={form.cliente_direccion || ""} onChange={(event) => patch("cliente_direccion", event.target.value)} placeholder="Dirección del cliente" className={fieldClass} style={fieldStyle} /></label>
        {[['cliente_documento', 'Documento del cliente'], ['cliente_nrc', 'NRC'], ['cliente_correo', 'Correo'], ['cliente_telefono', 'Teléfono']].map(([key, label]) => <label key={key} className={`w-full ${key === "cliente_correo" ? "sm:w-[250px]" : key === "cliente_telefono" ? "sm:w-[140px]" : "sm:w-[150px]"}`}><span className={labelClass}>{label}</span><input disabled={locked} type={key === 'cliente_correo' ? 'email' : 'text'} value={form[key] || ""} onChange={(event) => patch(key, event.target.value)} placeholder="Sin especificar" className={fieldClass} style={fieldStyle} /></label>)}</div></details>
    </section>
    <AvisoStockVenta stock={stock} cotizacion/>
      <section className="av091-quote-lines relative overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-visible"><table className="w-full text-sm"><thead className="bg-slate-50 text-[10px] font-black uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3 text-left">Producto / descripción</th><th className="px-3 py-3 text-left">Cantidad</th><th className="px-3 py-3 text-left">Unidad</th><th className="px-3 py-3 text-left">Precio de venta</th><th className="px-3 py-3 text-left">Impuestos</th><th className="px-3 py-3 text-left">Descuento ($)</th><th className="px-4 py-3 text-right">Total</th><th /></tr></thead><tbody>
        {calculatedLines.map((line, index) => <tr key={index} className="border-t border-slate-100"><td data-label="Producto / descripción" className="min-w-[230px] px-4 py-2"><ProductoVentaPicker displayLabel={line.descripcion} products={products.filter(esProductoVenta)} value={line.producto_id} disabled={locked} onChange={(product) => {
            const ids = Array.isArray(product.impuesto_venta_ids) ? product.impuesto_venta_ids : product.impuesto_venta_id ? [product.impuesto_venta_id] : [];
            const unit = units.find((item) => item.id === product.unidad_medida_id);
            const snapshots = taxes.filter((tax) => ids.includes(tax.id)).map((tax) => ({ ...tax }));
            setForm((current) => ({ ...current, lineas: current.lineas.map((item, i) => i === index ? { ...item, producto_id: product.id, codigo: product.referencia || null, descripcion: product.nombre, precio_unitario: getProductSalePrice(product), unidad_medida_id: unit?.id || null, unidad_medida: unit?.nombre || "Unidad", impuesto_ids: snapshots.map((tax) => tax.id), impuestos_snapshot: snapshots } : item) }));
          }} /></td>
          <td data-label="Cantidad" className="w-28 px-3 py-2"><div className="av091-step"><button type="button" aria-label={`Disminuir cantidad línea ${index+1}`} disabled={locked} onClick={()=>updateLine(index,"cantidad",Math.max(0,Number(line.cantidad||0)-1))}>−</button><input aria-label={`Cantidad línea ${index + 1}`} disabled={locked} type="number" min="0" step="0.01" value={line.cantidad} onChange={(event) => updateLine(index, "cantidad", event.target.value)} className={fieldClass} style={fieldStyle} /><button type="button" aria-label={`Aumentar cantidad línea ${index+1}`} disabled={locked} onClick={()=>updateLine(index,"cantidad",Number(line.cantidad||0)+1)}>+</button></div></td>
          <td data-label="Unidad" className="w-32 px-3 py-2"><UnidadMedidaPicker units={units.concat(line.unidad_medida_id && !units.some((unit) => unit.id === line.unidad_medida_id) ? [{ id: line.unidad_medida_id, nombre: line.unidad_medida }] : [])} value={line.unidad_medida_id} disabled={locked} onChange={(unit) => setForm((current) => ({ ...current, lineas: current.lineas.map((item, i) => i === index ? { ...item, unidad_medida_id: unit.id, unidad_medida: unit.nombre } : item) }))} /></td>
          <td data-label="Precio" className="w-28 px-3 py-2"><input aria-label={`precio_unitario línea ${index+1}`} disabled={locked} type="number" step="0.01" min="0" value={line.precio_unitario} onChange={event=>updateLine(index,"precio_unitario",event.target.value)} className={fieldClass} style={fieldStyle}/></td>
          <td data-label="Impuestos" className="w-44 px-3 py-2"><ImpuestosCompraPicker taxes={taxes.concat((line.impuestos_snapshot || []).filter((tax) => !taxes.some((current) => current.id === tax.id)))} selectedIds={line.impuesto_ids || []} disabled={locked} onChange={(taxData) => setForm((current) => ({ ...current, lineas: current.lineas.map((item, i) => i === index ? { ...item, ...taxData } : item) }))} /></td>
          <td data-label="Descuento" className="w-28 px-3 py-2"><input aria-label={`descuento línea ${index+1}`} disabled={locked} type="number" step="0.01" min="0" value={line.descuento} onChange={event=>updateLine(index,"descuento",event.target.value)} className={fieldClass} style={fieldStyle}/></td>
          <td data-label="Importe" className="px-4 py-2 text-right font-black text-slate-800">{money(line.total)}</td><td className="px-3 py-2"><button type="button" disabled={locked} aria-label={`Eliminar línea ${index + 1}`} onClick={() => patch("lineas", form.lineas.filter((_, i) => i !== index))} className="text-lg text-rose-500 disabled:opacity-40">×</button></td>
        </tr>)}
      </tbody></table></div>
      <div className="border-t border-slate-100 px-4 py-3"><button type="button" disabled={locked} onClick={() => patch("lineas", [...form.lineas, emptyLine()])} className="rounded-lg bg-cyan-50 px-3 py-2 text-xs font-black text-cyan-700 disabled:opacity-40">Agregar línea</button></div>
    </section>
    <section className="av091-quote-summary grid gap-6 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm lg:grid-cols-[1fr_360px]">
      <label><span className={labelClass}>Observaciones de la cotización</span><textarea disabled={locked} value={form.observaciones || ""} onChange={(event) => patch("observaciones", event.target.value)} rows={2} placeholder="Condiciones y observaciones para el cliente..." className="w-full resize-y border-0 bg-transparent px-0 py-1 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:ring-0" /></label>
      <div className="space-y-3 text-sm"><div className="flex justify-between text-slate-500"><span>Importe de las líneas</span><span>{money(subtotal)}</span></div><div className="flex justify-between text-slate-500"><span>Descuentos</span><span>{money(discounts)}</span></div><div className="flex justify-between text-slate-500"><span>Impuestos incluidos</span><span>{money(taxTotal - extraTaxes)}</span></div><div className="flex justify-between text-slate-500"><span>Impuestos adicionales</span><span>{money(extraTaxes)}</span></div><div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-black text-slate-950"><span>Total cotización</span><span>{money(total)}</span></div></div>
    </section>
  </div>;
}
