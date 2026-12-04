import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const pdfDocumentPromiseCache = new Map();

function getCachedPdfDocument(pdfUrl) {
  if (!pdfUrl) {
    return Promise.reject(new Error("No se recibió la URL del PDF."));
  }

  if (!pdfDocumentPromiseCache.has(pdfUrl)) {
    const promise = pdfjsLib
      .getDocument({
        url: pdfUrl,
        withCredentials: false,
      })
      .promise
      .catch((error) => {
        pdfDocumentPromiseCache.delete(pdfUrl);
        throw error;
      });

    pdfDocumentPromiseCache.set(pdfUrl, promise);
  }

  return pdfDocumentPromiseCache.get(pdfUrl);
}

function isPdfCancellationError(error) {
  const name = String(error?.name || "");
  const message = String(error?.message || "").toLowerCase();

  return (
    name === "AbortException" ||
    name === "RenderingCancelledException" ||
    message.includes("loading aborted") ||
    message.includes("rendering cancelled")
  );
}

function PdfPage({
  pdf,
  pageNumber,
  fields,
  values,
  readonly,
  renderField,
  selectedFieldId,
  onMoveField,
  onResizeField,
}) {
  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const [aspectRatio, setAspectRatio] = useState("1 / 1.414");
  const [renderError, setRenderError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let renderTask = null;
    let observer = null;
    let timer = null;

    async function renderPage() {
      const host = hostRef.current;
      const canvas = canvasRef.current;
      if (!host || !canvas || !pdf) return;

      try {
        renderTask?.cancel?.();

        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        setAspectRatio(`${baseViewport.width} / ${baseViewport.height}`);

        const cssWidth = Math.max(host.clientWidth, 320);
        const scale = cssWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });

        const outputScale = window.devicePixelRatio || 1;
        const context = canvas.getContext("2d", { alpha: false });

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({
          canvasContext: context,
          viewport,
          transform:
            outputScale !== 1
              ? [outputScale, 0, 0, outputScale, 0, 0]
              : null,
        });

        await renderTask.promise;
        if (!cancelled) setRenderError("");
      } catch (error) {
        if (!cancelled && !isPdfCancellationError(error)) {
          console.error("Error renderizando PDF:", error);
          setRenderError("No se pudo dibujar esta página del PDF.");
        }
      }
    }

    renderPage();

    if ("ResizeObserver" in window && hostRef.current) {
      observer = new ResizeObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(renderPage, 120);
      });
      observer.observe(hostRef.current);
    }

    return () => {
      cancelled = true;
      clearTimeout(timer);
      observer?.disconnect();
      renderTask?.cancel?.();
    };
  }, [pdf, pageNumber]);

  const beginMove = (event, field) => {
    if (readonly || !onMoveField) return;

    event.preventDefault();
    event.stopPropagation();

    const pageElement = hostRef.current;
    if (!pageElement) return;

    const pageRect = pageElement.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const currentValue = values[field.id] || {};
    const startOffsetX = Number(currentValue.offsetX || 0);
    const startOffsetY = Number(currentValue.offsetY || 0);

    const onPointerMove = (moveEvent) => {
      const deltaX =
        ((moveEvent.clientX - startX) / pageRect.width) * 100;
      const deltaY =
        ((moveEvent.clientY - startY) / pageRect.height) * 100;

      const baseX = Number(field.posicion_x || 0);
      const baseY = Number(field.posicion_y || 0);
      const fieldWidth = Number(field.ancho || 20);
      const fieldHeight = Number(field.alto || 5);

      const nextOffsetX = Math.max(
        -baseX,
        Math.min(
          100 - baseX - fieldWidth,
          startOffsetX + deltaX
        )
      );
      const nextOffsetY = Math.max(
        -baseY,
        Math.min(
          100 - baseY - fieldHeight,
          startOffsetY + deltaY
        )
      );

      onMoveField(field.id, {
        offsetX: nextOffsetX,
        offsetY: nextOffsetY,
      });
    };

    const stopMove = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", stopMove);
      window.removeEventListener("pointercancel", stopMove);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };

    document.body.style.userSelect = "none";
    document.body.style.cursor = "grabbing";
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", stopMove);
    window.addEventListener("pointercancel", stopMove);
  };


  const beginResize = (event, field) => {
    if (readonly || !onResizeField) return;

    event.preventDefault();
    event.stopPropagation();

    const pageElement = hostRef.current;
    if (!pageElement) return;

    const pageRect = pageElement.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const currentValue = values[field.id] || {};
    const startWidth = Number(
      currentValue.widthPercent ?? field.ancho ?? 20
    );
    const startHeight = Number(
      currentValue.heightPercent ?? field.alto ?? 5
    );
    const offsetX = Number(currentValue.offsetX || 0);
    const offsetY = Number(currentValue.offsetY || 0);
    const baseX = Number(field.posicion_x || 0) + offsetX;
    const baseY = Number(field.posicion_y || 0) + offsetY;

    const onPointerMove = (moveEvent) => {
      const deltaWidth =
        ((moveEvent.clientX - startX) / pageRect.width) * 100;
      const deltaHeight =
        ((moveEvent.clientY - startY) / pageRect.height) * 100;

      const maxWidth = Math.max(3, 100 - baseX);
      const maxHeight = Math.max(1, 100 - baseY);

      onResizeField(field.id, {
        widthPercent: Math.max(
          3,
          Math.min(maxWidth, startWidth + deltaWidth)
        ),
        heightPercent: Math.max(
          1,
          Math.min(maxHeight, startHeight + deltaHeight)
        ),
      });
    };

    const stopResize = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };

    document.body.style.userSelect = "none";
    document.body.style.cursor = "nwse-resize";
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
  };


  return (
    <section
      ref={hostRef}
      className="relative mx-auto w-full overflow-hidden bg-white shadow-2xl"
      style={{ aspectRatio }}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block h-full w-full bg-white"
      />

      {renderError && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-rose-50 p-6 text-center text-sm font-black text-rose-700">
          {renderError}
        </div>
      )}

      <div className="absolute inset-0 z-20">
        {fields.map((field) => {
          const fieldValue = values[field.id] || {};
          const offsetX = Number(fieldValue.offsetX || 0);
          const offsetY = Number(fieldValue.offsetY || 0);
          const selected = selectedFieldId === field.id;
          const widthPercent = Number(
            fieldValue.widthPercent ?? field.ancho ?? 20
          );
          const heightPercent = Number(
            fieldValue.heightPercent ?? field.alto ?? 5
          );

          return (
            <div
              key={field.id}
              className="absolute"
              style={{
                left: `${Number(field.posicion_x || 0) + offsetX}%`,
                top: `${Number(field.posicion_y || 0) + offsetY}%`,
                width: `${widthPercent}%`,
                height: `${heightPercent}%`,
              }}
            >
              {!readonly && selected && (
                <button
                  type="button"
                  onPointerDown={(event) => beginMove(event, field)}
                  className="absolute -right-3 -top-3 z-50 grid h-7 w-7 cursor-grab touch-none place-items-center rounded-full bg-violet-600 text-white shadow-lg active:cursor-grabbing"
                  title="Arrastrar campo"
                  aria-label="Arrastrar campo"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 2v20" />
                    <path d="m8 6 4-4 4 4" />
                    <path d="m8 18 4 4 4-4" />
                    <path d="M2 12h20" />
                    <path d="m6 8-4 4 4 4" />
                    <path d="m18 8 4 4-4 4" />
                  </svg>
                </button>
              )}

              {!readonly && selected && (
                <button
                  type="button"
                  onPointerDown={(event) => beginResize(event, field)}
                  className="absolute -bottom-2.5 -right-2.5 z-50 h-5 w-5 cursor-nwse-resize touch-none rounded-sm border-2 border-white bg-violet-600 shadow-lg"
                  title="Estirar campo"
                  aria-label="Estirar campo"
                />
              )}

              <div className={readonly ? "pointer-events-none h-full" : "h-full"}>
                {renderField(field, values[field.id])}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function PdfCanvasDocument({
  pdfUrl,
  fields,
  values,
  readonly,
  renderField,
  selectedFieldId,
  onMoveField,
  onResizeField,
}) {
  const [pdf, setPdf] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPdf() {
      setLoading(true);
      setError("");

      try {
        const loadedPdf = await getCachedPdfDocument(pdfUrl);

        if (!active) return;

        setPdf(loadedPdf);
        setError("");
      } catch (loadError) {
        if (!active || isPdfCancellationError(loadError)) {
          return;
        }

        console.error("Error cargando PDF:", loadError);
        setPdf(null);
        setError(
          loadError?.message ||
            "No se pudo cargar el PDF."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (pdfUrl) {
      loadPdf();
    } else {
      setPdf(null);
      setLoading(false);
      setError("No se recibió la URL del PDF.");
    }

    return () => {
      // No destruimos la tarea aquí. React StrictMode monta,
      // desmonta y vuelve a montar el componente en desarrollo.
      // Cancelarla provocaba “Loading aborted” y dejaba el visor
      // en un estado inconsistente al validar.
      active = false;
    };
  }, [pdfUrl]);

  if (loading) {
    return (
      <div className="grid min-h-[560px] place-items-center bg-white text-sm font-black text-slate-600 shadow-xl">
        Dibujando documento...
      </div>
    );
  }

  if (error || !pdf) {
    return (
      <div className="grid min-h-[560px] place-items-center bg-rose-50 p-8 text-center text-sm font-black text-rose-700 shadow-xl">
        {error || "No se pudo abrir el documento."}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {Array.from({ length: pdf.numPages }, (_, index) => {
        const pageNumber = index + 1;
        const pageFields = fields.filter(
          (field) => Number(field.pagina || 1) === pageNumber
        );

        return (
          <PdfPage
            key={pageNumber}
            pdf={pdf}
            pageNumber={pageNumber}
            fields={pageFields}
            values={values}
            readonly={readonly}
            renderField={renderField}
            selectedFieldId={selectedFieldId}
            onMoveField={onMoveField}
            onResizeField={onResizeField}
          />
        );
      })}
    </div>
  );
}
