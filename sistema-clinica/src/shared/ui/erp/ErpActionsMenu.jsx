import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const VARIANTS = {
  default: {
    row: "text-slate-700 hover:bg-slate-50",
    icon: "bg-slate-100",
  },
  violet: {
    row: "text-violet-700 hover:bg-violet-50",
    icon: "bg-violet-50",
  },
  emerald: {
    row: "text-emerald-700 hover:bg-emerald-50",
    icon: "bg-emerald-50",
  },
  danger: {
    row: "text-rose-700 hover:bg-rose-50",
    icon: "bg-rose-50",
  },
};

export default function ErpActionsMenu({
  label = "registro",
  actions = [],
  disabled = false,
  width = 210,
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }

    const update = () => {
      const button = buttonRef.current;
      if (!button) return;

      const rect = button.getBoundingClientRect();
      const visibleActions = actions.filter((action) => action && !action.hidden);
      const separators = visibleActions.filter((action) => action.separator).length;
      const height = Math.max(72, visibleActions.length * 42 + separators * 7 + 12);
      const margin = 12;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < height + margin && rect.top > height + margin;

      setPosition({
        width,
        left: Math.min(Math.max(margin, rect.right - width), window.innerWidth - width - margin),
        top: openUp
          ? Math.max(margin, rect.top - height - 8)
          : Math.min(rect.bottom + 8, window.innerHeight - height - margin),
        openUp,
      });
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, actions, width]);

  const visibleActions = actions.filter((action) => action && !action.hidden);

  return (
    <div className="relative inline-block">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Acciones de ${label}`}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-lg font-black leading-none text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        ⋮
      </button>

      {open && position && typeof document !== "undefined" &&
        createPortal(
          <>
            <button
              type="button"
              aria-label="Cerrar menú de acciones"
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-[9998] cursor-default bg-transparent"
            />

            <div
              role="menu"
              style={{
                position: "fixed",
                top: position.top,
                left: position.left,
                width: position.width,
              }}
              className={`z-[9999] overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl ${
                position.openUp ? "origin-bottom-right" : "origin-top-right"
              }`}
            >
              {visibleActions.map((action, index) => {
                if (action.separator) {
                  return <div key={`separator-${index}`} className="my-1 border-t border-slate-100" />;
                }

                const variant = VARIANTS[action.variant] || VARIANTS.default;
                return (
                  <button
                    key={action.key || action.label}
                    type="button"
                    role="menuitem"
                    disabled={action.disabled}
                    onClick={() => {
                      setOpen(false);
                      action.onClick?.();
                    }}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black disabled:cursor-not-allowed disabled:opacity-40 ${variant.row}`}
                  >
                    <span className={`grid h-6 w-6 place-items-center rounded-lg ${variant.icon}`}>
                      {action.icon}
                    </span>
                    {action.label}
                  </button>
                );
              })}
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
