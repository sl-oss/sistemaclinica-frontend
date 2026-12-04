import {calculateOrder} from './calculosCompra';
export const esRetencionRenta=t=>t?.es_retencion_renta===true||t?.metadata?.es_retencion_renta===true;
const money=n=>Math.round((Number(n)+Number.EPSILON)*100)/100;
export function calcularCompraConRetenciones(lineas=[],catalogo=[]){
 const full=lineas.map(l=>({...l,impuestos_snapshot:(l.impuestos_snapshot||[]).map(t=>{
  // La bandera del snapshot conserva el tratamiento original al reabrir el documento.
  if(t.es_retencion_renta!==undefined||t.metadata?.es_retencion_renta!==undefined)return t;
  const original=catalogo.find(x=>x.id===t.id);
  if(!original)return t;
  return {...t,es_retencion_renta:esRetencionRenta(original),calculo:t.calculo||original?.calculo||'porcentaje'};
 })}));
 const base=calculateOrder(full.map(l=>({...l,impuestos_snapshot:l.impuestos_snapshot.filter(t=>!esRetencionRenta(t))})));
 const lines=base.lines.map((l,i)=>{
  if(l.tipo_linea!=='producto')return {...l,impuestos_snapshot:full[i].impuestos_snapshot,retencion_renta_total:0};
  const renta=money(full[i].impuestos_snapshot.filter(esRetencionRenta).reduce((s,t)=>s+(t.calculo==='fijo'?Number(t.importe||0):Number(l.subtotal||0)*Number(t.importe??t.porcentaje??t.tasa??0)/100),0));
  return {...l,impuestos_snapshot:full[i].impuestos_snapshot,retencion_renta_total:renta,total:money(Number(l.total)-renta)};
 });
 const retencionRenta=money(lines.reduce((s,l)=>s+l.retencion_renta_total,0));
 return {lines,totals:{...base.totals,retencionRenta,total:money(base.totals.total-retencionRenta)}};
}
