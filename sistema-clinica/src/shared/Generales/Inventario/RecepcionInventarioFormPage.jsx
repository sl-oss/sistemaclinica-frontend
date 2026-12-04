import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  cancelInventoryOperation,
  completeInventoryReceipt,
  getInventoryOperation,
  getPurchaseOrderForReceipt,
  saveInventoryReceipt,
  createInventoryReturn,
  getInventoryAvailability,
  listInventoryProducts,
  listInventoryUnits,
  listInventoryReservationContacts,
} from "./services/recepcionesInventarioService";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

function formatNumber(value) {
  return new Intl.NumberFormat("es-SV", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}


function formatDateDisplay(value) {
  if (!value) return "Sin fecha definida";

  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return value;

  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
    .format(new Date(Date.UTC(year, month - 1, day)))
    .replace(".", "");
}

function DateInlineField({ label, value, disabled, onChange }) {
  const inputRef = useRef(null);

  const openPicker = () => {
    if (disabled) return;
    if (typeof inputRef.current?.showPicker === "function") {
      inputRef.current.showPicker();
    } else {
      inputRef.current?.click();
    }
  };

  return (
    <div className="relative block">
      <span className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
        {label}
      </span>

      <button
        type="button"
        disabled={disabled}
        onClick={openPicker}
        className={`flex h-9 w-full items-center bg-transparent p-0 text-left text-sm font-semibold outline-none ${
          value ? "text-slate-800" : "text-slate-400"
        } ${disabled ? "cursor-default" : "cursor-pointer hover:text-violet-700"}`}
      >
        {formatDateDisplay(value)}
      </button>

      <input
        ref={inputRef}
        type="date"
        value={value || ""}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        disabled={disabled}
        tabIndex={-1}
        className="pointer-events-none absolute h-0 w-0 opacity-0"
      />
    </div>
  );
}

function InlineDropdown({
  value,
  options = [],
  disabled,
  placeholder = "Seleccionar",
  onChange,
  align = "left",
  modalTitle = "Seleccionar opción",
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuStyle, setMenuStyle] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [modalQuery, setModalQuery] = useState("");
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const selected = options.find((option) => String(option.value ?? "") === String(value ?? ""));

  const normalize = (valueToNormalize) =>
    String(valueToNormalize || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  const filterOptions = (search) => {
    const normalizedSearch = normalize(search).trim();
    if (!normalizedSearch) return options;

    return options.filter((option) =>
      normalize(`${option.label || ""} ${option.description || ""}`).includes(normalizedSearch)
    );
  };

  const quickResults = useMemo(() => filterOptions(query).slice(0, 6), [options, query]);
  const allResults = useMemo(() => filterOptions(modalQuery), [options, modalQuery]);

  const positionMenu = () => {
    const rect = inputRef.current?.getBoundingClientRect();
    if (!rect) return;

    const width = Math.min(Math.max(rect.width, 300), window.innerWidth - 24);
    const preferredLeft = align === "right" ? rect.right - width : rect.left;
    const left = Math.max(12, Math.min(preferredLeft, window.innerWidth - width - 12));
    const roomBelow = window.innerHeight - rect.bottom;
    const openUpward = roomBelow < 290 && rect.top > roomBelow;

    setMenuStyle({
      position: "fixed",
      zIndex: 9999,
      width,
      left,
      ...(openUpward
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
  };

  useEffect(() => {
    if (!open) return undefined;
    positionMenu();

    const close = (event) => {
      if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    const reposition = () => positionMenu();

    document.addEventListener("mousedown", close);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open, align]);

  const choose = (option) => {
    onChange(option);
    setOpen(false);
    setShowAll(false);
    setQuery("");
    setModalQuery("");
  };

  return (
    <div ref={rootRef} className="relative min-w-0">
      <div className="flex min-h-8 items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          value={open ? query : selected?.label || ""}
          placeholder={placeholder}
          onFocus={() => {
            setQuery("");
            setOpen(true);
            requestAnimationFrame(positionMenu);
          }}
          onClick={() => {
            if (!open) {
              setQuery("");
              setOpen(true);
              requestAnimationFrame(positionMenu);
            }
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            if (!open) setOpen(true);
            requestAnimationFrame(positionMenu);
          }}
          autoComplete="off"
          spellCheck={false}
          style={{
            border: "none",
            borderRadius: 0,
            background: "transparent",
            boxShadow: "none",
            outline: "none",
            appearance: "none",
            WebkitAppearance: "none",
          }}
          className={`min-w-0 flex-1 !border-0 !bg-transparent !p-0 text-sm font-semibold !shadow-none !outline-none !ring-0 placeholder:text-slate-400 focus:!border-0 focus:!shadow-none focus:!outline-none focus:!ring-0 disabled:cursor-default ${
            align === "right" ? "text-right" : "text-left"
          } ${selected ? "text-slate-700" : "text-slate-400"}`}
        />
        {!disabled && <span className="shrink-0 text-[10px] text-slate-400">⌄</span>}
      </div>

      {open && !disabled && menuStyle && createPortal(
        <div
          ref={menuRef}
          style={menuStyle}
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        >
          <div className="p-1">
            {quickResults.map((option) => (
              <button
                key={String(option.value)}
                type="button"
                onClick={() => choose(option)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-violet-50 ${
                  String(option.value ?? "") === String(value ?? "")
                    ? "bg-violet-50 font-black text-violet-700"
                    : "font-semibold text-slate-700"
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate">{option.label}</span>
                  {option.description && (
                    <span className="block truncate text-[10px] font-medium text-slate-400">
                      {option.description}
                    </span>
                  )}
                </span>
                {String(option.value ?? "") === String(value ?? "") && <span>✓</span>}
              </button>
            ))}

            {!quickResults.length && (
              <div className="px-3 py-4 text-center text-xs font-semibold text-slate-400">
                No se encontraron resultados.
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setModalQuery(query);
              setShowAll(true);
              setOpen(false);
            }}
            className="flex w-full items-center justify-center border-t border-slate-100 px-3 py-2.5 text-xs font-black text-violet-700 transition hover:bg-violet-50"
          >
            Ver todas las opciones…
          </button>
        </div>,
        document.body
      )}

      {showAll && createPortal(
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center gap-4 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-violet-600">
                  Inventario
                </p>
                <h3 className="text-lg font-black text-slate-950">{modalTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAll(false)}
                className="ml-auto text-2xl leading-none text-slate-400 hover:text-slate-700"
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <div className="border-b border-slate-100 px-5 py-3">
              <input
                autoFocus
                type="text"
                value={modalQuery}
                onChange={(event) => setModalQuery(event.target.value)}
                placeholder="Escribí para buscar..."
                autoComplete="off"
                spellCheck={false}
                style={{
                  border: "none",
                  borderRadius: 0,
                  background: "transparent",
                  boxShadow: "none",
                  outline: "none",
                  appearance: "none",
                  WebkitAppearance: "none",
                }}
                className="h-10 w-full !border-0 !bg-transparent !px-0 text-sm font-semibold text-slate-800 !shadow-none !outline-none !ring-0 placeholder:text-slate-400 focus:!border-0 focus:!shadow-none focus:!outline-none focus:!ring-0"
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {allResults.map((option) => (
                <button
                  key={String(option.value)}
                  type="button"
                  onClick={() => choose(option)}
                  className={`flex w-full items-center justify-between gap-4 rounded-xl px-4 py-3 text-left transition hover:bg-violet-50 ${
                    String(option.value ?? "") === String(value ?? "")
                      ? "bg-violet-50 text-violet-700"
                      : "text-slate-700"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-black">{option.label}</span>
                    {option.description && (
                      <span className="mt-0.5 block truncate text-xs font-medium text-slate-400">
                        {option.description}
                      </span>
                    )}
                  </span>
                  {String(option.value ?? "") === String(value ?? "") && (
                    <span className="font-black text-violet-700">✓</span>
                  )}
                </button>
              ))}

              {!allResults.length && (
                <div className="px-4 py-12 text-center text-sm font-semibold text-slate-400">
                  No se encontraron opciones con esa búsqueda.
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 px-5 py-3 text-right text-xs font-semibold text-slate-400">
              {allResults.length} resultado{allResults.length === 1 ? "" : "s"}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    borrador: "border-amber-200 bg-amber-50 text-amber-700",
    completado: "border-emerald-200 bg-emerald-50 text-emerald-700",
    cancelado: "border-rose-200 bg-rose-50 text-rose-700",
  };

  return (
    <span
      className={`rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${
        styles[status] || "border-slate-200 bg-slate-50 text-slate-600"
      }`}
    >
      {status || "Borrador"}
    </span>
  );
}

export default function RecepcionInventarioFormPage({
  empresaActiva,
  pedidoCompraId,
  operacionId,
  onBack,
  onCompleted,
}) {
  const empresaId = getEmpresaId(empresaActiva);
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnLines, setReturnLines] = useState([]);
  const [returnNotes, setReturnNotes] = useState("");
  const [returnDate, setReturnDate] = useState(new Date().toISOString().slice(0, 10));
  const [returnError, setReturnError] = useState("");
  const [products, setProducts] = useState([]);
  const [units, setUnits] = useState([]);
  const [reservationContacts, setReservationContacts] = useState([]);

  useEffect(() => {
    let mounted = true;

    async function load() {
      if (!empresaId) return;
      setLoading(true);
      setMessage("");

      try {
        const data = operacionId
          ? await getInventoryOperation(empresaId, operacionId)
          : await getPurchaseOrderForReceipt(empresaId, pedidoCompraId);

        if (mounted) setReceipt(data);
      } catch (error) {
        console.error(error);
        if (mounted) {
          setMessage(error.message || "No se pudo preparar la recepción.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();
    return () => {
      mounted = false;
    };
  }, [empresaId, pedidoCompraId, operacionId]);

  useEffect(() => {
    let mounted = true;
    async function loadCatalogs() {
      if (!empresaId) return;
      try {
        const [productRows, unitRows, contactRows] = await Promise.all([
          listInventoryProducts(empresaId),
          listInventoryUnits(empresaId),
          listInventoryReservationContacts(empresaId),
        ]);
        if (!mounted) return;
        setProducts(productRows);
        setUnits(unitRows);
        setReservationContacts(contactRows);
      } catch (error) {
        console.error("No se pudieron cargar los catálogos de recepción", error);
      }
    }
    loadCatalogs();
    return () => { mounted = false; };
  }, [empresaId]);

  const productOptions = useMemo(
    () => products.map((product) => ({
      value: product.id,
      label: product.nombre,
      description: [product.referencia, product.codigo_barras].filter(Boolean).join(" · "),
      raw: product,
    })),
    [products]
  );

  const unitOptions = useMemo(
    () => units.map((unit) => ({
      value: unit.id,
      label: unit.nombre,
      description: [unit.simbolo, unit.codigo_mh].filter(Boolean).join(" · "),
      raw: unit,
    })),
    [units]
  );

  const reservationOptions = useMemo(
    () => [
      { value: "", label: "Sin reserva", raw: null },
      ...reservationContacts.map((entity) => ({
        value: `${entity.reservado_tipo}:${entity.reservado_origen}:${entity.id}`,
        label: entity.nombre,
        description: [
          entity.reservado_tipo === "paciente" ? "Paciente" : "Contacto",
          entity.documento,
          entity.correo,
          entity.telefono,
        ].filter(Boolean).join(" · "),
        raw: entity,
      })),
    ],
    [reservationContacts]
  );

  const getReservationValue = (line) => {
    if (!line?.reservado_id) return "";
    return `${line.reservado_tipo || "contacto"}:${line.reservado_origen || "erp_core.contactos"}:${line.reservado_id}`;
  };

  const totals = useMemo(() => {
    const lines = receipt?.lineas || [];
    return lines.reduce(
      (accumulator, line) => ({
        demanded:
          accumulator.demanded + Number(line.cantidad_demandada || 0),
        received:
          accumulator.received + Number(line.cantidad_recibida || 0),
        reserved: accumulator.reserved + Number(line.reservado || 0),
      }),
      { demanded: 0, received: 0, reserved: 0 }
    );
  }, [receipt?.lineas]);

  const isLocked = ["completado", "cancelado"].includes(receipt?.estado);

  const patch = (field, value) => {
    setReceipt((current) => ({ ...current, [field]: value }));
  };

  const patchLine = (index, field, value) => {
    setReceipt((current) => ({
      ...current,
      lineas: current.lineas.map((line, lineIndex) =>
        lineIndex === index ? { ...line, [field]: value } : line
      ),
    }));
  };

  const validate = () => {
    if (!receipt?.lineas?.length) {
      return "La orden no contiene productos pendientes de recibir.";
    }

    const invalidLine = receipt.lineas.find((line) => {
      const received = Number(line.cantidad_recibida || 0);
      const pending = Number(line.cantidad_pendiente || 0);
      return received < 0 || received > pending;
    });

    if (invalidLine) {
      return `La cantidad recibida de ${invalidLine.producto_nombre} debe estar entre 0 y ${formatNumber(
        invalidLine.cantidad_pendiente
      )}.`;
    }

    if (!receipt.lineas.some((line) => Number(line.cantidad_recibida || 0) > 0)) {
      return "Ingresá al menos una cantidad recibida mayor que cero.";
    }

    return "";
  };

  const save = async () => {
    setSaving(true);
    setMessage("");
    try {
      const saved = await saveInventoryReceipt(empresaId, receipt);
      setReceipt(saved);
      setMessage(`Recepción ${saved.codigo} guardada como borrador.`);
      return saved;
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo guardar la recepción.");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const complete = async () => {
    const validationMessage = validate();
    if (validationMessage) {
      setMessage(validationMessage);
      return;
    }

    const accepted = window.confirm(
      "¿Confirmar la recepción? Esta acción aumentará las existencias del inventario."
    );
    if (!accepted) return;

    setSaving(true);
    setMessage("");
    try {
      const result = await completeInventoryReceipt(empresaId, receipt);
      const updated = await getInventoryOperation(empresaId, result.operacion_id);
      setReceipt(updated);
      setMessage(`Recepción ${updated.codigo} completada correctamente.`);
      onCompleted?.(updated);
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo completar la recepción.");
    } finally {
      setSaving(false);
    }
  };

  const cancel = async () => {
    if (!receipt?.id) {
      onBack?.();
      return;
    }

    const accepted = window.confirm("¿Cancelar esta recepción en borrador?");
    if (!accepted) return;

    setSaving(true);
    try {
      const updated = await cancelInventoryOperation(empresaId, receipt.id);
      setReceipt((current) => ({ ...current, ...updated }));
      setMessage("Recepción cancelada.");
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo cancelar la recepción.");
    } finally {
      setSaving(false);
    }
  };


  const openReturnModal = async () => {
    setReturnError("");
    try {
      const productIds = (receipt.lineas || []).map((line) => line.producto_id).filter(Boolean);
      const availability = await getInventoryAvailability(empresaId, productIds);
      setReturnLines(
        (receipt.lineas || []).map((line) => ({
          producto_id: line.producto_id,
          producto_nombre: line.producto_nombre,
          unidad_medida_id: line.unidad_medida_id || null,
          unidad_medida_nombre: line.unidad_medida_nombre || "Unidad",
          cantidad_recibida_original: Number(line.cantidad_recibida || 0),
          existencia_disponible: Number(availability[line.producto_id] || 0),
          cantidad_devolver: 0,
        }))
      );
      setReturnNotes("");
      setReturnDate(new Date().toISOString().slice(0, 10));
      setReturnModalOpen(true);
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo preparar la devolución.");
    }
  };

  const confirmReturn = async () => {
    const selected = returnLines.filter((line) => Number(line.cantidad_devolver || 0) > 0);
    if (!selected.length) {
      setReturnError("Ingresá al menos una cantidad a devolver mayor que cero.");
      return;
    }

    const invalid = selected.find(
      (line) => Number(line.cantidad_devolver || 0) > Number(line.existencia_disponible || 0)
    );
    if (invalid) {
      setReturnError(
        `No podés devolver ${formatNumber(invalid.cantidad_devolver)} de ${invalid.producto_nombre}; la existencia disponible es ${formatNumber(invalid.existencia_disponible)}.`
      );
      return;
    }

    setSaving(true);
    setReturnError("");
    try {
      const result = await createInventoryReturn(empresaId, {
        receipt,
        fecha_efectiva: returnDate,
        notas: returnNotes,
        lineas: selected,
      });
      setReturnModalOpen(false);
      setMessage(`Devolución ${result.codigo} registrada correctamente.`);
    } catch (error) {
      console.error(error);
      setReturnError(error.message || "No se pudo registrar la devolución.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm font-black text-slate-400">
        Preparando recepción de inventario...
      </div>
    );
  }

  if (!receipt) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-bold text-rose-700">
        {message || "No fue posible cargar la recepción."}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="mb-1 text-[11px] font-black uppercase tracking-[0.28em] text-emerald-700">
              Inventario / Recepciones
            </p>
            <div className="mt-0.5 flex items-center gap-3">
              <h1 className="text-2xl font-black text-slate-950">
                {receipt.codigo || "Nueva recepción"}
              </h1>
              <StatusBadge status={receipt.estado} />
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-3 text-sm font-semibold text-slate-600 transition hover:text-violet-700"
            >
              Volver
            </button>
            {receipt.estado === "completado" && (
              <button
                type="button"
                onClick={openReturnModal}
                disabled={saving}
                className="h-10 rounded-lg bg-rose-50 px-4 text-sm font-bold text-rose-600 transition hover:bg-rose-100 disabled:opacity-40"
              >
                Devolver
              </button>
            )}
            {!isLocked && (
              <>
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-black text-slate-700 disabled:opacity-40"
                >
                  {saving ? "Guardando..." : "Guardar borrador"}
                </button>
                <button
                  type="button"
                  onClick={complete}
                  disabled={saving}
                  className="h-10 rounded-xl bg-violet-600 px-4 text-xs font-black text-white disabled:opacity-40"
                >
                  Confirmar recepción
                </button>
                <button
                  type="button"
                  onClick={cancel}
                  disabled={saving}
                  className="h-10 rounded-xl border border-rose-200 px-4 text-xs font-black text-rose-600 disabled:opacity-40"
                >
                  Cancelar
                </button>
              </>
            )}
          </div>
        </div>

        {message && (
          <div className="mt-3 rounded-xl bg-violet-50 px-3 py-2 text-sm font-bold text-violet-700">
            {message}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white px-5 py-5 shadow-sm">
        <div className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-12">
          <div className="xl:col-span-2">
            <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
              Código de recepción
            </p>
            <p className="flex h-9 items-center font-mono text-sm font-black text-slate-800">
              {receipt.codigo || "Se genera al guardar"}
            </p>
          </div>

          <div className="xl:col-span-3">
            <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
              Recibir de
            </p>
            <p className="flex h-9 items-center text-sm font-black text-slate-800">
              {receipt.recibir_de_nombre || "Proveedor"}
            </p>
          </div>

          <div className="xl:col-span-2">
            <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
              Tipo de operación
            </p>
            <p className="flex h-9 items-center text-sm font-black capitalize text-slate-800">
              {receipt.tipo_operacion}
            </p>
          </div>

          <div className="xl:col-span-2">
            <DateInlineField
              label="Fecha programada"
              value={receipt.fecha_programada}
              disabled={isLocked}
              onChange={(value) => patch("fecha_programada", value)}
            />
          </div>

          <div className="xl:col-span-3">
            <DateInlineField
              label="Fecha de recepción"
              value={receipt.fecha_efectiva}
              disabled={isLocked}
              onChange={(value) => patch("fecha_efectiva", value)}
            />
          </div>

          <div className="xl:col-span-6">
            <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
              Documento origen
            </p>
            <p className="flex h-9 items-center text-sm font-black text-violet-700">
              {receipt.documento_origen_numero || "Orden de compra"}
            </p>
          </div>

          <label className="block xl:col-span-6">
            <span className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
              Notas
            </span>
            <input
              disabled={isLocked}
              value={receipt.notas || ""}
              onChange={(event) => patch("notas", event.target.value)}
              placeholder="Observaciones de la recepción"
              className="h-9 w-full !border-0 !bg-transparent !px-0 text-sm font-semibold text-slate-800 !shadow-none !outline-none !ring-0 placeholder:text-slate-400 disabled:text-slate-400"
            />
          </label>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-black text-slate-950">Detalle</h2>
            <p className="text-xs text-slate-500">
              Productos físicos pendientes de la orden de compra.
            </p>
          </div>
          <div className="ml-auto flex gap-5 text-right">
            <div>
              <p className="text-[9px] font-black uppercase tracking-wide text-slate-400">
                Demandado
              </p>
              <p className="text-sm font-black text-slate-800">
                {formatNumber(totals.demanded)}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-black uppercase tracking-wide text-slate-400">
                A recibir
              </p>
              <p className="text-sm font-black text-violet-700">
                {formatNumber(totals.received)}
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-left">
            <thead className="bg-slate-950">
              <tr className="text-[10px] font-black uppercase tracking-[0.08em] text-white">
                <th className="px-5 py-3">Producto</th>
                <th className="px-3 py-3">Reservado para</th>
                <th className="px-3 py-3 text-right">Demandada</th>
                <th className="px-3 py-3 text-right">Recibido antes</th>
                <th className="px-3 py-3 text-right">Cantidad recibida</th>
                <th className="px-5 py-3">Unidad de medida</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {receipt.lineas.map((line, index) => (
                <tr key={line.pedido_compra_linea_id || line.id || index}>
                  <td className="px-5 py-3">
                    <InlineDropdown
                      value={line.producto_id}
                      options={productOptions}
                      disabled={isLocked}
                      placeholder={line.producto_nombre || "Seleccionar producto"}
                      modalTitle="Seleccionar producto"
                      onChange={(option) => {
                        const product = option.raw;
                        const unit = units.find((item) => item.id === product?.unidad_medida_id);
                        setReceipt((current) => ({
                          ...current,
                          lineas: current.lineas.map((currentLine, lineIndex) =>
                            lineIndex === index
                              ? {
                                  ...currentLine,
                                  producto_id: product?.id || null,
                                  producto_nombre: product?.nombre || "",
                                  unidad_medida_id: product?.unidad_medida_id || currentLine.unidad_medida_id || null,
                                  unidad_medida_nombre: unit?.nombre || currentLine.unidad_medida_nombre || "Unidad",
                                }
                              : currentLine
                          ),
                        }));
                      }}
                    />
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      Pendiente: {formatNumber(line.cantidad_pendiente)}
                    </p>
                  </td>

                  <td className="px-3 py-3">
                    <InlineDropdown
                      value={getReservationValue(line)}
                      options={reservationOptions}
                      disabled={isLocked}
                      placeholder={line.reservado_nombre || "Sin reserva"}
                      modalTitle="Seleccionar paciente o contacto"
                      onChange={(option) => {
                        const entity = option.raw;
                        setReceipt((current) => ({
                          ...current,
                          lineas: current.lineas.map((currentLine, lineIndex) =>
                            lineIndex === index
                              ? {
                                  ...currentLine,
                                  reservado_tipo: entity?.reservado_tipo || null,
                                  reservado_id: entity?.id || null,
                                  reservado_nombre: entity?.nombre || "",
                                  reservado_origen: entity?.reservado_origen || null,
                                }
                              : currentLine
                          ),
                        }));
                      }}
                    />
                  </td>

                  <td className="px-3 py-3 text-right">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={isLocked}
                      value={line.cantidad_demandada ?? 0}
                      onChange={(event) => {
                        const demanded = Number(event.target.value || 0);
                        const previous = Number(
                          line.cantidad_recibida_anterior || 0
                        );

                        setReceipt((current) => ({
                          ...current,
                          lineas: current.lineas.map((currentLine, lineIndex) =>
                            lineIndex === index
                              ? {
                                  ...currentLine,
                                  cantidad_demandada: event.target.value,
                                  cantidad_pendiente: Math.max(
                                    0,
                                    demanded - previous
                                  ),
                                }
                              : currentLine
                          ),
                        }));
                      }}
                      className="w-20 !border-0 !bg-transparent !p-0 text-right text-sm font-semibold text-slate-700 !shadow-none !outline-none !ring-0 disabled:text-slate-700"
                    />
                  </td>

                  <td className="px-3 py-3 text-right text-sm font-semibold text-slate-500">
                    {formatNumber(line.cantidad_recibida_anterior)}
                  </td>

                  <td className="px-3 py-3 text-right">
                    <input
                      type="number"
                      min="0"
                      max={line.cantidad_pendiente}
                      step="0.01"
                      disabled={isLocked}
                      value={line.cantidad_recibida ?? ""}
                      onChange={(event) =>
                        patchLine(index, "cantidad_recibida", event.target.value)
                      }
                      className="w-24 !border-0 !bg-transparent !p-0 text-right text-sm font-black text-violet-700 !shadow-none !outline-none !ring-0 disabled:text-slate-400"
                    />
                  </td>

                  <td className="px-5 py-3">
                    <InlineDropdown
                      value={line.unidad_medida_id}
                      options={unitOptions}
                      disabled={isLocked}
                      placeholder={line.unidad_medida_nombre || "Unidad"}
                      modalTitle="Seleccionar unidad de medida"
                      onChange={(option) =>
                        setReceipt((current) => ({
                          ...current,
                          lineas: current.lineas.map((currentLine, lineIndex) =>
                            lineIndex === index
                              ? {
                                  ...currentLine,
                                  unidad_medida_id: option.raw?.id || null,
                                  unidad_medida_nombre: option.raw?.nombre || option.label || "Unidad",
                                }
                              : currentLine
                          ),
                        }))
                      }
                    />
                  </td>
                </tr>
              ))}

              {!receipt.lineas.length && (
                <tr>
                  <td colSpan="6" className="px-5 py-10 text-center text-sm font-bold text-slate-400">
                    No hay productos pendientes de recepción.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {returnModalOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start gap-4 border-b border-slate-200 px-6 py-5">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-rose-600">
                  Inventario / Devoluciones
                </p>
                <h2 className="mt-1 text-xl font-black text-slate-950">Devolver productos</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Podés devolver más de lo recibido en esta orden, siempre que exista disponibilidad en inventario.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturnModalOpen(false)}
                className="ml-auto text-2xl leading-none text-slate-400 hover:text-slate-700"
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <div className="grid gap-5 px-6 py-5 md:grid-cols-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">Devolver a</p>
                <p className="mt-2 text-sm font-black text-slate-900">{receipt.recibir_de_nombre}</p>
              </div>
              <DateInlineField
                label="Fecha de devolución"
                value={returnDate}
                disabled={false}
                onChange={setReturnDate}
              />
              <label>
                <span className="block text-[10px] font-black uppercase tracking-wide text-slate-500">Notas</span>
                <input
                  value={returnNotes}
                  onChange={(event) => setReturnNotes(event.target.value)}
                  placeholder="Motivo u observaciones"
                  className="mt-2 w-full border-0 bg-transparent p-0 text-sm font-semibold text-slate-800 outline-none ring-0 placeholder:text-slate-400"
                />
              </label>
            </div>

            <div className="max-h-[48vh] overflow-auto px-6 pb-2">
              <table className="min-w-full text-left">
                <thead className="sticky top-0 bg-slate-950">
                  <tr className="text-[10px] font-black uppercase tracking-[0.08em] text-white">
                    <th className="px-4 py-3">Producto</th>
                    <th className="px-4 py-3 text-right">Recibido en esta recepción</th>
                    <th className="px-4 py-3 text-right">Disponible</th>
                    <th className="px-4 py-3 text-right">Cantidad a devolver</th>
                    <th className="px-4 py-3">Unidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {returnLines.map((line, index) => (
                    <tr key={`${line.producto_id}-${index}`}>
                      <td className="px-4 py-3 text-sm font-bold text-slate-900">{line.producto_nombre}</td>
                      <td className="px-4 py-3 text-right text-sm text-slate-600">{formatNumber(line.cantidad_recibida_original)}</td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-slate-700">{formatNumber(line.existencia_disponible)}</td>
                      <td className="px-4 py-3 text-right">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.cantidad_devolver}
                          onChange={(event) =>
                            setReturnLines((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? { ...item, cantidad_devolver: event.target.value }
                                  : item
                              )
                            )
                          }
                          className="w-28 border-0 bg-transparent p-0 text-right text-sm font-black text-rose-600 outline-none ring-0"
                        />
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600">{line.unidad_medida_nombre}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {returnError && (
              <div className="mx-6 mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
                {returnError}
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={() => setReturnModalOpen(false)}
                className="h-10 px-4 text-sm font-semibold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmReturn}
                disabled={saving}
                className="h-10 rounded-lg bg-rose-600 px-5 text-sm font-black text-white hover:bg-rose-700 disabled:opacity-40"
              >
                {saving ? "Registrando..." : "Confirmar devolución"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
