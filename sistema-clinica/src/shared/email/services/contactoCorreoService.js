export const contactoCorreoService = {
  async search(client, empresaId, query = "") {
    if (!client || !empresaId) return [];
    let request = client
      .schema("erp_core")
      .from("contactos")
      .select("id,nombre,razon_social,correo_electronico,telefono")
      .eq("empresa_id", empresaId)
      .not("correo_electronico", "is", null)
      .order("nombre", { ascending: true })
      .limit(12);

    const term = query.trim();
    if (term) {
      request = request.or(
        `nombre.ilike.%${term}%,razon_social.ilike.%${term}%,correo_electronico.ilike.%${term}%`
      );
    }

    const { data, error } = await request;
    if (error) throw error;
    return data || [];
  },

  async create(client, payload) {
    if (!client) throw new Error("No se recibió el cliente de Supabase.");
    const { data, error } = await client
      .schema("erp_core")
      .from("contactos")
      .insert({
        empresa_id: payload.empresaId,
        tipo_persona: "natural",
        nombre: payload.nombre,
        correo_electronico: payload.email,
        telefono: payload.telefono || null,
      })
      .select("id,nombre,razon_social,correo_electronico,telefono")
      .single();
    if (error) throw error;
    return data;
  },
};
