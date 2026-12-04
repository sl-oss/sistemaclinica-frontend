import { useCallback, useEffect, useMemo, useState } from "react";
import { correoComposerService } from "../services/correoComposerService";
import { normalizarDestinatario } from "../utils/correoHelpers";

const EMPTY = { para: [], cc: [], cco: [], asunto: "", html: "", adjuntos: [], cuentaId: null };

const escapeRegExp = (value = "") =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const applyNameCase = (previousText, nextName) => {
  if (!previousText) return nextName;
  if (previousText === previousText.toUpperCase()) return nextName.toUpperCase();
  if (previousText === previousText.toLowerCase()) return nextName.toLowerCase();
  return nextName;
};

const replaceRecipientNameInHtml = (html, previousName, nextName) => {
  if (!html || !previousName || !nextName || previousName === nextName) return html;

  try {
    const documentHtml = new DOMParser().parseFromString(
      `<div id="correo-root">${html}</div>`,
      "text/html"
    );
    const root = documentHtml.getElementById("correo-root");
    if (!root) return html;

    const pattern = new RegExp(escapeRegExp(previousName), "gi");
    const walker = documentHtml.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const textNodes = [];

    while (walker.nextNode()) textNodes.push(walker.currentNode);

    textNodes.forEach((node) => {
      node.nodeValue = (node.nodeValue || "").replace(pattern, (match) =>
        applyNameCase(match, nextName)
      );
    });

    return root.innerHTML;
  } catch (error) {
    console.warn("No se pudo actualizar el nombre del destinatario en el HTML:", error);
    return html;
  }
};

export default function useCorreoComposer({ open, empresaId, initialValue = {}, onPrepared }) {
  const [form, setForm] = useState({ ...EMPTY });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({
      ...EMPTY,
      ...initialValue,
      para: (initialValue.para || []).map(normalizarDestinatario),
      cc: (initialValue.cc || []).map(normalizarDestinatario),
      cco: (initialValue.cco || []).map(normalizarDestinatario),
      adjuntos: initialValue.adjuntos || [],
    });
    setError("");
  }, [open, initialValue]);

  const update = useCallback((key, value) => setForm((current) => ({ ...current, [key]: value })), []);
  const addRecipient = useCallback((field, contact) => {
    const item = normalizarDestinatario(contact);
    setForm((current) => {
      if (current[field].some((row) => row.email.toLowerCase() === item.email.toLowerCase())) return current;
      return { ...current, [field]: [...current[field], item] };
    });
  }, []);
  const replacePrimaryRecipient = useCallback((contact) => {
    const item = normalizarDestinatario(contact);

    setForm((current) => {
      const previous = current.para[0];
      return {
        ...current,
        para: [item],
        html: replaceRecipientNameInHtml(
          current.html,
          previous?.nombre,
          item.nombre
        ),
      };
    });
  }, []);

  const removeRecipient = useCallback((field, email) => {
    setForm((current) => ({ ...current, [field]: current[field].filter((row) => row.email !== email) }));
  }, []);

  const submit = useCallback(async (contexto = {}) => {
    setSending(true);
    setError("");
    try {
      const result = await correoComposerService.send({ empresaId, contexto, ...form });
      onPrepared?.(result);
      return result;
    } catch (e) {
      setError(e.message || "No fue posible preparar el correo.");
      return null;
    } finally {
      setSending(false);
    }
  }, [empresaId, form, onPrepared]);

  return useMemo(
    () => ({
      form,
      update,
      addRecipient,
      replacePrimaryRecipient,
      removeRecipient,
      submit,
      sending,
      error,
      setError,
    }),
    [
      form,
      update,
      addRecipient,
      replacePrimaryRecipient,
      removeRecipient,
      submit,
      sending,
      error,
    ]
  );
}
