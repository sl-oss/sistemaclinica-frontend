import "../styles/atlasCompras091.css";
import { createPortal } from "react-dom";

export default function ModalShell({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  maxWidth = "max-w-4xl",
}) {
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="ac091-scope ac091-overlay fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Cerrar modal"
        disabled={!onClose}
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]"
      />
      <section
        role="dialog"
        aria-modal="true"
        className={`ac091-dialog relative flex max-h-[92vh] w-full ${maxWidth} flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl`}
      >
        <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-lg font-black text-slate-950">{title}</h2>
            {subtitle && (
              <p className="mt-1 text-sm font-semibold text-slate-500">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={!onClose}
            aria-label="Cerrar"
            className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-lg font-black text-slate-500 hover:bg-slate-50"
          >
            ×
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>

        {footer && (
          <footer className="border-t border-slate-100 bg-slate-50/60 px-5 py-3">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    document.body
  );
}
