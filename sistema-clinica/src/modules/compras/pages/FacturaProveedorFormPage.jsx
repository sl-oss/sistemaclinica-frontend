import EventosMhAcciones from '../../../shared/documentos/EventosMhAcciones';
import RestablecerFacturaModal from '../../../shared/documentos/RestablecerFacturaModal';
import {restablecerCompra} from '../services/restablecerCompraService';
import {calcularCompraConRetenciones} from '../utils/retencionesCompra';
import TransmitirFseModal from '../components/TransmitirFseModal';
import {prepararDatosFseCompra,vincularFsePruebaCompra} from '../services/fseDesdeCompraService';
import NotaCompraModal from '../components/NotaCompraModal';
import {esNotaCompra} from '../services/notasCompraService';
import DestinoCompraImportadaModal from '../components/DestinoCompraImportadaModal';
import { extraerSelloRecepcion } from '../services/selloRecepcionDte';
import {completarContactoCcfDcl} from '../services/contactoCcfDclService';
import CompraDocumentosModal from "../components/CompraDocumentosModal";
import {calculoDteImportado,normalizarNit} from "../services/lectorDteCompras";
import { useEffect, useMemo, useState } from "react";
import ProveedorPicker from "../components/ProveedorPicker";
import TerminoPagoPicker from "../components/TerminoPagoPicker";
import FechaCompraField from "../components/FechaCompraField";
import PedidoLineasEditor from "../components/PedidoLineasEditor";
import PedidoTotales from "../components/PedidoTotales";
import RegistrarPagoModal from "../../../shared/components/modals/RegistrarPagoModal";
import { supabase } from "../../../supabaseClient";
import {
  addDaysToDate,
  listPaymentTerms,
  paymentTermOptions,
} from "../services/terminosPagoService";

import {
  listContacts,
  listPatients,
  listProducts,
  listTaxesForCompany,
  listUnits,
} from "../services/comprasService";
import {
  annulSupplierInvoice,
  confirmSupplierInvoice,
  listPurchaseOrdersForInvoice,
  saveSupplierInvoice,
} from "../services/facturasProveedorService";


function money(value) {
  return Number(value || 0).toLocaleString("es-US", {
    style: "currency",
    currency: "USD",
  });
}

function fecha(value) {
  if (!value) return "-";
  const raw = String(value).slice(0, 10);
  const date = new Date(`${raw}T12:00:00`);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString("es-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function metadataDe(row) {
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

const EMPTY_LINE = {
  id: crypto.randomUUID(),
  tipo_linea: "producto",
  producto_id: null,
  producto_codigo: "",
  producto_nombre: "",
  descripcion: "",
  cantidad: 1,
  unidad_medida_id: null,
  unidad_medida_nombre: "",
  precio_unitario: 0,
  descuento_tipo: "porcentaje",
  descuento_valor: 0,
  descuento_total: 0,
  impuesto_ids: [],
  impuestos_snapshot: [],
  subtotal: 0,
  impuesto_total: 0,
  total: 0,
  orden: 1,
  metadata: {},
};

const EMPTY_FORM = {
  id: null,
  origen_registro: "manual",
  pedido_compra_id: null,
  pedido_numero: "",

  proveedor_id: null,
  proveedor_nombre: "",
  proveedor_correo: "",

  numero_factura_fisica: "",
  numero_control: "",

  fecha_emision: new Date().toISOString().slice(0, 10),
  fecha_vencimiento: "",

  condicion_operacion: 1,
  termino_pago: "",
  termino_pago_id: null,
  termino_pago_nombre: "",
  dias_credito: 0,
  tipo_dte: "fisica",
  moneda: "USD",
  estado: "borrador",

  observaciones: "",
  lineas: [{ ...EMPTY_LINE }],
};

const TIPOS_DOCUMENTO = [
  { value: "fisica", label: "Factura física" },
  { value: "01", label: "Factura electrónica" },
  { value: "03", label: "Comprobante de crédito fiscal" },
  { value: "14", label: "Factura de sujeto excluido" },
  { value: "05", label: "Nota de crédito" },
  { value: "06", label: "Nota de débito" },
];

function normalizeInvoiceLines(lines = []) {
  if (!Array.isArray(lines) || !lines.length) {
    return [{ ...EMPTY_LINE }];
  }

  return lines.map((line, index) => ({
    id: line.id || crypto.randomUUID(),
    tipo_linea: line.tipo_linea || "producto",
    producto_id: line.producto_id || null,
    producto_codigo: line.producto_codigo || line.codigo || "",
    producto_nombre:
      line.producto_nombre ||
      line.descripcion ||
      "",
    descripcion:
      line.descripcion ||
      line.producto_nombre ||
      "",
    cantidad: Number(line.cantidad || 0),
    unidad_medida_id: line.unidad_medida_id || null,
    unidad_medida_nombre:
      line.unidad_medida_nombre ||
      line.unidad_medida_codigo ||
      "",
    precio_unitario: Number(line.precio_unitario || 0),
    descuento_tipo: line.descuento_tipo || "monto",
    descuento_valor: Number(
      line.descuento_valor ??
      line.descuento ??
      line.descuento_total ??
      0
    ),
    descuento_total: Number(
      line.descuento_total ??
      line.descuento ??
      0
    ),
    impuesto_ids:
      line.impuesto_ids ||
      line.tributos ||
      [],
    impuestos_snapshot:
      line.impuestos_snapshot ||
      line.metadata?.impuestos_snapshot ||
      [],
    subtotal: Number(
      line.subtotal ??
      line.venta_gravada ??
      line.compra ??
      0
    ),
    impuesto_total: Number(line.impuesto_total || 0),
    total: Number(
      line.total ??
      line.total_linea ??
      0
    ),
    orden: Number(line.orden || index + 1),
    metadata: line.metadata || {},
  }));
}

function orderToInvoice(order) {
  return {
    pedido_compra_id: order.id,
    pedido_numero:
      order.numero ||
      order.codigo ||
      order.id,

    proveedor_id: order.proveedor_id || null,
    proveedor_nombre: order.proveedor_nombre || "",
    proveedor_correo: order.proveedor_correo || "",

    moneda: order.moneda || "USD",
    termino_pago_id: order.termino_pago_id || null,
    termino_pago_nombre: order.termino_pago_nombre || order.termino_pago || "",
    termino_pago: order.termino_pago_nombre || order.termino_pago || "",
    dias_credito: Number(order.dias_credito || 0),
    condicion_operacion: Number(order.dias_credito || 0) === 0 ? 1 : 2,

    fecha_vencimiento: addDaysToDate(
      new Date().toISOString().slice(0, 10),
      Number(order.dias_credito || 0)
    ),

    lineas: normalizeInvoiceLines(
      (order.lineas || []).map((line, index) => ({
        ...line,
        id: crypto.randomUUID(),
        orden: index + 1,
        metadata: {
          ...(line.metadata || {}),
          origen: "pedido_compra",
          pedido_linea_id: line.id || null,
        },
      }))
    ),
  };
}

function taxSnapshotFromCatalog(tax) {
  if (!tax) return null;

  return {
    id: tax.id,
    es_retencion_renta:tax.metadata?.es_retencion_renta===true,
    nombre: tax.nombre,
    calculo: tax.calculo || "porcentaje",
    importe: Number(tax.importe || 0),
    tipo_impuesto: tax.tipo_impuesto,
    ambito: tax.ambito,
    incluido_precio: Boolean(tax.incluido_precio),
    incluido_precio_modo:
      tax.incluido_precio_modo ||
      (tax.incluido_precio ? "incluido" : "no_incluido"),
  };
}

function hydrateOrderTaxes(lines = [], taxes = []) {
  const byId = new Map(
    taxes.map((tax) => [String(tax.id), tax])
  );

  return lines.map((line) => {
    const ids = Array.isArray(line.impuesto_ids)
      ? line.impuesto_ids
      : [];

    const currentSnapshots = Array.isArray(
      line.impuestos_snapshot
    )
      ? line.impuestos_snapshot
      : [];

    const snapshots = ids
      .map((id) => byId.get(String(id)))
      .filter(Boolean)
      .map(taxSnapshotFromCatalog);

    return {
      ...line,
      impuestos_snapshot:
        snapshots.length > 0
          ? snapshots
          : currentSnapshots,
    };
  });
}

function mapInvoiceToForm(invoice) {
  if (!invoice) return { ...EMPTY_FORM };

  return {
    ...EMPTY_FORM,
    ...invoice,
    sello_recepcion: (typeof invoice.sello_recepcion === 'string' && invoice.sello_recepcion.trim())
      || extraerSelloRecepcion(metadataDe(invoice).json_original) || '',
    condicion_operacion:
      Number(invoice.condicion_operacion || 1),
    termino_pago_id: invoice.termino_pago_id || null,
    termino_pago_nombre:
      invoice.termino_pago_nombre ||
      invoice.termino_pago ||
      invoice.metadata?.termino_pago_nombre ||
      invoice.metadata?.termino_pago ||
      "",
    termino_pago:
      invoice.termino_pago_nombre ||
      invoice.termino_pago ||
      invoice.metadata?.termino_pago_nombre ||
      invoice.metadata?.termino_pago ||
      "",
    dias_credito: Number(invoice.dias_credito || invoice.metadata?.dias_credito || 0),
    lineas: normalizeInvoiceLines(invoice.lineas),
  };
}

function FieldLabel({ children }) {
  return (
    <span className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
      {children}
    </span>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder = "",
  disabled = false,
}) {
  return (
    <label className="block">
      <FieldLabel>{label}</FieldLabel>
      <input
        disabled={disabled}
        value={value || ""}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={placeholder}
        className="h-9 w-full border-0 bg-transparent px-0 text-sm font-semibold text-slate-800 outline-none shadow-none placeholder:text-slate-400 focus:border-0 focus:ring-0 disabled:text-slate-400"
        style={{
          border: "none",
          borderRadius: 0,
          boxShadow: "none",
        }}
      />
    </label>
  );
}

function DropdownField({
  label,
  value,
  onChange,
  options,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const selected =
    options.find(
      (option) => String(option.value) === String(value)
    ) || options[0];

  return (
    <div className="relative">
      <FieldLabel>{label}</FieldLabel>

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex h-9 w-full items-center justify-between border-0 bg-transparent px-0 text-left text-sm font-semibold text-slate-800 outline-none shadow-none transition disabled:text-slate-400"
      >
        <span className="truncate">
          {selected?.label || "Seleccionar"}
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

          <div className="absolute left-0 top-full z-40 mt-2 min-w-full overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="max-h-64 overflow-y-auto p-1.5">
              {options.map((option) => {
                const active =
                  String(option.value) === String(value);

                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      onChange?.(option.value);
                      setOpen(false);
                    }}
                    className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${
                      active
                        ? "bg-cyan-50 text-cyan-700"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function PedidoPickerModal({
  open,
  orders,
  query,
  onQueryChange,
  onSelect,
  onClose,
}) {
  if (!open) return null;

  const filtered = orders.filter((order) => {
    const q = query.trim().toLowerCase();

    if (!q) return true;

    return [
      order.numero,
      order.codigo,
      order.proveedor_nombre,
      order.referencia_proveedor,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.();
        }
      }}
    >
      <section className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-600">
              PEDIDOS DE COMPRA
            </p>
            <h2 className="text-xl font-black text-slate-950">
              Completar factura desde un pedido
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-xl text-lg font-black text-slate-500 hover:bg-slate-50"
          >
            ×
          </button>
        </header>

        <div className="px-5 pb-3">
          <input
            autoFocus
            value={query}
            onChange={(event) =>
              onQueryChange?.(event.target.value)
            }
            placeholder="Buscar número, proveedor o referencia..."
            className="h-10 w-full border-0 bg-transparent px-0 text-sm font-semibold outline-none shadow-none placeholder:text-slate-400 focus:ring-0"
          />
        </div>

        <div className="overflow-y-auto p-2">
          {filtered.map((order) => (
            <button
              key={order.id}
              type="button"
              onClick={() => onSelect?.(order)}
              className="flex w-full items-center justify-between gap-4 rounded-xl px-4 py-3 text-left transition hover:bg-slate-50"
            >
              <div className="min-w-0">
                <p className="font-black text-slate-900">
                  {order.numero ||
                    order.codigo ||
                    "Pedido"}
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold text-slate-500">
                  {order.proveedor_nombre ||
                    "Sin proveedor"}
                </p>
              </div>

              <div className="text-right">
                <p className="font-black text-slate-900">
                  {new Intl.NumberFormat("es-SV", {
                    style: "currency",
                    currency: order.moneda || "USD",
                  }).format(Number(order.total || 0))}
                </p>
                <p className="text-[11px] font-semibold text-slate-400">
                  {order.fecha_pedido || "-"}
                </p>
              </div>
            </button>
          ))}

          {!filtered.length && (
            <div className="px-4 py-10 text-center text-sm font-black text-slate-400">
              No se encontraron pedidos.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function AnulacionFacturaBloqueadaModal({
  open,
  tipoPago,
  montoPagado,
  saldoPendiente,
  onClose,
  onOpenPayments,
  initialAttachments = [],
}) {
  if (!open) return null;

  const estaPagada = tipoPago === "total";

  return (
    <div className="fixed inset-0 z-[10020] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.72-1.36 3.486 0l6.518 11.59C19.01 16.02 18.047 17.667 16.518 17.667H3.482c-1.53 0-2.492-1.647-1.743-2.978l6.518-11.59zM11 14a1 1 0 10-2 0 1 1 0 002 0zm-1-8a1 1 0 00-1 1v4a1 1 0 102 0V7a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-600">
              No se puede anular
            </p>
            <h2 className="mt-1 text-lg font-black text-slate-950">
              Factura {estaPagada ? "pagada" : "pagada parcialmente"}
            </h2>
            <p className="mt-1 text-sm font-semibold leading-5 text-slate-500">
              Esta factura tiene pagos aplicados. Para anularla, primero debés
              anular todos los pagos vinculados.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 px-5 py-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">
              Pagado
            </p>
            <p className="mt-1 text-base font-black text-emerald-700">
              {money(montoPagado)}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">
              Saldo pendiente
            </p>
            <p className="mt-1 text-base font-black text-slate-950">
              {money(saldoPendiente)}
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white px-4 py-2.5 text-xs font-black text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Entendido
          </button>

          {onOpenPayments && (
            <button
              type="button"
              onClick={onOpenPayments}
              className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-black text-white hover:bg-slate-800"
            >
              Ver pagos para anular
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function FacturaProveedorFormPage({
  empresaId,
  invoice,
  onBack,
  onSaved,
  onOpenContacts,
  onOpenPayments,
  initialAttachments = [],
}) {
  const [resetOpen,setResetOpen]=useState(false);
  const [form, setForm] = useState(() =>
    mapInvoiceToForm(invoice)
  );

  const [fsePantalla,setFsePantalla]=useState(null);
  const [metodosPago,setMetodosPago]=useState([]);
  useEffect(()=>{let live=true;if(!empresaId)return;setMetodosPago([]);supabase.schema('erp_core').from('metodos_cobro').select('id,nombre,codigo_mh,activo,para_ingresos_pendientes').eq('empresa_id',empresaId).eq('activo',true).then(({data,error})=>{if(!live)return;if(error)setMessage(error.message);else setMetodosPago((data||[]).filter(m=>!m.para_ingresos_pendientes));});return()=>{live=false;};},[empresaId]);
  const [contacts, setContacts] = useState([]);
  const [products, setProducts] = useState([]);
  const [patients, setPatients] = useState([]);
  const [taxes, setTaxes] = useState([]);
  const [units, setUnits] = useState([]);
  const [paymentTerms, setPaymentTerms] = useState([]);
  const [orders, setOrders] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [cuentaPorPagar, setCuentaPorPagar] = useState(null);
  const [pagosFactura, setPagosFactura] = useState([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [annulmentBlockedModal, setAnnulmentBlockedModal] = useState(null);
  const [documentsOpen,setDocumentsOpen]=useState(false);
  const [destinoCompraOpen,setDestinoCompraOpen]=useState(false);
  const [notaModal,setNotaModal]=useState(null);
  const [attachments] = useState(() =>
    initialAttachments?.length ? initialAttachments : invoice?.metadata?.adjuntos || []
  );

  const [orderPickerOpen, setOrderPickerOpen] =
    useState(false);
  const [orderQuery, setOrderQuery] = useState("");

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      if (!empresaId) return;

      setLoading(true);
      setMessage("");

      try {
        let catalogos=null;
        const json=invoice?.metadata?.json_original;
        if(invoice?.id&&json?.identificacion?.tipoDte==='03'&&!invoice.proveedor_id){
          catalogos=await completarContactoCcfDcl(empresaId,invoice.id);if(catalogos?.omitida)catalogos=null;
        }
        if(json && (!invoice.id || (invoice.estado_documento||invoice.estado||'borrador')==='borrador')){
          const {data,error}=await supabase.schema('erp_core').rpc(invoice.id?'completar_compra_importada':'resolver_catalogos_compra',invoice.id?{p_empresa:empresaId,p_factura:invoice.id}:{p_empresa:empresaId,p_json:json});
          if(error){
            if(catalogos?.proveedor_id||invoice?.proveedor_id){setMessage('El contacto está vinculado. No se pudieron completar otros catálogos: '+error.message);}
            else throw error;
          }else catalogos={...catalogos,...data};
        }
        const [
          contactsData,
          productsData,
          patientsData,
          taxesData,
          unitsData,
          paymentTermsData,
          ordersData,
        ] = await Promise.all([
          listContacts(empresaId),
          listProducts(empresaId),
          listPatients(empresaId),
          listTaxesForCompany(empresaId),
          listUnits(empresaId),
          listPaymentTerms(empresaId),
          listPurchaseOrdersForInvoice(empresaId),
        ]);

        if (!mounted) return;

        setContacts(contactsData || []);
        setForm(current=>{
          if(!catalogos)return current;
          const term=catalogos.termino||{};
          return {...current,...term,proveedor_id:catalogos.proveedor_id,
            metadata:{...current.metadata,...term},
            lineas:current.lineas.map((line,i)=>({...line,...(catalogos.lineas?.[i]||{})})),
          };
        });
        setProducts(productsData || []);
        setPatients(patientsData || []);
        setTaxes(taxesData || []);
        setUnits(unitsData || []);
        setPaymentTerms(paymentTermsData || []);
        setOrders(ordersData || []);
      } catch (error) {
        console.error(error);

        if (mounted) {
          setMessage(
            error.message ||
              "No se pudieron cargar los datos de la factura."
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, [empresaId]);

  const loadInvoicePayments = async () => {
    if (!empresaId || !form.id) {
      setCuentaPorPagar(null);
      setPagosFactura([]);
      return null;
    }

    setLoadingPayments(true);

    try {
      const meta = metadataDe(form);
      const knownAccountId =
        form.cuenta_por_pagar_id ||
        meta.cuenta_por_pagar_id ||
        null;

      let account = null;

      if (knownAccountId) {
        const { data, error } = await supabase
          .schema("erp_core")
          .from("cuentas_por_cobrar")
          .select("*")
          .eq("empresa_id", empresaId)
          .eq("id", knownAccountId)
          .maybeSingle();

        if (error) throw error;
        account = data || null;
      }

      if (!account) {
        const { data, error } = await supabase
          .schema("erp_core")
          .from("cuentas_por_cobrar")
          .select("*")
          .eq("empresa_id", empresaId)
          .eq("tipo_operacion", "saliente")
          .eq("origen_id", form.id)
          .maybeSingle();

        if (error) throw error;
        account = data || null;
      }

      setCuentaPorPagar(account);

      if (!account?.id) {
        setPagosFactura([]);
        return null;
      }

      const { data: payments, error: paymentsError } = await supabase
        .schema("erp_core")
        .from("pagos_cxc")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("cuenta_por_cobrar_id", account.id)
        .eq("tipo_operacion", "saliente")
        .order("fecha_pago", { ascending: false })
        .order("created_at", { ascending: false });

      if (paymentsError) throw paymentsError;
      setPagosFactura(payments || []);
      return {
        ...account,
        pagos_vinculados: payments || [],
      };
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudieron cargar los pagos de la factura.");
      return null;
    } finally {
      setLoadingPayments(false);
    }
  };

  useEffect(() => {
    if (!form.id || (form.estado_documento || form.estado) === "borrador") {
      setCuentaPorPagar(null);
      setPagosFactura([]);
      return;
    }

    loadInvoicePayments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId, form.id, form.estado_documento, form.estado]);

  const calculated = useMemo(
    () => calculoDteImportado(form)||calcularCompraConRetenciones(form.lineas || [],taxes),
    [form.lineas, form.metadata, form.tipo_dte,taxes]
  );

  useEffect(() => {
    const current = JSON.stringify(form.lineas || []);
    const next = JSON.stringify(calculated.lines || []);

    if (current !== next) {
      setForm((value) => ({
        ...value,
        lineas: calculated.lines,
      }));
    }
  }, [calculated.lines]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const applyOrder = (order) => {
    const orderValues = orderToInvoice(order);
    const hydratedLines = hydrateOrderTaxes(
      orderValues.lineas,
      taxes
    );

    setForm((current) => ({
      ...current,
      ...orderValues,
      lineas: hydratedLines,
      origen_registro: "pedido_compra",

      // Estos campos pertenecen a la factura,
      // por eso no se sustituyen con datos del pedido.
      numero_factura_fisica:
        current.numero_factura_fisica || "",
      numero_control:
        current.numero_control || "",
      fecha_emision:
        current.fecha_emision ||
        new Date().toISOString().slice(0, 10),
      tipo_dte:
        current.tipo_dte || "fisica",
      estado:
        current.estado || "borrador",
    }));

    setOrderPickerOpen(false);
    setOrderQuery("");
  };

  const save = async (event) => {
    event.preventDefault();
    setMessage("");
    if(form.metadata?.fse_prueba?.id){setMessage("El FSE ya está reservado. Abrí su emisión para consultar el estado.");return;}

    if ((form.estado_documento || form.estado || "borrador") !== "borrador") {
      setMessage("Solamente las facturas en borrador pueden editarse.");
      return;
    }

    if (!form.proveedor_id) {
      setMessage(
        "Seleccioná un proveedor antes de guardar."
      );
      return;
    }

    if (form.tipo_dte!=="14" && !form.numero_factura_fisica.trim()) {
      setMessage(
        "Escribí el número de factura o código de generación."
      );
      return;
    }

    if (!form.fecha_emision) {
      setMessage("Seleccioná la fecha de emisión.");
      return;
    }

    if(form.metadata?.lectura_json_snapshot){
      const original=form.metadata.json_original;
      if(form.tipo_dte!==original.identificacion.tipoDte||form.codigo_generacion!==original.identificacion.codigoGeneracion||form.numero_control!==original.identificacion.numeroControl||form.fecha_emision!==original.identificacion.fecEmi){
        setMessage("El tipo, código de generación, número de control y fecha deben coincidir con el JSON importado.");return;
      }
      const proveedor=contacts.find(c=>String(c.id)===String(form.proveedor_id));
      const nitEsperado=normalizarNit(original.identificacion?.tipoDte==='14'?original.sujetoExcluido?.numDocumento:original.emisor?.nit);
      if(nitEsperado&&![proveedor?.nit,proveedor?.dui,proveedor?.numero_documento,proveedor?.documento_numero].some(v=>normalizarNit(v)===nitEsperado)){
        setMessage("Seleccioná un proveedor cuyo NIT coincida con el JSON.");return;
      }
    }

    setSaving(true);

    try {
      const payload = {
        ...form,
        numero_factura_fisica:form.numero_factura_fisica || (form.tipo_dte==='14'?`FSE-BORRADOR-${form.id||crypto.randomUUID()}`:''),
        metadata: {
          ...(form.metadata || {}),
          retencion_renta_total:calculated.totals.retencionRenta,
          archivo_ids: attachments.map((item) => item.id).filter(Boolean),
          adjuntos: attachments,
        },

        proveedor_nombre:
          contacts.find(
            (contact) =>
              String(contact.id) ===
              String(form.proveedor_id)
          )?.nombre ||
          form.proveedor_nombre ||
          "",

        condicion_operacion:
          Number(form.dias_credito || 0) === 0 ? 1 : 2,

        subtotal:
          Number(calculated.totals?.subtotal || 0),
        descuento_total:
          Number(calculated.totals?.descuento || 0),
        total_gravado:
          Number(form.metadata?.totales_json?.total_gravado ?? calculated.totals?.subtotal ?? 0),
        iva_total:
          Number(calculated.totals?.impuestos || 0),
        monto_total_operacion:
          Number(form.metadata?.totales_json?.monto_total_operacion ?? calculated.totals?.total ?? 0),
        total_pagar:
          Number(calculated.totals?.total || 0),

        lineas:
          calculated.lines || form.lineas || [],
      };

      const saved = await saveSupplierInvoice(
        empresaId,
        payload
      );

      const savedWithLines = {
        ...saved,
        lineas: calculated.lines || [],
      };

      setForm(mapInvoiceToForm(savedWithLines));
      setMessage("Factura guardada como borrador.");
      await onSaved?.(savedWithLines, { keepOpen: true });
    } catch (error) {
      console.error(error);
      setMessage(
        error.message ||
          "No se pudo guardar la factura de proveedor."
      );
    } finally {
      setSaving(false);
    }
  };

  const documentStatus =
    form.estado_documento || form.estado || "borrador";
  const isDraft = documentStatus === "borrador" && !form.metadata?.fse_prueba?.id;
  const isConfirmed = documentStatus === "confirmada";
  const isAnnulled = documentStatus === "anulada";
  const bloqueoBorrador=esNotaCompra(form)?'Gestioná primero la aplicación de la nota desde su modal.':
    !['borrador','confirmada'].includes(documentStatus)?'Esta factura está anulada y no se puede restablecer.':
    Number(form.total_pagado||0)>0||pagosFactura.some(p=>['aplicado','conciliado'].includes(p.estado))?'Tiene pagos vigentes. Resolvé esos pagos antes de editar.':
    ['aceptado','rechazado','enviando','incierto'].includes(form.metadata?.fse_prueba?.estado)?'El FSE ya tiene un intento de transmisión. Consultá el resultado de Hacienda.':'';
  const resetCompra=async()=>{
    const result=await restablecerCompra(empresaId,form.id);
    const next={...form,...result,lineas:form.lineas.map(l=>{const metadata={...(l.metadata||{})};delete metadata.destino_importacion;return {...l,metadata};})};
    setForm(mapInvoiceToForm(next));setCuentaPorPagar(null);setPagosFactura([]);setFsePantalla(null);
    setMessage('Factura en borrador. Ya podés editar proveedor, fecha y detalle.');
    try{await onSaved?.(next,{keepOpen:true});}catch(e){setMessage('Factura restablecida. Recargá el listado para actualizarlo: '+e.message);}
  };


  const saldoPendienteVisible = Number(
    cuentaPorPagar?.saldo ??
      form.saldo_pendiente ??
      form.total_pagar ??
      calculated?.total ??
      0
  );

  const esFacturaContadoPendiente =
    isConfirmed && !esNotaCompra(form) &&
    Number(form.dias_credito || 0) === 0 &&
    saldoPendienteVisible > 0;

  const confirmInvoice = async () => {
    if (!form.id) {
      setMessage(
        "Guardá primero la factura para poder confirmarla."
      );
      return;
    }

    if(esNotaCompra(form)){setNotaModal('confirmar');return;}
    if (form.metadata?.json_original && !form.pedido_compra_id) {
      setDestinoCompraOpen(true);
      return;
    }

    if (!window.confirm(
      "¿Confirmar esta factura? Después de confirmarla ya no podrá editarse."
    )) return;

    setSaving(true);
    setMessage("");

    try {
      const confirmed = await confirmSupplierInvoice(
        empresaId,
        form.id
      );
      const next = { ...form, ...confirmed };
      setForm(mapInvoiceToForm(next));
      setMessage("Factura confirmada correctamente.");
      await onSaved?.(next, { keepOpen: true });
    } catch (error) {
      console.error(error);
      setMessage(
        error.message || "No se pudo confirmar la factura."
      );
    } finally {
      setSaving(false);
    }
  };

  const cancelInvoice = async () => {
    if (!form.id || !isConfirmed) return;
    if(esNotaCompra(form)){setNotaModal('anular');return;}

    const latestAccount = await loadInvoicePayments();
    const appliedPayments = (
      latestAccount?.pagos_vinculados || pagosFactura || []
    ).filter(
      (payment) => String(payment.estado || "").toLowerCase() === "aplicado"
    );

    let paidAmount = appliedPayments.reduce(
      (total, payment) => total + Number(payment.monto || 0),
      0
    );

    if (latestAccount) {
      const totalAmount = Number(
        latestAccount.monto_total ??
          latestAccount.total ??
          calculated.total ??
          0
      );
      const currentBalance = Number(latestAccount.saldo || 0);
      paidAmount = Math.max(paidAmount, Math.max(totalAmount - currentBalance, 0));
    }

    if (paidAmount > 0) {
      const currentBalance = Number(latestAccount?.saldo ?? cuentaPorPagar?.saldo ?? 0);

      setAnnulmentBlockedModal({
        tipoPago: currentBalance <= 0 ? "total" : "parcial",
        montoPagado: paidAmount,
        saldoPendiente: currentBalance,
      });
      return;
    }

    if (!window.confirm(
      "¿Cancelar esta factura? Se conservará el historial como anulada."
    )) return;

    setSaving(true);
    setMessage("");

    try {
      const annulled = await annulSupplierInvoice(
        empresaId,
        form.id
      );
      const next = { ...form, ...annulled };
      setForm(mapInvoiceToForm(next));
      setMessage("Factura cancelada correctamente.");
      await onSaved?.(next, { keepOpen: true });
    } catch (error) {
      console.error(error);
      setMessage(
        error.message || "No se pudo cancelar la factura."
      );
    } finally {
      setSaving(false);
    }
  };

  const payInvoice = async () => {
    const account = cuentaPorPagar || await loadInvoicePayments();

    if (!account?.id) {
      setMessage("No se encontró la cuenta por pagar vinculada a esta factura.");
      return;
    }

    if (Number(account.saldo || 0) <= 0) {
      setMessage("Esta factura ya no tiene saldo pendiente.");
      return;
    }

    setPaymentModalOpen(true);
  };

  const openRegisteredPayment = (payment) => {
    if (!onOpenPayments) return;
    onOpenPayments({
      cuentaId: payment.cuenta_por_cobrar_id,
      pagoId: payment.id,
    });
  };

  async function abrirFse(){
    setSaving(true);setMessage('');
    try{if(form.metadata?.fse_prueba?.id){setFsePantalla({jobId:form.metadata.fse_prueba.id});return;}
      const method=metodosPago.find(m=>m.id===form.metadata?.fse_metodo_pago_id);
      if(!method?.codigo_mh)throw Error('Seleccioná el método de pago y configurá su código MH.');
      const hydrated={...form,lineas:calculated.lines,metadata:{...(form.metadata||{}),fse_pago_codigo:method.codigo_mh}};
      setFsePantalla({options:await prepararDatosFseCompra(empresaId,hydrated,products,units)});
    }catch(e){setMessage(e.message);}finally{setSaving(false);}
  }
  async function registrarFse(job){const value={id:job.id,estado:job.estado,numero_control:job.numero_control,codigo_generacion:job.codigo_generacion,sello:job.sello||null};setForm(f=>({...f,metadata:{...f.metadata,fse_prueba:value}}));await vincularFsePruebaCompra(empresaId,form,job);}


  if (loading) {
    return (
      <div className="bg-white p-12 text-center text-sm font-black text-slate-400">
        Cargando factura de proveedor...
      </div>
    );
  }

  return (
    <>
      {fsePantalla&&<TransmitirFseModal key={`${empresaId}:${form.id}`} empresaId={empresaId} compraId={form.id} opciones={fsePantalla.options} initialJobId={fsePantalla.jobId} onPrepared={registrarFse} onUpdated={registrarFse} onClose={()=>setFsePantalla(null)}/>}
      <form
        onSubmit={save}
        className="ac091-quote-form space-y-3"
      >
        <section className="bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
                FACTURA DE PROVEEDOR
              </p>

              <h1 className="text-2xl font-black text-slate-950">
                {form.id
                  ? "Editar factura"
                  : "Nueva factura"}
              </h1>
            </div>

            <div className="ml-auto flex flex-wrap gap-2">
              <EventosMhAcciones key={`${empresaId}:${form.id}`} empresaId={empresaId} fseId={form.metadata?.fse_prueba?.id} fseEstado={form.metadata?.fse_prueba?.estado}/>
              {form.id&&form.metadata?.fse_prueba?.estado!=='aceptado'&&!form.metadata?.fse_prueba?.sello&&(!isDraft||form.metadata?.fse_prueba?.id)&&<div className="flex max-w-sm flex-col items-start gap-1"><button type="button" disabled={saving||loadingPayments||!!bloqueoBorrador} title={bloqueoBorrador||'Editar proveedor, fecha y detalle'} onClick={()=>setResetOpen(true)} className="h-10 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-xs font-bold text-emerald-800 disabled:opacity-50">Restablecer a borrador</button>{bloqueoBorrador&&<small className="text-xs text-amber-800">{bloqueoBorrador}</small>}</div>}

              {form.tipo_dte==='14'&&!form.metadata?.lectura_json_snapshot&&(isDraft||form.metadata?.fse_prueba?.id)&&<button type="button" disabled={saving||!form.id} onClick={abrirFse} className="h-10 rounded-xl bg-emerald-700 px-4 text-xs font-black text-white disabled:opacity-40">{form.metadata?.fse_prueba?.id?'Ver emisión FSE':'Transmitir FSE · pruebas'}</button>}
              {isDraft && !form.metadata?.lectura_json_snapshot && (
                <button
                  type="button"
                  onClick={() => setOrderPickerOpen(true)}
                  className="h-10 rounded-xl bg-cyan-50 px-4 text-xs font-black text-cyan-700"
                >
                  Tomar de pedido
                </button>
              )}

              <button
                type="button"
                onClick={onBack}
                disabled={saving}
                className="h-10 rounded-xl px-4 text-xs font-black text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                Volver
              </button>

              {isDraft && (
                <>
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white disabled:opacity-40"
                  >
                    {saving ? "Guardando..." : "Guardar"}
                  </button>

                  {form.id && (
                    <button
                      type="button"
                      onClick={confirmInvoice}
                      disabled={saving}
                      className="h-10 rounded-xl bg-emerald-600 px-4 text-xs font-black text-white disabled:opacity-40"
                    >
                      {esNotaCompra(form)?'Confirmar nota':'Confirmar factura'}
                    </button>
                  )}
                </>
              )}

              {isConfirmed && !esNotaCompra(form) && (
                <>
                  <button
                    type="button"
                    onClick={cancelInvoice}
                    disabled={saving}
                    className="h-10 rounded-xl bg-rose-50 px-4 text-xs font-black text-rose-700 disabled:opacity-40"
                  >
                    Cancelar factura
                  </button>
                  <button
                    type="button"
                    onClick={payInvoice}
                    disabled={saving || loadingPayments || (cuentaPorPagar && Number(cuentaPorPagar.saldo || 0) <= 0)}
                    className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white disabled:opacity-40"
                  >
                    Pagar factura
                  </button>
                </>
              )}

              {isConfirmed && esNotaCompra(form) && <>
                {form.metadata?.nota_solo_fiscal && <button type="button" onClick={()=>setNotaModal('confirmar')} disabled={saving} className="h-10 rounded-xl bg-cyan-50 px-4 text-xs font-bold text-cyan-800">Aplicar al saldo del CCF</button>}
                <button type="button" onClick={()=>setNotaModal('anular')} disabled={saving} className="h-10 rounded-xl bg-rose-50 px-4 text-xs font-bold text-rose-700">Anular nota</button>
              </>}
              {isAnnulled && (
                <span className="inline-flex h-10 items-center rounded-xl bg-rose-50 px-4 text-xs font-black text-rose-700">
                  Factura cancelada
                </span>
              )}
            </div>
          </div>

          {resetOpen&&<RestablecerFacturaModal detalle="La compra volverá a borrador para editar proveedor, fecha y detalle. Se anulará temporalmente su cuenta por pagar y se cancelará su recepción si aún está en borrador. Los datos fiscales originales de los JSON importados se conservan." onConfirm={resetCompra} onClose={()=>setResetOpen(false)}/>}
          {message && (
            <div className="mt-3 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
              {message}
            </div>
          )}

          {esFacturaContadoPendiente && (
            <div className="mt-3 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.72-1.36 3.486 0l6.518 11.59C19.01 16.02 18.047 17.667 16.518 17.667H3.482c-1.53 0-2.492-1.647-1.743-2.978l6.518-11.59zM11 14a1 1 0 10-2 0 1 1 0 002 0zm-1-8a1 1 0 00-1 1v4a1 1 0 102 0V7a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-black text-amber-900">
                    Factura de contado pendiente de pago
                  </p>
                  <p className="mt-0.5 text-xs font-bold leading-5 text-amber-700">
                    El término de pago es de 0 días y todavía existe un saldo de{" "}
                    <span className="font-black">{money(saldoPendienteVisible)}</span>.
                    Registrá el pago para cerrar correctamente la operación.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={payInvoice}
                disabled={saving || loadingPayments}
                className="h-10 shrink-0 rounded-xl bg-amber-600 px-4 text-xs font-black text-white hover:bg-amber-700 disabled:opacity-40"
              >
                Registrar pago ahora
              </button>
            </div>
          )}

          {Math.abs(Number(form.metadata?.diferencia_total || 0)) > 0.01 && (
            <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
              El total del DTE ({money(form.metadata?.total_dte)}) no coincide con el total del pedido ({money(form.metadata?.total_pedido)}). Revisá las líneas e impuestos antes de guardar.
            </div>
          )}

          {esNotaCompra(form)&&<div className="mt-3 rounded-xl bg-cyan-50 p-3 text-xs text-cyan-900"><b>{form.tipo_dte==='05'?'Nota de crédito · disminución':'Nota de débito · aumento'}</b><p className="mt-1">{form.metadata?.nota_solo_fiscal?'Registro fiscal confirmado. Aplicación al saldo del CCF pendiente.':'No genera una recepción ni un pago propio. Los importes originales del JSON se mantienen positivos; el signo lo determina el tipo de nota.'}</p>{(form.metadata?.json_original?.documentoRelacionado||[]).map((r,i)=><p className="mt-1 break-all" key={i}>CCF relacionado: {r.numeroDocumento} · {r.fechaEmision}</p>)}</div>}
          {form.metadata?.total_ajustado_notas!=null&&<div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs"><b>Total ajustado por notas: {money(form.metadata.total_ajustado_notas)}</b><p>Saldo a favor con el proveedor: {money(form.metadata.saldo_favor_proveedor)}</p><p>El total fiscal original del CCF no se modifica.</p></div>}
          {attachments.length>0 && <button type="button" onClick={()=>setDocumentsOpen(true)} className="mt-3 rounded-lg bg-cyan-50 px-3 py-2 text-xs font-bold text-cyan-800 hover:bg-cyan-100">Ver PDF y JSON</button>}
          {documentsOpen&&<CompraDocumentosModal attachments={attachments} onClose={()=>setDocumentsOpen(false)}/>}

          {form.pedido_compra_id && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 bg-cyan-50 px-3 py-2">
              <div>
                <p className="text-xs font-black text-cyan-800">
                  Datos tomados del pedido{" "}
                  {form.pedido_numero}
                </p>
                <p className="text-[11px] font-semibold text-cyan-600">
                  Podés editar cualquier dato antes de guardar.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    origen_registro: "manual",
                    pedido_compra_id: null,
                    pedido_numero: "",

                    proveedor_id: null,
                    proveedor_nombre: "",
                    proveedor_correo: "",

                    fecha_vencimiento: "",
                    condicion_operacion: 1,
                    termino_pago: "",
  termino_pago_id: null,
  termino_pago_nombre: "",
  dias_credito: 0,
                    moneda: "USD",

                    lineas: [
                      {
                        ...EMPTY_LINE,
                        id: crypto.randomUUID(),
                      },
                    ],
                  }))
                }
                className="text-xs font-black text-cyan-700"
              >
                Desvincular
              </button>
            </div>
          )}
        </section>

        <section className="bg-white px-5 py-4 shadow-sm">
          <div className="ac091-fields grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-12">
            <div className="xl:col-span-4 [&_input]:border-0 [&_input]:bg-transparent [&_input]:shadow-none [&_input]:ring-0 [&_button]:border-0 [&_button]:bg-transparent [&_button]:shadow-none">
              <ProveedorPicker
                disabled={!isDraft}
                contacts={contacts}
                value={form.proveedor_id}
                onCreateContact={onOpenContacts}
                onChange={(contact) => {
                  setForm((current) => ({
                    ...current,
                    proveedor_id: contact.id,
                    proveedor_nombre:
                      contact.nombre || "",
                    proveedor_correo:
                      contact.correo || "",
                    proveedor_nit:contact.raw?.nit||'',
                    proveedor_nrc:contact.raw?.nrc||'',
                    proveedor_documento_tipo:['13','36','02','03','37'].includes(contact.raw?.documento_tipo||contact.raw?.tipo_documento)?(contact.raw?.documento_tipo||contact.raw?.tipo_documento):(contact.raw?.nit?'36':contact.raw?.dui?'13':null),
                    proveedor_documento_numero:contact.raw?.numero_documento||contact.raw?.documento_numero||contact.raw?.nit||contact.raw?.dui||'',
                    proveedor_direccion:contact.raw?.direccion_completa||contact.raw?.direccion||'',
                    proveedor_telefono:contact.raw?.telefono||'',

                  }));
                }}
              />
            </div>

            <div className="xl:col-span-4">
              <TextField
                label="Número de factura"
                disabled={!isDraft||!!form.metadata?.lectura_json_snapshot||(form.tipo_dte==='14'&&!form.metadata?.lectura_json_snapshot)}
                value={form.numero_factura_fisica}
                onChange={(value) =>
                  patch(
                    "numero_factura_fisica",
                    value
                  )
                }
                placeholder={form.tipo_dte==='14'?'Se asigna al preparar el FSE':'Número físico o código de generación'}
              />
            </div>

            <div className="xl:col-span-4">
              <TextField
                label="Código de generación"
                disabled={!isDraft||!!form.metadata?.lectura_json_snapshot||(form.tipo_dte==='14'&&!form.metadata?.lectura_json_snapshot)}
                value={form.metadata?.fse_prueba?.codigo_generacion||form.codigo_generacion}
                onChange={(value) =>
                  patch("codigo_generacion", value)
                }
                placeholder="UUID del DTE"
              />
              {(form.sello_recepcion || extraerSelloRecepcion(form.metadata?.json_original)) && (
                <p className="mt-1 break-all text-[10px] leading-4 text-slate-500">
                  <span className="font-semibold">Sello de recepción: </span>
                  {form.sello_recepcion || extraerSelloRecepcion(form.metadata?.json_original)}
                </p>
              )}
            </div>

            <div className="xl:col-span-4">
              <TextField
                label="Número de control"
                disabled={!isDraft||!!form.metadata?.lectura_json_snapshot||(form.tipo_dte==='14'&&!form.metadata?.lectura_json_snapshot)}
                value={form.metadata?.fse_prueba?.numero_control||form.numero_control}
                onChange={(value) =>
                  patch("numero_control", value)
                }
                placeholder="DTE-01, DTE-03, DTE-14..."
              />
            </div>

            <div className="xl:col-span-3 [&_input]:border-0 [&_input]:bg-transparent [&_input]:shadow-none [&_input]:ring-0 [&_button]:border-0 [&_button]:bg-transparent [&_button]:shadow-none">
              <FechaCompraField
                label="Fecha de emisión"
                disabled={!isDraft||!!form.metadata?.lectura_json_snapshot}
                value={form.fecha_emision}
                onChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    fecha_emision: value,
                    fecha_vencimiento: addDaysToDate(value, current.dias_credito),
                  }))
                }
              />
            </div>

            <div className="xl:col-span-3 [&_input]:border-0 [&_input]:bg-transparent [&_input]:shadow-none [&_input]:ring-0 [&_button]:border-0 [&_button]:bg-transparent [&_button]:shadow-none">
              <FechaCompraField
                label="Fecha de vencimiento"
                disabled={!isDraft}
                value={form.fecha_vencimiento}
                onChange={(value) =>
                  patch(
                    "fecha_vencimiento",
                    value
                  )
                }
                placeholder="Sin fecha definida"
              />
            </div>

            <div className="xl:col-span-3 [&_input]:border-0 [&_input]:bg-transparent [&_input]:shadow-none [&_input]:ring-0 [&_button]:border-0 [&_button]:bg-transparent [&_button]:shadow-none">
              <TerminoPagoPicker
                disabled={!isDraft}
                options={form.termino_pago_nombre&&!form.termino_pago_id ? [{value:'dte',label:form.termino_pago_nombre},...paymentTermOptions(paymentTerms)] : paymentTermOptions(paymentTerms)}
                value={form.termino_pago_id || (form.termino_pago_nombre?'dte':'')}
                onChange={(value) => {
                  const term = paymentTerms.find((item) => String(item.id) === String(value));
                  setForm((current) => ({
                    ...current,
                    termino_pago_id: term?.id || null,
                    termino_pago_nombre: term?.nombre || "",
                    termino_pago: term?.nombre || "",
                    dias_credito: Number(term?.dias_credito || 0),
                    condicion_operacion: Number(term?.dias_credito || 0) === 0 ? 1 : 2,
                    fecha_vencimiento: addDaysToDate(
                      current.fecha_emision,
                      Number(term?.dias_credito || 0)
                    ),
                  }));
                }}
              />
            </div>

            {form.tipo_dte==='14'&&!form.metadata?.lectura_json_snapshot&&<div className="xl:col-span-3"><DropdownField disabled={!isDraft} label="Método de pago" value={form.metadata?.fse_metodo_pago_id||''} onChange={id=>{const m=metodosPago.find(x=>x.id===id);patch('metadata',{...(form.metadata||{}),fse_metodo_pago_id:id,fse_pago_codigo:m?.codigo_mh||null});}} options={metodosPago.map(m=>({value:m.id,label:m.nombre}))}/></div>}
            <div className="xl:col-span-3">
              <DropdownField
                label="Tipo de documento"
                disabled={!isDraft||!!form.metadata?.lectura_json_snapshot}
                value={form.tipo_dte}
                onChange={(value) =>
                  patch("tipo_dte", value)
                }
                options={TIPOS_DOCUMENTO}
              />
            </div>
          </div>
        </section>



        <PedidoLineasEditor
          lines={form.lineas || []}
          products={products}
          contacts={contacts}
          patients={patients}
          taxes={taxes}
          units={units}
          disabled={!isDraft||!!form.metadata?.lectura_json_snapshot}
          onChange={(lineas) =>
            patch("lineas", lineas)
          }
        />

        <section className="ac091-summary grid gap-6 bg-white px-5 py-4 shadow-sm lg:grid-cols-[1fr_360px]">
          <label className="block max-w-4xl">
            <FieldLabel>
              Observaciones
            </FieldLabel>

            <textarea
              rows={5}
              value={form.observaciones || ""}
              onChange={(event) =>
                patch(
                  "observaciones",
                  event.target.value
                )
              }
              placeholder="Escribí observaciones de la factura..."
              className="w-full resize-y border-0 bg-transparent px-0 py-1 text-sm font-normal text-slate-700 outline-none shadow-none placeholder:text-slate-400 focus:ring-0"
              style={{
                border: "none",
                borderRadius: 0,
                boxShadow: "none",
              }}
            />
          </label>

          <div className="space-y-3">
            {form.metadata?.lectura_json_snapshot?<div className="rounded-xl bg-slate-50 p-4 text-sm"><h3 className="font-black">Totales del JSON</h3><p>Subtotal informado: {money(form.metadata.totales_json.subtotal)}</p><p>Descuento informado: {money(form.metadata.totales_json.descuento)}</p><p>IVA {form.tipo_dte==='01'?'incluido':'informado'}: {money(form.metadata.totales_json.impuestos)}</p><p className="font-black">{esNotaCompra(form)?'Importe del ajuste':'Total a pagar'}: {money(form.metadata.totales_json.total)}</p><p className="text-xs">Importes originales del DTE, conservados sin recalcular.</p>{form.metadata.dcl_relacionado&&<p className="mt-2 break-all">DCL relacionado: {form.metadata.dcl_relacionado.codigo_generacion} · Líquido {money(form.metadata.dcl_relacionado.liquidacion.liquidoApagar)}</p>}</div>:<div>{calculated.totals.retencionRenta>0&&<p className="mb-2 text-right text-sm font-semibold text-rose-700">Retención de renta: − {money(calculated.totals.retencionRenta)}</p>}<PedidoTotales totals={calculated.totals} /></div>}

            {isConfirmed && (
              <div className="border-t border-slate-200 pt-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                      Pagos efectuados
                    </p>
                    <p className="text-[11px] font-bold text-slate-400">
                      {loadingPayments ? "Cargando pagos..." : `${pagosFactura.length} movimiento${pagosFactura.length === 1 ? "" : "s"}`}
                    </p>
                  </div>
                  {cuentaPorPagar && (
                    <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-[11px] font-black text-cyan-700">
                      Saldo {money(cuentaPorPagar.saldo)}
                    </span>
                  )}
                </div>

                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {!loadingPayments && pagosFactura.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs font-bold text-slate-400">
                      Todavía no hay pagos registrados para esta factura.
                    </div>
                  )}

                  {pagosFactura.map((payment) => (
                    <button
                      key={payment.id}
                      type="button"
                      onClick={() => openRegisteredPayment(payment)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-cyan-300 hover:bg-cyan-50/50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-black text-slate-900">
                          {payment.metodo_nombre || "Método no especificado"}
                        </p>
                        <p className="truncate text-[11px] font-bold text-slate-500">
                          {fecha(payment.fecha_pago)} · {payment.referencia || "Sin referencia"}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-black text-slate-950">{money(payment.monto)}</p>
                        <p className={`text-[10px] font-black uppercase ${payment.estado === "anulado" ? "text-slate-400" : "text-emerald-600"}`}>
                          {payment.estado === "anulado" ? "Anulado" : "Aplicado"}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </form>

      {notaModal&&<NotaCompraModal key={`${empresaId}-${form.id}-${notaModal}`} empresaId={empresaId} factura={form} anular={notaModal==='anular'} onClose={()=>setNotaModal(null)} onDone={async r=>{const next={...form,...r};setForm(mapInvoiceToForm(next));setMessage('Nota actualizada correctamente.');await onSaved?.(next,{keepOpen:true});}}/>}
      {destinoCompraOpen && <DestinoCompraImportadaModal key={`${empresaId}-${form.id}`} empresaId={empresaId} facturaId={form.id} confirmarFactura
        onClose={()=>setDestinoCompraOpen(false)} onDone={async r=>{
          const next = { ...form, ...r.factura, metadata: r.metadata || r.factura?.metadata || form.metadata };
          setForm(mapInvoiceToForm(next));
          setDestinoCompraOpen(false);
          setMessage(r.recepcion_id?`Factura confirmada. Recepción ${r.codigo || ''} en borrador: confirmala en Inventario para ingresar existencias.`:'Factura confirmada como compra / gasto sin inventario.');
          try { await onSaved?.(next, { keepOpen: true }); }
          catch (e) { setMessage(`Factura confirmada. No se pudo actualizar el listado: ${e.message}`); }
        }}/>} 

      <PedidoPickerModal
        open={orderPickerOpen}
        orders={orders}
        query={orderQuery}
        onQueryChange={setOrderQuery}
        onSelect={applyOrder}
        onClose={() => {
          setOrderPickerOpen(false);
          setOrderQuery("");
        }}
      />

      <RegistrarPagoModal
        open={paymentModalOpen}
        empresaId={empresaId}
        tipoOperacion="saliente"
        cuenta={cuentaPorPagar}
        documento={form}
        origenModulo="compras"
        onClose={() => setPaymentModalOpen(false)}
        onSaved={async () => {
          setPaymentModalOpen(false);
          await loadInvoicePayments();
          setMessage("Pago registrado correctamente.");
        }}
      />

      <AnulacionFacturaBloqueadaModal
        open={Boolean(annulmentBlockedModal)}
        tipoPago={annulmentBlockedModal?.tipoPago}
        montoPagado={annulmentBlockedModal?.montoPagado || 0}
        saldoPendiente={annulmentBlockedModal?.saldoPendiente || 0}
        onClose={() => setAnnulmentBlockedModal(null)}
        onOpenPayments={
          onOpenPayments && cuentaPorPagar?.id
            ? () => {
                setAnnulmentBlockedModal(null);
                onOpenPayments({
                  cuentaId: cuentaPorPagar.id,
                  pagoId: null,
                });
              }
            : null
        }
      />
    </>
  );
}
