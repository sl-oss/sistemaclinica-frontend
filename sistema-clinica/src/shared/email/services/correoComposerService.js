import { construirPayloadCorreo } from "../utils/correoHelpers";

export const correoComposerService = {
  async preparar(input) {
    const payload = construirPayloadCorreo(input);
    if (!payload.empresa_id) throw new Error("Seleccioná una empresa antes de preparar el correo.");
    if (!payload.para.length) throw new Error("Agregá al menos un destinatario válido.");
    if (!payload.asunto) throw new Error("Escribí el asunto del correo.");
    if (!payload.html.trim()) throw new Error("Escribí el contenido del correo.");
    return payload;
  },

  async send(input) {
    const payload = await this.preparar(input);
    // V1: todavía no llama Gmail/Outlook. Devuelve el payload listo para backend.
    return { success: true, mode: "preview", payload };
  },
};
