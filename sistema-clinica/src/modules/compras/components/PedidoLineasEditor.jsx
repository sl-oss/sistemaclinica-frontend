import ProductoCompraPicker, {
  getProductPurchasePrice,
} from "./ProductoCompraPicker";
import ReservaParaPicker from "./ReservaParaPicker";
import UnidadMedidaPicker from "./UnidadMedidaPicker";
import ImpuestosCompraPicker from "./ImpuestosCompraPicker";
import { EMPTY_PRODUCT_LINE } from "../utils/comprasConstants";
import { money } from "../utils/calculosCompra";

function uid() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
}

function productUnitId(product) {
  return (
    product?.unidad_medida_id ||
    product?.unidad_id ||
    product?.uom_id ||
    null
  );
}

function productUnitName(product, safeUnits) {
  const id = productUnitId(product);
  const unit = safeUnits.find((item) => String(item.id) === String(id));

  return (
    unit?.nombre ||
    product?.unidad_medida_nombre ||
    product?.unidad_nombre ||
    ""
  );
}

export default function PedidoLineasEditor({
  lines,
  products,
  contacts,
  patients,
  taxes,
  units,
  onChange,
  disabled = false,
}) {
  const safeLines = Array.isArray(lines) ? lines : [];
  const safeProducts = Array.isArray(products) ? products : [];
  const safeContacts = Array.isArray(contacts) ? contacts : [];
  const safePatients = Array.isArray(patients) ? patients : [];
  const safeTaxes = Array.isArray(taxes) ? taxes : [];
  const safeUnits = Array.isArray(units) ? units : [];

  const addProduct = () => {
    onChange([...safeLines, { ...EMPTY_PRODUCT_LINE, temp_id: uid() }]);
  };

  const addTextLine = (type) => {
    onChange([
      ...safeLines,
      {
        temp_id: uid(),
        tipo_linea: type,
        descripcion: "",
        subtotal: 0,
        descuento_total: 0,
        impuesto_total: 0,
        total: 0,
      },
    ]);
  };

  const updateLine = (index, patch) => {
    onChange(
      safeLines.map((line, lineIndex) =>
        lineIndex === index ? { ...line, ...patch } : line
      )
    );
  };

  const removeLine = (index) => {
    onChange(safeLines.filter((_, lineIndex) => lineIndex !== index));
  };

  const selectProduct = (index, product) => {
    const taxIds = Array.isArray(product.impuesto_compra_ids)
      ? product.impuesto_compra_ids
      : product.impuesto_compra_id
        ? [product.impuesto_compra_id]
        : [];

    const taxSnapshots = safeTaxes
      .filter((tax) => taxIds.includes(tax.id))
      .map((tax) => ({
        id: tax.id,
        nombre: tax.nombre,
        importe: Number(tax.importe ?? tax.porcentaje ?? tax.tasa ?? 0),
        incluido_precio: Boolean(
          tax.incluido_precio ??
          tax.precio_incluye_impuesto ??
          tax.incluido
        ),
      }));

    updateLine(index, {
      producto_id: product.id,
      producto_nombre: product.nombre,
      descripcion: "",
      unidad_medida_id: productUnitId(product),
      unidad_medida_nombre: productUnitName(product, safeUnits),
      precio_unitario: getProductPurchasePrice(product),
      impuesto_ids: taxIds,
      impuestos_snapshot: taxSnapshots,
    });
  };

  return (
    <section className="ac091-lines relative z-30 overflow-visible rounded-2xl border border-slate-200 bg-white">
      <div className="overflow-visible">
        <table className="w-full min-w-[1180px] border-collapse overflow-visible text-sm">
          <thead>
            <tr className="bg-slate-950 text-white">
              <th className="px-3 py-3 text-left text-xs font-black">
                Producto
              </th>
              <th className="px-3 py-3 text-left text-xs font-black">
                Unidad
              </th>
              <th className="px-3 py-3 text-left text-xs font-black">
                Reservado para
              </th>
              <th className="px-3 py-3 text-right text-xs font-black">
                Cantidad
              </th>
              <th className="px-3 py-3 text-right text-xs font-black">
                Precio
              </th>
              <th className="px-3 py-3 text-right text-xs font-black">
                Descuento
              </th>
              <th className="px-3 py-3 text-left text-xs font-black">
                Impuestos
              </th>
              <th className="px-3 py-3 text-right text-xs font-black">
                Importe
              </th>
              <th className="w-10 px-2 py-3" />
            </tr>
          </thead>

          <tbody className="overflow-visible divide-y divide-slate-100">
            {safeLines.map((line, index) => {
              if (line.tipo_linea === "seccion") {
                return (
                  <tr key={line.id || line.temp_id} className="relative overflow-visible">
                    <td colSpan={8} className="px-3 py-2">
                      <div className="max-w-2xl">
                        <input
                          disabled={disabled}
                          value={line.descripcion || ""}
                          onChange={(event) =>
                            updateLine(index, {
                              descripcion: event.target.value,
                            })
                          }
                          placeholder="Nombre de la sección..."
                          className="h-8 w-full bg-transparent px-0 text-sm font-semibold text-slate-800 outline-none placeholder:text-slate-400 focus:ring-0"
                          style={{
                            border: "none",
                            borderRadius: 0,
                            boxShadow: "none",
                          }}
                        />
                      </div>
                    </td>

                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeLine(index)}
                        className="text-sm text-rose-500"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                );
              }

              if (line.tipo_linea === "nota") {
                return (
                  <tr key={line.id || line.temp_id} className="relative overflow-visible">
                    <td colSpan={8} className="px-3 py-2">
                      <div className="max-w-3xl">
                        <textarea
                          disabled={disabled}
                          rows={2}
                          value={line.descripcion || ""}
                          onChange={(event) =>
                            updateLine(index, {
                              descripcion: event.target.value,
                            })
                          }
                          placeholder="Escribí una nota para el proveedor..."
                          className="w-full resize-none bg-transparent px-0 py-1 text-sm font-normal text-slate-700 outline-none placeholder:text-slate-400 focus:ring-0"
                          style={{
                            border: "none",
                            borderRadius: 0,
                            boxShadow: "none",
                          }}
                        />
                      </div>
                    </td>

                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeLine(index)}
                        className="text-sm text-rose-500"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                );
              }

              return (
                <tr key={line.id || line.temp_id} className="relative overflow-visible">
                  <td data-label="Producto" className="relative overflow-visible px-3 py-3 align-top">
                    <ProductoCompraPicker
                      products={safeProducts}
                      value={line.producto_id ?? null}
                      disabled={disabled}
                      onChange={(product) => selectProduct(index, product)}
                    />
                  </td>

                  <td data-label="Unidad" className="relative overflow-visible px-3 py-3 align-top">
                    <UnidadMedidaPicker
                      units={safeUnits}
                      value={line.unidad_medida_id ?? null}
                      disabled={disabled}
                      onChange={(unit) =>
                        updateLine(index, {
                          unidad_medida_id: unit.id,
                          unidad_medida_nombre: unit.nombre,
                        })
                      }
                    />
                  </td>

                  <td data-label="Reservado para" className="relative overflow-visible px-3 py-3 align-top">
                    <ReservaParaPicker
                      disabled={disabled}
                      contacts={safeContacts}
                      patients={safePatients}
                      value={{
                        tipo: line.reservado_tipo,
                        id: line.reservado_id,
                        nombre: line.reservado_nombre,
                        origen: line.reservado_origen,
                      }}
                      onChange={(reservation) =>
                        updateLine(index, {
                          reservado_tipo: reservation.tipo,
                          reservado_id: reservation.id,
                          reservado_nombre: reservation.nombre,
                          reservado_origen: reservation.origen,
                        })
                      }
                    />
                  </td>

                  <td data-label="Cantidad" className="px-3 py-3 align-top">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={disabled}
                      value={line.cantidad ?? ""}
                      onChange={(event) =>
                        updateLine(index, {
                          cantidad: event.target.value,
                        })
                      }
                      className="h-9 w-24 bg-transparent px-0 text-right text-sm font-medium outline-none focus:ring-0"
                      style={{
                        borderTop: "none",
                        borderLeft: "none",
                        borderRight: "none",
                        borderBottom: "1px solid rgb(226 232 240)",
                        borderRadius: 0,
                        boxShadow: "none",
                      }}
                    />
                  </td>

                  <td data-label="Precio" className="px-3 py-3 align-top">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={disabled}
                      value={line.precio_unitario ?? ""}
                      onChange={(event) =>
                        updateLine(index, {
                          precio_unitario: event.target.value,
                        })
                      }
                      className="h-9 w-28 bg-transparent px-0 text-right text-sm font-medium outline-none focus:ring-0"
                      style={{
                        borderTop: "none",
                        borderLeft: "none",
                        borderRight: "none",
                        borderBottom: "1px solid rgb(226 232 240)",
                        borderRadius: 0,
                        boxShadow: "none",
                      }}
                    />
                  </td>

                  <td data-label="Descuento" className="px-3 py-3 align-top">
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        disabled={disabled}
                        value={line.descuento_porcentaje ?? ""}
                        onChange={(event) =>
                          updateLine(index, {
                            descuento_porcentaje: event.target.value,
                          })
                        }
                        className="h-9 w-20 bg-transparent px-0 pr-4 text-right text-sm font-medium outline-none focus:ring-0"
                        style={{
                          borderTop: "none",
                          borderLeft: "none",
                          borderRight: "none",
                          borderBottom: "1px solid rgb(226 232 240)",
                          borderRadius: 0,
                          boxShadow: "none",
                        }}
                      />
                      <span className="absolute right-0 top-2.5 text-[10px] text-slate-400">
                        %
                      </span>
                    </div>
                  </td>

                  <td data-label="Impuestos" className="px-3 py-3 align-top">
                    <ImpuestosCompraPicker
                      taxes={safeTaxes}
                      selectedIds={line.impuesto_ids || []}
                      disabled={disabled}
                      onChange={(taxData) =>
                        updateLine(index, taxData)
                      }
                    />
                  </td>

                  <td data-label="Importe" className="px-3 py-3 text-right align-top">
                    <span className="inline-block min-w-24 py-2 text-sm font-semibold text-slate-900">
                      {money(line.total)}
                    </span>
                  </td>

                  <td data-label="Acciones" className="px-2 py-3 text-right align-top">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => removeLine(index)}
                      className="grid h-8 w-8 place-items-center text-sm text-rose-500"
                    >
                      ×
                    </button>
                  </td>
                </tr>
              );
            })}

            {!safeLines.length && (
              <tr>
                <td
                  colSpan={9}
                  className="px-4 py-8 text-center text-sm font-medium text-slate-400"
                >
                  Agregá el primer producto, una sección o una nota.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-slate-100 px-3 py-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={addProduct}
          className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white"
        >
          + Agregar producto
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => addTextLine("seccion")}
          className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-950"
        >
          + Agregar sección
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => addTextLine("nota")}
          className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-950"
        >
          + Agregar nota
        </button>
      </div>
    </section>
  );
}