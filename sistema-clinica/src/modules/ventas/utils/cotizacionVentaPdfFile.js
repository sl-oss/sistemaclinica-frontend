import {generarDocumentoPdf} from '../../../shared/documentos/documentoPdf';
export async function buildCotizacionVentaPdfFile({pedido,empresa,totals}){return generarDocumentoPdf({documento:pedido,empresa,tipo:'cotizacion',totals});}
