import { ui } from "../styles/cajaChicaStyles";

export default function DocumentoCajaChicaModal({ model }) {
 const { modalGasto, cerrarModalGasto, actualizarModalGasto, guardarGastoModal }=model;
 return <>
{modalGasto.open && (
        <div style={ui.modalOverlay} onClick={cerrarModalGasto}>
          <div style={ui.modalDocumento} onClick={(e) => e.stopPropagation()}>
            <div style={ui.modalHeader}>
              <h3 style={{ margin: 0, color: "#574866" }}>
                {modalGasto.editando ? "Editar documento" : "Agregar documento"}
              </h3>
              <button style={ui.btnClose} onClick={cerrarModalGasto}>
                ✖
              </button>
            </div>

            <div style={ui.modalDocGrid}>
              <div>
                <label style={ui.label}>Tipo de documento</label>
                <input
                  value={modalGasto.gasto.tipoDoc}
                  onChange={(e) => actualizarModalGasto("tipoDoc", e.target.value)}
                  placeholder="Factura, ticket, CCF..."
                />
              </div>

              <div>
                <label style={ui.label}>Fecha</label>
                <input
                  type="date"
                  value={modalGasto.gasto.fecha}
                  onChange={(e) => actualizarModalGasto("fecha", e.target.value)}
                />
              </div>

              <div>
                <label style={ui.label}>No. comprobante</label>
                <input
                  value={modalGasto.gasto.comprobante}
                  onChange={(e) => actualizarModalGasto("comprobante", e.target.value)}
                  placeholder="Número de comprobante"
                />
              </div>

              <div>
                <label style={ui.label}>Proveedor</label>
                <input
                  value={modalGasto.gasto.proveedor}
                  onChange={(e) => actualizarModalGasto("proveedor", e.target.value)}
                  placeholder="Nombre del proveedor"
                />
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <label style={ui.label}>Concepto</label>
                <input
                  value={modalGasto.gasto.concepto}
                  onChange={(e) => actualizarModalGasto("concepto", e.target.value)}
                  placeholder="Descripción del gasto o ingreso"
                />
              </div>

              <div>
                <label style={ui.label}>Ingreso</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={modalGasto.gasto.ingreso}
                  onChange={(e) => actualizarModalGasto("ingreso", e.target.value)}
                  placeholder="0.00"
                />
              </div>

              <div>
                <label style={ui.label}>Egreso</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={modalGasto.gasto.egreso}
                  onChange={(e) => actualizarModalGasto("egreso", e.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>

            <div style={ui.modalActions}>
              <button style={ui.btnPrimary} onClick={guardarGastoModal}>
                Guardar documento
              </button>
              <button style={ui.btnSecondary} onClick={cerrarModalGasto}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
</>;
}
