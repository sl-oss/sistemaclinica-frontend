import { supabase } from "../../../supabaseClient";

// Se conserva la tabla pública del ERP antiguo y el contrato {data,error}.
const liquidaciones=()=>supabase.from("liquidaciones_caja_chica");
export const getCajaChicaUser=()=>supabase.auth.getUser();
export function listCajaChicaCompanies(userId) {
 return supabase.from("empresa_usuarios").select("empresa_id,activo,empresas(id,nombre)").eq("user_id",userId).eq("activo",true);
}
export function getCajaChicaCompany(id) {
 return supabase.from("empresas").select("*").eq("id",id).single();
}
export function listCajaChicaLiquidaciones(empresaId) {
 return liquidaciones().select("*").eq("empresa_id",empresaId).order("correlativo_num",{ascending:false}).limit(100);
}
export function getUltimaCajaChicaLiquidacion(empresaId) {
 return liquidaciones().select("*").eq("empresa_id",empresaId).order("correlativo_num",{ascending:false}).limit(1);
}
export function findCajaChicaCorrelativo(empresaId,correlativo) {
 return liquidaciones().select("id").eq("empresa_id",empresaId).eq("correlativo_num",correlativo).limit(1);
}
export function updateCajaChicaLiquidacion(empresaId,id,payload) {
 return liquidaciones().update(payload).eq("id",id).eq("empresa_id",empresaId);
}
export function insertCajaChicaLiquidacion(payload) {
 return liquidaciones().insert([payload]).select().single();
}

export function getCajaChicaConfiguracion(empresaId) {
 return supabase.from("caja_chica_configuracion").select("fondo").eq("empresa_id",empresaId).maybeSingle();
}
export function saveCajaChicaFondo(empresaId,fondo) {
 return supabase.from("caja_chica_configuracion").upsert({empresa_id:empresaId,fondo},{onConflict:"empresa_id"});
}
