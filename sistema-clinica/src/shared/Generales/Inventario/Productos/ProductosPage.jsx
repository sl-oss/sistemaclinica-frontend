import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../../../../supabaseClient";
import ProductoDetallePage from "./ProductoDetallePage";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

const TYPE_LABEL = {
  bien_fisico: "Bien físico",
  servicio: "Servicio",
  ambos: "Ambos",
};

function getInitials(name) {
  const words = String(name || "P")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!words.length) return "P";
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function money(value) {
  return new Intl.NumberFormat("es-SV", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));
}

function stripProductForDuplicate(product, empresaId) {
  return {
    empresa_id: empresaId,
    nombre: `${product.nombre || "Producto"} (copia)`,
    imagen_url: product.imagen_url || null,
    referencia: product.referencia ? `${product.referencia}-COPIA` : null,
    codigo_barras: null,
    categoria_id: product.categoria_id || null,
    unidad_medida_id: product.unidad_medida_id || null,
    bodega_predeterminada_id: product.bodega_predeterminada_id || null,
    tipo_producto: product.tipo_producto || "bien_fisico",
    se_puede_vender: product.se_puede_vender !== false,
    se_puede_comprar: product.se_puede_comprar !== false,
    se_puede_usar_como_gasto: Boolean(product.se_puede_usar_como_gasto),
    precio_venta: Number(product.precio_venta || 0),
    impuesto_venta_id: product.impuesto_venta_id || null,
    impuesto_venta_ids: Array.isArray(product.impuesto_venta_ids)
      ? product.impuesto_venta_ids
      : product.impuesto_venta_id
        ? [product.impuesto_venta_id]
        : [],
    costo: Number(product.costo || 0),
    impuesto_compra_id: product.impuesto_compra_id || null,
    impuesto_compra_ids: Array.isArray(product.impuesto_compra_ids)
      ? product.impuesto_compra_ids
      : product.impuesto_compra_id
        ? [product.impuesto_compra_id]
        : [],
    precio_editable: Boolean(product.precio_editable),
    politica_facturacion: product.politica_facturacion || "cantidad_facturada",
    cuenta_ingreso_id: product.cuenta_ingreso_id || null,
    cuenta_gasto_costo_id: product.cuenta_gasto_costo_id || null,
    cuenta_costo_id: product.cuenta_costo_id || null,
    cuenta_gasto_id: product.cuenta_gasto_id || null,
    cuenta_inventario_id: product.cuenta_inventario_id || null,
    producto_padre_id: product.producto_padre_id || null,
    metadata: product.metadata || {},
    activo: true,
  };
}

function IconEdit() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.1 2.1 0 0 1 2.97 2.97L8.25 18.04 4 19l.96-4.25L16.862 3.487Z" />
    </svg>
  );
}

function IconCopy() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <rect x="8" y="8" width="11" height="11" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </svg>
  );
}

function IconStatus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <circle cx="12" cy="12" r="8" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5" />
    </svg>
  );
}

function ActionMenu({ open, onToggle, disabled, children, ariaLabel }) {
  const buttonRef = useRef(null);
  const [position, setPosition] = useState({ top: 0, left: 0, openUp: false });

  const calculatePosition = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;

    const menuWidth = 208;
    const estimatedMenuHeight = 245;
    const margin = 12;
    const openUp = rect.bottom + estimatedMenuHeight + 8 > window.innerHeight;

    setPosition({
      top: openUp ? rect.top - 8 : rect.bottom + 8,
      left: Math.min(
        Math.max(margin, rect.right - menuWidth),
        window.innerWidth - menuWidth - margin
      ),
      openUp,
    });
  };

  useEffect(() => {
    if (!open) return undefined;

    calculatePosition();
    const updatePosition = () => calculatePosition();

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  return (
    <div className="relative inline-block text-left">
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation();
          if (!open) calculatePosition();
          onToggle();
        }}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg font-black text-slate-500 shadow-sm transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-50"
        aria-label={ariaLabel}
      >
        {disabled ? "…" : "⋮"}
      </button>

      {open &&
        createPortal(
          <>
            <button
              type="button"
              aria-label="Cerrar menú"
              className="fixed inset-0 z-[90] cursor-default"
              onClick={(event) => {
                event.stopPropagation();
                onToggle(false);
              }}
            />

            <div
              className="fixed z-[100] w-52 rounded-xl border border-slate-200 bg-white p-3 shadow-2xl"
              style={{
                top: `${position.top}px`,
                left: `${position.left}px`,
                transform: position.openUp ? "translateY(-100%)" : "none",
              }}
              onClick={(event) => event.stopPropagation()}
            >
              {children}
            </div>
          </>,
          document.body
        )}
    </div>
  );
}

export default function ProductosPage({ empresaActiva }) {
  const empresaId =
    getEmpresaId(empresaActiva) ||
    JSON.parse(localStorage.getItem("empresa") || "null")?.id;

  const [productos, setProductos] = useState([]);
  const [catalogs, setCatalogs] = useState({
    categorias: [],
    unidades: [],
    bodegas: [],
    impuestosVenta: [],
    impuestosCompra: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilters, setTypeFilters] = useState([]);
  const [usageFilters, setUsageFilters] = useState([]);
  const [statusFilter, setStatusFilter] = useState("activos");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useState("list");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [actionId, setActionId] = useState(null);

  const loadProducts = async () => {
    if (!empresaId) {
      setProductos([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error: loadError } = await supabase
      .schema("erp_core")
      .from("productos")
      .select("*")
      .eq("empresa_id", empresaId)
      .order("nombre", { ascending: true });

    if (loadError) {
      setError(loadError.message || "No se pudieron cargar los productos.");
      setProductos([]);
    } else {
      setProductos(data || []);
    }
    setLoading(false);
  };

  const loadCatalogs = async () => {
    if (!empresaId) {
      setCatalogs({
        categorias: [],
        unidades: [],
        bodegas: [],
        impuestosVenta: [],
        impuestosCompra: [],
      });
      return;
    }

    const [
      categoriasResponse,
      unidadesResponse,
      bodegasResponse,
      impuestosResponse,
    ] = await Promise.all([
      supabase
        .schema("erp_core")
        .from("categorias_productos")
        .select("id,nombre,activo")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_core")
        .from("unidades_medida")
        .select("id,nombre,codigo_mh,simbolo,activo")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_core")
        .from("bodegas")
        .select("id,nombre,tipo_ubicacion,activo")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("nombre", { ascending: true }),

      supabase
        .schema("erp_core")
        .from("impuestos")
        .select(
          "id,nombre,calculo,importe,tipo_impuesto,descripcion,ambito,pais_codigo,pais_nombre,incluido_precio,activo,impuesto_empresas(empresa_id)"
        )
        .eq("activo", true)
        .order("nombre", { ascending: true }),
    ]);

    const responses = [
      ["categorías", categoriasResponse],
      ["unidades de medida", unidadesResponse],
      ["bodegas", bodegasResponse],
      ["impuestos", impuestosResponse],
    ];

    const errors = responses
      .filter(([, response]) => response.error)
      .map(([label, response]) => `${label}: ${response.error.message}`);

    if (errors.length) {
      console.error("Errores cargando catálogos de productos:", errors);
      setError(errors.join(" · "));
    }

    const impuestosEmpresa = (impuestosResponse.data || []).filter((impuesto) =>
      (impuesto.impuesto_empresas || []).some(
        (relation) => String(relation.empresa_id) === String(empresaId)
      )
    );

    setCatalogs({
      categorias: categoriasResponse.data || [],
      unidades: unidadesResponse.data || [],
      bodegas: bodegasResponse.data || [],
      impuestosVenta: impuestosEmpresa.filter((item) =>
        ["ventas", "ambos"].includes(item.tipo_impuesto)
      ),
      impuestosCompra: impuestosEmpresa.filter((item) =>
        ["compras", "ambos"].includes(item.tipo_impuesto)
      ),
    });
  };

  useEffect(() => {
    loadProducts();
    loadCatalogs();
  }, [empresaId]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return productos.filter((product) => {
      if (typeFilters.length && !typeFilters.includes(product.tipo_producto)) return false;
      if (usageFilters.includes("venta") && !product.se_puede_vender) return false;
      if (usageFilters.includes("compra") && !product.se_puede_comprar) return false;
      if (usageFilters.includes("gasto") && !product.se_puede_usar_como_gasto) return false;
      if (statusFilter === "activos" && product.activo === false) return false;
      if (statusFilter === "inactivos" && product.activo !== false) return false;
      if (!query) return true;

      return [
        product.nombre,
        product.referencia,
        product.codigo_barras,
        product.tipo_producto,
        TYPE_LABEL[product.tipo_producto],
        product.precio_venta,
        Number(product.precio_venta || 0).toFixed(2),
        product.costo,
        Number(product.costo || 0).toFixed(2),
        product.se_puede_vender ? "venta vender vendible" : "",
        product.se_puede_comprar ? "compra comprar comprable" : "",
        product.se_puede_usar_como_gasto ? "gasto costo" : "",
        product.activo === false ? "inactivo desactivado" : "activo",
      ]
        .filter((value) => value !== null && value !== undefined)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [productos, search, typeFilters, usageFilters, statusFilter]);

  const totals = useMemo(
    () => ({
      activos: productos.filter((product) => product.activo !== false).length,
      servicios: productos.filter((product) => product.tipo_producto === "servicio").length,
      bienes: productos.filter((product) => product.tipo_producto === "bien_fisico").length,
    }),
    [productos]
  );

  const toggleMultiFilter = (setter, value) => {
    setter((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    );
  };

  const activeChips = [
    ...(statusFilter !== "todos"
      ? [
          {
            key: `estado-${statusFilter}`,
            label: statusFilter === "activos" ? "Activos" : "Inactivos",
            remove: () => setStatusFilter("todos"),
          },
        ]
      : []),
    ...typeFilters.map((value) => ({
      key: `tipo-${value}`,
      label: TYPE_LABEL[value] || value,
      remove: () =>
        setTypeFilters((current) => current.filter((item) => item !== value)),
    })),
    ...usageFilters.map((value) => ({
      key: `uso-${value}`,
      label:
        value === "venta"
          ? "Se puede vender"
          : value === "compra"
          ? "Se puede comprar"
          : "Puede ser gasto",
      remove: () =>
        setUsageFilters((current) => current.filter((item) => item !== value)),
    })),
  ];

  const clearFilters = () => {
    setSearch("");
    setTypeFilters([]);
    setUsageFilters([]);
    setStatusFilter("activos");
  };

  const openForm = (product = null) => {
    setSelectedProduct(product);
    setOpenMenuId(null);
    setView("form");
  };

  const saveProduct = async (form) => {
    if (!empresaId) throw new Error("No hay empresa activa.");

    setSaving(true);
    try {
      const payload = {
        ...form,
        empresa_id: empresaId,
        updated_at: new Date().toISOString(),
      };
      delete payload.id;
      delete payload.created_at;

      const result = selectedProduct?.id
        ? await supabase
            .schema("erp_core")
            .from("productos")
            .update(payload)
            .eq("id", selectedProduct.id)
            .eq("empresa_id", empresaId)
            .select("*")
            .single()
        : await supabase
            .schema("erp_core")
            .from("productos")
            .insert(payload)
            .select("*")
            .single();

      if (result.error) throw result.error;
      setView("list");
      setSelectedProduct(null);
      await loadProducts();
    } finally {
      setSaving(false);
    }
  };

  const duplicateProduct = async (product) => {
    if (!product?.id || actionId) return;

    const accepted = window.confirm(`¿Duplicar el producto ${product.nombre || "seleccionado"}?`);
    if (!accepted) return;

    setActionId(product.id);
    setError("");

    try {
      const { data, error: duplicateError } = await supabase
        .schema("erp_core")
        .from("productos")
        .insert(stripProductForDuplicate(product, empresaId))
        .select("*")
        .single();

      if (duplicateError) throw duplicateError;
      await loadProducts();
      openForm(data);
    } catch (actionError) {
      console.error(actionError);
      setError(actionError?.message || "No se pudo duplicar el producto.");
    } finally {
      setActionId(null);
    }
  };

  const toggleProductStatus = async (product) => {
    if (!product?.id || actionId) return;

    setActionId(product.id);
    setError("");

    try {
      const { error: updateError } = await supabase
        .schema("erp_core")
        .from("productos")
        .update({
          activo: product.activo === false,
          updated_at: new Date().toISOString(),
        })
        .eq("id", product.id)
        .eq("empresa_id", empresaId);

      if (updateError) throw updateError;
      await loadProducts();
      setOpenMenuId(null);
    } catch (actionError) {
      console.error(actionError);
      setError(actionError?.message || "No se pudo cambiar el estado del producto.");
    } finally {
      setActionId(null);
    }
  };

  const deleteProduct = async (product) => {
    if (!product?.id || actionId) return;

    const accepted = window.confirm(
      `¿Eliminar definitivamente ${product.nombre || "este producto"}? Esta acción no se puede deshacer.`
    );
    if (!accepted) return;

    setActionId(product.id);
    setError("");

    try {
      const { error: deleteError } = await supabase
        .schema("erp_core")
        .from("productos")
        .delete()
        .eq("id", product.id)
        .eq("empresa_id", empresaId);

      if (deleteError) throw deleteError;
      await loadProducts();
      setOpenMenuId(null);
    } catch (actionError) {
      console.error(actionError);
      setError(
        actionError?.message ||
          "No se pudo eliminar el producto. Puede tener movimientos relacionados."
      );
    } finally {
      setActionId(null);
    }
  };

  if (view === "form") {
    return (
      <ProductoDetallePage
        product={selectedProduct}
        catalogs={catalogs}
        empresaId={empresaId}
        saving={saving}
        onCancel={() => {
          if (!saving) {
            setSelectedProduct(null);
            setView("list");
          }
        }}
        onSave={saveProduct}
      />
    );
  }

  return (
    <div className="space-y-3">
      <section className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center">
          <div className="shrink-0">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-700">
              ERP CORE
            </p>
            <h1 className="text-2xl font-black text-slate-950">Productos</h1>
          </div>

          <div className="relative min-w-0 flex-1 lg:max-w-[560px]">
            <div className="flex min-h-10 items-center border-b-2 border-slate-200 transition-colors focus-within:border-emerald-600">
              <div className="flex flex-wrap items-center gap-1 pl-1">
                {activeChips.map((chip) => (
                  <span
                    key={chip.key}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-xs font-black text-emerald-700"
                  >
                    {chip.label}
                    <button
                      type="button"
                      onClick={chip.remove}
                      className="text-emerald-600 hover:text-emerald-900"
                      aria-label={`Quitar filtro ${chip.label}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onFocus={() => setFiltersOpen(true)}
                placeholder="Buscar nombre, referencia, barra, tipo o precio..."
                className="min-w-[170px] flex-1 bg-transparent px-2 py-2 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
              />

              {(search || activeChips.length > 0) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-1.5 text-lg text-slate-400 hover:text-slate-700"
                  aria-label="Limpiar búsqueda"
                >
                  ×
                </button>
              )}

              <button
                type="button"
                onClick={() => setFiltersOpen((current) => !current)}
                className="px-2 text-slate-400 hover:text-slate-700"
                aria-label="Mostrar filtros"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className={`h-4 w-4 transition-transform ${filtersOpen ? "rotate-180" : ""}`}
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>

            {filtersOpen && (
              <>
                <button
                  type="button"
                  aria-label="Cerrar filtros"
                  className="fixed inset-0 z-20 cursor-default"
                  onClick={() => setFiltersOpen(false)}
                />
                <div className="absolute left-0 top-full z-30 mt-1 grid w-[min(660px,85vw)] grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:grid-cols-3">
                  <div className="border-b border-slate-100 p-3 sm:border-b-0 sm:border-r">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-500">Estado</p>
                    {[
                      ["activos", "Activos"],
                      ["inactivos", "Inactivos"],
                      ["todos", "Todos"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setStatusFilter(value)}
                        className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
                          statusFilter === value
                            ? "bg-emerald-50 font-black text-emerald-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="border-b border-slate-100 p-3 sm:border-b-0 sm:border-r">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-500">Tipo</p>
                    {[
                      ["bien_fisico", "Bien físico"],
                      ["servicio", "Servicio"],
                      ["ambos", "Ambos"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => toggleMultiFilter(setTypeFilters, value)}
                        className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
                          typeFilters.includes(value)
                            ? "bg-emerald-50 font-black text-emerald-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="p-3">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-500">Uso</p>
                    {[
                      ["venta", "Se puede vender"],
                      ["compra", "Se puede comprar"],
                      ["gasto", "Puede ser gasto"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => toggleMultiFilter(setUsageFilters, value)}
                        className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
                          usageFilters.includes(value)
                            ? "bg-emerald-50 font-black text-emerald-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-2 block w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-bold text-slate-600 transition hover:bg-slate-50"
                    >
                      Limpiar filtros
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end">
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-black text-slate-700">
              {filteredProducts.length} visibles
            </span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700">
              {totals.bienes} bienes
            </span>
            <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-black text-violet-700">
              {totals.servicios} servicios
            </span>
            <button
              type="button"
              onClick={() => openForm(null)}
              className="ml-1 h-10 rounded-xl bg-slate-950 px-4 text-sm font-black text-white shadow-sm transition hover:bg-slate-800"
            > Nuevo producto 
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
          {error}
        </div>
      )}

      <section className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto rounded-2xl">
          <table className="min-w-full border-collapse">
            <thead>
              <tr className="bg-slate-950 text-white">
                <th className="rounded-tl-2xl px-3 py-2.5 text-left text-xs font-black">Producto</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Referencia</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Tipo</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Precio de venta</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Costo</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Uso</th>
                <th className="rounded-tr-2xl px-3 py-2.5 text-right text-xs font-black">Acción</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                    Cargando productos...
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr
                    key={product.id}
                    className={`transition hover:bg-slate-50 ${
                      product.activo === false ? "bg-slate-50/70 opacity-70" : "bg-white"
                    }`}
                    onDoubleClick={() => openForm(product)}
                  >
                    <td className="min-w-[280px] px-3 py-3.5 align-middle">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-emerald-200 bg-emerald-50 text-sm font-black text-emerald-700">
                          {product.imagen_url ? (
                            <img
                              src={product.imagen_url}
                              alt={`Foto de ${product.nombre || "producto"}`}
                              className="h-full w-full object-cover"
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                                const fallback = event.currentTarget.nextElementSibling;
                                if (fallback) fallback.style.display = "flex";
                              }}
                            />
                          ) : null}
                          <span className={`h-full w-full items-center justify-center ${product.imagen_url ? "hidden" : "flex"}`}>
                            {getInitials(product.nombre)}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => openForm(product)}
                            className="block max-w-[270px] truncate text-left text-sm font-black text-slate-950 hover:text-emerald-700"
                          >
                            {product.nombre || "Producto sin nombre"}
                          </button>
                          <p className="mt-0.5 text-xs font-semibold text-slate-400">
                            {product.codigo_barras || (product.activo === false ? "Inactivo" : "Sin código de barras")}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-3 py-3.5 align-middle text-sm font-black text-emerald-700">
                      {product.referencia || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 align-middle text-sm font-semibold text-slate-600">
                      {TYPE_LABEL[product.tipo_producto] || product.tipo_producto || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 align-middle text-sm font-black text-slate-800">
                      {money(product.precio_venta)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 align-middle text-sm font-semibold text-slate-600">
                      {money(product.costo)}
                    </td>
                    <td className="min-w-[210px] px-3 py-3.5 align-middle">
                      <div className="flex flex-wrap gap-1.5">
                        {product.se_puede_vender && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-700">Venta</span>
                        )}
                        {product.se_puede_comprar && (
                          <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-black text-violet-700">Compra</span>
                        )}
                        {product.se_puede_usar_como_gasto && (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-black text-amber-700">Gasto</span>
                        )}
                        {!product.se_puede_vender && !product.se_puede_comprar && !product.se_puede_usar_como_gasto && (
                          <span className="text-xs font-semibold text-slate-400">Sin uso configurado</span>
                        )}
                      </div>
                    </td>

                    <td className="relative whitespace-nowrap px-3 py-3.5 text-right align-middle">
                      <ActionMenu
                        open={openMenuId === product.id}
                        disabled={actionId === product.id}
                        ariaLabel={`Acciones de ${product.nombre || "producto"}`}
                        onToggle={(forceValue) => {
                          if (typeof forceValue === "boolean") {
                            setOpenMenuId(forceValue ? product.id : null);
                          } else {
                            setOpenMenuId((current) => (current === product.id ? null : product.id));
                          }
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => openForm(product)}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><IconEdit /></span>
                          Ver / editar
                        </button>

                        <button
                          type="button"
                          onClick={() => duplicateProduct(product)}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-violet-600 transition hover:bg-violet-50"
                        >
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600"><IconCopy /></span>
                          Duplicar
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleProductStatus(product)}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><IconStatus /></span>
                          {product.activo === false ? "Activar" : "Desactivar"}
                        </button>

                        <div className="my-1 border-t border-slate-100" />

                        <button
                          type="button"
                          onClick={() => deleteProduct(product)}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                        >
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600"><IconTrash /></span>
                          Eliminar
                        </button>
                      </ActionMenu>
                    </td>
                  </tr>
                ))
              )}

              {!loading && filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                    No hay productos para mostrar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
