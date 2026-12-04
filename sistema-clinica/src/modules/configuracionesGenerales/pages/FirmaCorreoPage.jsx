import { useEffect, useMemo, useRef, useState } from "react";
import {
  getEmailSignature,
  getEmailSignatureAttachmentUrl,
  saveEmailSignature,
} from "../services/correoService";

const empresaIdOf = (value) =>
  typeof value === "object" ? value?.id : value;

function execute(command, value = null) {
  document.execCommand(command, false, value);
}

function fileIcon(type = "") {
  if (type.includes("pdf")) return "PDF";
  if (type.includes("gif")) return "GIF";
  if (type.includes("image")) return "IMG";
  return "ARCHIVO";
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function normalizeUrl(value = "") {
  const trimmed = String(value).trim();
  if (!trimmed) return "";
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function prepareEmailHtml(source = "") {
  if (!source) return "";

  const container = document.createElement("div");
  container.innerHTML = source;

  container.querySelectorAll("ul").forEach((list) => {
    list.style.listStyleType = "disc";
    list.style.paddingLeft = "24px";
    list.style.margin = "8px 0";
  });

  container.querySelectorAll("ol").forEach((list) => {
    list.style.listStyleType = "decimal";
    list.style.paddingLeft = "24px";
    list.style.margin = "8px 0";
  });

  container.querySelectorAll("li").forEach((item) => {
    item.style.display = "list-item";
    item.style.margin = "2px 0";
  });

  container.querySelectorAll("a").forEach((link) => {
    link.style.color = link.style.color || "#2563eb";
    link.style.textDecoration = link.style.textDecoration || "underline";
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener noreferrer");
  });

  return container.innerHTML;
}

export default function FirmaCorreoPage({ empresaActiva }) {
  const empresaId = empresaIdOf(empresaActiva);
  const editorRef = useRef(null);
  const fileInputRef = useRef(null);

  const [firmaId, setFirmaId] = useState(null);
  const [html, setHtml] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [existingAttachments, setExistingAttachments] = useState([]);
  const [activo, setActivo] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [localAttachmentUrls, setLocalAttachmentUrls] = useState([]);

  useEffect(() => {
    let mounted = true;

    async function load() {
      if (!empresaId) return;

      setLoading(true);
      setMessage("");

      try {
        const data = await getEmailSignature(empresaId);
        if (!mounted) return;

        setFirmaId(data?.id || null);
        setHtml(data?.contenido_html || "");
        setActivo(data?.activo !== false);

        const resolved = await Promise.all(
          (data?.adjuntos || []).map(async (item) => ({
            ...item,
            url: await getEmailSignatureAttachmentUrl(item.path),
          }))
        );

        if (!mounted) return;
        setExistingAttachments(resolved);
      } catch (error) {
        if (mounted) {
          setMessage(
            error?.message || "No se pudo cargar la firma de correo."
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();
    return () => {
      mounted = false;
    };
  }, [empresaId]);

  useEffect(() => {
    const urls = attachments.map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }));

    setLocalAttachmentUrls(urls);

    return () => {
      urls.forEach(({ url }) => URL.revokeObjectURL(url));
    };
  }, [attachments]);

  useEffect(() => {
    // El editor no existe mientras se muestra la pantalla de carga.
    // Al terminar de cargar, hay que hidratarlo explícitamente con el HTML guardado.
    if (!loading && editorRef.current && editorRef.current.innerHTML !== html) {
      editorRef.current.innerHTML = html || "";
    }
  }, [html, loading]);

  const previewHtml = useMemo(
    () =>
      prepareEmailHtml(html) ||
      "<p style='color:#94a3b8'>La vista previa aparecerá aquí.</p>",
    [html]
  );

  const syncEditorHtml = () => {
    const currentHtml = editorRef.current?.innerHTML || "";
    setHtml(currentHtml);
    return currentHtml;
  };

  const insertLink = () => {
    editorRef.current?.focus();

    const selection = window.getSelection();
    const selectedText = selection?.toString()?.trim() || "";
    const requestedName = window.prompt(
      "Nombre que se mostrará en el correo",
      selectedText || "Enlace"
    );
    if (requestedName === null) return;

    const linkName = requestedName.trim() || selectedText || "Enlace";
    const requestedUrl = window.prompt("Pegá la dirección del enlace");
    const url = normalizeUrl(requestedUrl);
    if (!url) return;

    execute(
      "insertHTML",
      `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:underline">${escapeHtml(linkName)}</a>`
    );

    syncEditorHtml();
  };

  const insertList = (ordered) => {
    editorRef.current?.focus();
    execute(ordered ? "insertOrderedList" : "insertUnorderedList");
    syncEditorHtml();
  };

  const addFiles = (files) => {
    // Conserva el contenido actual antes de provocar un render por archivos.
    syncEditorHtml();

    const allowed = Array.from(files || []).filter((file) => {
      const type = file.type || "";
      return (
        type.startsWith("image/") ||
        type === "application/pdf"
      );
    });

    setAttachments((current) => [...current, ...allowed]);
  };

  const save = async () => {
    if (!empresaId) {
      setMessage("Seleccioná una empresa.");
      return;
    }

    const editorContent = editorRef.current?.innerHTML ?? html ?? "";
    const visibleText = editorRef.current?.innerText?.trim() || "";
    const containsVisualContent = /<(img|video|table|ul|ol|a)\b/i.test(editorContent);

    // Evita borrar por accidente una firma que ya tenía contenido.
    if (
      firmaId &&
      html.trim() &&
      !visibleText &&
      !containsVisualContent
    ) {
      const confirmed = window.confirm(
        "El editor está vacío. ¿Querés borrar el contenido actual de la firma?"
      );
      if (!confirmed) return;
    }

    setSaving(true);
    setMessage("");

    try {
      const content = prepareEmailHtml(
        editorRef.current?.innerHTML || html || ""
      );
      const data = await saveEmailSignature(
        empresaId,
        {
          id: firmaId,
          contenido_html: content,
          activo,
          adjuntos: existingAttachments.map(({ url, ...item }) => item),
        },
        attachments
      );

      setFirmaId(data.id);
      setHtml(data.contenido_html || "");
      setActivo(data.activo !== false);
      setAttachments([]);

      const resolved = await Promise.all(
        (data.adjuntos || []).map(async (item) => ({
          ...item,
          url: await getEmailSignatureAttachmentUrl(item.path),
        }))
      );
      setExistingAttachments(resolved);
      setMessage("Firma de correo guardada.");
    } catch (error) {
      setMessage(
        error?.message || "No se pudo guardar la firma de correo."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="grid min-h-[360px] place-items-center rounded-2xl border border-slate-200 bg-white text-sm font-black text-slate-500">
        Cargando firma de correo...
      </div>
    );
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(520px,1fr)_minmax(460px,48%)]">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.22em] text-cyan-600">
              Correo
            </p>
            <h2 className="mt-1 text-2xl font-black text-slate-950">
              Firma de correo
            </h2>
            <p className="mt-2 text-sm font-semibold text-slate-500">
              Un único editor para texto, listas, imágenes, GIF y PDF.
            </p>
          </div>

          <label className="ml-auto flex items-center gap-2 rounded-full bg-slate-50 px-3 py-2 text-xs font-black text-slate-700">
            <input
              type="checkbox"
              checked={activo}
              onChange={(event) => setActivo(event.target.checked)}
            />
            Firma activa
          </label>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-2">
            <button
              type="button"
              onClick={() => execute("bold")}
              className="h-9 min-w-9 rounded-lg px-2 text-sm font-black hover:bg-white"
              title="Negrita"
            >
              B
            </button>
            <button
              type="button"
              onClick={() => execute("italic")}
              className="h-9 min-w-9 rounded-lg px-2 text-sm italic hover:bg-white"
              title="Cursiva"
            >
              I
            </button>
            <button
              type="button"
              onClick={() => execute("underline")}
              className="h-9 min-w-9 rounded-lg px-2 text-sm underline hover:bg-white"
              title="Subrayado"
            >
              U
            </button>
            <span className="mx-1 h-6 w-px bg-slate-200" />
            <button
              type="button"
              onClick={() => insertList(false)}
              className="h-9 rounded-lg px-3 text-xs font-black hover:bg-white"
            >
              • Lista
            </button>
            <button
              type="button"
              onClick={() => insertList(true)}
              className="h-9 rounded-lg px-3 text-xs font-black hover:bg-white"
            >
              1. Lista
            </button>
            <button
              type="button"
              onClick={insertLink}
              className="h-9 rounded-lg px-3 text-xs font-black hover:bg-white"
            >
              Enlace
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ml-auto h-9 rounded-lg bg-cyan-50 px-3 text-xs font-black text-cyan-700 hover:bg-cyan-100"
            >
              Subir GIF, imagen o PDF
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.gif,application/pdf,.pdf"
              className="hidden"
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = "";
              }}
            />
          </div>

          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={(event) => setHtml(event.currentTarget.innerHTML)}
            className="min-h-[280px] px-5 py-4 text-sm leading-6 text-slate-800 outline-none [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-0.5 [&_a]:text-blue-600 [&_a]:underline"
            data-placeholder="Escribí aquí la firma de correo..."
          />
        </div>

        {(existingAttachments.length > 0 || attachments.length > 0) && (
          <div className="mt-4">
            <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">
              Archivos de la firma
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {existingAttachments.map((item, index) => (
                <div
                  key={`${item.path}-${index}`}
                  className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 px-3 py-2"
                >
                  <span className="rounded-md bg-slate-100 px-2 py-1 text-[9px] font-black">
                    {fileIcon(item.type)}
                  </span>
                  <a
                    href={item.url || "#"}
                    target="_blank"
                    rel="noreferrer"
                    className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700"
                  >
                    {item.name}
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      setExistingAttachments((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index)
                      )
                    }
                    className="text-sm font-black text-rose-500"
                  >
                    ×
                  </button>
                </div>
              ))}

              {attachments.map((file, index) => (
                <div
                  key={`${file.name}-${file.lastModified}-${index}`}
                  className="flex min-w-0 items-center gap-3 rounded-xl border border-cyan-200 bg-cyan-50/50 px-3 py-2"
                >
                  <span className="rounded-md bg-white px-2 py-1 text-[9px] font-black">
                    {fileIcon(file.type)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700">
                    {file.name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index)
                      )
                    }
                    className="text-sm font-black text-rose-500"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {message && (
          <div className="mt-4 rounded-xl bg-cyan-50 px-4 py-3 text-sm font-bold text-cyan-700">
            {message}
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="rounded-xl bg-slate-950 px-5 py-2.5 text-xs font-black text-white disabled:opacity-50"
          >
            {saving ? "Guardando..." : "Guardar firma"}
          </button>
        </div>
      </section>

      <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-black text-slate-950">
          Vista previa
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Así se agregará al final del mensaje.
        </p>

        <div className="mt-4 rounded-xl border border-slate-100 bg-white p-4 text-sm text-slate-700">
          <div
            className="prose prose-sm max-w-none [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6"
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />

          {existingAttachments.length + localAttachmentUrls.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                Archivos de la firma
              </p>

              <div className="mt-3 grid gap-4">
                {existingAttachments.map((item, index) => {
                  const type = item.type || "";
                  const isImage = type.startsWith("image/");
                  const isPdf = type === "application/pdf" || /\.pdf$/i.test(item.name || "");

                  return (
                    <div key={`preview-existing-${item.path}-${index}`} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-2">
                        <span className="min-w-0 truncate text-xs font-black text-slate-700">{item.name}</span>
                        {item.url && (
                          <a href={item.url} target="_blank" rel="noreferrer" className="shrink-0 text-[11px] font-black text-blue-600 hover:underline">
                            Abrir
                          </a>
                        )}
                      </div>
                      {isImage && item.url ? (
                        <img src={item.url} alt={item.name || "Imagen de firma"} className="max-h-[320px] w-full object-contain p-3" />
                      ) : isPdf && item.url ? (
                        <iframe title={item.name || `PDF ${index + 1}`} src={item.url} className="h-[360px] w-full bg-white" />
                      ) : (
                        <div className="flex min-h-24 items-center justify-center p-4 text-xs font-semibold text-slate-500">
                          Vista previa no disponible para este tipo de archivo.
                        </div>
                      )}
                    </div>
                  );
                })}

                {localAttachmentUrls.map(({ file, url }, index) => {
                  const isImage = (file.type || "").startsWith("image/");
                  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");

                  return (
                    <div key={`preview-new-${file.name}-${file.lastModified}-${index}`} className="overflow-hidden rounded-xl border border-cyan-200 bg-cyan-50/30">
                      <div className="flex items-center justify-between gap-3 border-b border-cyan-200 bg-white px-3 py-2">
                        <span className="min-w-0 truncate text-xs font-black text-slate-700">{file.name}</span>
                        <span className="shrink-0 text-[10px] font-black uppercase text-cyan-700">Nuevo</span>
                      </div>
                      {isImage ? (
                        <img src={url} alt={file.name || "Imagen de firma"} className="max-h-[320px] w-full object-contain p-3" />
                      ) : isPdf ? (
                        <iframe title={file.name || `PDF nuevo ${index + 1}`} src={url} className="h-[360px] w-full bg-white" />
                      ) : (
                        <div className="flex min-h-24 items-center justify-center p-4 text-xs font-semibold text-slate-500">
                          Vista previa no disponible para este tipo de archivo.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
