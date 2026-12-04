import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const STATUS_LABELS = {
  borrador: "BORRADOR",
  autorizacion_pendiente: "PENDIENTE DE AUTORIZACIÓN",
  pendiente_autorizacion: "PENDIENTE DE AUTORIZACIÓN",
  autorizado: "AUTORIZADO",
  presupuesto_enviado: "PRESUPUESTO ENVIADO",
  confirmado: "ORDEN CONFIRMADA",
  recepcion_parcial: "RECEPCIÓN PARCIAL",
  recibido: "RECIBIDO",
  cancelado: "CANCELADO",
};

function normalizeStatus(value) {
  const key = String(value || "").trim().toLowerCase();
  return STATUS_LABELS[key] || key.replaceAll("_", " ").toUpperCase();
}

/**
 * Actualiza visualmente el estado de una ODC sin rasterizar ni perder
 * el texto seleccionable ni las firmas ya agregadas al PDF.
 *
 * La posición corresponde al badge generado por pedidoCompraPdfFile.js
 * y se calcula proporcionalmente para funcionar con páginas A4.
 */
export async function stampPedidoCompraEstadoPdf(pdfInput, estado, options = {}) {
  const label = normalizeStatus(estado);
  if (!pdfInput || !label) return pdfInput;

  const sourceBytes =
    pdfInput instanceof Blob
      ? await pdfInput.arrayBuffer()
      : pdfInput instanceof ArrayBuffer
        ? pdfInput
        : ArrayBuffer.isView(pdfInput)
          ? pdfInput.buffer.slice(
              pdfInput.byteOffset,
              pdfInput.byteOffset + pdfInput.byteLength
            )
          : pdfInput;

  const pdfDoc = await PDFDocument.load(sourceBytes, {
    ignoreEncryption: false,
    updateMetadata: false,
  });
  const page = pdfDoc.getPages()[0];
  if (!page) return pdfInput;

  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pageWidth = page.getWidth();
  const pageHeight = page.getHeight();
  const scaleX = pageWidth / 595.28;
  const scaleY = pageHeight / 841.89;

  // Primero cubrimos por completo el badge anterior, incluso cuando era
  // "PENDIENTE DE AUTORIZACIÓN", que es más ancho que "AUTORIZADO".
  const clearX = 410 * scaleX;
  const clearY = 737 * scaleY;
  const clearWidth = 160 * scaleX;
  const clearHeight = 30 * scaleY;

  page.drawRectangle({
    x: clearX,
    y: clearY,
    width: clearWidth,
    height: clearHeight,
    color: rgb(1, 1, 1),
  });

  const fontSize = 6.4 * scaleY;
  const horizontalPadding = 12 * scaleX;
  const textWidth = bold.widthOfTextAtSize(label, fontSize);
  const badgeWidth = Math.max(80 * scaleX, textWidth + horizontalPadding * 2);
  const badgeHeight = 17 * scaleY;
  const badgeX = pageWidth - 30 * scaleX - badgeWidth;
  const badgeY = 741.9 * scaleY;
  const radius = badgeHeight / 2;
  const fill = rgb(0.965, 0.975, 0.985);
  const border = rgb(0.78, 0.83, 0.89);

  // Pastilla aproximada con rectángulos y círculos, igual al generador.
  page.drawRectangle({
    x: badgeX + radius,
    y: badgeY,
    width: badgeWidth - radius * 2,
    height: badgeHeight,
    color: fill,
    borderColor: border,
    borderWidth: 0.7 * scaleX,
  });
  page.drawRectangle({
    x: badgeX,
    y: badgeY + radius,
    width: badgeWidth,
    height: Math.max(0.1, badgeHeight - radius * 2),
    color: fill,
  });
  [badgeX + radius, badgeX + badgeWidth - radius].forEach((cx) => {
    page.drawCircle({
      x: cx,
      y: badgeY + radius,
      size: radius,
      color: fill,
      borderColor: border,
      borderWidth: 0.7 * scaleX,
    });
  });

  page.drawText(label, {
    x: badgeX + (badgeWidth - textWidth) / 2,
    y: badgeY + (badgeHeight - fontSize) / 2 + 1.2 * scaleY,
    size: fontSize,
    font: bold,
    color: rgb(0.2, 0.29, 0.42),
  });

  // El PDF firmado puede haberse creado antes de que el generador incluyera
  // “Elaborado por”. Lo sincronizamos aquí sin rasterizar el documento.
  const elaboradoPor = String(options?.elaboradoPor || "").trim();
  if (elaboradoPor) {
    const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const footerX = 30 * scaleX;
    const footerY = 15 * scaleY;
    const footerWidth = 245 * scaleX;
    const footerHeight = 11 * scaleY;

    // Limpia únicamente la segunda línea izquierda del pie para evitar
    // duplicados al abrir o descargar varias veces el mismo documento.
    page.drawRectangle({
      x: footerX - 1 * scaleX,
      y: footerY - 2 * scaleY,
      width: footerWidth,
      height: footerHeight,
      color: rgb(1, 1, 1),
    });

    page.drawText(`Elaborado por: ${elaboradoPor}`, {
      x: footerX,
      y: footerY,
      size: 6 * scaleY,
      font: regular,
      color: rgb(0.42, 0.50, 0.62),
      maxWidth: 220 * scaleX,
    });
  }

  return pdfDoc.save({
    useObjectStreams: false,
    addDefaultPage: false,
    updateFieldAppearances: false,
  });
}

export function pedidoCompraStatusLabel(value) {
  return normalizeStatus(value);
}
