import {extraerSelloRecepcion, extraerObservacionesDte} from '../../../shared/dte/lecturaDte';
export function getDteExtraFields(d) {
  return {
    sello_recepcion: extraerSelloRecepcion(d) || "",
    observaciones: extraerObservacionesDte(d),
  };
}
const number = (value) => {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n < 0) throw new Error("El JSON contiene importes o cantidades inválidos.");
  return n;
};
export function parseVentaDte(raw) {
  const d = typeof raw === "string" ? JSON.parse(raw.replace(/^\uFEFF/, "")) : raw;
  const i = d?.identificacion, r = d?.receptor || {}, s = d?.resumen;
  if (!i || !["01", "03"].includes(i.tipoDte)) throw new Error("Solo se admiten FCF (01) y CCF (03).");
  if (!/^[0-9a-f-]{36}$/i.test(i.codigoGeneracion || "") || !i.numeroControl || !/^\d{4}-\d{2}-\d{2}$/.test(i.fecEmi || "")) throw new Error("Identificación del DTE incompleta.");
  if (!Array.isArray(d.cuerpoDocumento) || !d.cuerpoDocumento.length || !s || s.totalPagar == null) throw new Error("Faltan líneas o resumen del DTE.");
  return {
    ...getDteExtraFields(d),
    tipo_dte: i.tipoDte, fecha: i.fecEmi, numero: i.numeroControl,
    codigo_generacion: i.codigoGeneracion.toUpperCase(),
    cliente_nombre: r.nombre || "Consumidor final", cliente_documento: r.nit || r.numDocumento || "",
    cliente_nrc: r.nrc || "", cliente_direccion: r.direccion?.complemento || "",
    cliente_correo: r.correo || "", cliente_telefono: r.telefono || "",
    total: number(s.totalPagar), resumen_dte: s, emisor: d.emisor,
    condicion_operacion: s.condicionOperacion == null ? null : number(s.condicionOperacion),
    pagos_dte: Array.isArray(s.pagos) ? s.pagos : [],
    iva_total: i.tipoDte === '01' ? number(s.totalIva ?? d.cuerpoDocumento.reduce((sum,l)=>sum+number(l.ivaItem),0))
      : (Array.isArray(s.tributos) ? s.tributos : []).filter(t=>String(t.codigo)==='20').reduce((sum,t)=>sum+number(t.valor),0),
    iva_retenido: number(s.ivaRete1??s.ivaRete), iva_percibido: number(s.ivaPerci1??s.ivaPerci), renta_retenida: number(s.reteRenta),
    lineas: d.cuerpoDocumento.map((l) => ({
      descripcion: l.descripcion || "", cantidad: number(l.cantidad), unidad_medida: String(l.uniMedida ?? ""),
      precio_unitario: number(l.precioUni), descuento: number(l.montoDescu),
      venta_gravada: number(l.ventaGravada), venta_exenta: number(l.ventaExenta), venta_no_sujeta: number(l.ventaNoSuj),
      iva_item: number(l.ivaItem), original_dte: l,
    })), json_original: d,
  };
}
export async function readVentaJson(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { text = new TextDecoder("windows-1252").decode(bytes); }
  return parseVentaDte(text);
}
