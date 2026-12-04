import './styles/atlasVentas091.css';
import DocumentosVentaPage from './pages/DocumentosVentaPage';
import FacturaVentaDetallePage from "./pages/FacturaVentaDetallePage";
import { useState } from "react";
import VentasHeader from "./components/VentasHeader";
import CotizacionesVentaPage from "./pages/CotizacionesVentaPage";
import CotizacionVentaDetallePage from "./pages/CotizacionVentaDetallePage";
import ContabilidadCuentasPorCobrarPage from "../contabilidad/ContabilidadCuentasPorCobrarPage";
import ContabilidadPagosCxCPage from "../contabilidad/ContabilidadPagosCxCPage";

function PendingView({ title }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><p className="text-xs font-black uppercase tracking-widest text-cyan-700">VENTAS</p><h2 className="mt-2 text-xl font-black text-slate-900">{title}</h2><p className="mt-2 text-sm text-slate-500">Estructura reservada para la siguiente etapa.</p></div>;
}

export default function VentasPage({ empresaActiva, onOpenContacts }) {
  const [notaInicial,setNotaInicial]=useState(null);
  const [pagoContexto,setPagoContexto]=useState(null);
  const [invoicePayment,setInvoicePayment]=useState(false);
  const [sourceQuoteId, setSourceQuoteId] = useState(null);
  const [facturaId, setFacturaId] = useState(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const openInvoice = (id, pay = false) => { setInvoicePayment(pay === true); setSourceQuoteId(null); setFacturaId(id); setInvoiceOpen(true); setActiveView("documentos"); };
  const [activeView, setActiveView] = useState("cotizaciones");
  const [mode, setMode] = useState("list");
  const [cotizacionId, setCotizacionId] = useState(null);

  if (invoiceOpen) return <div className="av091-scope"><FacturaVentaDetallePage empresaActiva={empresaActiva} facturaId={facturaId} cotizacionId={sourceQuoteId} openPayment={invoicePayment} onOpenPayment={p=>{setPagoContexto({pagoId:p.id,action:"ver_pago",ts:Date.now()});setInvoiceOpen(false);setActiveView("cobros");}} onBack={() => setInvoiceOpen(false)} onCreated={openInvoice} onOpenNota={spec=>{setInvoiceOpen(false);setActiveView("documentos");setNotaInicial(spec);}} /></div>;

  if (activeView === "cotizaciones" && mode === "detail") return <div className="av091-scope"><CotizacionVentaDetallePage empresaActiva={empresaActiva} cotizacionId={cotizacionId} onInvoiceCreated={openInvoice} onUploadInvoice={(id) => { setSourceQuoteId(id); setFacturaId(null); setInvoiceOpen(true); }} onOpenContacts={onOpenContacts} onBack={() => { setCotizacionId(null); setMode("list"); }} /></div>;

  return <div className="av091-scope space-y-3">
    <VentasHeader activeView={activeView} onChange={(view) => { setActiveView(view); setMode("list"); setCotizacionId(null); }} />
    {activeView === "cotizaciones" && <CotizacionesVentaPage empresaActiva={empresaActiva} onCreate={() => { setCotizacionId(null); setMode("detail"); }} onOpen={(id) => { setCotizacionId(id); setMode("detail"); }} />}
    {['ventas','documentos'].includes(activeView) && <DocumentosVentaPage key={typeof empresaActiva==='object'?empresaActiva?.id:empresaActiva} empresaActiva={empresaActiva} onOpen={openInvoice} onImport={() => openInvoice(null)} inicial={notaInicial} onConsumed={()=>setNotaInicial(null)}/>}
    {activeView === "cuentas-por-cobrar" && <div className="av091-operation"><ContabilidadCuentasPorCobrarPage empresaActiva={empresaActiva} tipoOperacion="entrante" origenModuloInicial="ventas" titulo="Cuentas por cobrar" /></div>}
    {activeView === "cobros" && <div className="av091-operation"><ContabilidadPagosCxCPage contextoNavegacion={pagoContexto} empresaActiva={empresaActiva} tipoOperacion="entrante" origenModuloInicial="ventas" titulo="Cobros recibidos" /></div>}
    {activeView === "terminos-pago" && <PendingView title="Términos de pago de ventas" />}
  </div>;
}
