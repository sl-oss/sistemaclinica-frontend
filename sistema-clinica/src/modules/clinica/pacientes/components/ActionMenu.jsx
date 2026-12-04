import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const MENU_WIDTH = 208;
const VIEWPORT_GAP = 12;
const BUTTON_GAP = 8;

export default function ActionMenu({
  ariaLabel = "Abrir acciones",
  disabled = false,
  loading = false,
  children,
}) {
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0, ready: false });

  const close = () => setOpen(false);

  const calculatePosition = () => {
    const button = buttonRef.current;
    if (!button) return;

    const rect = button.getBoundingClientRect();
    const menuHeight = menuRef.current?.offsetHeight || 240;

    let left = rect.right - MENU_WIDTH;
    left = Math.max(VIEWPORT_GAP, Math.min(left, window.innerWidth - MENU_WIDTH - VIEWPORT_GAP));

    let top = rect.bottom + BUTTON_GAP;
    const availableBelow = window.innerHeight - top - VIEWPORT_GAP;

    if (availableBelow < menuHeight && rect.top > menuHeight + BUTTON_GAP) {
      top = rect.top - menuHeight - BUTTON_GAP;
    }

    top = Math.max(VIEWPORT_GAP, Math.min(top, window.innerHeight - menuHeight - VIEWPORT_GAP));
    setPosition({ top, left, ready: true });
  };

  useLayoutEffect(() => {
    if (!open) return;
    calculatePosition();

    const frame = window.requestAnimationFrame(calculatePosition);
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleViewportChange = () => calculatePosition();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") close();
    };

    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg font-black text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-wait disabled:opacity-50"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        {loading ? "…" : "⋮"}
      </button>

      {open &&
        createPortal(
          <>
            <button
              type="button"
              aria-label="Cerrar menú de acciones"
              onClick={close}
              className="fixed inset-0 z-[9998] cursor-default bg-transparent"
            />

            <div
              ref={menuRef}
              role="menu"
              style={{
                position: "fixed",
                top: position.top,
                left: position.left,
                width: MENU_WIDTH,
                visibility: position.ready ? "visible" : "hidden",
              }}
              className="z-[9999] overflow-hidden rounded-xl border border-slate-200 bg-white p-2 text-left shadow-2xl"
              onClick={close}
            >
              {children}
            </div>
          </>,
          document.body
        )}
    </>
  );
}
