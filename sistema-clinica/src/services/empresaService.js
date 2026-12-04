import { supabase } from "../supabaseClient";

export async function obtenerEmpresasDelUsuario(userId) {
  if (!userId) return { data: [], error: null };

  const { data, error } = await supabase
    .from("empresa_usuarios")
    .select(`
      id,
      empresa_id,
      user_id,
      rol,
      permisos,
      activo,
      empresas (
        id,
        nombre
      )
    `)
    .eq("user_id", userId)
    .eq("activo", true);

  if (error) return { data: [], error };

  const membresias = (data || []).map((m) => ({
    ...m,
    empresa: m.empresas,
  }));

  return { data: membresias, error: null };
}
