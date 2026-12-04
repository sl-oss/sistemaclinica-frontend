import "./styles/atlasInventario096.css";
import { useEffect, useState } from "react";
import InventarioHeader from "./InventarioHeader";
import ProductosPage from "./Productos/ProductosPage";
import CategoriasPage from "./Configuracion/CategoriasPage";
import UnidadesMedidaPage from "./Configuracion/UnidadesMedidaPage";
import UbicacionesPage from "./Configuracion/UbicacionesPage";
import RecepcionesPage from "./Operaciones/RecepcionesPage";
import RecepcionInventarioFormPage from "./RecepcionInventarioFormPage";
import TrasladosPage from "./Operaciones/TrasladosPage";
import SalidasPage from "./Operaciones/SalidasPage";
import KardexPage from "./Reportes/KardexPage";

export default function InventarioPage({
  empresaActiva,
  initialPurchaseOrderId = null,
  onInitialPurchaseOrderOpened,
}) {
  const [vista, setVista] = useState(() =>
    initialPurchaseOrderId ? "recepcion-form" : "productos"
  );
  const [recepcionId, setRecepcionId] = useState(null);
  const [pedidoCompraId, setPedidoCompraId] = useState(
    initialPurchaseOrderId || null
  );

  useEffect(() => {
    if (!initialPurchaseOrderId) return;

    setRecepcionId(null);
    setPedidoCompraId(initialPurchaseOrderId);
    setVista("recepcion-form");
    onInitialPurchaseOrderOpened?.();
  }, [initialPurchaseOrderId, onInitialPurchaseOrderOpened]);

  const navigate = (nextView) => {
    setRecepcionId(null);
    setPedidoCompraId(null);
    setVista(nextView);
  };

  if (vista === "recepcion-form") {
    return (
      <div className="atlas-inventario096 space-y-3">
        <InventarioHeader vistaActiva="recepciones" onNavigate={navigate} />
        <RecepcionInventarioFormPage
          empresaActiva={empresaActiva}
          pedidoCompraId={pedidoCompraId}
          operacionId={recepcionId}
          onBack={() => navigate("recepciones")}
          onCompleted={() => navigate("recepciones")}
        />
      </div>
    );
  }

  let content = null;

  switch (vista) {
    case "productos":
      content = <ProductosPage empresaActiva={empresaActiva} />;
      break;
    case "categorias":
      content = <CategoriasPage empresaActiva={empresaActiva} />;
      break;
    case "unidades":
      content = <UnidadesMedidaPage empresaActiva={empresaActiva} />;
      break;
    case "ubicaciones":
      content = <UbicacionesPage empresaActiva={empresaActiva} />;
      break;
    case "recepciones":
      content = (
        <RecepcionesPage
          empresaActiva={empresaActiva}
          onOpen={(id) => {
            setPedidoCompraId(null);
            setRecepcionId(id);
            setVista("recepcion-form");
          }}
        />
      );
      break;
    case "traslados":
      content = <TrasladosPage empresaActiva={empresaActiva} />;
      break;
    case "salidas":
      content = <SalidasPage empresaActiva={empresaActiva} />;
      break;
    case "kardex":
      content = <KardexPage empresaActiva={empresaActiva} onOpenReception={(id) => { setPedidoCompraId(null); setRecepcionId(id); setVista("recepcion-form"); }} />;
      break;
    default:
      content = <ProductosPage empresaActiva={empresaActiva} />;
  }

  return (
    <div className="atlas-inventario096 space-y-3">
      <InventarioHeader vistaActiva={vista} onNavigate={navigate} />
      {content}
    </div>
  );
}
