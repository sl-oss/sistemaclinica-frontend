import {generarDocumentoPdf} from '../../../shared/documentos/documentoPdf';
import {calculateOrder} from './calculosCompra';
export async function buildPedidoCompraPdfFile({pedido,empresa,totals}){const c=calculateOrder(pedido.lineas||[]);return generarDocumentoPdf({documento:{...pedido,lineas:c.lines},empresa,tipo:'pedido',totals:totals||c.totals});}
