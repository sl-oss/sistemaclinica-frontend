import { supabase } from "../supabaseClient";

export async function obtenerModulosEmpresa(empresaId) {
  if (!empresaId) return { data: [], error: null };

  const { data, error } = await supabase
    .schema("erp_core")
    .from("empresas_modulos")
    .select("modulo_id, activo")
    .eq("empresa_id", empresaId)
    .eq("activo", true);

  if (error) return { data: [], error };

  return {
    data: (data || []).map((item) => item.modulo_id),
    error: null,
  };
}