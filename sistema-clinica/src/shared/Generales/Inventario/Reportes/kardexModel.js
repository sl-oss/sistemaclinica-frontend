export const quantity = v => Number(v || 0);
export const searchText = v => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function stockStatus(p) {
 if (!p.activo) return "Inactivo";
 if (!p.se_puede_vender) return "No habilitado para venta";
 if (quantity(p.libre) > 0) return "Disponible";
 if (quantity(p.reservada) > 0) return "Sin libre · reservado";
 if (p.recepciones?.length) return "Recepción pendiente";
 return "Sin existencias";
}
export function matchesStock(p, term, filter) {
 const matches = searchText([p.nombre,p.referencia,p.codigo_barras,p.unidad,stockStatus(p)].join(" ")).includes(searchText(term));
 return matches && (filter === "todos" || (filter === "disponible" && quantity(p.libre)>0 && p.activo && p.se_puede_vender)
  || (filter === "sin_stock" && quantity(p.libre)<=0) || (filter === "pendientes" && p.recepciones?.length>0)
  || (filter === "reservados" && quantity(p.reservada)>0) || (filter === "revisar" && Math.abs(quantity(p.saldo_base))>0.00000001));
}
export function csvCell(value) {
 const text = String(value ?? "");
 return '"' + (typeof value === "string" && /^[\s]*[=+\-@]/.test(text) ? "'"+text : text).replaceAll('"','""') + '"';
}
