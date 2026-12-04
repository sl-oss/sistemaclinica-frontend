import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../../supabaseClient";

function money(value) {
  return Number(value || 0).toLocaleString("es-US", {
    style: "currency",
    currency: "USD",
  });
}


function fechaLocalInput(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fechaCorta(value) {
  if (!value) return "Seleccionar fecha";
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date).replace(/\./g, "");
}


function esUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || "").trim()
  );
}


function DropdownCampo({ label, valueLabel, options, onChange, disabled = false, className = "" }) {
  const [open, setOpen] = useState(false);

  return (
    <div className={`relative ${className}`}>
      <span className="text-xs font-medium uppercase text-slate-500">{label}</span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`mt-2 flex h-12 w-full items-center justify-between rounded-xl bg-white px-4 text-left text-sm font-semibold text-slate-800 shadow-sm outline-none ring-1 transition disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 ${
          open ? "ring-2 ring-cyan-200" : "ring-slate-200 hover:ring-slate-300"
        }`}
      >
        <span className="min-w-0 truncate">{valueLabel}</span>
        <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>

      {open && (
        <>
          <button type="button" aria-label={`Cerrar ${label}`} className="fixed inset-0 z-[10000] cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-[10001] mt-2 max-h-72 w-full min-w-[240px] overflow-y-auto rounded-2xl bg-white p-2 shadow-2xl ring-1 ring-slate-200">
            {options.map((option) => {
              return (
                <button
                  key={String(option.value)}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold transition ${
                    option.active ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {option.active && <span className="text-cyan-600">✓</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function getMeta(row) {
  const value = row?.metadata || {};
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }
  return value || {};
}

export default function RegistrarPagoModal({
  open,
  empresaId,
  tipoOperacion = "entrante",
  cuenta,
  documento = null,
  origenModulo = "general",
  onClose,
  onSaved,
}) {
  const esSaliente = tipoOperacion === "saliente";
  const [metodos, setMetodos] = useState([]);
  const [cargandoMetodos, setCargandoMetodos] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [form, setForm] = useState({
    metodoId: "",
    fechaPago: fechaLocalInput(),
    monto: "",
    referencia: "",
    comentario: "",
  });

  const saldoActual = Number(cuenta?.saldo ?? cuenta?.saldo_pendiente ?? 0);
  const monto = Number(form.monto || 0);
  const saldoRestante = Math.max(saldoActual - (Number.isFinite(monto) ? monto : 0), 0);
  const metodo = useMemo(
    () => metodos.find((item) => String(item.id) === String(form.metodoId)) || null,
    [metodos, form.metodoId]
  );
  const requiereReferencia = Boolean(metodo?.requiere_referencia);
  const montoExcede = monto > saldoActual;
  const fechaInputRef = useRef(null);
  const comentarioRef = useRef(null);

  const documentoPrincipal =
    documento?.numero_factura_fisica ||
    documento?.numero_control ||
    documento?.codigo_generacion ||
    documento?.id ||
    cuenta?.origen_detalle ||
    cuenta?.concepto ||
    "Documento vinculado";

  const codigoGeneracion =
    documento?.codigo_generacion ||
    (esUuid(documento?.numero_control) ? documento?.numero_control : null) ||
    (esUuid(documento?.id) ? documento?.id : null);

  const documentoCorto =
    documento?.numero_factura_fisica ||
    (!esUuid(documento?.numero_control) ? documento?.numero_control : null) ||
    cuenta?.origen_detalle ||
    cuenta?.concepto ||
    "Factura de proveedor";

  useEffect(() => {
    if (!open) return;
    setMensaje("");
    setForm({
      metodoId: "",
      fechaPago: fechaLocalInput(),
      monto: saldoActual > 0 ? saldoActual.toFixed(2) : "",
      referencia: "",
      comentario: "",
    });
  }, [open, cuenta?.id, saldoActual]);

  useEffect(() => {
    let activo = true;

    const cargarMetodos = async () => {
      if (!open || !empresaId) return;
      setCargandoMetodos(true);

      const { data, error } = await supabase
        .schema("erp_core")
        .from("metodos_cobro")
        .select("id, codigo, nombre, tipo, requiere_referencia, cuenta_bancaria_id, activo, orden, metadata")
        .eq("empresa_id", empresaId)
        .eq("activo", true)
        .order("orden", { ascending: true })
        .order("nombre", { ascending: true });

      if (!activo) return;

      if (error) {
        console.error(error);
        setMensaje(error.message || "No se pudieron cargar los métodos de pago.");
        setMetodos([]);
      } else {
        setMetodos(data || []);
      }

      setCargandoMetodos(false);
    };

    cargarMetodos();
    return () => {
      activo = false;
    };
  }, [open, empresaId]);

  if (!open) return null;

  const confirmar = async () => {
    setMensaje("");

    if (!empresaId) {
      setMensaje("No se encontró la empresa activa.");
      return;
    }

    if (!cuenta?.id) {
      setMensaje(esSaliente ? "No se encontró la cuenta por pagar vinculada." : "No se encontró la cuenta por cobrar vinculada.");
      return;
    }

    if (!form.metodoId) {
      setMensaje(esSaliente ? "Seleccioná la caja o cuenta bancaria desde donde saldrá el dinero." : "Seleccioná la caja o cuenta bancaria donde ingresó el dinero.");
      return;
    }

    if (!Number.isFinite(monto) || monto <= 0) {
      setMensaje("Ingresá un monto válido mayor que cero.");
      return;
    }

    if (montoExcede) {
      setMensaje(`El monto no puede superar el saldo actual de ${money(saldoActual)}.`);
      return;
    }

    if (requiereReferencia && !String(form.referencia || "").trim()) {
      setMensaje("Este método de pago requiere una referencia.");
      return;
    }

    setGuardando(true);

    const cuentaMeta = getMeta(cuenta);
    const documentoMeta = getMeta(documento);
    const metodoNombre = metodo?.nombre || metodo?.codigo || null;

    const { data, error } = await supabase
      .schema("erp_core")
      .from("pagos_cxc")
      .insert({
        empresa_id: empresaId,
        cuenta_por_cobrar_id: cuenta.id,
        metodo_cobro_id: metodo.id,
        metodo_nombre: metodoNombre,
        monto,
        fecha_pago: form.fechaPago || fechaLocalInput(),
        referencia: String(form.referencia || "").trim() || null,
        comentario: String(form.comentario || "").trim() || null,
        estado: "aplicado",
        tipo_operacion: tipoOperacion,
        metadata: {
          tipo_operacion: tipoOperacion,
          movimiento: esSaliente ? "salida" : "entrada",
          origen_modulo: origenModulo,
          origen_pantalla: "RegistrarPagoModal",
          cuenta_saldo_al_momento: saldoActual,
          cuenta_concepto: cuenta?.concepto || cuentaMeta?.cuenta_concepto || null,
          cliente_nombre: cuenta?.cliente_nombre || cuentaMeta?.cliente_nombre || null,
          proveedor_nombre: esSaliente
            ? documento?.proveedor_nombre || cuenta?.cliente_nombre || documentoMeta?.proveedor_nombre || null
            : null,
                  },
      })
      .select("*")
      .single();

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo registrar el pago.");
      setGuardando(false);
      return;
    }

    setGuardando(false);
    await onSaved?.(data);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/55 p-2 backdrop-blur-sm sm:p-4">
      <div className="flex max-h-[calc(100vh-1rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-[0_32px_100px_rgba(15,23,42,0.38)] sm:max-h-[calc(100vh-2rem)]">
        <header className="relative shrink-0 overflow-hidden border-b border-slate-200 bg-white px-5 py-4 sm:px-7 sm:py-5">
          <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-cyan-100/60 blur-3xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-700 ring-1 ring-cyan-100">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M3 5a2 2 0 012-2h10a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V5zm2 1h10V5H5v1zm0 3v6h10V9H5zm2 2h3v2H7v-2z" />
                </svg>
              </div>

              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">COMPRAS</p>
                <h2 className="mt-1 text-xl font-black tracking-tight text-slate-950 sm:text-xl">
                  {esSaliente ? "Registrar pago de factura" : "Registrar cobro"}
                </h2>
                <p className="mt-1 text-xs font-bold text-slate-500">
                  El movimiento se registrará como{" "}
                  <span className="font-bold text-cyan-700">{esSaliente ? "saliente" : "entrante"}</span>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={guardando}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-700 disabled:opacity-40"
              aria-label="Cerrar modal"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
                <path d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" />
              </svg>
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto bg-white px-4 py-4 sm:px-6 sm:py-5 lg:px-7">
          <div className="space-y-6">
            {mensaje && (
              <div className="flex items-start gap-3 rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 ring-1 ring-rose-100">
                <svg xmlns="http://www.w3.org/2000/svg" className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.72-1.36 3.486 0l6.518 11.59C19.01 16.02 18.047 17.667 16.518 17.667H3.482c-1.53 0-2.492-1.647-1.743-2.978l6.518-11.59zM11 14a1 1 0 10-2 0 1 1 0 002 0zm-1-8a1 1 0 00-1 1v4a1 1 0 102 0V7a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <span>{mensaje}</span>
              </div>
            )}

            <section className="overflow-hidden rounded-xl bg-slate-50 ring-1 ring-slate-200">
              <div className="grid divide-y divide-slate-200 lg:grid-cols-[minmax(0,1.65fr)_repeat(3,minmax(120px,0.7fr))] lg:divide-x lg:divide-y-0">
                <div className="min-w-0 p-4 sm:p-5">
                  <p className="text-[11px] font-black tracking-wide text-slate-500">
                    {esSaliente ? "Proveedor / factura" : "Cliente / cuenta"}
                  </p>

                  <p className="mt-2 truncate text-[15px] font-semibold text-slate-950">
                    {documento?.proveedor_nombre || cuenta?.cliente_nombre || "Sin nombre"}
                  </p>

                  <div className="mt-2 min-w-0">
                    <p className="truncate text-xs font-bold text-slate-500" title={String(documentoCorto)}>
                      {documentoCorto}
                    </p>

                    
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <p className="text-[10px] font-black tracking-wide text-slate-500">Saldo actual</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">{money(saldoActual)}</p>
                </div>

                <div className="p-4 sm:p-5">
                  <p className="text-[10px] font-black tracking-wide text-slate-500">Pago a registrar</p>
                  <p className="mt-2 text-lg font-bold text-emerald-600">{money(monto)}</p>
                </div>

                <div className="p-4 sm:p-5">
                  <p className="text-[10px] font-black tracking-wide text-slate-500">Saldo restante</p>
                  <p className="mt-2 text-lg font-bold text-cyan-700">{money(saldoRestante)}</p>

                  <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                    saldoRestante <= 0
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-700"
                  }`}>
                    {saldoRestante <= 0 ? "Pagada" : "Pendiente"}
                  </span>
                </div>
              </div>
            </section>

            <section className="grid gap-x-5 gap-y-4 md:grid-cols-2 xl:grid-cols-12">
              <DropdownCampo
                label="Tipo de operación"
                valueLabel={esSaliente ? "Saliente" : "Entrante"}
                value={tipoOperacion}
                disabled
                onChange={() => {}}
                className="xl:col-span-4"
                options={[
                  { value: "entrante", label: "Entrante", active: !esSaliente },
                  { value: "saliente", label: "Saliente", active: esSaliente },
                ]}
              />

              <label className="block xl:col-span-3">
                <span className="text-xs font-medium tracking-wide text-slate-500">Fecha de pago</span>
                <div className="relative mt-2">
                  <button
                    type="button"
                    onClick={() => fechaInputRef.current?.showPicker?.()}
                    className="flex h-12 w-full items-center justify-between rounded-xl bg-white px-4 text-left text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200 transition hover:ring-slate-300 focus:ring-2 focus:ring-cyan-200"
                  >
                    <span className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M6 2a1 1 0 011 1v1h6V3a1 1 0 112 0v1h1a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2h1V3a1 1 0 011-1zm10 7H4v7h12V9z" clipRule="evenodd" />
                        </svg>
                      </span>
                      {fechaCorta(form.fechaPago)}
                    </span>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </button>
                  <input
                    ref={fechaInputRef}
                    type="date"
                    value={form.fechaPago}
                    onChange={(event) => setForm((current) => ({ ...current, fechaPago: event.target.value }))}
                    className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
                    tabIndex={-1}
                  />
                </div>
              </label>

              <DropdownCampo
                label={esSaliente ? "Caja o cuenta bancaria de salida" : "Caja o cuenta bancaria de entrada"}
                valueLabel={
                  cargandoMetodos
                    ? "Cargando métodos..."
                    : metodo
                      ? `${metodo.nombre || metodo.codigo}${metodo.requiere_referencia ? " · requiere referencia" : ""}`
                      : "Seleccionar método"
                }
                value={form.metodoId}
                disabled={cargandoMetodos}
                onChange={(metodoId) => setForm((current) => ({ ...current, metodoId }))}
                className="md:col-span-2 xl:col-span-5"
                options={[
                  { value: "", label: "Seleccionar método", active: !form.metodoId },
                  ...metodos.map((item) => ({
                    value: item.id,
                    label: `${item.nombre || item.codigo}${item.requiere_referencia ? " · requiere referencia" : ""}`,
                    active: String(item.id) === String(form.metodoId),
                  })),
                ]}
              />

              <label className="block xl:col-span-4">
                <span className="text-xs font-medium tracking-wide text-slate-500">Monto</span>
                <div className={`mt-2 flex h-12 items-center rounded-xl bg-white shadow-sm ring-1 transition ${
                  montoExcede ? "ring-rose-300" : "ring-slate-200 focus-within:ring-2 focus-within:ring-emerald-200"
                }`}>
                  <span className="flex h-full items-center px-4 text-lg font-bold text-emerald-600">$</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={saldoActual || undefined}
                    value={form.monto}
                    onChange={(event) => setForm((current) => ({ ...current, monto: event.target.value }))}
                    className="h-full min-w-0 flex-1 bg-transparent pr-4 text-sm font-semibold text-slate-900 outline-none"
                  />
                </div>
                {montoExcede && (
                  <p className="mt-1 text-[11px] font-black text-rose-700">No puede superar {money(saldoActual)}.</p>
                )}
              </label>

              <label className="block xl:col-span-4">
                <span className="text-xs font-medium tracking-wide text-slate-500">
                  Referencia {requiereReferencia ? "*" : "(opcional)"}
                </span>
                <div className="mt-2 flex h-12 items-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200 transition focus-within:ring-2 focus-within:ring-blue-200">
                  <span className="ml-3 flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M4 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V8l-6-6H4zm5 1.5L13.5 8H9V3.5zM5 11h6v1.5H5V11zm0 3h6v1.5H5V14z" />
                    </svg>
                  </span>
                  <input
                    value={form.referencia}
                    onChange={(event) => setForm((current) => ({ ...current, referencia: event.target.value }))}
                    placeholder="Transferencia, cheque, voucher..."
                    className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm font-bold text-slate-800 outline-none placeholder:text-slate-400"
                  />
                </div>
              </label>

              <label className="block xl:col-span-4">
                <span className="text-xs font-medium tracking-wide text-slate-500">Comentario (opcional)</span>
                <div className="mt-2 flex min-h-12 items-start rounded-xl bg-white shadow-sm ring-1 ring-slate-200 transition focus-within:ring-2 focus-within:ring-amber-200">
                  <span className="ml-3 mt-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M4 3a2 2 0 00-2 2v8a2 2 0 002 2h3l3 3 3-3h3a2 2 0 002-2V5a2 2 0 00-2-2H4zm2 4h8v1.5H6V7zm0 3h6v1.5H6V10z" />
                    </svg>
                  </span>
                  <textarea
                    ref={comentarioRef}
                    rows={1}
                    value={form.comentario}
                    onChange={(event) => {
                      const element = event.target;
                      element.style.height = "56px";
                      element.style.height = `${Math.max(56, element.scrollHeight)}px`;
                      setForm((current) => ({ ...current, comentario: element.value }));
                    }}
                    placeholder="Comentario"
                    className="min-h-12 min-w-0 flex-1 resize-none overflow-hidden bg-transparent px-3 py-4 text-sm font-bold text-slate-800 outline-none placeholder:text-slate-400"
                  />
                </div>
              </label>
            </section>


            <div className="flex items-start gap-3 rounded-2xl bg-blue-50/70 px-4 py-2.5 text-sm font-semibold text-blue-700 ring-1 ring-blue-100">
              <svg xmlns="http://www.w3.org/2000/svg" className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-5a1 1 0 10-2 0 1 1 0 002 0zm0-7a1 1 0 10-2 0v4a1 1 0 102 0V6z" clipRule="evenodd" />
              </svg>
              <span>El pago puede ser total o parcial. Solo puedes registrar hasta el saldo pendiente de la factura.</span>
            </div>
          </div>
        </div>

        <footer className="shrink-0 border-t border-slate-100 bg-white px-4 py-4 sm:px-7">
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={guardando}
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:opacity-40"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={confirmar}
              disabled={guardando || montoExcede || saldoActual <= 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-40"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M5 8V6a5 5 0 0110 0v2h1a2 2 0 012 2v5a2 2 0 01-2 2H4a2 2 0 01-2-2v-5a2 2 0 012-2h1zm2 0h6V6a3 3 0 10-6 0v2z" clipRule="evenodd" />
              </svg>
              {guardando ? "Registrando..." : esSaliente ? "Registrar pago saliente" : "Registrar cobro"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}