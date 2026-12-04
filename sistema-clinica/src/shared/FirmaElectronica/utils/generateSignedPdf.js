import {
  PDFDocument,
  StandardFonts,
  rgb,
} from "pdf-lib";
import { getScriptFontFamily } from "../components/signatureFonts";

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, Number(value) || 0));

// CSS trabaja con píxeles a 96 DPI y PDF con puntos a 72 DPI.
// 1 px CSS = 0.75 pt PDF.
const cssPxToPdfPoints = (pixels) =>
  Number(pixels || 0) * 0.75;

function dataUrlToBytes(dataUrl) {
  const [header, payload = ""] = String(dataUrl || "").split(",");
  if (!header || !payload) {
    throw new Error("La imagen de firma no es válida.");
  }

  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return {
    bytes,
    mimeType:
      header.match(/^data:([^;]+)/i)?.[1]?.toLowerCase() ||
      "image/png",
  };
}


async function imageSourceToDataUrl(source) {
  const value = String(source || "").trim();

  if (!value) {
    throw new Error("La imagen de firma no es válida.");
  }

  if (value.startsWith("data:")) return value;

  if (
    value.startsWith("blob:") ||
    value.startsWith("http://") ||
    value.startsWith("https://")
  ) {
    let response;

    try {
      response = await fetch(value, { cache: "no-store" });
    } catch (error) {
      throw new Error(
        "No se pudo descargar la imagen configurada para la firma."
      );
    }

    if (!response.ok) {
      throw new Error(
        "No se pudo descargar la imagen configurada para la firma."
      );
    }

    const blob = await response.blob();

    if (!blob.type?.startsWith("image/")) {
      throw new Error("La imagen de firma no es válida.");
    }

    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () =>
        reject(
          new Error("No se pudo procesar la imagen configurada para la firma.")
        );
      reader.readAsDataURL(blob);
    });
  }

  throw new Error("La imagen de firma no es válida.");
}

async function imageDataUrlToPng(dataUrl) {
  const image = new Image();
  image.decoding = "async";

  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () =>
      reject(new Error("No se pudo procesar la imagen de firma."));
    image.src = dataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, image.naturalWidth || image.width);
  canvas.height = Math.max(1, image.naturalHeight || image.height);

  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0);

  return canvas.toDataURL("image/png");
}

async function signatureTextToPng(value, field) {
  await document.fonts?.ready?.catch(() => {});

  const text = String(
    value?.text ||
      value?.name ||
      field.valor_predeterminado ||
      ""
  ).trim();

  if (!text) return "";

  const configuredSize = clamp(
    value?.fontSize ||
      field.configuracion?.tamano_fuente ||
      (field.tipo_campo === "firma" ? 18 : 16),
    6,
    200
  );

  // Se genera únicamente la firma automática como PNG transparente.
  // El PDF original nunca se convierte en imagen.
  const scale = 4;
  const fontSize = Math.max(12, configuredSize) * scale;
  const fontFamily = getScriptFontFamily(
    value?.font ||
      field.configuracion?.fuente_script ||
      "monotype"
  );

  const measureCanvas = document.createElement("canvas");
  const measureContext = measureCanvas.getContext("2d");
  measureContext.font = `${fontSize}px ${fontFamily}`;

  const metrics = measureContext.measureText(text);
  const padding = 8 * scale;
  const width = Math.ceil(
    Math.max(1, metrics.width) + padding * 2
  );
  const height = Math.ceil(fontSize * 1.45 + padding * 2);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  context.clearRect(0, 0, width, height);
  context.font = `${fontSize}px ${fontFamily}`;
  context.textBaseline = "middle";
  context.fillStyle = "#172554";
  context.fillText(text, padding, height / 2);

  return canvas.toDataURL("image/png");
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
    .format(date)
    .replace(/\s+de\s+/g, " ");
}

function normalizeText(field, value) {
  if (value == null) return "";

  if (field.tipo_campo === "fecha") {
    return formatDate(value);
  }

  if (Array.isArray(value)) {
    return value.join(", ");
  }

  if (typeof value === "object") {
    const nested = value.fieldValue ?? value.text ?? value.name ?? "";
    if (Array.isArray(nested)) return nested.join(", ");
    return String(nested);
  }

  return String(value);
}

function splitTextToWidth(text, font, size, maxWidth) {
  const sourceLines = String(text || "").split(/\r?\n/);
  const output = [];

  sourceLines.forEach((sourceLine) => {
    const words = sourceLine.split(/\s+/).filter(Boolean);

    if (!words.length) {
      output.push("");
      return;
    }

    let current = "";

    words.forEach((word) => {
      const candidate = current ? `${current} ${word}` : word;

      if (
        current &&
        font.widthOfTextAtSize(candidate, size) > maxWidth
      ) {
        output.push(current);
        current = word;
      } else {
        current = candidate;
      }
    });

    if (current) output.push(current);
  });

  return output;
}

function fitFontSize(text, font, requestedSize, boxWidth, boxHeight, multiline) {
  const minimumSize = cssPxToPdfPoints(6);
  let size = clamp(
    requestedSize || cssPxToPdfPoints(12),
    minimumSize,
    cssPxToPdfPoints(200)
  );

  while (size > minimumSize) {
    const lines = multiline
      ? splitTextToWidth(text, font, size, boxWidth)
      : [String(text || "")];

    const lineHeight = size * 1.18;
    const widest = Math.max(
      0,
      ...lines.map((line) =>
        font.widthOfTextAtSize(line, size)
      )
    );

    if (
      widest <= boxWidth &&
      lines.length * lineHeight <= boxHeight
    ) {
      return { size, lines, lineHeight };
    }

    size -= 0.375;
  }

  const lines = multiline
    ? splitTextToWidth(
        text,
        font,
        minimumSize,
        boxWidth
      )
    : [String(text || "")];

  return {
    size: minimumSize,
    lines,
    lineHeight: minimumSize * 1.18,
  };
}

async function embedImage(pdfDoc, dataUrl) {
  let normalized = await imageSourceToDataUrl(dataUrl);
  let parsed = dataUrlToBytes(normalized);

  if (
    parsed.mimeType === "image/webp" ||
    (!parsed.mimeType.includes("png") &&
      !parsed.mimeType.includes("jpeg") &&
      !parsed.mimeType.includes("jpg"))
  ) {
    normalized = await imageDataUrlToPng(normalized);
    parsed = dataUrlToBytes(normalized);
  }

  if (
    parsed.mimeType.includes("jpeg") ||
    parsed.mimeType.includes("jpg")
  ) {
    return pdfDoc.embedJpg(parsed.bytes);
  }

  return pdfDoc.embedPng(parsed.bytes);
}

function drawCheckMark(page, x, y, width, height) {
  const size = Math.min(width, height);
  page.drawRectangle({
    x,
    y: y + Math.max(0, (height - size) / 2),
    width: size,
    height: size,
    borderWidth: Math.max(0.7, size * 0.045),
    borderColor: rgb(0.1, 0.16, 0.28),
  });

  page.drawLine({
    start: {
      x: x + size * 0.2,
      y: y + Math.max(0, (height - size) / 2) + size * 0.5,
    },
    end: {
      x: x + size * 0.43,
      y: y + Math.max(0, (height - size) / 2) + size * 0.25,
    },
    thickness: Math.max(1, size * 0.08),
    color: rgb(0.05, 0.35, 0.2),
  });

  page.drawLine({
    start: {
      x: x + size * 0.43,
      y: y + Math.max(0, (height - size) / 2) + size * 0.25,
    },
    end: {
      x: x + size * 0.82,
      y: y + Math.max(0, (height - size) / 2) + size * 0.78,
    },
    thickness: Math.max(1, size * 0.08),
    color: rgb(0.05, 0.35, 0.2),
  });
}

export async function generateSignedPdf({
  pdfUrl,
  fields = [],
  values = {},
}) {
  if (!pdfUrl) {
    throw new Error("No se encontró el PDF original.");
  }

  const response = await fetch(pdfUrl);

  if (!response.ok) {
    throw new Error("No se pudo descargar el PDF original.");
  }

  const originalBytes = await response.arrayBuffer();
  const pdfDoc = await PDFDocument.load(originalBytes, {
    ignoreEncryption: false,
    updateMetadata: false,
  });

  const textFont = await pdfDoc.embedFont(
    StandardFonts.Helvetica
  );
  const pages = pdfDoc.getPages();

  for (const field of fields) {
    const pageIndex = Math.max(
      0,
      Math.min(
        pages.length - 1,
        Number(field.pagina || 1) - 1
      )
    );
    const page = pages[pageIndex];
    if (!page) continue;

    const pageWidth = page.getWidth();
    const pageHeight = page.getHeight();

    const value =
      values[field.id] ??
      field.valor_predeterminado ??
      "";

    const fieldValue =
      value && typeof value === "object" && !Array.isArray(value)
        ? value
        : {};
    const offsetX = Number(fieldValue.offsetX || 0);
    const offsetY = Number(fieldValue.offsetY || 0);

    const x =
      (clamp(
        Number(field.posicion_x || 0) + offsetX,
        0,
        100
      ) /
        100) *
      pageWidth;
    const width =
      (clamp(
        fieldValue.widthPercent ?? field.ancho,
        0,
        100
      ) /
        100) *
      pageWidth;
    const height =
      (clamp(
        fieldValue.heightPercent ?? field.alto,
        0,
        100
      ) /
        100) *
      pageHeight;
    const top =
      (clamp(
        Number(field.posicion_y || 0) + offsetY,
        0,
        100
      ) /
        100) *
      pageHeight;

    // El editor usa origen arriba/izquierda.
    // PDF usa origen abajo/izquierda.
    const y = pageHeight - top - height;

    const actualValue =
      value && typeof value === "object" && !Array.isArray(value)
        ? value.fieldValue ?? value.text ?? value.dataUrl ?? ""
        : value;

    if (
      actualValue == null ||
      actualValue === "" ||
      (Array.isArray(actualValue) && actualValue.length === 0)
    ) {
      continue;
    }

    if (
      field.tipo_campo === "firma" ||
      field.tipo_campo === "iniciales"
    ) {
      const dataUrl = value?.dataUrl
        ? value.dataUrl
        : await signatureTextToPng(value, field);

      if (!dataUrl) continue;

      const image = await embedImage(pdfDoc, dataUrl);
      const imageScale = Math.min(
        width / image.width,
        height / image.height
      );
      const contentScale = clamp(value?.imageScale || 100, 25, 200) / 100;
      const drawWidth = image.width * imageScale * contentScale;
      const drawHeight = image.height * imageScale * contentScale;

      page.drawImage(image, {
        x,
        y: y + Math.max(0, (height - drawHeight) / 2),
        width: drawWidth,
        height: drawHeight,
      });

      continue;
    }

    if (field.tipo_campo === "sello" && value?.dataUrl) {
      const image = await embedImage(pdfDoc, value.dataUrl);
      const imageScale = Math.min(
        width / image.width,
        height / image.height
      );

      const contentScale = clamp(value?.imageScale || 100, 25, 200) / 100;
      const drawWidth = image.width * imageScale * contentScale;
      const drawHeight = image.height * imageScale * contentScale;

      page.drawImage(image, {
        x,
        y: y + Math.max(0, (height - drawHeight) / 2),
        width: drawWidth,
        height: drawHeight,
      });

      continue;
    }

    if (field.tipo_campo === "casilla") {
      if (Array.isArray(actualValue) && actualValue.length) {
        drawCheckMark(page, x, y, width, height);
      }
      continue;
    }

    const text = normalizeText(field, value);
    if (!text) continue;

    const padding = Math.min(
      4,
      Math.max(1.5, Math.min(width, height) * 0.04)
    );
    const boxWidth = Math.max(1, width - padding * 2);
    const boxHeight = Math.max(1, height - padding * 2);
    const requestedCssPixels = clamp(
      value?.fontSize ||
        field.configuracion?.tamano_fuente ||
        12,
      6,
      200
    );
    const requestedSize = cssPxToPdfPoints(
      requestedCssPixels
    );

    const multiline =
      field.tipo_campo === "multilinea" ||
      text.includes("\n");

    const fitted = fitFontSize(
      text,
      textFont,
      requestedSize,
      boxWidth,
      boxHeight,
      multiline
    );

    const lines = multiline
      ? fitted.lines.slice(
          0,
          Math.max(
            1,
            Math.floor(boxHeight / fitted.lineHeight)
          )
        )
      : fitted.lines;

    lines.forEach((line, index) => {
      const baselineY =
        y +
        height -
        padding -
        fitted.size -
        index * fitted.lineHeight;

      if (baselineY < y) return;

      page.drawText(line, {
        x: x + padding,
        y: baselineY,
        size: fitted.size,
        font: textFont,
        color: rgb(0.06, 0.09, 0.16),
        maxWidth: boxWidth,
      });
    });
  }

  return pdfDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
    updateFieldAppearances: false,
  });
}

export function downloadSignedPdf(
  bytes,
  filename = "documento-firmado.pdf"
) {
  const blob = new Blob([bytes], {
    type: "application/pdf",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
