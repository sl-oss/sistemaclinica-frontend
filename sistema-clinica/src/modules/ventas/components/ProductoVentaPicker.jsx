import { useMemo, useState } from "react";
import ModalShell from "../../compras/components/ModalShell";

export function getProductSalePrice(product) {
  const candidates = [product?.precio_venta];

  const found = candidates.find(
    (value) => value !== null && value !== undefined && value !== ""
  );

  return Number(found || 0);
}

export default function ProductoVentaPicker({
  products = [],
  value,
  onChange,
  disabled = false,
  displayLabel = "",
  onTextChange,
  compact = false,
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const selected =
    products.find((item) => String(item.id) === String(value)) || null;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();

    return products.filter((product) => {
      if (!q) return true;

      return [
        product.nombre,
        product.referencia,
        product.codigo_barras,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [products, query]);

  const choose = (product) => {
    onChange?.(product);
    setQuery("");
    setOpen(false);
    setModalOpen(false);
  };

  return (
    <>
      <div className={`relative z-[70] ${compact ? "min-w-0" : "min-w-[190px]"} overflow-visible`}>
        <input
          disabled={disabled}
          value={open ? query : displayLabel || selected?.nombre || query}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onChange={(event) => { setQuery(event.target.value); onTextChange?.(event.target.value); }}
          placeholder="Buscar producto..."
          className="h-9 w-full bg-transparent px-0 text-sm font-medium text-slate-800 outline-none placeholder:text-slate-400 focus:ring-0 disabled:text-slate-400"
          style={{
            borderTop: "none",
            borderLeft: "none",
            borderRight: "none",
            borderBottom: compact ? "none" : "1px solid rgb(226 232 240)",
            borderRadius: 0,
            boxShadow: "none",
          }}
        />

        {open && (
          <>
            <button
              type="button"
              className="fixed inset-0 z-30 cursor-default"
              onClick={() => setOpen(false)}
              aria-label="Cerrar productos"
            />

            <div className="absolute left-0 top-full z-[100] mt-1 w-[340px] max-w-[85vw] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
              <div className="max-h-56 overflow-y-auto py-1">
                {matches.slice(0, 7).map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => choose(product)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-slate-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-slate-800">
                        {product.nombre}
                      </span>
                      <span className="block truncate text-[11px] text-slate-400">
                        {product.referencia || "Sin referencia"}
                      </span>
                    </span>

                    <span className="shrink-0 text-xs font-semibold text-slate-600">
                      ${getProductSalePrice(product).toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="w-full border-t border-slate-100 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-cyan-700"
              >
                Ver más productos
              </button>
            </div>
          </>
        )}
      </div>

      <ModalShell
        open={modalOpen}
        title="Seleccionar producto"
        onClose={() => setModalOpen(false)}
      >
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar producto..."
          className="mb-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-cyan-400"
        />

        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {matches.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => choose(product)}
              className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-slate-50"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-800">
                  {product.nombre}
                </span>
                <span className="block truncate text-xs text-slate-400">
                  {product.referencia || "Sin referencia"}
                </span>
              </span>

              <span className="text-sm font-semibold text-slate-700">
                ${getProductSalePrice(product).toFixed(2)}
              </span>
            </button>
          ))}
        </div>
      </ModalShell>
    </>
  );
}
