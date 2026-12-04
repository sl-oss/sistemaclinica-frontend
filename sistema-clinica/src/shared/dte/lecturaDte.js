const texto = valor => typeof valor === 'string' ? valor.trim() : '';
const codigo = valor => texto(valor).toUpperCase();

/** Lee solo el sello del DTE principal. No recorre DCL ni documentos relacionados. */
export function extraerSelloRecepcion(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  for (const valor of [json.selloRecibido, json.selloRecepcion, json.SelloRecepcion, json.SelloRecibido,
    json.identificacion?.selloRecibido, json.identificacion?.selloRecepcion]) {
    if (texto(valor)) return texto(valor);
  }
  // Respuestas del MH según el proveedor; se aceptan aliases solo en la raíz.
  for (const [clave, respuesta] of Object.entries(json).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    if (!['respuestahacienda','responsemh'].includes(clave.toLowerCase()) || !respuesta ||
        typeof respuesta !== 'object' || Array.isArray(respuesta)) continue;
    // Si la respuesta identifica otro DTE o está rechazada, no usar su sello.
    const esperado = codigo(json.identificacion?.codigoGeneracion);
    const recibido = codigo(respuesta.codigoGeneracion);
    if (recibido && (!esperado || recibido !== esperado)) continue;
    if (codigo(respuesta.estado) && codigo(respuesta.estado) !== 'PROCESADO') continue;
    for (const valor of [respuesta.selloRecibido, respuesta.selloRecepcion]) {
      if (texto(valor)) return texto(valor);
    }
  }
  return null;
}

/** Observaciones del documento principal, sin tomar textos de DCL vinculados. */
export function extraerObservacionesDte(d) {
  for (const valor of [d?.extension?.observaciones, d?.observaciones, d?.resumen?.observaciones]) {
    if (typeof valor === 'string' && valor.trim()) return valor.trim();
  }
  return '';
}
