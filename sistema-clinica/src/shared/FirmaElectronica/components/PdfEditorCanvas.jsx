import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const pdfPromiseCache = new Map();

function getCachedPdf(pdfUrl) {
  if (!pdfPromiseCache.has(pdfUrl)) {
    const promise = pdfjsLib
      .getDocument({
        url: pdfUrl,
        withCredentials: false,
      })
      .promise
      .catch((error) => {
        pdfPromiseCache.delete(pdfUrl);
        throw error;
      });

    pdfPromiseCache.set(pdfUrl, promise);
  }

  return pdfPromiseCache.get(pdfUrl);
}

function isCancellationError(error) {
  const name = String(error?.name || "");
  const message = String(error?.message || "").toLowerCase();

  return (
    name === "RenderingCancelledException" ||
    name === "AbortException" ||
    message.includes("rendering cancelled") ||
    message.includes("loading aborted")
  );
}

export default function PdfEditorCanvas({
  pdfUrl,
  children,
  onPointerDown,
  canvasRef,
}) {
  const hostRef = useRef(null);
  const visibleCanvasRef = useRef(null);
  const renderVersionRef = useRef(0);
  const resizeTimerRef = useRef(null);

  const [aspectRatio, setAspectRatio] = useState("1 / 1.414");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let observer = null;

    async function renderPdf() {
      const version = ++renderVersionRef.current;
      const host = hostRef.current;
      const visibleCanvas = visibleCanvasRef.current;

      if (!host || !visibleCanvas || !pdfUrl) return;

      try {
        setLoading(true);

        const pdf = await getCachedPdf(pdfUrl);
        const page = await pdf.getPage(1);

        if (!active || version !== renderVersionRef.current) return;

        const baseViewport = page.getViewport({ scale: 1 });
        setAspectRatio(`${baseViewport.width} / ${baseViewport.height}`);

        const cssWidth = Math.max(host.clientWidth || 0, 320);
        const viewport = page.getViewport({
          scale: cssWidth / baseViewport.width,
        });

        const outputScale = Math.max(1, window.devicePixelRatio || 1);

        // PDF.js renders into a brand-new offscreen canvas each time.
        // This guarantees that no two render() operations ever share a canvas.
        const bufferCanvas = document.createElement("canvas");
        bufferCanvas.width = Math.max(
          1,
          Math.floor(viewport.width * outputScale)
        );
        bufferCanvas.height = Math.max(
          1,
          Math.floor(viewport.height * outputScale)
        );

        const bufferContext = bufferCanvas.getContext("2d", {
          alpha: false,
        });

        const renderTask = page.render({
          canvasContext: bufferContext,
          viewport,
          transform:
            outputScale !== 1
              ? [outputScale, 0, 0, outputScale, 0, 0]
              : null,
        });

        await renderTask.promise;

        if (!active || version !== renderVersionRef.current) return;

        const visibleContext = visibleCanvas.getContext("2d", {
          alpha: false,
        });

        visibleCanvas.width = bufferCanvas.width;
        visibleCanvas.height = bufferCanvas.height;
        visibleCanvas.style.width = `${viewport.width}px`;
        visibleCanvas.style.height = `${viewport.height}px`;

        visibleContext.setTransform(1, 0, 0, 1, 0, 0);
        visibleContext.clearRect(
          0,
          0,
          visibleCanvas.width,
          visibleCanvas.height
        );
        visibleContext.drawImage(bufferCanvas, 0, 0);

        setError("");
      } catch (renderError) {
        if (
          active &&
          version === renderVersionRef.current &&
          !isCancellationError(renderError)
        ) {
          console.error("Error dibujando PDF en editor:", renderError);
          setError("No se pudo dibujar el PDF.");
        }
      } finally {
        if (active && version === renderVersionRef.current) {
          setLoading(false);
        }
      }
    }

    renderPdf();

    if ("ResizeObserver" in window && hostRef.current) {
      observer = new ResizeObserver(() => {
        clearTimeout(resizeTimerRef.current);
        resizeTimerRef.current = setTimeout(renderPdf, 120);
      });
      observer.observe(hostRef.current);
    }

    return () => {
      active = false;
      renderVersionRef.current += 1;
      clearTimeout(resizeTimerRef.current);
      observer?.disconnect();

      // Do not destroy the cached PDF document here.
      // React StrictMode remounts components in development.
    };
  }, [pdfUrl]);

  return (
    <div
      ref={(node) => {
        hostRef.current = node;

        if (typeof canvasRef === "function") {
          canvasRef(node);
        } else if (canvasRef) {
          canvasRef.current = node;
        }
      }}
      onPointerDown={onPointerDown}
      className="relative mx-auto w-full max-w-[1040px] overflow-hidden bg-white shadow-xl"
      style={{ aspectRatio }}
    >
      <canvas
        ref={visibleCanvasRef}
        className="pointer-events-none absolute inset-0 block h-full w-full bg-white"
      />

      {loading && !error && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-white/60 text-xs font-black text-slate-500">
          Cargando PDF...
        </div>
      )}

      {error && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-rose-50 text-sm font-black text-rose-700">
          {error}
        </div>
      )}

      <div className="absolute inset-0 z-20">{children}</div>
    </div>
  );
}
