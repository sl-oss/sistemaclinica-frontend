import "./styles/atlasCompras091.css";
import ComprobantesRetencionPage from './pages/ComprobantesRetencionPage';
import { useEffect, useState } from "react";
import ComprasHeader from "./components/ComprasHeader";
import PedidosCompraPage from "./pages/PedidosCompraPage";
import PedidoCompraDetallePage from "./pages/PedidoCompraDetallePage";
import FacturasProveedorPage from "./pages/FacturasProveedorPage";
import ListasPreciosPage from "./pages/ListasPreciosPage";
import TerminosPagoPage from "./pages/TerminosPagoPage";
import ContabilidadCuentasPorCobrarPage from "../contabilidad/ContabilidadCuentasPorCobrarPage";
import ContabilidadPagosCxCPage from "../contabilidad/ContabilidadPagosCxCPage";

export default function ComprasPage({
  empresaActiva,
  onOpenContacts,
  onOpenInventoryReceipt,
  onOpenPurchaseAuthorizationSignature,
  initialPurchaseOrderId = null,
  onInitialPurchaseOrderOpened,
}) {
  const [activeView, setActiveView] = useState("pedidos");
  const [mode, setMode] = useState("list");
  const [pedidoId, setPedidoId] = useState(null);
  const [facturaIdToOpen, setFacturaIdToOpen] = useState(null);
  const [facturaOpenToken, setFacturaOpenToken] = useState(0);
  const [facturaDraft, setFacturaDraft] = useState(null);

  useEffect(() => {
    if (!initialPurchaseOrderId) return;
    setActiveView("pedidos");
    setPedidoId(initialPurchaseOrderId);
    setMode("detail");
    onInitialPurchaseOrderOpened?.(initialPurchaseOrderId);
  }, [initialPurchaseOrderId, onInitialPurchaseOrderOpened]);

  const openOrder = (id) => {
    setPedidoId(id);
    setMode("detail");
  };

  const createOrder = () => {
    setPedidoId(null);
    setMode("detail");
  };

  if (activeView === "pedidos" && mode === "detail") {
    return (
      <div className="ac091-scope"><PedidoCompraDetallePage
        empresaActiva={empresaActiva}
        pedidoId={pedidoId}
        onBack={() => {
          setPedidoId(null);
          setMode("list");
        }}
        onOpenContacts={onOpenContacts}
        onOpenInventoryReceipt={onOpenInventoryReceipt}
        onOpenPurchaseAuthorizationSignature={onOpenPurchaseAuthorizationSignature}
        onCreateSupplierInvoice={(draft) => {
          setFacturaDraft(draft);
          setFacturaIdToOpen(null);
          setFacturaOpenToken((value) => value + 1);
          setPedidoId(null);
          setMode("list");
          setActiveView("facturas-proveedor");
        }}
      /></div>
    );
  }

  return (
    <div className="ac091-scope space-y-3">
      <ComprasHeader
        activeView={activeView}
        onChange={(view) => {
          setActiveView(view);
          setMode("list");
          setPedidoId(null);
        }}
      />

      {activeView === "pedidos" && (
        <PedidosCompraPage
          empresaActiva={empresaActiva}
          onCreate={createOrder}
          onOpen={openOrder}
        />
      )}

      {activeView === "facturas-proveedor" && (
        <FacturasProveedorPage
          empresaActiva={empresaActiva}
          invoiceIdToOpen={facturaIdToOpen}
          invoiceOpenToken={facturaOpenToken}
          initialDraft={facturaDraft}
          initialDraftToken={facturaOpenToken}
          onDraftConsumed={() => setFacturaDraft(null)}
          onOpenPayments={(contexto) => {
            setActiveView("pagos-salientes");
            setMode("list");
            setPedidoId(contexto || null);
          }}
        />
      )}

      {activeView === "retenciones" && <ComprobantesRetencionPage key={typeof empresaActiva==='object'?empresaActiva?.id:empresaActiva} empresaActiva={empresaActiva}/> }

      {activeView === "cuentas-por-pagar" && (
        <ContabilidadCuentasPorCobrarPage
          empresaActiva={empresaActiva}
          tipoOperacion="saliente"
          origenModuloInicial="compras"
          titulo="Cuentas por pagar"
        />
      )}

      {activeView === "pagos-salientes" && (
        <ContabilidadPagosCxCPage
          empresaActiva={empresaActiva}
          tipoOperacion="saliente"
          origenModuloInicial="compras"
          titulo="Pagos salientes"
          onOpenInvoice={(facturaId) => {
            setPedidoId(null);
            setFacturaIdToOpen(facturaId);
            setFacturaOpenToken((value) => value + 1);
            setActiveView("facturas-proveedor");
            setMode("list");
          }}
          contextoNavegacion={
            pedidoId
              ? {
                  id: pedidoId?.cuentaId || pedidoId?.id || pedidoId,
                  pagoId: pedidoId?.pagoId || null,
                  ts: Date.now(),
                }
              : null
          }
        />
      )}

      {activeView === "listas-precios" && <ListasPreciosPage />}

      {activeView === "terminos-pago" && (
        <TerminosPagoPage empresaActiva={empresaActiva} />
      )}
    </div>
  );
}
