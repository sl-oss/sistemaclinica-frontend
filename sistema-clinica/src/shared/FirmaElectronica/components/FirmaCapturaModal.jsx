import { useEffect, useMemo, useRef, useState } from "react";
import {
  GOOGLE_SCRIPT_FONT_IMPORT,
  SCRIPT_FONT_OPTIONS,
  getScriptFontFamily,
} from "./signatureFonts";

function initialsFromName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  if (parts.length === 1) return `${parts[0][0]?.toUpperCase() || ""}.`;
  return `${parts[0][0]?.toUpperCase() || ""}.${parts[Math.max(1, parts.length - 2)][0]?.toUpperCase() || ""}.`;
}

function canvasToDataUrl(canvas) {
  return canvas?.toDataURL("image/png") || "";
}

export default function FirmaCapturaModal({
  open,
  type = "firma",
  initialName = "",
  initialValue = null,
  onClose,
  onAccept,
}) {
  const [tab, setTab] = useState(initialValue?.dataUrl ? "upload" : "auto");
  const [name, setName] = useState(initialName);
  const [font, setFont] = useState(initialValue?.font || "monotype");
  const [uploaded, setUploaded] = useState(initialValue?.dataUrl || "");
  const [fontSize, setFontSize] = useState(
    Number(initialValue?.fontSize || (type === "firma" ? 48 : 40))
  );
  const [imageScale, setImageScale] = useState(
    Number(initialValue?.imageScale || 100)
  );
  const [fontModalOpen, setFontModalOpen] = useState(false);
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);

  const renderedText = useMemo(
    () => (type === "iniciales" ? initialsFromName(name) : name),
    [name, type]
  );

  useEffect(() => {
    if (!open) return;
    setName(initialName || "");
    setFont(initialValue?.font || "monotype");
    setUploaded(initialValue?.dataUrl || "");
    setFontSize(
      Number(initialValue?.fontSize || (type === "firma" ? 48 : 40))
    );
    setImageScale(Number(initialValue?.imageScale || 100));
    setTab(
      initialValue?.dataUrl
        ? "upload"
        : initialValue?.mode || "auto"
    );
  }, [open, initialName, initialValue]);

  useEffect(() => {
    if (!open || tab !== "draw") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.max(600, Math.round(rect.width * ratio));
    canvas.height = Math.max(180, Math.round(rect.height * ratio));
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#172554";
  }, [open, tab]);

  if (!open) return null;

  const point = (event) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const source = event.touches?.[0] || event;
    return { x: source.clientX - rect.left, y: source.clientY - rect.top };
  };

  const startDraw = (event) => {
    event.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const p = point(event);
    drawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const moveDraw = (event) => {
    if (!drawingRef.current) return;
    event.preventDefault();
    const ctx = canvasRef.current.getContext("2d");
    const p = point(event);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const stopDraw = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
  };

  const accept = () => {
    if (!name.trim()) return;

    if (tab === "auto") {
      onAccept({
        mode: "auto",
        name: name.trim(),
        text: renderedText,
        font,
        fontSize: Math.max(6, Math.min(200, Number(fontSize) || 48)),
        imageScale: Math.max(
          25,
          Math.min(200, Number(imageScale) || 100)
        ),
      });
      return;
    }

    if (tab === "draw") {
      onAccept({
        mode: "draw",
        name: name.trim(),
        dataUrl: canvasToDataUrl(canvasRef.current),
        fontSize: Math.max(6, Math.min(200, Number(fontSize) || 48)),
        imageScale: Math.max(
          25,
          Math.min(200, Number(imageScale) || 100)
        ),
      });
      return;
    }

    onAccept({
      mode: "upload",
      name: name.trim(),
      dataUrl: uploaded,
      fontSize: Math.max(6, Math.min(200, Number(fontSize) || 48)),
      imageScale: Math.max(
        25,
        Math.min(200, Number(imageScale) || 100)
      ),
    });
  };

  return (
    <div className="fixed inset-0 z-[200] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <style>{GOOGLE_SCRIPT_FONT_IMPORT}</style>
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-xl font-black text-slate-950">
              {type === "iniciales" ? "Agregar iniciales" : "Agregar firma"}
            </h2>
            <p className="mt-1 text-xs font-semibold text-slate-500">
              Elegí cómo querés representar tu firma electrónica.
            </p>
          </div>
          <button type="button" onClick={onClose} className="ml-auto rounded-lg px-3 py-2 text-2xl text-slate-500 hover:bg-slate-100">×</button>
        </div>

        <div className="overflow-y-auto p-6">
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-500">
              Nombre completo
            </span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-violet-500"
            />
          </label>

          <div className="mt-4 flex gap-2 border-b border-slate-200">
            {[
              ["auto", "Automática"],
              ["draw", "Trazar"],
              ["upload", "Cargar"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                className={`border-b-2 px-4 py-2 text-sm font-black ${
                  tab === value
                    ? "border-violet-600 text-violet-700"
                    : "border-transparent text-slate-500"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "auto" && (
            <div className="mt-5">
              <div className="rounded-xl border border-violet-200 bg-violet-50 px-5 py-6 text-center">
                <div
                  className="min-h-16 leading-tight text-violet-900"
                  style={{
                    fontFamily: getScriptFontFamily(font),
                    fontSize: `${Math.max(
                      6,
                      Math.min(96, Number(fontSize) || 48)
                    )}px`,
                  }}
                >
                  {renderedText || "Nombre del firmante"}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFontModalOpen(true)}
                className="mt-4 flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-violet-300 hover:bg-violet-50"
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">
                    Fuente seleccionada
                  </p>
                  <p className="mt-1 truncate text-sm font-black text-slate-900">
                    {SCRIPT_FONT_OPTIONS.find((item) => item.value === font)?.label}
                  </p>
                </div>
                <span className="rounded-lg bg-violet-100 px-3 py-2 text-xs font-black text-violet-700">
                  Elegir fuente
                </span>
              </button>
            </div>
          )}

          {tab === "draw" && (
            <div className="mt-5">
              <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
                <canvas
                  ref={canvasRef}
                  className="h-56 w-full touch-none cursor-crosshair"
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={stopDraw}
                  onPointerLeave={stopDraw}
                />
              </div>
              <button type="button" onClick={clearCanvas} className="mt-3 rounded-lg bg-slate-100 px-4 py-2 text-sm font-black text-slate-700">
                Limpiar
              </button>
            </div>
          )}

          {tab === "upload" && (
            <div className="mt-5">
              <label className="flex min-h-44 cursor-pointer items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setUploaded(String(reader.result || ""));
                    reader.readAsDataURL(file);
                  }}
                />
                {uploaded ? (
                  <img src={uploaded} alt="Firma cargada" className="max-h-40 max-w-full object-contain" />
                ) : (
                  <div>
                    <p className="font-black text-slate-700">Cargar imagen de firma</p>
                    <p className="mt-1 text-xs font-semibold text-slate-500">PNG, JPG o WEBP</p>
                  </div>
                )}
              </label>
            </div>
          )}

          <div className="mt-5 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-500">
                Tamaño de letra
              </span>
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="range"
                  min="6"
                  max="200"
                  step="1"
                  value={fontSize}
                  onChange={(event) =>
                    setFontSize(Number(event.target.value))
                  }
                  className="min-w-0 flex-1"
                />
                <input
                  type="number"
                  min="6"
                  max="200"
                  step="1"
                  value={fontSize}
                  onChange={(event) =>
                    setFontSize(
                      Math.max(
                        6,
                        Math.min(200, Number(event.target.value) || 6)
                      )
                    )
                  }
                  className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-2 text-center text-sm font-black outline-none focus:border-violet-500"
                />
                <span className="text-xs font-bold text-slate-500">px</span>
              </div>
            </label>

            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-500">
                Escala dentro del campo
              </span>
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="range"
                  min="25"
                  max="200"
                  step="5"
                  value={imageScale}
                  onChange={(event) =>
                    setImageScale(Number(event.target.value))
                  }
                  className="min-w-0 flex-1"
                />
                <input
                  type="number"
                  min="25"
                  max="200"
                  step="5"
                  value={imageScale}
                  onChange={(event) =>
                    setImageScale(
                      Math.max(
                        25,
                        Math.min(200, Number(event.target.value) || 100)
                      )
                    )
                  }
                  className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-2 text-center text-sm font-black outline-none focus:border-violet-500"
                />
                <span className="text-xs font-bold text-slate-500">%</span>
              </div>
              <p className="mt-1 text-[10px] font-semibold text-slate-400">
                Útil para trazos e imágenes que se ven demasiado pequeños.
              </p>
            </label>
          </div>

          <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-xs font-semibold leading-5 text-slate-600">
            Al aceptar, confirmás que esta representación electrónica será utilizada como tu firma o iniciales en este documento.
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-black text-slate-700">
            Cancelar
          </button>
          <button
            type="button"
            onClick={accept}
            disabled={!name.trim() || (tab === "upload" && !uploaded)}
            className="rounded-lg bg-violet-600 px-5 py-2 text-sm font-black text-white disabled:opacity-50"
          >
            Aplicar
          </button>
        </div>
      </div>

      {fontModalOpen && (
        <div
          className="fixed inset-0 z-[260] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm"
          onClick={() => setFontModalOpen(false)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-lg font-black text-slate-950">
                  Elegir estilo de firma
                </h3>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Seleccioná una fuente para la firma automática.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFontModalOpen(false)}
                className="ml-auto rounded-lg px-3 py-2 text-2xl text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <div className="overflow-y-auto p-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {SCRIPT_FONT_OPTIONS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      setFont(item.value);
                      setFontModalOpen(false);
                    }}
                    className={`rounded-xl border p-4 text-left transition ${
                      font === item.value
                        ? "border-violet-500 bg-violet-50 ring-2 ring-violet-200"
                        : "border-slate-200 hover:border-violet-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[10px] font-black uppercase tracking-wide text-slate-500">
                        {item.label}
                      </span>
                      {font === item.value && (
                        <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[9px] font-black uppercase text-white">
                          Seleccionada
                        </span>
                      )}
                    </div>
                    <div
                      className="mt-4 min-h-14 overflow-hidden text-[28px] leading-tight text-violet-900"
                      style={{ fontFamily: item.family }}
                    >
                      {renderedText || "Firma"}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
