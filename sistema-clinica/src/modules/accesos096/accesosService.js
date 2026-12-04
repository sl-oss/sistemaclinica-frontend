import { supabase } from '../../supabaseClient';
export async function rpc096(nombre, args = {}) {
  const { data, error } = await supabase.schema('erp_core').rpc(nombre, args);
  if (error) throw new Error(error.code === 'PGRST202' ? 'Falta instalar el SQL de accesos 096.' : error.message);
  return data;
}
export const sesion096 = () => rpc096('accesos_sesion_096');
export function enlace096(token) {
  const u = new URL(window.location.origin + window.location.pathname);
  u.searchParams.set('acceso', token);
  return u.href;
}
