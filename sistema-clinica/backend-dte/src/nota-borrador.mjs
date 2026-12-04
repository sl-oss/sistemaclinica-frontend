export function opcionesNotaBorrador(n){
 if(!n||!['05','06'].includes(n.tipo_dte)||!n.origen_factura_id)throw Error('Relacioná el CCF y guardá el borrador.');
 const d=n.datos||{};
 if(!String(d.observaciones||'').trim())throw Error('Indicá el motivo del ajuste.');
 return {nota_borrador_id:n.id,nota_borrador_version:n.version,condicionOperacion:Number(d.condicion_operacion||1),observaciones:d.observaciones,items:(d.lineas||[]).map((l,i)=>{
  const taxes=l.impuestos_snapshot||[];const nonzero=taxes.filter(t=>Number(t.importe??t.porcentaje??0)!==0);
  if(nonzero.length>1||nonzero.some(t=>Number(t.importe??t.porcentaje)!==13||String(t.calculo||'porcentaje')!=='porcentaje'))throw Error(`La línea ${i+1} requiere adaptar sus tributos; se admite IVA 13%.`);
  const tributacion=nonzero.length?'gravada':taxes.find(t=>['exenta','no_sujeta'].includes(t.tributacion_dte))?.tributacion_dte||l.tributacion_dte;
  if(!['gravada','exenta','no_sujeta'].includes(tributacion))throw Error(`Clasificá la tributación de la línea ${i+1}.`);
  if(tributacion==='gravada'&&!nonzero.length)throw Error(`Seleccioná IVA 13% en la línea ${i+1}.`);
  const included=nonzero.length&&[true,'incluido','predeterminado'].includes(nonzero[0].incluido_precio_modo??nonzero[0].incluido_precio??'predeterminado');
  return {tipoItem:({bien_fisico:1,servicio:2,ambos:3})[l.tipo_producto],uniMedida:Number(l.codigo_unidad_mh),descripcion:l.descripcion,cantidad:l.cantidad,precioUni:included?Number((Number(l.precio_unitario)/1.13).toFixed(8)):l.precio_unitario,montoDescu:included?Number((Number(l.descuento||0)/1.13).toFixed(8)):l.descuento||0,tributacion};
 })};
}
