import {extraerObservacionesDte} from '../../../shared/dte/lecturaDte';
import { extraerSelloRecepcion } from './selloRecepcionDte';
/**
 * Convierte un JSON DTE de El Salvador al modelo interno de facturas de proveedor.
 *
 * Soporta inicialmente:
 * - DTE 01: Factura de consumidor final.
 * - DTE 03: Comprobante de Crédito Fiscal.
 * - DTE 14: Factura de Sujeto Excluido.
 */
export function parseSupplierInvoiceJson(json, context = {}) {
  const identificacion = json?.identificacion || {};
  const resumen = json?.resumen || {};
  const tipoDte = String(identificacion.tipoDte || "");

  if (!["01", "03", "05", "06", "09", "14"].includes(tipoDte)) {
    throw new Error(`El DTE ${tipoDte || "desconocido"} todavía no está soportado.`);
  }

  if (tipoDte === "09") {
    const cuerpo=json.cuerpoDocumento;
    if(!cuerpo||Array.isArray(cuerpo)||typeof cuerpo!=="object")throw new Error("El DCL requiere cuerpoDocumento como objeto.");
    return {
      tipoDocumento:"DCL", soloLectura:true, jsonOriginal:json,
      header:{empresa_id:context.empresaId,tipo_dte:"09",tipo_dte_nombre:"Documento contable de liquidación",codigo_generacion:identificacion.codigoGeneracion,numero_control:identificacion.numeroControl,fecha_emision:identificacion.fecEmi,
        proveedor_nombre:json.emisor?.nombre,proveedor_nit:json.emisor?.nit,
        receptor_nombre:json.receptor?.nombre,receptor_nit:json.receptor?.nit,
        sello_recepcion:extraerSelloRecepcion(json),
        observaciones:cuerpo.observaciones||extraerObservacionesDte(json)||null},
      liquidacion:{...cuerpo},lines:[],
    };
  }
  if(!Array.isArray(json.cuerpoDocumento)||!json.cuerpoDocumento.length)throw new Error("El DTE no contiene líneas válidas.");
  const isExcludedSubject = tipoDte === "14";
  const esNota = ["05", "06"].includes(tipoDte);
  if(esNota){
    if(!Array.isArray(json.documentoRelacionado)||!json.documentoRelacionado.length)throw new Error("La nota debe identificar el CCF relacionado.");
    for(const r of json.documentoRelacionado){
      if(String(r.tipoDocumento)!=="03"||![1,2].includes(Number(r.tipoGeneracion))||!String(r.numeroDocumento||"").trim()||!/^\d{4}-\d{2}-\d{2}$/.test(r.fechaEmision||""))throw new Error("Documento relacionado inválido: se requiere CCF, número, fecha y tipo de generación.");
    }
  }
  const supplier = isExcludedSubject
    ? json?.sujetoExcluido || {}
    : json?.emisor || {};

  const supplierAddress = supplier?.direccion || {};
  const taxes = Array.isArray(resumen.tributos) ? resumen.tributos : [];
  const ivaTax = taxes.find((tax) => String(tax.codigo) === "20");
  const documentLabels = {
    "01": "Factura de consumidor final",
    "03": "Comprobante de crédito fiscal",
    "05": "Nota de crédito",
    "06": "Nota de débito",
    "14": "Factura de sujeto excluido",
  };

  const subtotal =
    Number(resumen.subTotal ?? resumen.totalCompra ?? resumen.subTotalVentas ?? 0);

  const totalOperation =
    Number(
      resumen.montoTotalOperacion ??
      resumen.totalCompra ??
      resumen.totalPagar ??
      subtotal
    );

  const totalPayable = Number(resumen.totalPagar ?? totalOperation);
  if(esNota && (![subtotal,totalOperation,totalPayable,Number(ivaTax?.valor??0)].every(n=>Number.isFinite(n)&&n>=0)||totalPayable<=0))throw new Error("La nota contiene importes inválidos; los valores del JSON se conservan positivos.");

  const header = {
    empresa_id: context.empresaId,
    pedido_compra_id: context.pedidoCompraId || null,
    pedido_numero: context.pedidoNumero || null,
    origen_registro: context.pedidoCompraId ? "pedido_compra_json" : "json",

    tipo_dte: tipoDte,
    tipo_dte_nombre: documentLabels[tipoDte],
    version_dte: Number(identificacion.version || 0) || null,
    ambiente: identificacion.ambiente || null,
    numero_control: identificacion.numeroControl || null,
    codigo_generacion: identificacion.codigoGeneracion || null,
    sello_recepcion: extraerSelloRecepcion(json),
    fecha_emision: identificacion.fecEmi || null,
    hora_emision: identificacion.horEmi || null,
    moneda: identificacion.tipoMoneda || "USD",
    condicion_operacion: Number(resumen.condicionOperacion || 0) || null,

    proveedor_tipo: isExcludedSubject ? "sujeto_excluido" : "emisor",
    proveedor_nombre: supplier.nombre || supplier.nombreComercial || null,
    proveedor_nombre_comercial: supplier.nombreComercial || null,
    proveedor_nit: supplier.nit || null,
    proveedor_nrc: supplier.nrc || null,
    proveedor_documento_tipo: supplier.tipoDocumento || null,
    proveedor_documento_numero:
      supplier.numDocumento || supplier.nit || null,
    proveedor_actividad_codigo: supplier.codActividad || null,
    proveedor_actividad_descripcion: supplier.descActividad || null,
    proveedor_correo: supplier.correo || null,
    proveedor_telefono: supplier.telefono || null,
    proveedor_departamento: supplierAddress.departamento || null,
    proveedor_municipio: supplierAddress.municipio || null,
    proveedor_direccion: supplierAddress.complemento || null,

    subtotal,
    descuento_total: Number(resumen.totalDescu ?? resumen.descu ?? 0),
    total_exento: Number(resumen.totalExenta || 0),
    total_no_sujeto: Number(resumen.totalNoSuj || 0),
    total_gravado: Number(resumen.totalGravada ?? resumen.totalCompra ?? 0),
    iva_total: Number(ivaTax?.valor ?? resumen.totalIva ?? 0),
    iva_retenido: Number(resumen.ivaRete1 ?? resumen.ivaRete ?? 0),
    iva_percibido: Number(resumen.ivaPerci1 ?? resumen.ivaPerci ?? 0),
    renta_retenida: Number(resumen.reteRenta || 0),
    monto_total_operacion: totalOperation,
    total_pagar: totalPayable,
    total_letras: resumen.totalLetras || null,
    observaciones: extraerObservacionesDte(json) || null,

    estado: "borrador",
    estado_documento: "borrador",
    json_original: json,
  };

  const lines = (json?.cuerpoDocumento || []).map((item, index) => {
    const lineAmount = isExcludedSubject
      ? Number(item.compra || 0)
      : Number(item.ventaGravada || 0) +
        Number(item.ventaExenta || 0) +
        Number(item.ventaNoSuj || 0) +
        Number(item.noGravado || 0);

    return {
      empresa_id: context.empresaId,
      num_item: Number(item.numItem || index + 1),
      tipo_item: Number(item.tipoItem || 0) || null,
      codigo: item.codigo || null,
      descripcion: item.descripcion || null,
      cantidad: Number(item.cantidad || 0),
      unidad_medida_codigo: item.uniMedida != null ? String(item.uniMedida) : null,
      precio_unitario: Number(item.precioUni || 0),
      descuento: Number(item.montoDescu || 0),
      compra: Number(item.compra || 0),
      venta_gravada: Number(item.ventaGravada || 0),
      venta_exenta: Number(item.ventaExenta || 0),
      venta_no_sujeta: Number(item.ventaNoSuj || 0),
      no_gravado: Number(item.noGravado || 0),
      tributos: Array.isArray(item.tributos) ? item.tributos : [],
      total_linea: lineAmount,
      metadata: {
        codTributo: item.codTributo || null,
        numeroDocumento: item.numeroDocumento || null,
        psv: Number(item.psv || 0),
      },
    };
  });

  return { header, lines, tipoDocumento:tipoDte==="01"?"FCF":tipoDte==="03"?"CCF":tipoDte==="05"?"Nota de crédito":tipoDte==="06"?"Nota de débito":"Sujeto excluido" };
}
