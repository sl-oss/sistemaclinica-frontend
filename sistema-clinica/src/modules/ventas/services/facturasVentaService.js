import {crearBorradorLocal089,leerBorradorLocal089,esBorradorLocal089,guardarBorradorLocal089,idGuardadoLocal089,validarContenidoBorrador089} from './borradoresVenta089';
import {calcularIvaVenta} from './ivaAutomaticoService';
import {cargarPagosRegistrados} from '../../contabilidad/services/pagosRegistradosService';
import { getSaleStockWarnings } from "../../../shared/Generales/Inventario/services/existenciasInventarioService";
import { readInvoicePdf } from "./pdfVentaReader";
import { getDteExtraFields } from "./parseVentaDte";
import { supabase } from "../../../supabaseClient";
const db = () => supabase.schema("erp_ventas");
export async function listSalesInvoices(empresaId) {
  if(!empresaId)return [];
  const cargarFacturas=async()=>{
    const rows=[];
    for(let from=0;;from+=1000){
      const {data,error}=await db().from("facturas_venta").select("*").eq("empresa_id",empresaId)
        .order("created_at",{ascending:false}).order("id",{ascending:false}).range(from,from+999);
      if(error)throw error;rows.push(...(data||[]));if(!data||data.length<1000)return rows;
    }
  };
  const [rows,ledger]=await Promise.all([cargarFacturas(),cargarPagosRegistrados(empresaId,{tipo:'entrante',modulo:'ventas'})]);
  const payments=new Map(),accounts=new Map(ledger.cuentas.filter(c=>c.origen_tabla==='facturas_venta').map(c=>[c.origen_id,c]));
  for(const p of ledger.pagos){const id=p._factura_venta_id;if(!id)continue;if(!payments.has(id))payments.set(id,[]);payments.get(id).push({id:p.id,fecha:p.fecha_pago,metodo:p.metodo_nombre,referencia:p.referencia,monto:p.monto,estado:p.estado,estado_visible:p.estado_visible,motivo_anulacion:p.anulacion?.motivo});}
  return rows.map(row=>({...row,_busqueda_cobros:payments.get(row.id)||[],_saldo_pendiente:accounts.get(row.id)?.saldo??Math.max(0,Number(row.total||0)-(payments.get(row.id)||[]).filter(p=>["aplicado","conciliado"].includes(p.estado)).reduce((sum,p)=>sum+Number(p.monto||0),0))}));
}
export async function getSalesInvoice(empresaId, id) {
 const guardado089=idGuardadoLocal089(empresaId,id);if(guardado089)id=guardado089;else if(esBorradorLocal089(id))return leerBorradorLocal089(empresaId,id);

  const { data, error } = await db().from("facturas_venta").select("*").eq("empresa_id", empresaId).eq("id", id).single();
  if (error) throw error;
  if (data.datos?.resumen_dte) {
    const { data: fiscal, error: fiscalError } = await supabase.schema("erp_facturacion")
      .from("documentos_dte").select("json_original").eq("empresa_id", empresaId).eq("factura_id", id).single();
    if (fiscalError) throw fiscalError;
    data.datos = { ...data.datos, ...getDteExtraFields(fiscal.json_original) };
  }
  return data;
}
export async function authorizeQuote(empresaId, id, reference) {
  const { error } = await db().rpc("autorizar_cotizacion", { p_empresa: empresaId, p_id: id, p_referencia: reference });
  if (error) throw error;
}
export async function createInvoiceFromQuote(empresaId, id, tipo) {
  const { data, error } = await db().rpc("crear_factura_cotizacion", { p_empresa: empresaId, p_id: id, p_tipo: tipo });
  if (error) throw error;
  return data;
}
export async function updateInvoiceDraft(empresaId, invoice) {
  return await saveCommercialInvoice(empresaId, invoice, false);
}
export async function importSalesInvoice(empresaId, parsed, jsonFile, pdfFile, cotizacionId = null, options = null) {
  if (!pdfFile || !jsonFile) throw new Error("Seleccioná JSON y PDF.");
  if (jsonFile.size > 10 * 1024 * 1024 || pdfFile.size > 20 * 1024 * 1024) throw new Error("Archivos demasiado grandes: JSON máximo 10 MB; PDF máximo 20 MB.");
  const prefix = new TextDecoder().decode(await pdfFile.slice(0, 5).arrayBuffer());
  if (prefix !== "%PDF-") throw new Error("El adjunto no es un PDF válido.");
  if (!options) {
    const pdfInfo = await readInvoicePdf(pdfFile);
    if (!pdfInfo.codes.includes(parsed.codigo_generacion)) throw new Error("El código de generación del PDF no coincide con el JSON.");
    if (pdfInfo.invalidada && cotizacionId) throw new Error("Esta factura está invalidada. Importala desde el listado, sin convertir la cotización.");
    if (!cotizacionId) options = { invalidada: pdfInfo.invalidada, evidencia: pdfInfo.invalidada ? "PDF original indica DTE INVALIDADO" : "" };
  }
  const { data: empresa, error: empresaError } = await supabase.from("empresas").select("*").eq("id", empresaId).single();
  if (empresaError) throw empresaError;
  const digits = (v) => String(v || "").replace(/\D/g, "");
  if (!empresa.nit || digits(empresa.nit) !== digits(parsed.emisor?.nit)) throw new Error("El NIT del emisor del JSON debe coincidir con el NIT de la empresa activa.");
  const { data: duplicate, error: duplicateError } = await supabase.schema("erp_facturacion").from("documentos_dte").select("factura_id")
    .eq("empresa_id", empresaId).eq("codigo_generacion", parsed.codigo_generacion).maybeSingle();
  if (duplicateError) throw duplicateError;
  if (duplicate) throw new Error("Este DTE ya fue importado.");
  const base = `${empresaId}/${crypto.randomUUID()}`;
  const pdfPath = `${base}/documento.pdf`, jsonPath = `${base}/documento.json`;
  const uploaded = [];
  try {
    for (const [path, file] of [[pdfPath, pdfFile], [jsonPath, jsonFile]]) {
      const { error } = await supabase.storage.from("ventas-documentos").upload(path, file, { upsert: false });
      if (error) throw error;
      uploaded.push(path);
    }
    const { json_original, ...datos } = parsed;
    const { data, error } = await db().rpc(options ? "importar_factura_lote" : cotizacionId ? "importar_factura_cotizacion" : "importar_factura_dte", { ...(options ? { p_invalidada: Boolean(options.invalidada), p_evidencia: options.evidencia || "" } : {}), ...(cotizacionId ? { p_cotizacion: cotizacionId } : {}), p_empresa: empresaId, p_datos: datos, p_json: json_original, p_pdf_path: pdfPath, p_json_path: jsonPath });
    if (error) throw error;
    return data;
  } catch (error) {
    if (uploaded.length) await supabase.storage.from("ventas-documentos").remove(uploaded);
    throw error;
  }
}
export async function getImportedFiles(empresaId, facturaId) {
  const { data, error } = await supabase.schema("erp_facturacion").from("documentos_dte").select("pdf_path,json_path")
    .eq("empresa_id", empresaId).eq("factura_id", facturaId).single();
  if (error) throw error;
  const result = {};
  for (const key of ["pdf_path", "json_path"]) {
    const { data: file, error: fileError } = await supabase.storage.from("ventas-documentos").download(data[key]);
    if (fileError) throw fileError;
    result[key] = file;
  }
  return result;
}

export async function changeQuoteState(empresaId, id, estado) {
  const { error } = await db().rpc("cambiar_estado_cotizacion", { p_empresa: empresaId, p_id: id, p_estado: estado });
  if (error) throw error;
}

export async function authorizeQuoteWithSignature(empresaId, id, nombre, referencia, firma) {
  const { error } = await db().rpc("confirmar_cotizacion_firmada", {
    p_empresa: empresaId, p_id: id, p_nombre: nombre, p_referencia: referencia, p_firma: firma,
  });
  if (error) throw error;
}

export async function saveCommercialInvoice(empresaId, invoice, generar = false) {
 validarContenidoBorrador089(invoice);const guardado089=idGuardadoLocal089(empresaId,invoice.id);if(guardado089)invoice={...invoice,id:guardado089};

 invoice=await calcularIvaVenta(empresaId,invoice,generar);
 const datos={...invoice.datos,lineas:(invoice.datos.lineas||[]).map(l=>({...l,unidad_medida_id:l.unidad_medida_id||l.metadata?.unidad_medida_id,impuesto_ids:l.impuesto_ids||l.metadata?.impuesto_ids||[],impuestos_snapshot:l.impuestos_snapshot||l.metadata?.impuestos_snapshot||[]}))};
 if(generar){const warnings=await getSaleStockWarnings(empresaId,datos.lineas);if(warnings.length)throw new Error(warnings.map(w=>w.message).join(" "));}
 if(esBorradorLocal089(invoice.id))return guardarBorradorLocal089(empresaId,invoice,datos,generar);
 const { error } = await db().rpc("guardar_factura_comercial", {p_empresa:empresaId,p_id:invoice.id,p_fecha:invoice.fecha,p_tipo:invoice.tipo_dte,p_datos:datos,p_generar:generar}); if(error)throw error;

 return invoice.id;
}
export async function invalidateCommercialInvoice(empresaId,id,motivo) {
 const {error}=await db().rpc("invalidar_factura_comercial",{p_empresa:empresaId,p_id:id,p_motivo:motivo});if(error)throw error;
}
export async function listInvoicePayments(empresaId,id) {
 const guardado089=idGuardadoLocal089(empresaId,id);if(guardado089)id=guardado089;else if(esBorradorLocal089(id))return [];

 const {pagos}=await cargarPagosRegistrados(empresaId,{tipo:'entrante',modulo:'ventas'});
 return pagos.filter(p=>p._factura_venta_id===id).map(p=>({...p,fecha:p.fecha_pago,pago_cxc_id:p.fuente==='cxc'?p.id:null}));
}
export async function listSalesPaymentMethods(empresaId) {
 const {data,error}=await supabase.schema("erp_core").from("metodos_cobro").select("*").eq("empresa_id",empresaId).eq("activo",true).order("orden");if(error)throw error;return data||[];
}
export async function collectSalesInvoice(empresaId,id,payment) {
 const {data,error}=await db().rpc("registrar_cobro_factura",{p_empresa:empresaId,p_id:id,p_metodo:payment.metodo,p_monto:Number(payment.monto),p_fecha:payment.fecha,p_referencia:payment.referencia,p_request:payment.request_id});if(error)throw error;return data;
}

export async function createManualSalesInvoice(empresaId) {
 return crearBorradorLocal089(empresaId);
}

// Integra facturas anteriores sin descontar inventario.
export async function connectInvoiceAccounting(empresaId,id) {
 const {data,error}=await db().rpc("vincular_factura_contabilidad",{p_empresa:empresaId,p_id:id});if(error)throw error;return data;
}
export async function postInvoiceStock(empresaId,id,mapping) {
 const {data,error}=await db().rpc("registrar_salida_factura",{p_empresa:empresaId,p_id:id,p_mapeo:mapping??null});if(error)throw error;return data;
}
