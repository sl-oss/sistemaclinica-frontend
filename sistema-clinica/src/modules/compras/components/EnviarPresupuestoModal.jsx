import { useRef } from "react";
import ModalShell from "./ModalShell";
import PedidoCompraPdf from "./PedidoCompraPdf";

function printAttachment(element, title) {
  if (!element) return;

  const printWindow = window.open("", "_blank", "width=1100,height=850");
  if (!printWindow) return;

  printWindow.document.write(`
    <!doctype html>
    <html lang="es">
      <head>
        <meta charset="utf-8" />
        <title>${title}</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          @page { size: A4; margin: 0; }
          html, body { margin: 0; padding: 0; background: white; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        </style>
      </head>
      <body>${element.outerHTML}</body>
    </html>
  `);

  printWindow.document.close();

  setTimeout(() => {
    printWindow.focus();
    printWindow.print();
  }, 700);
}

export default function EnviarPresupuestoModal({
  open,
  onClose,
  pedido,
  empresa,
  totals,
}) {
  const pdfRef = useRef(null);
  const filename = `${pedido?.numero || "P-NUEVO"}.pdf`;

  return (
    <ModalShell
      open={open}
      title="Enviar presupuesto"
      subtitle="Revisá el correo y el documento antes de enviarlo."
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
            disabled
            className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-black text-white opacity-50"
          >
            Enviar correo
          </button>
        </div>
      }
    >
      <div className="grid min-h-0 gap-5 lg:grid-cols-[390px_1fr]">
        <section className="space-y-4">
          {[
            [
              "Para",
              pedido?.proveedor_correo ||
                "El contacto no tiene correo registrado",
            ],
            [
              "De",
              empresa?.correo ||
                empresa?.email ||
                empresa?.correo_electronico ||
                "Correo pendiente en configuración",
            ],
            ["Asunto", `Pedido de compra ${pedido?.numero || ""}`],
          ].map(([label, value]) => (
            <label key={label} className="block">
              <span className="mb-1 block text-[10px] font-black uppercase tracking-wide text-slate-500">
                {label}
              </span>
              <input
                value={value}
                readOnly
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-700"
              />
            </label>
          ))}

          <label className="block">
            <span className="mb-1 block text-[10px] font-black uppercase tracking-wide text-slate-500">
              Cuerpo
            </span>
            <textarea
              rows={9}
              defaultValue={`Estimado proveedor:\n\nAdjuntamos nuestro pedido de compra ${pedido?.numero || ""}.\n\nAgradecemos confirmar disponibilidad y fecha de entrega.\n\nSaludos.`}
              className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium outline-none focus:border-cyan-400"
            />
          </label>

          <button
            type="button"
            onClick={() =>
              printAttachment(
                pdfRef.current,
                pedido?.numero || "Pedido de compra"
              )
            }
            className="flex w-full items-center justify-between rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-left"
          >
            <span>
              <span className="block text-[10px] font-black uppercase tracking-wide text-cyan-700">
                Archivo adjunto
              </span>
              <span className="mt-1 block text-sm font-black text-slate-900">
                {filename}
              </span>
            </span>

            <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-black text-cyan-700">
              Ver PDF
            </span>
          </button>
        </section>

        <section className="min-h-0 overflow-auto rounded-xl bg-slate-200 p-4">
          <div className="mx-auto shadow-2xl">
            <PedidoCompraPdf
              ref={pdfRef}
              pedido={pedido}
              empresa={empresa}
              totals={totals}
            />
          </div>
        </section>
      </div>
    </ModalShell>
  );
}
