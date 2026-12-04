import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
GlobalWorkerOptions.workerSrc = workerUrl;
const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
export function inspectPdfText(text) {
 const compact=text.replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()
 .replace(/([0-9A-F]{8})\s*-\s*([0-9A-F]{4})\s*-\s*([0-9A-F]{4})\s*-\s*([0-9A-F]{4})\s*-\s*([0-9A-F]{12})/g,'$1-$2-$3-$4-$5');
 const labels=[...compact.matchAll(/CODIGO(?:\s+DE)?\s+GENERACION\s*:?\s*([0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12})/g)].map(m=>m[1]);
 const labeled=[...new Set(labels)],candidates=[...new Set((compact.match(uuid)||[]))];
 return {codes:labeled.length===1?labeled:labeled.length===0&&candidates.length===1?candidates:[],invalidada:/\bDTE\s+INVALIDADO\b|\bDOCUMENTO\s+INVALIDADO\b/.test(compact)};
}
export async function readInvoicePdf(file) {
  if (file.size > 20 * 1024 * 1024) throw new Error("PDF máximo 20 MB.");
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
  try {
    const doc = await task.promise;
    if (doc.numPages > 30) throw new Error("PDF de factura con demasiadas páginas.");
    let text = "";
    for (let i = 1; i <= doc.numPages; i++) { const page = await doc.getPage(i); const content = await page.getTextContent(); text += content.items.map(x => x.str || "").join(" ") + "\n"; }
    return inspectPdfText(text);
  } finally { await task.destroy(); }
}
