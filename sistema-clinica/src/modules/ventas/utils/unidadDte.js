// Catálogo MH de unidades compartido para resolver la emisión; no altera inventario.
export const UNIDADES_DTE=[[1,'metro'],[2,'Yarda'],[6,'milímetro'],[9,'kilómetro cuadrado'],[10,'Hectárea'],[13,'metro cuadrado'],[15,'Vara cuadrada'],[18,'metro cúbico'],[20,'Barril'],[22,'Galón'],[23,'Litro'],[24,'Botella'],[26,'Mililitro'],[30,'Tonelada'],[32,'Quintal'],[33,'Arroba'],[34,'Kilogramo'],[36,'Libra'],[37,'Onza troy'],[38,'Onza'],[39,'Gramo'],[40,'Miligramo'],[42,'Megawatt'],[43,'Kilowatt'],[44,'Watt'],[45,'Megavoltio-amperio'],[46,'Kilovoltio-amperio'],[47,'Voltio-amperio'],[49,'Gigawatt-hora'],[50,'Megawatt-hora'],[51,'Kilowatt-hora'],[52,'Watt-hora'],[53,'Kilovoltio'],[54,'Voltio'],[55,'Millar'],[56,'Medio millar'],[57,'Ciento'],[58,'Docena'],[59,'Unidad'],[99,'Otra']];
const text=v=>String(v??'').trim();
const normalize=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
const code=v=>/^\d+$/.test(text(v))&&UNIDADES_DTE.some(([c])=>c===Number(v))?String(Number(v)):'';
const byName=v=>String(UNIDADES_DTE.find(([,label])=>normalize(label)===normalize(v))?.[0]||'');
export function unidadDesdeLinea(l,units=[],products=[]){
 const m=l.metadata||{},p=products.find(p=>text(p.id)===text(l.producto_id||m.producto_id));
 const explicit=l.codigo_unidad_mh??m.codigo_unidad_mh??m.dte?.uniMedida;
 if(code(explicit))return code(explicit);
 const id=l.unidad_medida_id||m.unidad_medida_id;
 if(id){
  const u=units.find(u=>text(u.id)===text(id));
  if(u)return code(u.codigo_mh)||byName(u.nombre);
  // Una unidad explícita de la factura no se sustituye por otra del producto.
  return byName(l.unidad_medida||m.unidad_medida||m.unidad_medida_nombre);
 }
 const name=l.unidad_medida||m.unidad_medida||m.unidad_medida_nombre;
 if(name)return byName(name);
 const u=units.find(u=>text(u.id)===text(p?.unidad_medida_id));
 return u?(code(u.codigo_mh)||byName(u.nombre)):'';
}
