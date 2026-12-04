export const normalizarBusqueda = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/(\d),(\d{2})(?!\d)/g,'$1.$2');
export function datosFactura(row){
 if(typeof row?.datos==='string'){try{return JSON.parse(row.datos)||{};}catch{return {};}}
 return row?.datos||{};
}
const compactar = value => normalizarBusqueda(value).replace(/[^a-z0-9]/g,'');
function valoresBuscables(value){
 const out=[],stack=[value],seen=new WeakSet();
 while(stack.length){
  const v=stack.pop();if(v==null)continue;
  if(typeof v==='object'){
   if(seen.has(v))continue;seen.add(v);
   for(const [key,item] of Object.entries(v)){
    if(/^(firma|firmaElectronica|firma_electronica|signature|access_token|refresh_token|password|pdf_base64|contenido_base64)$/i.test(key))continue;
    stack.push(item);
   }
  }else if(['string','number','boolean'].includes(typeof v)){
   const text=String(v);if(/^data:.*;base64,/i.test(text))continue;
   out.push(text);
   if(typeof v==='number'&&Number.isFinite(v))out.push(v.toFixed(2));
   const date=/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(text);
   if(date)out.push(`${date[3]}/${date[2]}/${date[1]}`,`${date[3]}-${date[2]}-${date[1]}`);
  }
 }
 return out.join(' ');
}
const labels={importada:'DTE importado importada',generada:'Generada',invalidada:'Invalidada anulada',borrador:'Borrador'};
export function indexarFacturas(rows){
 return rows.map(row=>{
  const d=datosFactura(row),cliente={nombre:row.cliente_nombre,...Object.fromEntries(Object.entries(d).filter(([k])=>/^cliente|^receptor/i.test(k)))},
   documento={numero:row.numero,codigo:row.codigo_generacion,control:row.numero_control,...Object.fromEntries(Object.entries(d).filter(([k])=>/numero|control|generacion|sello/i.test(k)))},
   fechas={fecha:row.fecha,creacion:row.created_at,...Object.fromEntries(Object.entries(d).filter(([k])=>/fecha|vencimiento/i.test(k)))},
   importe={total:row.total,total_formateado:Number(row.total||0).toFixed(2),saldo:row._saldo_pendiente,total_original:d.total_original,...Object.fromEntries(Object.entries(d).filter(([k])=>/total|monto|saldo|precio|importe|iva|renta|descuento/i.test(k)))},
   campos={todos:[row,d,labels[row.estado]||row.estado,({'01':'FCF factura consumidor final','03':'CCF comprobante de credito fiscal','05':'NC nota de credito','06':'ND nota de debito'})[row.tipo_dte]||row.tipo_dte,Number(row.total||0).toFixed(2)],cliente,documento,fechas,importe,cobros:row._busqueda_cobros||[],productos:d.lineas||[]};
  const indice=Object.fromEntries(Object.entries(campos).map(([key,value])=>{const text=valoresBuscables(value);return [key,{text:normalizarBusqueda(text),compact:compactar(text)}];}));
  return {row,indice};
 });
}
export function filtrarFacturas(index,filters={}){
 const tokens=normalizarBusqueda(filters.texto||'').trim().split(/\s+/).filter(Boolean);
 return index.filter(({row,indice})=>{
  if(filters.estado&&row.estado!==filters.estado)return false;
  if(filters.tipo&&row.tipo_dte!==filters.tipo)return false;
  const fecha=String(row.fecha||'').slice(0,10);
  if(filters.desde&&(!fecha||fecha<filters.desde))return false;
  if(filters.hasta&&(!fecha||fecha>filters.hasta))return false;
  const field=indice[filters.campo]||indice.todos;
  return tokens.every(t=>field.text.includes(t)||(compactar(t)&&field.compact.includes(compactar(t))));
 }).map(({row})=>row);
}
