import { ui } from "../styles/cajaChicaStyles";
import { money } from "../utils/cajaChicaUtils";

export default function HistorialCajaChicaModal({ model }) {
 const { correlativo, historial, cargandoHistorial, mostrarHistorial, cargarHistorial, cerrarHistorial, cargarLiquidacionEnPantalla }=model;
 return <>
{mostrarHistorial && (
        <div style={ui.modalOverlay} onClick={cerrarHistorial}>
          <div style={ui.modal} onClick={(e) => e.stopPropagation()}>
            <div style={ui.modalHeader}>
              <h3 style={{ margin: 0, color: "#574866" }}>Historial de caja chica</h3>
              <button style={ui.btnClose} onClick={cerrarHistorial}>
                ✖
              </button>
            </div>

            <div style={{ marginBottom: 12 }}>
              <button style={ui.btnSecondary} onClick={cargarHistorial}>
                Actualizar historial
              </button>
            </div>

            {cargandoHistorial && <p>Cargando...</p>}

            {!cargandoHistorial && historial.length === 0 && (
              <p>No hay liquidaciones guardadas.</p>
            )}

            <div style={ui.historialGrid}>
              {historial.map((liq) => (
                <div key={liq.id} style={ui.historialCard}>
                  <div style={ui.historialTitle}>{liq.correlativo}</div>
                  <div style={ui.historialText}>
                    {liq.fecha_desde || liq.fecha} al {liq.fecha_hasta || liq.fecha}
                  </div>
                  <div style={ui.historialText}>
                    Cierre: $ {money(liq.efectivo_contado_cierre)}
                  </div>

                  <div style={ui.historialActions}>
                    <button
                      style={ui.btnOutlinePrimary}
                      onClick={() => cargarLiquidacionEnPantalla(liq)}
                    >
                      Cargar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
</>;
}
