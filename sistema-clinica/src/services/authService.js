import { supabase } from "../supabaseClient";

export async function obtenerUsuarioActual() {
  const { data, error } = await supabase.auth.getUser();

  return {
    user: data?.user || null,
    error,
  };
}

export async function cerrarSesion() {
  return await supabase.auth.signOut();
}
