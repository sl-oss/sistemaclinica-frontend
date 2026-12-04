import { useEffect, useMemo, useState } from "react";
import ModalShell from "./ModalShell";
import { buildPedidoCompraPdfFile } from "../utils/pedidoCompraPdfFile";
import { getPurchaseOrderSignedPdf } from "../services/pedidoCompraSignedPdfService";
import { stampPedidoCompraEstadoPdf } from "../utils/stampPedidoCompraEstadoPdf";

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PedidoCompraPdfModal({
  open,
  onClose,
  pedido,
  empresa,
  totals,
}) {
  const [pdfUrl, setPdfUrl] = useState("");
  const [pdfBlob, setPdfBlob] = useState(null);
  const [showingSignedPdf, setShowingSignedPdf] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const defaultFilename = useMemo(
    () => `${pedido?.numero || "P-NUEVO"}.pdf`,
    [pedido?.numero]
  );
  const [filename, setFilename] = useState(defaultFilename);

  useEffect(() => {
    setFilename(defaultFilename);
  }, [defaultFilename]);

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false;
    let localUrl = "";

    async function loadPdf() {
      setLoading(true);
      setError("");
      setShowingSignedPdf(false);
      setPdfBlob(null);
      setPdfUrl("");

      try {
        const empresaId = pedido?.empresa_id || empresa?.id || null;
        const signed = await getPurchaseOrderSignedPdf(empresaId, pedido?.id);

        if (cancelled) return;

        if (signed?.url) {
          const response = await fetch(signed.url);
          if (!response.ok) {
            throw new Error("No se pudo abrir el PDF firmado de la autorización.");
          }

          const downloadedBlob = await response.blob();
          if (cancelled) return;

          // El archivo firmado conserva la firma y el sello, pero el estado
          // visible debe reflejar siempre el estado actual de la ODC.
          const stampedBytes = await stampPedidoCompraEstadoPdf(
            downloadedBlob,
            pedido?.estado || "autorizado",
            {
              elaboradoPor:
                pedido?.elaborado_por_nombre ||
                pedido?.creado_por_nombre ||
                pedido?.usuario_creador_nombre ||
                "",
            }
          );
          const blob = new Blob([stampedBytes], { type: "application/pdf" });
          if (cancelled) return;

          localUrl = URL.createObjectURL(blob);
          setPdfBlob(blob);
          setPdfUrl(localUrl);
          setFilename(
            `${pedido?.numero || "pedido-compra"}-autorizado.pdf`
          );
          setShowingSignedPdf(true);
          return;
        }

        const generated = await buildPedidoCompraPdfFile({
          pedido,
          empresa,
          totals,
        });

        if (cancelled) return;
        const blob =
          generated.file instanceof Blob
            ? generated.file
            : new Blob([generated.bytes], { type: "application/pdf" });

        localUrl = URL.createObjectURL(blob);
        setPdfBlob(blob);
        setPdfUrl(localUrl);
        setFilename(generated.filename || defaultFilename);
        setShowingSignedPdf(false);
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause?.message || "No se pudo cargar el PDF de la orden de compra."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPdf();

    return () => {
      cancelled = true;
      if (localUrl) URL.revokeObjectURL(localUrl);
      setPdfUrl("");
      setPdfBlob(null);
      setShowingSignedPdf(false);
    };
  }, [open, pedido, empresa, totals, defaultFilename]);

  const download = () => {
    if (!pdfBlob) return;
    downloadBlob(pdfBlob, filename);
  };

  return (
    <ModalShell
      open={open}
      title="Vista previa del pedido"
      subtitle={
        showingSignedPdf
          ? `${filename} · Documento autorizado y firmado`
          : filename
      }
      onClose={onClose}
      maxWidth="max-w-6xl"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-black text-slate-700"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={download}
            disabled={!pdfBlob || loading}
            className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-black text-white disabled:opacity-50"
          >
            {showingSignedPdf ? "Guardar PDF firmado" : "Guardar PDF"}
          </button>
        </div>
      }
    >
      <div className="h-[76vh] overflow-hidden rounded-xl bg-slate-800">
        {loading && (
          <div className="grid h-full place-items-center text-sm font-bold text-white">
            Buscando documento firmado...
          </div>
        )}

        {!loading && error && (
          <div className="grid h-full place-items-center p-6 text-center text-sm font-bold text-rose-300">
            {error}
          </div>
        )}

        {!loading && !error && pdfUrl && (
          <iframe
            title={`Vista previa ${filename}`}
            src={`${pdfUrl}#toolbar=0&navpanes=0&view=FitH`}
            className="h-full w-full border-0"
          />
        )}
      </div>
    </ModalShell>
  );
}
