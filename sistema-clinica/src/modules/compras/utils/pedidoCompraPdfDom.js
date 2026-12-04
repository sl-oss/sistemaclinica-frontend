import { PDFDocument } from "pdf-lib";

const HTML2CANVAS_URL =
  "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js";

const A4_CAPTURE_WIDTH_PX = 794;
const A4_PAGE_WIDTH_PT = 595.28;
const A4_PAGE_HEIGHT_PT = 841.89;

function createOffscreenCaptureElement(element) {
  const clone = element.cloneNode(true);

  clone.dataset.pedidoPdfCaptureRoot = "true";
  clone.setAttribute("aria-hidden", "true");

  Object.assign(clone.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    width: `${A4_CAPTURE_WIDTH_PX}px`,
    minWidth: `${A4_CAPTURE_WIDTH_PX}px`,
    maxWidth: `${A4_CAPTURE_WIDTH_PX}px`,
    margin: "0",
    transform: "none",
    zoom: "1",
    visibility: "visible",
    pointerEvents: "none",
    zIndex: "-2147483647",
  });

  // El componente ya usa max-w-[210mm]. Esta copia invisible se renderiza
  // siempre al ancho físico A4 para que Tailwind calcule exactamente el mismo layout.
  document.body.appendChild(clone);
  return clone;
}

function removeCaptureElement(element) {
  if (element?.parentNode) element.parentNode.removeChild(element);
}

function loadHtml2Canvas() {
  if (typeof window === "undefined") {
    throw new Error("La generación del PDF requiere el navegador.");
  }

  if (window.html2canvas) return Promise.resolve(window.html2canvas);

  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${HTML2CANVAS_URL}"]`);
    if (existing) {
      if (window.html2canvas) {
        resolve(window.html2canvas);
        return;
      }

      existing.addEventListener("load", () => resolve(window.html2canvas), {
        once: true,
      });
      existing.addEventListener(
        "error",
        () => reject(new Error("No se pudo cargar el generador del PDF.")),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = HTML2CANVAS_URL;
    script.async = true;
    script.onload = () => resolve(window.html2canvas);
    script.onerror = () =>
      reject(new Error("No se pudo cargar el generador del PDF."));
    document.head.appendChild(script);
  });
}

function safeFilename(value = "pedido-compra") {
  return (
    String(value || "pedido-compra")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "pedido-compra"
  );
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

function linearToSrgb(value) {
  const clamped = clamp01(value);
  return clamped <= 0.0031308
    ? 12.92 * clamped
    : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

function parseAlpha(value) {
  if (value == null || value === "") return 1;
  const text = String(value).trim();
  if (text.endsWith("%")) return clamp01(Number.parseFloat(text) / 100);
  return clamp01(Number.parseFloat(text));
}

function oklchToRgba(lightness, chroma, hue, alpha = 1) {
  const l = String(lightness).includes("%")
    ? Number.parseFloat(lightness) / 100
    : Number.parseFloat(lightness);
  const c = Number.parseFloat(chroma);
  const h = (Number.parseFloat(hue) * Math.PI) / 180;

  if (![l, c, h].every(Number.isFinite)) return "rgba(0, 0, 0, 1)";

  const a = c * Math.cos(h);
  const b = c * Math.sin(h);

  const lPrime = l + 0.3963377774 * a + 0.2158037573 * b;
  const mPrime = l - 0.1055613458 * a - 0.0638541728 * b;
  const sPrime = l - 0.0894841775 * a - 1.291485548 * b;

  const ll = lPrime ** 3;
  const mm = mPrime ** 3;
  const ss = sPrime ** 3;

  const rLinear = 4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * ss;
  const gLinear = -1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * ss;
  const bLinear = -0.0041960863 * ll - 0.7034186147 * mm + 1.707614701 * ss;

  const r = Math.round(linearToSrgb(rLinear) * 255);
  const g = Math.round(linearToSrgb(gLinear) * 255);
  const blue = Math.round(linearToSrgb(bLinear) * 255);

  return `rgba(${r}, ${g}, ${blue}, ${parseAlpha(alpha)})`;
}

function oklabToRgba(lightness, aValue, bValue, alpha = 1) {
  const l = String(lightness).includes("%")
    ? Number.parseFloat(lightness) / 100
    : Number.parseFloat(lightness);
  const a = Number.parseFloat(aValue);
  const b = Number.parseFloat(bValue);

  if (![l, a, b].every(Number.isFinite)) return "rgba(0, 0, 0, 1)";

  const chroma = Math.sqrt(a * a + b * b);
  const hue = (Math.atan2(b, a) * 180) / Math.PI;
  return oklchToRgba(l, chroma, hue, alpha);
}

function replaceUnsupportedColors(value) {
  if (!value || typeof value !== "string") return value;

  let result = value.replace(
    /oklch\(\s*([+-]?(?:\d*\.)?\d+%?)\s+([+-]?(?:\d*\.)?\d+)\s+([+-]?(?:\d*\.)?\d+)(?:deg)?(?:\s*\/\s*([^\)]+))?\s*\)/gi,
    (_, l, c, h, alpha) => oklchToRgba(l, c, h, alpha)
  );

  result = result.replace(
    /oklab\(\s*([+-]?(?:\d*\.)?\d+%?)\s+([+-]?(?:\d*\.)?\d+)\s+([+-]?(?:\d*\.)?\d+)(?:\s*\/\s*([^\)]+))?\s*\)/gi,
    (_, l, a, b, alpha) => oklabToRgba(l, a, b, alpha)
  );

  return result;
}

async function imageElementToDataUrl(image) {
  const source = image.currentSrc || image.src;
  if (!source) return null;
  if (source.startsWith("data:")) return source;

  if (image.complete && image.naturalWidth > 0 && image.naturalHeight > 0) {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      return canvas.toDataURL("image/png");
    } catch {
      // Puede fallar por CORS. En ese caso intentamos obtener el recurso.
    }
  }

  try {
    const response = await fetch(source);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function prepareImagesForCapture(element) {
  const images = Array.from(element.querySelectorAll("img"));

  await Promise.all(
    images.map(async (image, index) => {
      const key = `pedido-pdf-image-${index}`;
      image.dataset.pdfCaptureKey = key;

      const dataUrl = await imageElementToDataUrl(image);
      if (dataUrl) image.dataset.pdfCaptureSrc = dataUrl;
    })
  );
}

function sanitizeClonedDocument(sourceElement, clonedDocument) {
  const cloneElement = clonedDocument.querySelector(
    `[data-pedido-pdf-capture-root="true"]`
  );
  if (!cloneElement) return;

  const sourceNodes = [sourceElement, ...sourceElement.querySelectorAll("*")];
  const cloneNodes = [cloneElement, ...cloneElement.querySelectorAll("*")];

  sourceNodes.forEach((sourceNode, index) => {
    const cloneNode = cloneNodes[index];
    if (!cloneNode) return;

    const computed = window.getComputedStyle(sourceNode);

    for (let propertyIndex = 0; propertyIndex < computed.length; propertyIndex += 1) {
      const property = computed[propertyIndex];
      const value = computed.getPropertyValue(property);

      if (/oklch\(|oklab\(/i.test(value)) {
        cloneNode.style.setProperty(
          property,
          replaceUnsupportedColors(value),
          computed.getPropertyPriority(property)
        );
      }
    }
  });

  cloneElement.querySelectorAll("img[data-pdf-capture-key]").forEach((image) => {
    const sourceImage = sourceElement.querySelector(
      `img[data-pdf-capture-key="${image.dataset.pdfCaptureKey}"]`
    );
    const dataUrl = sourceImage?.dataset?.pdfCaptureSrc;

    if (dataUrl) {
      image.src = dataUrl;
      image.removeAttribute("srcset");
    } else if ((image.currentSrc || image.src || "").startsWith("blob:")) {
      // Evita que html2canvas intente leer un blob revocado dentro de su iframe.
      image.removeAttribute("src");
      image.removeAttribute("srcset");
    }
  });
}

export async function buildPedidoCompraPdfFromElement(
  element,
  filename = "pedido-compra.pdf"
) {
  if (!element) {
    throw new Error("No se encontró el componente del pedido para generar el PDF.");
  }

  await document.fonts?.ready;
  await prepareImagesForCapture(element);

  const captureElement = createOffscreenCaptureElement(element);

  try {
    // Copia las imágenes ya convertidas a data URL hacia la copia A4 para
    // evitar blobs revocados o recursos CORS durante la captura.
    captureElement.querySelectorAll("img[data-pdf-capture-key]").forEach((image) => {
      const sourceImage = element.querySelector(
        `img[data-pdf-capture-key="${image.dataset.pdfCaptureKey}"]`
      );
      const dataUrl = sourceImage?.dataset?.pdfCaptureSrc;
      if (dataUrl) {
        image.src = dataUrl;
        image.removeAttribute("srcset");
      }
    });

    // Espera un frame para que el navegador recalcule Tailwind, tipografías y
    // medidas con el ancho A4 antes de rasterizar.
    await document.fonts?.ready;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );

    const html2canvas = await loadHtml2Canvas();
    const canvas = await html2canvas(captureElement, {
      scale: Math.max(2, Math.min(3, window.devicePixelRatio || 2)),
      backgroundColor: "#ffffff",
      useCORS: true,
      allowTaint: false,
      logging: false,
      removeContainer: true,
      imageTimeout: 15000,
      scrollX: 0,
      scrollY: 0,
      width: A4_CAPTURE_WIDTH_PX,
      windowWidth: A4_CAPTURE_WIDTH_PX,
      windowHeight: Math.ceil(captureElement.scrollHeight),
      onclone: (clonedDocument) => {
        sanitizeClonedDocument(captureElement, clonedDocument);
        const clonedRoot = clonedDocument.querySelector(
          `[data-pedido-pdf-capture-root="true"]`
        );
        if (clonedRoot) {
          Object.assign(clonedRoot.style, {
            width: `${A4_CAPTURE_WIDTH_PX}px`,
            minWidth: `${A4_CAPTURE_WIDTH_PX}px`,
            maxWidth: `${A4_CAPTURE_WIDTH_PX}px`,
            transform: "none",
            zoom: "1",
          });
        }
      },
    });

    const pdf = await PDFDocument.create();
    const pageWidth = A4_PAGE_WIDTH_PT;
    const pageHeight = A4_PAGE_HEIGHT_PT;

    // html2canvas devuelve un canvas multiplicado por `scale`. Por eso el alto
    // de cada página debe derivarse del ancho REAL del canvas y de la relación
    // A4, no de una constante CSS sin escalar.
    const sourcePageHeight = Math.floor(
      canvas.width * (pageHeight / pageWidth)
    );
    const naturalRenderedHeight = canvas.height * (pageWidth / canvas.width);

    // El componente ya está diseñado en A4. Permitimos una tolerancia pequeña
    // por redondeos de px/mm y por la barra superior, evitando que el pie se vaya
    // solo a otra página. Si entra dentro de esa tolerancia, se reduce apenas.
    const onePageTolerancePt = 18;
    if (naturalRenderedHeight <= pageHeight + onePageTolerancePt) {
      const pngBytes = await fetch(canvas.toDataURL("image/png", 1)).then(
        (response) => response.arrayBuffer()
      );
      const png = await pdf.embedPng(pngBytes);
      const page = pdf.addPage([pageWidth, pageHeight]);
      const renderedHeight = Math.min(naturalRenderedHeight, pageHeight);

      page.drawImage(png, {
        x: 0,
        y: pageHeight - renderedHeight,
        width: pageWidth,
        height: renderedHeight,
      });
    } else {
      let sourceY = 0;

      while (sourceY < canvas.height) {
        const sliceHeight = Math.min(
          sourcePageHeight,
          canvas.height - sourceY
        );
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceHeight;

        const context = pageCanvas.getContext("2d");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        context.drawImage(
          canvas,
          0,
          sourceY,
          canvas.width,
          sliceHeight,
          0,
          0,
          canvas.width,
          sliceHeight
        );

        const pngBytes = await fetch(pageCanvas.toDataURL("image/png", 1)).then(
          (response) => response.arrayBuffer()
        );
        const png = await pdf.embedPng(pngBytes);
        const page = pdf.addPage([pageWidth, pageHeight]);
        const renderedHeight = sliceHeight * (pageWidth / canvas.width);

        // La última página conserva su proporción y queda alineada arriba;
        // nunca se estira para llenar toda la hoja.
        page.drawImage(png, {
          x: 0,
          y: pageHeight - renderedHeight,
          width: pageWidth,
          height: renderedHeight,
        });

        sourceY += sliceHeight;
      }
    }

    const bytes = await pdf.save();
    const finalName = `${safeFilename(filename.replace(/\.pdf$/i, ""))}.pdf`;

    return {
      bytes,
      file: new File([bytes], finalName, { type: "application/pdf" }),
      filename: finalName,
      pageNumber: pdf.getPageCount(),
    };
  } finally {
    removeCaptureElement(captureElement);
    element.querySelectorAll("img[data-pdf-capture-key]").forEach((image) => {
      delete image.dataset.pdfCaptureKey;
      delete image.dataset.pdfCaptureSrc;
    });
  }
}
