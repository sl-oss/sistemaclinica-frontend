import { useEffect, useMemo, useState } from "react";
import ModalShell from "./ModalShell";
import {
  authorizePurchaseOrder,
  listPurchaseOrderApprovers,
  requestPurchaseOrderAuthorization,
} from "../services/comprasService";

function approverLabel(user) {
  return user?.nombre_mostrar || user?.nombre || user?.correo || "Usuario";
}

export default function AutorizacionCompraModal({
  open,
  mode = "request",
  empresaId,
  pedido,
  currentMembership,
  onClose,
  onRequested,
  onAuthorized,
  onBuildAuthorizationPdf,
  onOpenSignature,
}) {
  const [approvers, setApprovers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || mode !== "request" || !empresaId) return;

    let mounted = true;
    setLoading(true);
    setMessage("");

    listPurchaseOrderApprovers(empresaId)
      .then((rows) => {
        if (!mounted) return;
        setApprovers(rows || []);
        setSelectedUserId((current) => current || rows?.[0]?.user_id || "");
      })
      .catch((error) => {
        if (mounted) setMessage(error.message || "No se pudieron cargar los autorizadores.");
      })
      .finally(() => mounted && setLoading(false));

    return () => {
      mounted = false;
    };
  }, [open, mode, empresaId]);

  const selected = useMemo(
    () => approvers.find((item) => String(item.user_id) === String(selectedUserId)) || null,
    [approvers, selectedUserId]
  );

  if (!open) return null;

  const submitRequest = async () => {
    if (!selected?.user_id) {
      setMessage("Seleccioná un OWNER o ADMIN para solicitar la autorización.");
      return;
    }

    setLoading(true);
    setMessage("");
    try {
      if (!onBuildAuthorizationPdf) {
        throw new Error("No se encontró el componente del PDF de la orden.");
      }

      const generatedPdf = await onBuildAuthorizationPdf();
      const updated = await requestPurchaseOrderAuthorization({
        empresaId,
        pedido,
        approver: selected,
        pdfFile: generatedPdf.file,
        pdfPageNumber: generatedPdf.pageNumber,
      });
      onRequested?.(updated);
      onClose?.();
    } catch (error) {
      setMessage(error.message || "No se pudo solicitar la autorización.");
    } finally {
      setLoading(false);
    }
  };

  const startAuthorization = async () => {
    setLoading(true);
    setMessage("");

    try {
      let signatureResult = null;

      if (onOpenSignature) {
        signatureResult = await onOpenSignature({
          tipo: "pedido_compra",
          empresaId,
          pedido,
          autorizador: currentMembership,
        });

        if (signatureResult === false || signatureResult?.cancelled) {
          setLoading(false);
          return;
        }
      } else {
        throw new Error(
          "Falta conectar onOpenPurchaseAuthorizationSignature con la pantalla de Firma Electrónica."
        );
      }

      if (signatureResult?.deferred) {
        onClose?.();
        return;
      }

      const updated = await authorizePurchaseOrder({
        empresaId,
        pedidoId: pedido.id,
        signatureResult,
      });
      onAuthorized?.(updated);
      onClose?.();
    } catch (error) {
      setMessage(error.message || "No se pudo autorizar la orden.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={mode === "request" ? "Solicitar autorización" : "Autorizar orden de compra"}
      subtitle={pedido?.numero || "Pedido de compra"}
      maxWidth="max-w-xl"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-black text-slate-700 disabled:opacity-40"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={mode === "request" ? submitRequest : startAuthorization}
            disabled={loading}
            className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-black text-white disabled:opacity-40"
          >
            {loading
              ? "Procesando..."
              : mode === "request"
                ? "Enviar solicitud"
                : "Continuar a firma"}
          </button>
        </div>
      }
    >
      {mode === "request" ? (
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-600">
            Seleccioná al OWNER o ADMIN que deberá autorizar la orden. Recibirá una notificación en el sistema y un correo electrónico.
          </p>

          <label className="block">
            <span className="mb-2 block text-[10px] font-black uppercase tracking-[0.1em] text-slate-500">
              Autorizará
            </span>
            <select
              value={selectedUserId}
              onChange={(event) => setSelectedUserId(event.target.value)}
              disabled={loading}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-cyan-400"
            >
              <option value="">Seleccionar usuario</option>
              {approvers.map((user) => (
                <option key={user.user_id} value={user.user_id}>
                  {approverLabel(user)} · {String(user.rol || "").toUpperCase()}
                </option>
              ))}
            </select>
          </label>

          {!loading && !approvers.length && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-700">
              No hay usuarios OWNER o ADMIN activos en esta empresa.
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-black uppercase tracking-wide text-emerald-700">
              Autorización pendiente
            </p>
            <p className="mt-2 text-sm leading-6 text-emerald-900">
              Al continuar se abrirá el flujo de Firma Electrónica para validar y firmar esta orden con tu firma configurada.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 text-sm text-slate-600">
            <p><strong className="text-slate-900">Orden:</strong> {pedido?.numero || "—"}</p>
            <p className="mt-1"><strong className="text-slate-900">Proveedor:</strong> {pedido?.proveedor_nombre || "—"}</p>
          </div>
        </div>
      )}

      {message && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
          {message}
        </div>
      )}
    </ModalShell>
  );
}
