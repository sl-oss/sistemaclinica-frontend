import {useRef as useDuplicarCompraRef} from 'react';
import {prepararDuplicadoCompra} from '../services/duplicarFacturaProveedorService';
import FacturasProveedorToolbar from '../components/FacturasProveedorToolbar';
import ConfirmarComprasLoteModal from '../components/ConfirmarComprasLoteModal';
import FacturasProveedorTabla from '../components/FacturasProveedorTabla';
import NotaCompraModal from '../components/NotaCompraModal';
import {esNotaCompra} from '../services/notasCompraService';
import {completarContactosCcfDcl} from '../services/contactoCcfDclService';
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../supabaseClient";
import {
  ErpActionsMenu,
} from "../../../shared/ui/erp";
import ImportarComprasLoteModal from "../components/ImportarComprasLoteModal";
import FacturaProveedorFormPage from "./FacturaProveedorFormPage";
import RegistrarPagoModal from "../../../shared/components/modals/RegistrarPagoModal";
import {
  annulSupplierInvoice,
  confirmSupplierInvoice,
  deleteSupplierInvoice,
  getEmpresaId,
  listSupplierInvoices,
  supplierInvoiceTypeLabel,
} from "../services/facturasProveedorService";

function money(value, currency = "USD") {
  return new Intl.NumberFormat("es-US", {
    style: "currency",
    currency: currency || "USD",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));
}

function dateLabel(value) {
  if (!value) return "-";

  const date = new Date(`${value}T00:00:00`);

  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("es-SV").format(date);
}

function documentStatusBadge(value) {
  const status = value || "borrador";

  const styles = {
    borrador: "bg-slate-100 text-slate-600",
    confirmada: "bg-emerald-50 text-emerald-700",
    anulada: "bg-rose-50 text-rose-700",
  };

  const labels = {
    borrador: "Borrador",
    confirmada: "Confirmada",
    anulada: "Anulada",
  };

  return (
    <span
      className={`inline-flex rounded-lg px-2.5 py-1 text-[11px] font-black ${
        styles[status] || styles.borrador
      }`}
    >
      {labels[status] || status}
    </span>
  );
}

function paymentStatusBadge(value, documentStatus) {
  if (documentStatus === "anulada") {
    return <span className="text-xs font-bold text-slate-400">—</span>;
  }

  if (documentStatus === "borrador") {
    return (
      <span className="inline-flex rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] font-black text-slate-400">
        Sin generar
      </span>
    );
  }

  const status = value || "pendiente";

  const styles = {
    pendiente: "bg-amber-50 text-amber-700",
    parcial: "bg-cyan-50 text-cyan-700",
    pagada: "bg-emerald-50 text-emerald-700",
    vencida: "bg-rose-50 text-rose-700",
  };

  const labels = {
    pendiente: "Pendiente",
    parcial: "Parcial",
    pagada: "Pagada",
    vencida: "Vencida",
  };

  return (
    <span
      className={`inline-flex rounded-lg px-2.5 py-1 text-[11px] font-black ${
        styles[status] || styles.pendiente
      }`}
    >
      {labels[status] || status}
    </span>
  );
}

function totalTaxes(invoice) {
  return (
    Number(invoice.iva_total || 0) +
    Number(invoice.iva_retenido || 0) +
    Number(invoice.iva_percibido || 0) +
    Number(invoice.renta_retenida || 0)
  );
}

function originLabel(invoice) {
  if (invoice.origen_registro === "pedido_compra") {
    return invoice.pedido_numero
      ? `Pedido ${invoice.pedido_numero}`
      : "Pedido de compra";
  }

  if (invoice.origen_registro === "json") return "Archivo JSON";

  return "Manual";
}

function AnulacionDesdeTablaBloqueadaModal({
  open,
  montoPagado,
  saldoPendiente,
  cuentaId,
  onClose,
  onOpenPayments,
}) {
  if (!open) return null;

  const esPagoTotal = Number(saldoPendiente || 0) <= 0;

  return (
    <div className="fixed inset-0 z-[10020] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.72-1.36 3.486 0l6.518 11.59C19.01 16.02 18.047 17.667 16.518 17.667H3.482c-1.53 0-2.492-1.647-1.743-2.978l6.518-11.59zM11 14a1 1 0 10-2 0 1 1 0 002 0zm-1-8a1 1 0 00-1 1v4a1 1 0 102 0V7a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-600">
              No se puede anular
            </p>
            <h2 className="mt-1 text-lg font-black text-slate-950">
              Factura {esPagoTotal ? "pagada" : "pagada parcialmente"}
            </h2>
            <p className="mt-1 text-sm font-semibold leading-5 text-slate-500">
              Primero debés anular los pagos vinculados a esta factura.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
          >
            ×
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 px-5 py-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[10px] font-black uppercase text-slate-400">Pagado</p>
            <p className="mt-1 text-base font-black text-emerald-700">{money(montoPagado)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[10px] font-black uppercase text-slate-400">Saldo pendiente</p>
            <p className="mt-1 text-base font-black text-slate-950">{money(saldoPendiente)}</p>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white px-4 py-2.5 text-xs font-black text-slate-600 ring-1 ring-slate-200"
          >
            Entendido
          </button>

          {onOpenPayments && cuentaId && (
            <button
              type="button"
              onClick={() => onOpenPayments({ cuentaId, pagoId: null })}
              className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-black text-white"
            >
              Ver pagos para anular
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function FacturasProveedorPage({
  empresaActiva,
  onOpenPayments,
  invoiceIdToOpen = null,
  invoiceOpenToken = null,
  initialDraft = null,
  initialDraftToken = null,
  onDraftConsumed,
}) {
  const empresaId = getEmpresaId(empresaActiva);

  const [completandoContactos,setCompletandoContactos]=useState(false);
  const [lectorAbierto,setLectorAbierto]=useState(false);
  const [view, setView] = useState("list");
  const [editing, setEditing] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [workingId, setWorkingId] = useState(null);
  const [seleccionadas,setSeleccionadas]=useState([]),[confirmarLote,setConfirmarLote]=useState(false);
  useEffect(()=>{setSeleccionadas([]);setConfirmarLote(false);},[empresaId]);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("todos");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [paymentFilter, setPaymentFilter] = useState("todos");
  const [originFilter, setOriginFilter] = useState("todos");

  const [paymentModal, setPaymentModal] = useState(null);
  const [notaModal,setNotaModal]=useState(null);
  const [annulmentBlocked, setAnnulmentBlocked] = useState(null);

  const completarContactosAnteriores = async () => {
    if(!empresaId||completandoContactos)return;
    setCompletandoContactos(true);setMessage('');
    try{const r=await completarContactosCcfDcl(empresaId);await load();
      setMessage(`${r.completados||0} CCF con contacto completado. ${(r.errores||[]).length} pendientes.`+((r.errores||[]).length?' '+r.errores.slice(0,3).map(e=>`${e.codigo||e.factura_id}: ${e.error}`).join(' | '):''));
    }catch(e){setMessage(e.message||'No se pudieron completar los contactos.');}finally{setCompletandoContactos(false);}
  };
  const load = async () => {
    if (!empresaId) {
      setInvoices([]);
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      setInvoices(await listSupplierInvoices(empresaId));
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudieron cargar las facturas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [empresaId]);

  useEffect(() => {
    if (!initialDraft) return;
    setEditing(initialDraft);
    setView("form");
    onDraftConsumed?.();
  }, [initialDraftToken]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!invoiceIdToOpen || !invoices.length) return;

    const invoice = invoices.find(
      (item) => String(item.id) === String(invoiceIdToOpen)
    );

    if (!invoice) {
      setMessage("No se encontró la factura de proveedor vinculada al pago.");
      return;
    }

    setEditing(invoice);
    setView("form");
  }, [invoiceIdToOpen, invoiceOpenToken, invoices]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return invoices.filter((invoice) => {
      if (
        typeFilter !== "todos" &&
        String(invoice.tipo_dte) !== typeFilter
      ) {
        return false;
      }

      if (
        statusFilter !== "todos" &&
        invoice.estado_documento !== statusFilter
      ) {
        return false;
      }

      if (
        paymentFilter !== "todos" &&
        invoice.estado_pago !== paymentFilter
      ) {
        return false;
      }

      if (
        originFilter !== "todos" &&
        invoice.origen_registro !== originFilter
      ) {
        return false;
      }

      if (!q) return true;

      return [
        invoice.proveedor_nombre,
        invoice.proveedor_nit,
        invoice.proveedor_nrc,
        invoice.numero_control,
        invoice.codigo_generacion,
        invoice.numero_factura_fisica,
        invoice.pedido_numero,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [
    invoices,
    query,
    typeFilter,
    statusFilter,
    paymentFilter,
    originFilter,
  ]);

  // ATLAS_DUPLICAR_COMPRA_080: preparar copia comercial sin datos fiscales ni pagos.
  const duplicandoCompraRef=useDuplicarCompraRef(false),empresaDuplicadoRef=useDuplicarCompraRef(empresaId);
  empresaDuplicadoRef.current=empresaId;
  const duplicarCompra=async row=>{
    if(duplicandoCompraRef.current||!empresaId)return;
    const empresaSolicitud=empresaId;duplicandoCompraRef.current=true;setWorkingId(row.id);setMessage('');
    try{const copia=await prepararDuplicadoCompra(empresaSolicitud,row.id);
      if(empresaDuplicadoRef.current!==empresaSolicitud)return;
      setEditing(copia);setView('form');
      setMessage('Copia preparada en borrador. Revisá los datos y guardá para crear la nueva factura.');
    }catch(e){if(empresaDuplicadoRef.current===empresaSolicitud)setMessage(e.message||'No se pudo duplicar la factura.');}
    finally{duplicandoCompraRef.current=false;if(empresaDuplicadoRef.current===empresaSolicitud)setWorkingId(null);}
  };
  const openInvoice = (invoice) => {
    setEditing(invoice);
    setView("form");
  };

  const loadAccountAndPayments = async (invoice) => {
    let account = null;

    const knownAccountId =
      invoice.cuenta_por_pagar_id ||
      invoice.metadata?.cuenta_por_pagar_id ||
      null;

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
        .eq("origen_id", invoice.id)
        .maybeSingle();

      if (error) throw error;
      account = data || null;
    }

    if (!account?.id) {
      return { account: null, payments: [] };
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

    return {
      account,
      payments: payments || [],
    };
  };

  const openPaymentModal = async (invoice) => {
    setWorkingId(invoice.id);
    setMessage("");

    try {
      const { account } = await loadAccountAndPayments(invoice);

      if (!account?.id) {
        setMessage("No se encontró la cuenta por pagar vinculada a esta factura.");
        return;
      }

      if (Number(account.saldo || 0) <= 0) {
        setMessage("Esta factura ya está pagada en su totalidad.");
        return;
      }

      setPaymentModal({
        invoice,
        account,
      });
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo preparar el registro del pago.");
    } finally {
      setWorkingId(null);
    }
  };

  const remove = async (invoice) => {
    if (invoice.estado_documento !== "borrador") {
      setMessage("Solamente se pueden eliminar facturas en borrador.");
      return;
    }

    if (!window.confirm("¿Eliminar esta factura en borrador?")) return;

    setWorkingId(invoice.id);
    setMessage("");

    try {
      await deleteSupplierInvoice(empresaId, invoice.id);
      await load();
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo eliminar la factura.");
    } finally {
      setWorkingId(null);
    }
  };

  const confirmInvoice = async (invoice) => {
    if(esNotaCompra(invoice)){setNotaModal({factura:invoice});return;}
    if (
      !window.confirm(
        "¿Confirmar esta factura? Después de confirmarla ya no podrá eliminarse."
      )
    ) {
      return;
    }

    setWorkingId(invoice.id);
    setMessage("");

    try {
      await confirmSupplierInvoice(empresaId, invoice.id);
      await load();
      setMessage(
        invoice.condicion_operacion === 2
          ? "Factura confirmada. Quedó pendiente para Cuentas por pagar."
          : "Factura confirmada. Ya está disponible para registrar el pago."
      );
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo confirmar la factura.");
    } finally {
      setWorkingId(null);
    }
  };

  const annulInvoice = async (invoice) => {
    if(esNotaCompra(invoice)){setNotaModal({factura:invoice,anular:true});return;}
    setWorkingId(invoice.id);
    setMessage("");

    try {
      const { account, payments } = await loadAccountAndPayments(invoice);
      const activePayments = (payments || []).filter(
        (payment) => String(payment.estado || "").toLowerCase() !== "anulado"
      );

      const paidAmount = activePayments.reduce(
        (total, payment) => total + Number(payment.monto || 0),
        0
      );

      if (activePayments.length || paidAmount > 0) {
        setAnnulmentBlocked({
          invoice,
          account,
          montoPagado: paidAmount,
          saldoPendiente: Number(account?.saldo || 0),
        });
        return;
      }

      if (
        !window.confirm(
          "¿Anular esta factura? La anulación conservará el historial del documento."
        )
      ) {
        return;
      }

      await annulSupplierInvoice(empresaId, invoice.id);
      await load();
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo anular la factura.");
    } finally {
      setWorkingId(null);
    }
  };

  const paymentPending = (invoice) => {
    openPaymentModal(invoice);
  };

  if (view === "form") {
    return (
      <FacturaProveedorFormPage
        empresaId={empresaId}
        invoice={editing}
        initialAttachments={editing?.adjuntos || editing?.metadata?.adjuntos || []}
        onBack={() => {
          setEditing(null);
          setView("list");
        }}
        onOpenPayments={onOpenPayments}
        onSaved={async (saved, options = {}) => {
          await load();

          if (options.keepOpen) {
            setEditing(saved);
            return;
          }

          setEditing(null);
          setView("list");
        }}
      />
    );
  }

  const columns = [
    {
      key: "fecha",
      header: "Fecha",
      render: (row) => (
        <span className="font-bold text-slate-700">
          {dateLabel(row.fecha_emision)}
        </span>
      ),
    },
    {
      key: "documento",
      header: "Documento",
      render: (row) => (
        <div>
          <p className="font-black text-slate-900">
            {supplierInvoiceTypeLabel(row.tipo_dte)}
          </p>
          <p className="mt-0.5 max-w-[220px] truncate text-[11px] font-semibold text-slate-400">
            {row.numero_factura_fisica ||
              row.numero_control ||
              row.codigo_generacion ||
              "Sin número"}
          </p>
        </div>
      ),
    },
    {
      key: "proveedor",
      header: "Proveedor",
      render: (row) => (
        <div>
          <p className="font-black text-slate-900">
            {row.proveedor_nombre || "-"}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
            {row.proveedor_nit ||
              row.proveedor_documento_numero ||
              "Sin documento"}
          </p>
        </div>
      ),
    },
    {
      key: "origen",
      header: "Origen",
      render: (row) => (
        <span className="font-bold text-slate-700">
          {originLabel(row)}
        </span>
      ),
    },
    {
      key: "subtotal",
      header: "Subtotal",
      align: "right",
      render: (row) => (
        <span className="font-bold text-slate-700">
          {money(row.subtotal, row.moneda)}
        </span>
      ),
    },
    {
      key: "impuestos",
      header: "Impuestos",
      align: "right",
      render: (row) => (
        <span className="font-bold text-slate-700">
          {money(totalTaxes(row), row.moneda)}
        </span>
      ),
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (row) => (
        <span className="font-black text-slate-950">
          {money(row.total_pagar, row.moneda)}
        </span>
      ),
    },
    {
      key: "saldo",
      header: "Saldo pendiente",
      align: "right",
      render: (row) => (
        <span
          className={`font-black ${
            Number(row.saldo_pendiente || 0) > 0
              ? "text-amber-700"
              : "text-emerald-700"
          }`}
        >
          {money(row.saldo_pendiente, row.moneda)}
        </span>
      ),
    },
    {
      key: "estado_documento",
      header: "Documento",
      render: (row) =>
        documentStatusBadge(row.estado_documento),
    },
    {
      key: "estado_pago",
      header: "Pago",
      render: (row) => {
        if(esNotaCompra(row))return <span className="text-xs text-slate-500">{row.estado_documento==='borrador'?'Sin confirmar':row.metadata?.nota_solo_fiscal?'Aplicación pendiente':'Ajuste de CCF'}</span>;
        const contadoPendiente =
          row.estado_documento === "confirmada" &&
          Number(row.dias_credito || row.metadata?.dias_credito || 0) === 0 &&
          Number(row.saldo_pendiente || 0) > 0;

        return (
          <div className="flex flex-col items-start gap-1">
            {paymentStatusBadge(
              row.estado_pago,
              row.estado_documento
            )}
            {contadoPendiente && (
              <span className="inline-flex rounded-lg bg-amber-100 px-2 py-1 text-[10px] font-black text-amber-800">
                Contado · registrar pago
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "acciones",
      header: "Acción",
      align: "right",
      render: (row) => {
        const isDraft = row.estado_documento === "borrador";
        const isConfirmed =
          row.estado_documento === "confirmada";
        const isAnnulled = row.estado_documento === "anulada";
        const isPaid = row.estado_pago === "pagada";
        const busy = workingId === row.id;

        const actions = [
          {key:'duplicate_080',label:'Duplicar factura',icon:'⧉',disabled:busy,onClick:()=>duplicarCompra(row)},
          {
            key: "open",
            label: isDraft ? "Ver / editar" : "Ver detalle",
            icon: isDraft ? "✎" : "◉",
            disabled: busy,
            onClick: () => openInvoice(row),
          },
        ];

        if (isDraft) {
          actions.push(
            {
              key: "confirm",
              label: "Confirmar",
              icon: "✓",
              disabled: busy,
              onClick: () => confirmInvoice(row),
            },
            { separator: true },
            {
              key: "delete",
              label: "Eliminar",
              icon: "×",
              variant: "danger",
              disabled: busy,
              onClick: () => remove(row),
            }
          );
        }

        if(isConfirmed&&esNotaCompra(row)){
          if(row.metadata?.nota_solo_fiscal)actions.push({key:'aplicar-nota',label:'Aplicar al saldo del CCF',icon:'↔',onClick:()=>setNotaModal({factura:row})});
          actions.push({key:'anular-nota',label:'Anular nota',icon:'!',variant:'danger',onClick:()=>setNotaModal({factura:row,anular:true})});
        }
        if (isConfirmed && !isPaid && !esNotaCompra(row)) {
          actions.push(
            {
              key: "pay",
              label:
                row.estado_pago === "parcial"
                  ? "Registrar otro pago"
                  : "Pagar",
              icon: "$",
              disabled: busy,
              onClick: () => paymentPending(row),
            },
            { separator: true },
            {
              key: "annul",
              label: "Anular",
              icon: "!",
              variant: "danger",
              disabled: busy,
              onClick: () => annulInvoice(row),
            }
          );
        }

        if (isConfirmed && isPaid && !esNotaCompra(row)) {
          actions.push({
            key: "payments",
            label: "Ver pagos",
            icon: "$",
            disabled: busy,
            onClick: async () => {
              try {
                const { account } = await loadAccountAndPayments(row);
                if (!account?.id) {
                  setMessage("No se encontró la cuenta por pagar vinculada.");
                  return;
                }
                onOpenPayments?.({
                  cuentaId: account.id,
                  pagoId: null,
                });
              } catch (error) {
                console.error(error);
                setMessage(error.message || "No se pudieron abrir los pagos.");
              }
            },
          });
        }

        if (isAnnulled) {
          actions.push({
            key: "annulled",
            label: "Factura anulada",
            icon: "—",
            disabled: true,
          });
        }

        return (
          <ErpActionsMenu
            label={
              row.numero_factura_fisica ||
              row.numero_control ||
              "factura"
            }
            actions={actions}
          />
        );
      },
    },
  ];

  return (
    <div className="fp-invoices-page ac091-invoices space-y-3">
      <FacturasProveedorToolbar
        eyebrow="COMPRAS"
        title="Facturas de proveedor"
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Buscar factura, proveedor, documento o pedido..."
        countLabel={`${filtered.length} facturas`}
        headerActions={<><details className="fp-header-more"><summary aria-label="Más opciones">⋯</summary><div><button type="button" disabled={!empresaId||loading||completandoContactos} onClick={completarContactosAnteriores}>{completandoContactos?'Completando…':'Completar contactos CCF'}</button></div></details><button type="button" disabled={!empresaId||loading} onClick={()=>setLectorAbierto(true)} className="fp-import-button">Importar JSON y PDF</button></>}
        primaryLabel="Nueva factura"
        onPrimary={() => {
          setEditing(null);
          setView("form");
        }}
        message={message}
        filters={[
          {
            id: "tipo",
            label: "Tipo de documento",
            value: typeFilter,
            defaultValue: "todos",
            onChange: setTypeFilter,
            tone: "cyan",
            options: [
              { value: "todos", label: "Todos los documentos" },
              { value: "fisica", label: "Factura física" },
              { value: "01", label: "Factura electrónica" },
              { value: "03", label: "Crédito fiscal" },
              { value: "14", label: "Sujeto excluido" },
            ],
          },
          {
            id: "estado_documento",
            label: "Documento",
            value: statusFilter,
            defaultValue: "todos",
            onChange: setStatusFilter,
            tone: "emerald",
            options: [
              { value: "todos", label: "Todos" },
              { value: "borrador", label: "Borrador" },
              { value: "confirmada", label: "Confirmada" },
              { value: "anulada", label: "Anulada" },
            ],
          },
          {
            id: "estado_pago",
            label: "Pago",
            value: paymentFilter,
            defaultValue: "todos",
            onChange: setPaymentFilter,
            tone: "amber",
            options: [
              { value: "todos", label: "Todos" },
              { value: "pendiente", label: "Pendiente" },
              { value: "parcial", label: "Parcial" },
              { value: "pagada", label: "Pagada" },
              { value: "vencida", label: "Vencida" },
            ],
          },
          {
            id: "origen",
            label: "Origen",
            value: originFilter,
            defaultValue: "todos",
            onChange: setOriginFilter,
            tone: "violet",
            options: [
              { value: "todos", label: "Todos los orígenes" },
              { value: "manual", label: "Ingreso manual" },
              { value: "pedido_compra", label: "Pedido de compra" },
              { value: "json", label: "Archivo JSON" },
            ],
          },
        ]}
      />

      {lectorAbierto&&<ImportarComprasLoteModal key={empresaId} empresaId={empresaId} onClose={()=>setLectorAbierto(false)} onDone={load}/>}

      {seleccionadas.length>0&&<div className="fp-selection-bar"><span><b>{seleccionadas.length}</b> seleccionadas</span><div><button type="button" onClick={()=>setSeleccionadas([])}>Limpiar selección</button><button type="button" disabled={loading} onClick={()=>setConfirmarLote(true)} className="fp-confirm-button">Confirmar seleccionadas</button></div></div>}
      <FacturasProveedorTabla columns={columns} rows={filtered} loading={loading} onOpen={openInvoice} seleccionadas={seleccionadas} onSeleccion={(id,checked)=>setSeleccionadas(xs=>checked?[...new Set([...xs,id])]:xs.filter(v=>v!==id))} onSeleccionTodos={checked=>{const ids=filtered.filter(f=>f.estado_documento==='borrador').map(f=>f.id);setSeleccionadas(xs=>checked?[...new Set([...xs,...ids])]:xs.filter(id=>!ids.includes(id)));}}/>
      {confirmarLote&&<ConfirmarComprasLoteModal key={empresaId} empresaId={empresaId} facturas={invoices.filter(f=>seleccionadas.includes(f.id)&&f.estado_documento==='borrador')} onClose={()=>{setConfirmarLote(false);setSeleccionadas([]);}} onDone={load}/>}


      {notaModal&&<NotaCompraModal key={`${empresaId}-${notaModal.factura.id}`} empresaId={empresaId} factura={notaModal.factura} anular={notaModal.anular} onClose={()=>setNotaModal(null)} onDone={async()=>{await load();setMessage('Nota actualizada correctamente.');}}/>}
      <RegistrarPagoModal
        open={Boolean(paymentModal)}
        empresaId={empresaId}
        tipoOperacion="saliente"
        cuenta={paymentModal?.account || null}
        documento={paymentModal?.invoice || null}
        origenModulo="compras"
        onClose={() => setPaymentModal(null)}
        onSaved={async () => {
          setPaymentModal(null);
          await load();
          setMessage("Pago registrado correctamente.");
        }}
      />

      <AnulacionDesdeTablaBloqueadaModal
        open={Boolean(annulmentBlocked)}
        montoPagado={annulmentBlocked?.montoPagado || 0}
        saldoPendiente={annulmentBlocked?.saldoPendiente || 0}
        cuentaId={annulmentBlocked?.account?.id || null}
        onClose={() => setAnnulmentBlocked(null)}
        onOpenPayments={(context) => {
          setAnnulmentBlocked(null);
          onOpenPayments?.(context);
        }}
      />
    </div>
  );
}