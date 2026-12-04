// Same catalog identifiers used by ContactosPage, including municipality in metadata.
export function buildContactAddress(contact, catalogos = []) {
  const names = new Map(catalogos.map((item) => [String(item.id), item.nombre]));
  const name = (id) => id ? names.get(String(id)) : "";
  const parts = [
    contact.calle,
    contact.complemento_direccion,
    contact.ciudad,
    name(contact.distrito_catalogo_id),
    name(contact.metadata?.municipio_catalogo_id || contact.municipio_id),
    name(contact.departamento_catalogo_id),
    contact.estado_provincia,
    name(contact.pais_catalogo_id),
  ].map((part) => String(part || "").trim()).filter(Boolean);
  return parts.join(", ") || String(contact.direccion_completa || contact.direccion || "").trim();
}
