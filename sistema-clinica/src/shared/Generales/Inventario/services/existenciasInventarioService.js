import { stockWarnings } from "./disponibilidadInventario";
import { supabase } from "../../../../supabaseClient";
const db=()=>supabase.schema("erp_core");

// Pagina para no truncar el reporte al límite por defecto de Supabase.
async function allRows(query) {
 const rows=[],size=500;
 for(let start=0;;start+=size) {
  const {data,error}=await query().range(start,start+size-1);
  if(error)throw error;
  rows.push(...(data||[]));
  if(!data||data.length<size)return rows;
 }
}
export async function listStockBalances(empresaId) {
 if(!empresaId)return [];
 return allRows(()=>db().from("inventario_existencias").select("producto_id,cantidad_disponible,cantidad_reservada,updated_at").eq("empresa_id",empresaId).order("producto_id"));
}
export async function getProductStockReport(empresaId) {
 if(!empresaId)return {products:[]};
 const products=await allRows(()=>db().from("productos").select("id,nombre,referencia,codigo_barras,tipo_producto,unidad_medida_id,activo").eq("empresa_id",empresaId).in("tipo_producto",["bien_fisico","ambos"]).order("id"));
 return {products};
}
export async function getSaleStockWarnings(empresaId,lines) {
 const ids=[...new Set(lines.map(l=>l.producto_id).filter(Boolean))],products=[],balances=[];
 for(let start=0;start<ids.length;start+=100) {
  const batch=ids.slice(start,start+100);
  const [p,b]=await Promise.all([
   db().from("productos").select("id,nombre,tipo_producto,unidad_medida_id").eq("empresa_id",empresaId).in("id",batch),
   db().from("inventario_existencias").select("producto_id,cantidad_disponible,cantidad_reservada").eq("empresa_id",empresaId).in("producto_id",batch),
  ]);
  if(p.error)throw p.error;if(b.error)throw b.error;
  products.push(...(p.data||[]));balances.push(...(b.data||[]));
 }
 return stockWarnings(products,lines,balances);
}
export async function getProductKardex(empresaId,productId,from="",to="") {
 const {data,error}=await db().rpc("kardex_producto",{p_empresa:empresaId,p_producto:productId,p_desde:from||null,p_hasta:to||null});
 if(error)throw error;
 if(!data)throw new Error("No se encontró el producto o no tenés acceso a su inventario.");
 return data;
}

// Paginación para empresas con más de mil productos.
export async function getInventoryAvailabilityReport(empresaId) {
 if(!empresaId)return [];
 return allRows(()=>db().rpc("inventario_existencias_reporte",{p_empresa:empresaId}).order("id"));
}
