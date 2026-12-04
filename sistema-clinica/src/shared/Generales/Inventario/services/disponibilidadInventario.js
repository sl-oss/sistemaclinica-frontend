export const stockNumber=v=>Number(v||0);
export function availableStock(balance) {
 return Math.max(0,stockNumber(balance?.cantidad_disponible)-stockNumber(balance?.cantidad_reservada));
}
export function stockWarnings(products,lines,balances) {
 const productMap=new Map(products.map(p=>[p.id,p]));
 const balanceMap=new Map(balances.map(b=>[b.producto_id,b]));
 const demand=new Map(),warnings=[];
 for(const l of lines||[]) {
  const p=productMap.get(l.producto_id);
  if(!p||p.tipo_producto==="servicio")continue;
  const unit=l.unidad_medida_id||l.metadata?.unidad_medida_id||null;
  if(unit!== (p.unidad_medida_id||null)) {
   if(!warnings.some(w=>w.id===p.id&&w.unit))warnings.push({id:p.id,name:p.nombre,unit:true,message:p.nombre+": seleccioná su unidad base para verificar existencias."});
   continue;
  }
  const quantity=Number(l.cantidad);
  if(Number.isFinite(quantity)&&quantity>0)demand.set(p.id,(demand.get(p.id)||0)+quantity);
 }
 for(const [id,quantity] of demand) {
  const balance=balanceMap.get(id);
  const free=availableStock(balance);
  // Las existencias usan cuatro decimales; evita avisos por ruido de coma flotante.
  if(quantity-free>0.00000001) {
   const p=productMap.get(id);
   warnings.push({id,name:p.nombre,available:free,requested:quantity,message:p.nombre+": pedís "+Number(quantity.toFixed(4))+"; existencia "+stockNumber(balance?.cantidad_disponible)+", reservada "+stockNumber(balance?.cantidad_reservada)+", libre "+Number(free.toFixed(4))+". Revisá Inventario → Reportes → Existencias y Kárdex y sus recepciones pendientes."});
  }
 }
 return warnings;
}
