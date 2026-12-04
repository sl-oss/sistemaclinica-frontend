export const normalizarDestinatario = (value = {}) => ({
  id: value.id || value.contacto_id || crypto.randomUUID(),
  contacto_id: value.contacto_id || value.id || null,
  nombre: value.nombre || value.razon_social || value.correo_electronico || value.email || "Contacto",
  email: value.email || value.correo_electronico || "",
});

export const destinatariosValidos = (items = []) =>
  items.filter((item) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email || ""));

export const construirPayloadCorreo = ({ empresaId, cuentaId, para, cc, cco, asunto, html, adjuntos, contexto }) => ({
  empresa_id: empresaId,
  cuenta_id: cuentaId || null,
  para: destinatariosValidos(para).map((item) => ({ nombre: item.nombre, email: item.email })),
  cc: destinatariosValidos(cc).map((item) => ({ nombre: item.nombre, email: item.email })),
  cco: destinatariosValidos(cco).map((item) => ({ nombre: item.nombre, email: item.email })),
  asunto: (asunto || "").trim(),
  html: html || "",
  texto: (html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
  adjuntos: (adjuntos || []).map((file) => ({ nombre: file.name, mime: file.type, peso: file.size, file })),
  contexto: contexto || {},
});
