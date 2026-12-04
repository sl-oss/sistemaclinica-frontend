import { useEffect, useMemo, useState } from "react";
import ProveedorPicker from "../components/ProveedorPicker";
import TerminoPagoPicker from "../components/TerminoPagoPicker";
import FechaCompraField from "../components/FechaCompraField";
import PedidoLineasEditor from "../components/PedidoLineasEditor";
import PedidoTotales from "../components/PedidoTotales";
import EstadoPedidoBadge from "../components/EstadoPedidoBadge";
import EnviarPresupuestoModal from "../components/EnviarPresupuestoModal";
import PedidoCompraPdfModal from "../components/PedidoCompraPdfModal";
import FacturaProveedorUploadModal from "../components/FacturaProveedorUploadModal";
import AutorizacionCompraModal from "../components/AutorizacionCompraModal";
import { EMPTY_PEDIDO } from "../utils/comprasConstants";
import {
  listPaymentTerms,
  paymentTermOptions,
} from "../services/terminosPagoService";
import { calculateOrder } from "../utils/calculosCompra";
import { buildPedidoCompraPdfFile } from "../utils/pedidoCompraPdfFile";
import {
  getPurchaseOrder,
  listContacts,
  listDeliveryCompanies,
  getCurrentPurchaseOrderAuthor,
  getCurrentCompanyMembership,
  resetPurchaseOrderAuthorization,
  listPatients,
  listProducts,
  listTaxesForCompany,
  listUnits,
  savePurchaseOrder,
  setPurchaseOrderStatus,
  uploadSupplierInvoiceFiles,
} from "../services/comprasService";
import {
  findSupplierInvoiceByGenerationCode,
  findSupplierInvoiceByPurchaseOrder,
} from "../services/facturasProveedorService";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

function DeliveryCompanyPicker({
  companies,
  value,
  disabled,
  onChange,
}) {
  const [open, setOpen] = useState(false);

  const selected = companies.find(
    (company) => String(company.id) === String(value)
  );

  return (
    <div className="relative">
      <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
        Dirección de entrega
      </p>

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex h-9 w-full items-center justify-between border-0 bg-transparent px-0 text-left text-sm font-semibold text-slate-800 outline-none shadow-none transition disabled:text-slate-400"
      >
        <span className="truncate">
          {selected?.nombre_mostrar || "Seleccionar empresa destino"}
        </span>
        <span
          className={`ml-3 text-[10px] text-slate-400 transition ${
            open ? "rotate-180" : ""
          }`}
        >
          ▾
        </span>
      </button>

      {open && !disabled && (
        <>
          <button
            type="button"
            aria-label="Cerrar selector"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-30 cursor-default"
          />

          <div className="absolute left-0 top-full z-40 mt-2 w-full min-w-[320px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="max-h-64 overflow-y-auto p-1.5">
              {companies.map((company) => (
                <button
                  key={company.id}
                  type="button"
                  onClick={() => {
                    onChange(company);
                    setOpen(false);
                  }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left transition hover:bg-slate-50"
                >
                  <span className="block text-sm font-black text-slate-800">
                    {company.nombre_mostrar}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">
                    {company.direccion_completa ||
                      "Sin dirección configurada"}
                  </span>
                </button>
              ))}

              {!companies.length && (
                <div className="px-3 py-5 text-center text-xs text-slate-400">
                  No hay empresas disponibles.
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <p className="mt-0.5 truncate text-[10px] text-slate-500">
        {selected?.direccion_completa ||
          "La empresa seleccionada no tiene una dirección configurada."}
      </p>
    </div>
  );
}

export default function PedidoCompraDetallePage({
  empresaActiva,
  pedidoId,
  onBack,
  onOpenContacts,
  onOpenInventoryReceipt,
  onCreateSupplierInvoice,
  onOpenPurchaseAuthorizationSignature,
}) {
  const empresaId = getEmpresaId(empresaActiva);
  const [pedido, setPedido] = useState({ ...EMPTY_PEDIDO });
  const [contacts, setContacts] = useState([]);
  const [deliveryCompanies, setDeliveryCompanies] = useState([]);
  const [products, setProducts] = useState([]);
  const [patients, setPatients] = useState([]);
  const [taxes, setTaxes] = useState([]);
  const [units, setUnits] = useState([]);
  const [paymentTerms, setPaymentTerms] = useState([]);
  const [loading, setLoading] = useState(Boolean(pedidoId));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [emailOpen, setEmailOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [authorizationModal, setAuthorizationModal] = useState(null);
  const [currentMembership, setCurrentMembership] = useState(null);
  const [linkedSupplierInvoice, setLinkedSupplierInvoice] = useState(null);
  const selectedProvider = useMemo(
    () =>
      contacts.find(
        (contact) => String(contact.id) === String(pedido.proveedor_id || "")
      ) || null,
    [contacts, pedido.proveedor_id]
  );

  // La factura puede registrarse antes o después de recibir los productos.
  // Solo ocultamos "Subir factura" cuando realmente existe un documento
  // identificable vinculado a la orden (no por un borrador vacío o temporal).
  const hasRegisteredSupplierInvoice = Boolean(
    linkedSupplierInvoice?.id &&
      (linkedSupplierInvoice.codigo_generacion ||
        linkedSupplierInvoice.numero_control ||
        linkedSupplierInvoice.numero_factura ||
        linkedSupplierInvoice.numero_factura_fisica)
  );

  // El estado visual combina recepción + facturación. La factura puede
  // registrarse antes, durante o después de recibir físicamente los productos.
  const orderStatusLabel = useMemo(() => {
    if (pedido.estado === "confirmado" && hasRegisteredSupplierInvoice) {
      return "Facturada y pendiente recibir";
    }

    if (pedido.estado === "recepcion_parcial") {
      return hasRegisteredSupplierInvoice
        ? "Recepción parcial y facturada"
        : "Recepción parcial y pendiente facturar";
    }

    if (pedido.estado === "recibido") {
      return hasRegisteredSupplierInvoice
        ? "Recibido y facturada"
        : "Recibido y pendiente facturar";
    }

    return undefined;
  }, [pedido.estado, hasRegisteredSupplierInvoice]);

  const canRegisterSupplierInvoice = Boolean(
    pedido.id &&
      ["confirmado", "recepcion_parcial", "recibido"].includes(pedido.estado)
  );

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      if (!empresaId) return;

      setLoading(true);
      try {
        const [
          contactsData,
          deliveryCompaniesData,
          authorData,
          productsData,
          patientsData,
          taxesData,
          unitsData,
          paymentTermsData,
          orderData,
          linkedInvoiceData,
          membershipData,
        ] = await Promise.all([
          listContacts(empresaId),
          listDeliveryCompanies(),
          getCurrentPurchaseOrderAuthor(),
          listProducts(empresaId),
          listPatients(empresaId),
          listTaxesForCompany(empresaId),
          listUnits(empresaId),
          listPaymentTerms(empresaId),
          pedidoId
            ? getPurchaseOrder(empresaId, pedidoId)
            : Promise.resolve(null),
          pedidoId
            ? findSupplierInvoiceByPurchaseOrder(empresaId, pedidoId)
            : Promise.resolve(null),
          getCurrentCompanyMembership(empresaId),
        ]);

        if (!mounted) return;
        setContacts(contactsData);
        setDeliveryCompanies(deliveryCompaniesData);
        setProducts(productsData);
        setPatients(patientsData);
        setTaxes(taxesData);
        setUnits(unitsData);
        setPaymentTerms(paymentTermsData || []);
        setLinkedSupplierInvoice(linkedInvoiceData || null);
        setCurrentMembership(membershipData || null);

        if (orderData) {
          setPedido({ ...EMPTY_PEDIDO, ...orderData });
        } else {
          const defaultDeliveryCompany =
            deliveryCompaniesData.find(
              (company) => String(company.id) === String(empresaId)
            ) || deliveryCompaniesData[0];

          setPedido({
            ...EMPTY_PEDIDO,
            empresa_entrega_id: defaultDeliveryCompany?.id || empresaId || null,
            empresa_entrega_nombre:
              defaultDeliveryCompany?.nombre_mostrar ||
              empresaActiva?.nombre_comercial ||
              empresaActiva?.razon_social ||
              empresaActiva?.nombre ||
              "",
            direccion_entrega:
              defaultDeliveryCompany?.direccion_completa ||
              empresaActiva?.direccion ||
              "",
            elaborado_por_user_id: authorData?.user_id || null,
            elaborado_por_nombre: authorData?.nombre || "",
          });
        }
      } catch (error) {
        console.error(error);
        if (mounted) setMessage(error.message || "No se pudo cargar el pedido.");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [empresaId, pedidoId]);

  const calculated = useMemo(
    () => calculateOrder(pedido.lineas || []),
    [pedido.lineas]
  );

  useEffect(() => {
    const same = JSON.stringify(calculated.lines) === JSON.stringify(pedido.lineas || []);
    if (!same) {
      setPedido((current) => ({ ...current, lineas: calculated.lines }));
    }
  }, [calculated.lines]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al volver a esta pestaña después de firmar desde el enlace del correo,
  // recargamos únicamente la orden para reflejar el estado AUTORIZADO sin
  // obligar al usuario a refrescar toda la aplicación.
  useEffect(() => {
    if (!empresaId || !pedidoId) return undefined;

    let active = true;
    const refreshAuthorizationState = async () => {
      try {
        const freshOrder = await getPurchaseOrder(empresaId, pedidoId);
        if (active && freshOrder) {
          setPedido((current) => ({ ...current, ...freshOrder }));
        }
      } catch (error) {
        console.warn(
          "No se pudo refrescar el estado de autorización de la orden:",
          error
        );
      }
    };

    const handleFocus = () => refreshAuthorizationState();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshAuthorizationState();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [empresaId, pedidoId]);

  const isConfirmed = ["confirmado", "recepcion_parcial", "recibido"].includes(pedido.estado);
  const isAuthorizationPending = pedido.estado === "autorizacion_pendiente";
  const isAuthorized = ["autorizado", "presupuesto_enviado"].includes(pedido.estado);
  const canCurrentUserAuthorize = Boolean(currentMembership?.puede_autorizar);
  const isLocked = ["cancelado", "recibido"].includes(pedido.estado) || isAuthorizationPending || isAuthorized || isConfirmed;

  const patch = (name, value) => {
    setPedido((current) => ({ ...current, [name]: value }));
  };

  const save = async () => {
    if (!pedido.proveedor_id) {
      setMessage("Seleccioná un proveedor antes de guardar.");
      return null;
    }

    if (!pedido.empresa_entrega_id) {
      setMessage("Seleccioná la empresa o dirección de entrega.");
      return null;
    }

    setSaving(true);
    setMessage("");
    try {
      const saved = await savePurchaseOrder(empresaId, pedido, calculated.totals);
      setPedido(saved);
      setMessage(`Pedido ${saved.numero} guardado correctamente.`);
      return saved;
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo guardar el pedido.");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (estado) => {
    let current = pedido;
    if (!pedido.id) {
      current = await save();
      if (!current) return;
    }

    if (estado === "cancelado") {
      const accepted = window.confirm("¿Cancelar este pedido de compra?");
      if (!accepted) return;
    }

    setSaving(true);
    try {
      const updated = await setPurchaseOrderStatus(empresaId, current.id, estado);
      setPedido((value) => ({ ...value, ...updated }));
      setMessage("Estado actualizado correctamente.");
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo cambiar el estado.");
    } finally {
      setSaving(false);
    }
  };

  const cancelAndExit = async () => {
    if (!pedido.id) {
      onBack?.();
      return;
    }

    if (["cancelado", "recibido"].includes(pedido.estado)) {
      onBack?.();
      return;
    }

    const accepted = window.confirm(
      "¿Cancelar este pedido de compra y volver al listado?"
    );
    if (!accepted) return;

    setSaving(true);
    setMessage("");
    try {
      await setPurchaseOrderStatus(empresaId, pedido.id, "cancelado");
      onBack?.();
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo cancelar el pedido.");
    } finally {
      setSaving(false);
    }
  };


  const resetAuthorization = async () => {
    if (!pedido.id || isConfirmed) return;

    const accepted = window.confirm(
      "¿Restablecer la orden a borrador? La solicitud de autorización pendiente dejará de ser válida."
    );
    if (!accepted) return;

    setSaving(true);
    setMessage("");
    try {
      const updated = await resetPurchaseOrderAuthorization(empresaId, pedido.id);
      setPedido((current) => ({ ...current, ...updated }));
      setMessage("La orden se restableció a borrador.");
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo restablecer la orden.");
    } finally {
      setSaving(false);
    }
  };

  const print = () => setPdfOpen(true);

  const uploadInvoice = async ({ pdf, json, parsed }) => {
    const dte = parsed?.header || {};
    const orderTotal = Number(calculated?.totals?.total || pedido.total || 0);
    const dteTotal = Number(dte.total_pagar || 0);

    const records = await uploadSupplierInvoiceFiles({
      empresaId,
      pedidoCompraId: pedido.id,
      pdf,
      json,
      dte,
    });

    const draft = {
      ...dte,
      id: null,
      estado: "borrador",
      estado_documento: "borrador",
      origen_registro: "pedido_compra_json",
      pedido_compra_id: pedido.id,
      pedido_numero: pedido.numero || pedido.codigo || pedido.id,
      proveedor_id: pedido.proveedor_id || null,
      proveedor_nombre: dte.proveedor_nombre || pedido.proveedor_nombre || "",
      proveedor_correo: dte.proveedor_correo || pedido.proveedor_correo || "",
      termino_pago_id:
        dte.condicion_operacion === 1 ? null : pedido.termino_pago_id || null,
      termino_pago_nombre:
        dte.condicion_operacion === 1
          ? "Contado"
          : pedido.termino_pago_nombre || pedido.termino_pago || "",
      termino_pago:
        dte.condicion_operacion === 1
          ? "Contado"
          : pedido.termino_pago_nombre || pedido.termino_pago || "",
      dias_credito:
        dte.condicion_operacion === 1 ? 0 : Number(pedido.dias_credito || 0),
      numero_factura_fisica: dte.codigo_generacion || dte.numero_control || "",
      lineas: (pedido.lineas || []).map((line, index) => ({
        ...line,
        id: crypto.randomUUID(),
        orden: index + 1,
        metadata: {
          ...(line.metadata || {}),
          origen: "pedido_compra",
          pedido_linea_id: line.id || null,
        },
      })),
      adjuntos: records,
      metadata: {
        ...(dte.metadata || {}),
        dte_detectado: true,
        archivo_ids: records.map((record) => record.id).filter(Boolean),
        adjuntos: records,
        total_dte: dteTotal,
        total_pedido: orderTotal,
        diferencia_total: Number((dteTotal - orderTotal).toFixed(2)),
        json_original: dte.json_original || parsed?.header?.json_original || null,
      },
    };

    setInvoiceOpen(false);
    setLinkedSupplierInvoice({
      id: draft.id || "pendiente-registro",
      estado_documento: "borrador",
      estado: "borrador",
      pedido_compra_id: pedido.id,
    });
    onCreateSupplierInvoice?.(draft);
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm font-black text-slate-400">
        Cargando pedido de compra...
      </div>
    );
  }

  return (
    <div className="ac091-quote-form space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm print:shadow-none">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600 transition hover:text-cyan-800 hover:underline"
              title="Volver al listado de pedidos"
            >
              PEDIDO DE COMPRA
            </button>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black text-slate-950">
                {pedido.numero || "Nuevo pedido"}
              </h1>
              <EstadoPedidoBadge
                estado={pedido.estado}
                label={orderStatusLabel}
              />
            </div>
          </div>

          <div className="ml-auto flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              onClick={print}
              className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-black text-slate-700"
            >
              Imprimir
            </button>

            {!isLocked && (
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white disabled:opacity-40"
              >
                {saving ? "Guardando..." : "Guardar"}
              </button>
            )}

            {pedido.id && pedido.estado === "borrador" ? (
              <button
                type="button"
                onClick={() => setAuthorizationModal("request")}
                disabled={saving}
                className="h-10 rounded-xl border border-cyan-200 bg-cyan-50 px-4 text-xs font-black text-cyan-700 disabled:opacity-40"
              >
                Solicitar autorización
              </button>
            ) : null}

            {pedido.id && isAuthorizationPending && canCurrentUserAuthorize ? (
              <button
                type="button"
                onClick={() => setAuthorizationModal("authorize")}
                disabled={saving}
                className="h-10 rounded-xl bg-emerald-600 px-4 text-xs font-black text-white disabled:opacity-40"
              >
                Autorizar
              </button>
            ) : null}

            {isAuthorized ? (
              <>
                <button
                  type="button"
                  onClick={() => setEmailOpen(true)}
                  disabled={!pedido.proveedor_id}
                  className="h-10 rounded-xl border border-cyan-200 bg-cyan-50 px-4 text-xs font-black text-cyan-700 disabled:opacity-40"
                >
                  Enviar presupuesto
                </button>
                <button
                  type="button"
                  onClick={() => changeStatus("confirmado")}
                  disabled={saving}
                  className="h-10 rounded-xl bg-violet-600 px-4 text-xs font-black text-white disabled:opacity-40"
                >
                  Confirmar orden
                </button>
              </>
            ) : null}

            {pedido.estado === "confirmado" || pedido.estado === "recepcion_parcial" ? (
              <button
                type="button"
                onClick={() => onOpenInventoryReceipt?.(pedido)}
                className="h-10 rounded-xl bg-violet-600 px-4 text-xs font-black text-white"
              >
                Recibir productos
              </button>
            ) : null}

            {canRegisterSupplierInvoice && !hasRegisteredSupplierInvoice ? (
              <button
                type="button"
                onClick={() => setInvoiceOpen(true)}
                className="h-10 rounded-xl border border-violet-200 bg-violet-50 px-4 text-xs font-black text-violet-700"
              >
                Subir factura
              </button>
            ) : null}

            {pedido.id && !isConfirmed && !["borrador", "cancelado"].includes(pedido.estado) ? (
              <button
                type="button"
                onClick={resetAuthorization}
                disabled={saving}
                className="h-10 rounded-xl border border-amber-200 bg-amber-50 px-4 text-xs font-black text-amber-700 disabled:opacity-40"
              >
                Restablecer
              </button>
            ) : null}

            {pedido.id && pedido.estado === "borrador" ? (
              <button
                type="button"
                onClick={cancelAndExit}
                disabled={saving}
                className="h-10 rounded-xl border border-rose-200 px-4 text-xs font-black text-rose-600 disabled:opacity-40"
              >
                Cancelar
              </button>
            ) : null}
          </div>
        </div>

        {message && (
          <div className="mt-3 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-sm font-bold text-cyan-700">
            {message}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="ac091-fields grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-12">
          <div className="xl:col-span-2">
            <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
              Número
            </p>
            <div className="flex h-9 items-center">
              <span
                className={
                  pedido.numero
                    ? "font-mono text-sm font-black tracking-wide text-slate-700"
                    : "text-sm font-semibold text-slate-400"
                }
              >
                {pedido.numero || "Se asignará automáticamente"}
              </span>
              {!pedido.numero && (
                <span className="ml-2 text-[9px] font-bold uppercase tracking-wide text-slate-400">
                  al guardar
                </span>
              )}
            </div>
          </div>

          <div className="xl:col-span-4 [&_input]:border-0 [&_input]:border-b-0 [&_input]:bg-transparent [&_input]:shadow-none [&_input]:ring-0 [&_button]:border-0 [&_button]:border-b-0 [&_button]:bg-transparent [&_button]:shadow-none">
            <ProveedorPicker
              contacts={contacts}
              value={pedido.proveedor_id}
              disabled={isLocked}
              onCreateContact={onOpenContacts}
              onChange={(contact) => {
                setPedido((current) => ({
                  ...current,
                  proveedor_id: contact.id,
                  proveedor_nombre: contact.nombre,
                  proveedor_correo: contact.correo,
                }));
              }}
            />
          </div>

          <label className="block xl:col-span-3">
            <span className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
              Referencia del proveedor
            </span>
            <input
              disabled={isLocked}
              value={pedido.referencia_proveedor || ""}
              onChange={(event) => patch("referencia_proveedor", event.target.value)}
              placeholder="Ej. COT-124"
              className="h-9 w-full border-0 bg-transparent px-0 text-sm font-semibold text-slate-800 outline-none shadow-none transition placeholder:text-slate-400 focus:border-0 focus:ring-0 disabled:text-slate-400"
              style={{
                border: "none",
                borderRadius: 0,
                boxShadow: "none",
              }}
            />
          </label>

          <div className="xl:col-span-3 [&_input]:border-0 [&_input]:bg-transparent [&_input]:shadow-none [&_input]:ring-0 [&_button]:border-0 [&_button]:bg-transparent [&_button]:shadow-none">
            <TerminoPagoPicker
              options={paymentTermOptions(paymentTerms)}
              value={pedido.termino_pago_id || ""}
              onChange={(value) => {
                const term = paymentTerms.find((item) => String(item.id) === String(value));
                setPedido((current) => ({
                  ...current,
                  termino_pago_id: term?.id || null,
                  termino_pago_nombre: term?.nombre || "",
                  termino_pago: term?.nombre || "",
                  dias_credito: Number(term?.dias_credito || 0),
                }));
              }}
              disabled={isLocked}
            />
          </div>

          <div className="md:col-span-2 xl:col-span-4">
            <DeliveryCompanyPicker
              companies={deliveryCompanies}
              value={pedido.empresa_entrega_id}
              disabled={isLocked}
              onChange={(company) => {
                setPedido((current) => ({
                  ...current,
                  empresa_entrega_id: company?.id || null,
                  empresa_entrega_nombre:
                    company?.nombre_mostrar || "",
                  direccion_entrega:
                    company?.direccion_completa || "",
                }));
              }}
            />
          </div>

          <div className="md:col-span-1 xl:col-span-4 [&_input]:border-0 [&_input]:bg-transparent [&_input]:shadow-none [&_input]:ring-0 [&_button]:border-0 [&_button]:bg-transparent [&_button]:shadow-none">
            <FechaCompraField
              label="Fecha de pedido"
              value={pedido.fecha_pedido}
              onChange={(value) => patch("fecha_pedido", value)}
              disabled={isLocked}
            />
          </div>

          <div className="md:col-span-1 xl:col-span-4 [&_input]:border-0 [&_input]:bg-transparent [&_input]:shadow-none [&_input]:ring-0 [&_button]:border-0 [&_button]:bg-transparent [&_button]:shadow-none">
            <FechaCompraField
              label="Fecha límite de entrega"
              value={pedido.fecha_entrega_esperada}
              onChange={(value) => patch("fecha_entrega_esperada", value)}
              disabled={isLocked}
              placeholder="Sin fecha definida"
            />
          </div>
        </div>
      </section>

      <PedidoLineasEditor
        lines={pedido.lineas || []}
        products={products}
        contacts={contacts}
        patients={patients}
        taxes={taxes}
        units={units}
        disabled={isLocked}
        onChange={(lineas) => patch("lineas", lineas)}
      />

      <section className="ac091-summary grid gap-6 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm lg:grid-cols-[1fr_360px]">
        <label className="block max-w-4xl">
          <span className="mb-2 block text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
            Términos y condiciones
          </span>
          <textarea
            rows={5}
            disabled={isLocked}
            value={pedido.terminos_condiciones || ""}
            onChange={(event) =>
              patch("terminos_condiciones", event.target.value)
            }
            placeholder="Escribí los términos y condiciones que aparecerán en el PDF..."
            className="w-full resize-y bg-transparent px-0 py-1 text-sm font-normal text-slate-700 outline-none placeholder:text-slate-400 focus:ring-0 disabled:text-slate-400"
            style={{
              border: "none",
              borderRadius: 0,
              boxShadow: "none",
            }}
          />
        </label>

        <PedidoTotales totals={calculated.totals} />
      </section>

      <PedidoCompraPdfModal
        open={pdfOpen}
        onClose={() => setPdfOpen(false)}
        pedido={pedido}
        empresa={empresaActiva}
        totals={calculated.totals}
      />

      <EnviarPresupuestoModal
        open={emailOpen}
        onClose={() => setEmailOpen(false)}
        pedido={pedido}
        empresa={empresaActiva}
        totals={calculated.totals}
      />

      <AutorizacionCompraModal
        open={Boolean(authorizationModal)}
        mode={authorizationModal || "request"}
        empresaId={empresaId}
        pedido={{ ...pedido, total: calculated?.totals?.total || pedido.total || 0 }}
        currentMembership={currentMembership}
        onClose={() => setAuthorizationModal(null)}
        onRequested={(updated) => {
          setPedido((current) => ({ ...current, ...updated }));
          setMessage("Solicitud enviada al autorizador por notificación y correo.");
        }}
        onAuthorized={(updated) => {
          setPedido((current) => ({ ...current, ...updated }));
          setMessage("Orden autorizada correctamente.");
        }}
        onBuildAuthorizationPdf={() =>
          buildPedidoCompraPdfFile({
            pedido: {
              ...pedido,
              estado:
                authorizationModal === "request"
                  ? "autorizacion_pendiente"
                  : pedido.estado,
            },
            empresa: empresaActiva,
            totals: calculated.totals,
          })
        }
        onOpenSignature={onOpenPurchaseAuthorizationSignature}
      />

      <FacturaProveedorUploadModal
        open={invoiceOpen}
        onClose={() => setInvoiceOpen(false)}
        onSubmit={uploadInvoice}
        onCheckDuplicate={(codigoGeneracion) =>
          findSupplierInvoiceByGenerationCode(empresaId, codigoGeneracion)
        }
        context={{
          empresaId,
          pedidoCompraId: pedido.id,
          pedidoNumero: pedido.numero || pedido.codigo || pedido.id,
          proveedor: selectedProvider || {
            id: pedido.proveedor_id,
            nombre: pedido.proveedor_nombre,
          },
          totalPedido: Number(calculated?.totals?.total || pedido.total || 0),
        }}
      />
    </div>
  );
}
