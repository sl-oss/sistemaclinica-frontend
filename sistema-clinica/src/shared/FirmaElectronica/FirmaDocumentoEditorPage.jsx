import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import PdfEditorCanvas from "./components/PdfEditorCanvas";
import CorreoComposerModal from "../../shared/email/CorreoComposerModal";
import { supabase } from "../../supabaseClient";
import {
  createSignatureDocument,
  getDocumentPdfUrl,
  getMySignatureConfig,
  getSignatureAssetUrl,
  getSignatureDocument,
  saveSignatureDocumentLayout,
  sendExternalSignatureRequest,
  searchSignatureEmailContacts,
  createSignatureEmailContact,
  signDocumentInternally,
  saveSignedDocumentPdf,
} from "./services/firmaElectronicaService";
import { generateSignedPdf } from "./utils/generateSignedPdf";
import {
  getEmailSignature,
  getEmailTemplate,
  renderEmailTemplate,
} from "../../modules/configuracionesGenerales/services/correoService";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

const FIELD_TYPES = [
  ["firma", "Firma"],
  ["iniciales", "Iniciales"],
  ["nombre", "Nombre"],
  ["correo", "Correo electrónico"],
  ["telefono", "Teléfono"],
  ["empresa", "Empresa"],
  ["texto", "Texto"],
  ["multilinea", "Multilínea"],
  ["casilla", "Casilla"],
  ["opcion", "Opción"],
  ["seleccion", "Selección"],
  ["fecha", "Fecha"],
  ["sello", "Sello"],
  ["nombre_legal", "Nombre legal"],
  ["ciudad", "Ciudad"],
  ["pais", "Nombre del país"],
  ["calle", "Calle privada"],
];

const AUTO_SIGNER_FIELDS = new Set(["firma", "iniciales", "nombre"]);
const EDITABLE_BY_SIGNER_FIELDS = new Set([
  "correo",
  "telefono",
  "empresa",
  "texto",
  "multilinea",
  "fecha",
  "nombre_legal",
  "ciudad",
  "pais",
  "calle",
]);

const OPTIONS_FIELDS = new Set(["casilla", "opcion", "seleccion"]);

function signerInitials(name) {
  return String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase())
    .join(".");
}

function formatLongDate(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
    .format(date)
    .replace(/\s+de\s+/g, " ");
}


function defaultFieldValue(type, signer) {
  const values = {
    nombre: signer?.nombre || "",
    correo: signer?.correo || "",
    telefono: signer?.telefono || "",
    empresa: signer?.empresa || "",
    nombre_legal: signer?.nombre || "",
    fecha: formatLongDate(new Date()),
  };
  return values[type] || "";
}


function AutoFitText({
  text,
  minFontSize = 9,
  maxFontSize = 24,
  fontFamily,
  fontWeight = 500,
  className = "",
}) {
  const boxRef = useRef(null);
  const textRef = useRef(null);
  const [fontSize, setFontSize] = useState(maxFontSize);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const label = textRef.current;
    if (!box || !label) return undefined;

    let frameId = null;

    const fit = () => {
      const availableWidth = Math.max(1, box.clientWidth - 6);
      const availableHeight = Math.max(1, box.clientHeight - 4);
      let nextSize = maxFontSize;

      label.style.fontSize = `${nextSize}px`;

      while (
        nextSize > minFontSize &&
        (label.scrollWidth > availableWidth ||
          label.scrollHeight > availableHeight)
      ) {
        nextSize -= 1;
        label.style.fontSize = `${nextSize}px`;
      }

      setFontSize(nextSize);
    };

    const scheduleFit = () => {
      if (frameId) cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(fit);
    };

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleFit)
        : null;

    observer?.observe(box);
    scheduleFit();

    if (document?.fonts?.ready) {
      document.fonts.ready.then(scheduleFit).catch(() => {});
    }

    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      observer?.disconnect();
    };
  }, [text, minFontSize, maxFontSize, fontFamily, fontWeight]);

  return (
    <div
      ref={boxRef}
      className={`flex h-full w-full items-center justify-center overflow-hidden px-1 py-0.5 ${className}`}
    >
      <span
        ref={textRef}
        className="block max-w-full whitespace-nowrap text-center leading-none"
        style={{
          fontSize: `${fontSize}px`,
          fontFamily,
          fontWeight,
        }}
      >
        {text}
      </span>
    </div>
  );
}


const SCRIPT_FONT_OPTIONS = [
  {
    value: "monotype",
    label: "Monotype Corsiva",
    family:
      '"Monotype Corsiva","URW Chancery L","Apple Chancery","Segoe Script",cursive',
  },
  { value: "great_vibes", label: "Great Vibes", family: '"Great Vibes","Monotype Corsiva",cursive' },
  { value: "allura", label: "Allura", family: '"Allura","Monotype Corsiva",cursive' },
  { value: "alex_brush", label: "Alex Brush", family: '"Alex Brush","Monotype Corsiva",cursive' },
  { value: "parisienne", label: "Parisienne", family: '"Parisienne","Monotype Corsiva",cursive' },
  { value: "sacramento", label: "Sacramento", family: '"Sacramento","Monotype Corsiva",cursive' },
  { value: "pinyon", label: "Pinyon Script", family: '"Pinyon Script","Monotype Corsiva",cursive' },
  { value: "tangerine", label: "Tangerine", family: '"Tangerine","Monotype Corsiva",cursive' },
  { value: "dancing", label: "Dancing Script", family: '"Dancing Script","Monotype Corsiva",cursive' },
  { value: "satisfy", label: "Satisfy", family: '"Satisfy","Monotype Corsiva",cursive' },
  { value: "yellowtail", label: "Yellowtail", family: '"Yellowtail","Monotype Corsiva",cursive' },
  { value: "marck", label: "Marck Script", family: '"Marck Script","Monotype Corsiva",cursive' },
  { value: "kaushan", label: "Kaushan Script", family: '"Kaushan Script","Monotype Corsiva",cursive' },
  { value: "caveat", label: "Caveat", family: '"Caveat","Segoe Print",cursive' },
  { value: "pacifico", label: "Pacifico", family: '"Pacifico","Monotype Corsiva",cursive' },
  {
    value: "brush",
    label: "Brush Script",
    family:
      '"Brush Script MT","Segoe Script","Snell Roundhand","Apple Chancery",cursive',
  },
  {
    value: "segoe",
    label: "Segoe Script",
    family:
      '"Segoe Script","Brush Script MT","Apple Chancery",cursive',
  },
  {
    value: "lucida",
    label: "Lucida Handwriting",
    family:
      '"Lucida Handwriting","Segoe Script","Brush Script MT",cursive',
  },
  {
    value: "snell",
    label: "Snell Roundhand",
    family:
      '"Snell Roundhand","Apple Chancery","Segoe Script",cursive',
  },
  {
    value: "apple",
    label: "Apple Chancery",
    family:
      '"Apple Chancery","Snell Roundhand","Segoe Script",cursive',
  },
  {
    value: "bradley",
    label: "Bradley Hand",
    family:
      '"Bradley Hand","Segoe Print","Comic Sans MS",cursive',
  },
  {
    value: "freestyle",
    label: "Freestyle Script",
    family:
      '"Freestyle Script","Brush Script MT","Segoe Script",cursive',
  },
  {
    value: "kunstler",
    label: "Kunstler Script",
    family:
      '"Kunstler Script","Brush Script MT","Segoe Script",cursive',
  },
  {
    value: "mistral",
    label: "Mistral",
    family:
      '"Mistral","Brush Script MT","Segoe Script",cursive',
  },
];

function getScriptFontFamily(value) {
  return (
    SCRIPT_FONT_OPTIONS.find((item) => item.value === value)?.family ||
    SCRIPT_FONT_OPTIONS.find((item) => item.value === "monotype")?.family || SCRIPT_FONT_OPTIONS[0].family
  );
}

function FieldPreview({ field, signer, signatureUrls }) {
  const name = signer?.nombre?.trim() || "Firmante";
  const initials = signerInitials(name) || "F.";

  if (field.tipo_campo === "firma") {
    if (signatureUrls.firma) {
      return (
        <img
          src={signatureUrls.firma}
          alt="Firma"
          className="h-full w-full object-contain"
        />
      );
    }

    return (
      <AutoFitText
        text={name}
        minFontSize={8}
        maxFontSize={Number(field.configuracion?.tamano_fuente || 18)}
        fontFamily={getScriptFontFamily(
          field.configuracion?.fuente_script || "monotype"
        )}
        fontWeight={400}
        className="text-violet-900"
      />
    );
  }

  if (field.tipo_campo === "iniciales") {
    if (signatureUrls.iniciales) {
      return (
        <img
          src={signatureUrls.iniciales}
          alt="Iniciales"
          className="h-full w-full object-contain"
        />
      );
    }

    return (
      <AutoFitText
        text={initials}
        minFontSize={8}
        maxFontSize={Number(field.configuracion?.tamano_fuente || 16)}
        fontFamily={getScriptFontFamily(
          field.configuracion?.fuente_script || "monotype"
        )}
        fontWeight={400}
        className="text-violet-900"
      />
    );
  }

  if (field.tipo_campo === "nombre") {
    return (
      <AutoFitText
        text={name}
        minFontSize={6}
        maxFontSize={Number(field.configuracion?.tamano_fuente || 13)}
        fontFamily={'Arial, Helvetica, sans-serif'}
        fontWeight={600}
        className="text-slate-900"
      />
    );
  }

  if (field.tipo_campo === "sello" && signatureUrls.sello) {
    return (
      <img
        src={signatureUrls.sello}
        alt="Sello"
        className="h-full w-full object-contain"
      />
    );
  }

  if (field.tipo_campo === "casilla") {
    const options = field.configuracion?.opciones || [];

    if (!options.length) {
      return (
        <span className="flex items-center gap-2 text-sm text-slate-700">
          <span className="text-lg leading-none">▢</span>
          {field.etiqueta || "Casilla"}
        </span>
      );
    }

    return (
      <div className="flex h-full w-full flex-col justify-center gap-1 overflow-hidden text-left text-[11px] font-semibold leading-tight text-slate-700">
        {options.map((option, index) => (
          <div key={`${option}-${index}`} className="flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 text-base leading-none">▢</span>
            <span className="truncate">{option}</span>
          </div>
        ))}
      </div>
    );
  }

  if (field.tipo_campo === "opcion") {
    const options = field.configuracion?.opciones || [];

    if (!options.length) {
      return (
        <span className="flex items-center gap-2 text-sm text-slate-700">
          <span className="text-lg leading-none">○</span>
          {field.etiqueta || "Opción"}
        </span>
      );
    }

    return (
      <div className="flex h-full w-full flex-col justify-center gap-1 overflow-hidden text-left text-[11px] font-semibold leading-tight text-slate-700">
        {options.map((option, index) => (
          <div key={`${option}-${index}`} className="flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 text-base leading-none">○</span>
            <span className="truncate">{option}</span>
          </div>
        ))}
      </div>
    );
  }

  if (field.tipo_campo === "seleccion") {
    const options = field.configuracion?.opciones || [];

    return (
      <div className="flex h-full w-full items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700">
        <span className="truncate">
          {options[0] || field.etiqueta || "Seleccionar"}
        </span>
        <span className="shrink-0 text-[10px] text-slate-400">▼</span>
      </div>
    );
  }

  if (field.tipo_campo === "fecha") {
    return (
      <AutoFitText
        text={field.valor_predeterminado || formatLongDate(new Date())}
        minFontSize={6}
        maxFontSize={Number(field.configuracion?.tamano_fuente || 12)}
        fontFamily={'Arial, Helvetica, sans-serif'}
        fontWeight={600}
        className="text-slate-900"
      />
    );
  }

  return (
    <AutoFitText
      text={
        field.valor_predeterminado ||
        field.etiqueta ||
        field.tipo_campo
      }
      minFontSize={6}
      maxFontSize={Number(field.configuracion?.tamano_fuente || 12)}
      fontFamily={'Arial, Helvetica, sans-serif'}
      fontWeight={600}
      className="text-slate-900"
    />
  );
}

function textToHtml(value = "") {
  return String(value || "")
    .split(/\n{2,}/)
    .map((paragraph) =>
      `<p>${paragraph.replace(/\n/g, "<br />")}</p>`
    )
    .join("");
}

function getSignatureAssetCandidates(signature) {
  if (!signature || typeof signature !== "object") return [];

  const candidates = [];
  const visited = new WeakSet();
  const assetKeys = new Set([
    "url",
    "src",
    "path",
    "ruta",
    "storage_path",
    "archivo_path",
    "object_path",
    "public_url",
    "signed_url",
    "download_url",
    "preview_url",
  ]);

  function looksLikeAsset(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return false;
    }

    return Array.from(assetKeys).some((key) => value[key]) ||
      Boolean(
        value.nombre ||
        value.name ||
        value.filename ||
        value.archivo_nombre ||
        value.mime ||
        value.mime_type ||
        value.content_type
      );
  }

  function walk(value, depth = 0) {
    if (value == null || depth > 7) return;

    if (typeof value === "string") {
      // Solo las direcciones realmente utilizables por el navegador se
      // consideran imágenes independientes. Una ruta interna de Storage
      // (por ejemplo `empresa/logo.png`) debe resolverse desde el objeto que
      // también contiene su bucket; insertarla directamente crea un <img>
      // roto y muestra el texto alternativo "Imagen de firma".
      if (
        /^https?:\/\//i.test(value) ||
        /^data:image\//i.test(value) ||
        /^blob:/i.test(value)
      ) {
        candidates.push({ url: value, nombre: "Imagen de firma" });
      }
      return;
    }

    if (typeof value !== "object") return;
    if (visited.has(value)) return;
    visited.add(value);

    const currentValueIsAsset = looksLikeAsset(value);
    if (currentValueIsAsset) candidates.push(value);

    if (Array.isArray(value)) {
      value.forEach((item) => walk(item, depth + 1));
      return;
    }

    Object.entries(value).forEach(([key, nested]) => {
      // Evita recorrer el propio HTML, porque puede contener URLs que ya
      // están renderizadas dentro de la firma.
      if (["contenido_html", "firma_html", "html"].includes(key)) return;

      // Si el objeto actual ya representa un archivo, no volvemos a tratar
      // sus propiedades URL/path/nombre como archivos separados. Sí se
      // recorren otros objetos o arreglos anidados por compatibilidad.
      if (
        currentValueIsAsset &&
        (assetKeys.has(key) ||
          [
            "nombre",
            "name",
            "filename",
            "archivo_nombre",
            "mime",
            "mime_type",
            "content_type",
            "tipo_mime",
            "type",
            "storage_bucket",
            "bucket",
            "bucket_name",
            "contenedor",
          ].includes(key))
      ) {
        return;
      }

      walk(nested, depth + 1);
    });
  }

  walk(signature);
  return candidates;
}

function getAssetName(asset = {}, index = 0) {
  return (
    asset.nombre ||
    asset.name ||
    asset.filename ||
    asset.archivo_nombre ||
    asset.titulo ||
    `Imagen de firma ${index + 1}`
  );
}

function getAssetMime(asset = {}) {
  return String(
    asset.mime_type ||
      asset.mime ||
      asset.content_type ||
      asset.tipo_mime ||
      asset.type ||
      ""
  ).toLowerCase();
}

function isImageAsset(asset = {}) {
  if (typeof asset === "string") {
    return /^data:image\//i.test(asset) ||
      /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(asset);
  }

  const mime = getAssetMime(asset);
  const name = String(getAssetName(asset)).toLowerCase();
  const reference = String(
    asset.url ||
      asset.src ||
      asset.public_url ||
      asset.signed_url ||
      asset.download_url ||
      asset.preview_url ||
      asset.storage_path ||
      asset.path ||
      asset.archivo_path ||
      asset.ruta ||
      ""
  ).toLowerCase();

  return (
    mime.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(name) ||
    /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(reference)
  );
}

async function resolveSignatureAssetUrl(asset, signature) {
  if (!asset) return null;
  if (typeof asset === "string") return asset;

  const directUrl =
    asset.url ||
    asset.public_url ||
    asset.signed_url ||
    asset.download_url ||
    asset.preview_url ||
    asset.src ||
    asset.archivo_url ||
    asset.url_archivo;

  if (directUrl) return directUrl;

  const path =
    asset.storage_path ||
    asset.path ||
    asset.archivo_path ||
    asset.ruta ||
    asset.object_path ||
    asset.storage_key ||
    asset.clave;

  const bucket =
    asset.storage_bucket ||
    asset.bucket ||
    asset.bucket_name ||
    asset.contenedor ||
    signature?.storage_bucket ||
    signature?.bucket ||
    signature?.bucket_name ||
    signature?.metadata?.storage_bucket ||
    signature?.metadata?.bucket ||
    signature?.metadata?.bucket_name;

  if (!path) return null;

  const bucketCandidates = [
    bucket,
    "firmas-correo",
    "firmas_ correo",
    "firmas-usuarios",
    "documentos-correo",
    "adjuntos-correo",
  ].filter(Boolean);

  for (const bucketName of [...new Set(bucketCandidates)]) {
    const { data, error } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(path, 60 * 60 * 24 * 7);

    if (!error && data?.signedUrl) return data.signedUrl;
  }

  console.warn(
    "No se pudo resolver la imagen configurada en la firma de correo:",
    { asset, path, bucket }
  );
  return null;
}

function escapeHtmlAttribute(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function buildEmailSignatureHtml(signature) {
  if (!signature || signature.activo === false) return "";

  const baseHtml = String(
    signature.contenido_html || signature.firma_html || signature.html || ""
  ).trim();

  const imageAssets = getSignatureAssetCandidates(signature).filter(isImageAsset);

  const resolvedImages = await Promise.all(
    imageAssets.map(async (asset, index) => ({
      url: await resolveSignatureAssetUrl(asset, signature),
      alt: getAssetName(asset, index),
    }))
  );

  const uniqueImages = resolvedImages.filter(
    (item, index, array) =>
      item.url &&
      array.findIndex((candidate) => candidate.url === item.url) === index &&
      !baseHtml.includes(item.url)
  );

  if (!uniqueImages.length) return baseHtml;

  const imagesHtml = uniqueImages
    .map(
      ({ url, alt }) => `
        <div data-email-signature-image="true" style="margin-top:10px;line-height:0">
          <img
            src="${escapeHtmlAttribute(url)}"
            alt="${escapeHtmlAttribute(alt)}"
            width="240"
            style="display:block;max-width:240px;max-height:110px;width:auto;height:auto;object-fit:contain;border:0;outline:none;text-decoration:none"
          />
        </div>`
    )
    .join("");

  return `${baseHtml}${imagesHtml}`;
}

function SignatureRequestModal({
  open,
  saving,
  empresaId,
  documentTitle,
  initialName,
  initialEmail,
  onClose,
  onSubmit,
}) {
  const [initialValue, setInitialValue] = useState({
    para: [],
    asunto: "",
    html: "",
  });
  const [loadingTemplate, setLoadingTemplate] = useState(false);

  useEffect(() => {
    if (!open) return;

    let mounted = true;

    async function prepareComposer() {
      setLoadingTemplate(true);

      try {
        const [template, emailSignature] = await Promise.all([
          getEmailTemplate(empresaId, "solicitud_firma_documento"),
          getEmailSignature(empresaId),
        ]);

        if (!mounted) return;

        const rendered = renderEmailTemplate(
          template || {
            asunto: "Solicitud de firma: {{documento_titulo}}",
            cuerpo_texto:
              "Hola {{destinatario_nombre}},\n\nTenés un documento pendiente de firma: {{documento_titulo}}.\n\nAbrí el enlace para revisarlo y firmarlo:\n{{enlace_firma}}\n\nGracias.",
          },
          {
            destinatario_nombre:
              initialName || "{{destinatario_nombre}}",
            documento_titulo: documentTitle || "Documento",
            enlace_firma: "{{enlace_firma}}",
          }
        );

        const bodyHtml =
          rendered?.html || textToHtml(rendered?.text || "");
        const signatureHtml = await buildEmailSignatureHtml(emailSignature);

        setInitialValue({
          para:
            initialEmail
              ? [
                  {
                    nombre: initialName || initialEmail,
                    email: initialEmail,
                  },
                ]
              : [],
          asunto:
            rendered?.subject ||
            `Solicitud de firma: ${documentTitle || "Documento"}`,
          html: `${bodyHtml}${signatureHtml ? `<br />${signatureHtml}` : ""}`,
          cc: [],
          cco: [],
          adjuntos: [],
        });
      } catch {
        if (!mounted) return;

        const fallbackText =
          `Hola ${initialName || "{{destinatario_nombre}}"},\n\n` +
          `Tenés un documento pendiente de firma: ${
            documentTitle || "Documento"
          }.\n\n` +
          "Abrí el enlace para revisarlo y firmarlo:\n" +
          "{{enlace_firma}}\n\nGracias.";

        setInitialValue({
          para:
            initialEmail
              ? [
                  {
                    nombre: initialName || initialEmail,
                    email: initialEmail,
                  },
                ]
              : [],
          asunto: `Solicitud de firma: ${documentTitle || "Documento"}`,
          html: textToHtml(fallbackText),
          cc: [],
          cco: [],
          adjuntos: [],
        });
      } finally {
        if (mounted) setLoadingTemplate(false);
      }
    }

    prepareComposer();

    return () => {
      mounted = false;
    };
  }, [open, empresaId, documentTitle, initialName, initialEmail]);

  const handlePrepared = async (result) => {
    const payload = result?.payload;
    const recipient = payload?.para?.[0];

    if (!recipient?.email) {
      throw new Error("Seleccioná al menos un destinatario.");
    }

    await onSubmit({
      id: null,
      nombre: recipient.nombre || recipient.email,
      correo: recipient.email,
      emailConfig: {
        templateCode: "solicitud_firma_documento",
        subject: payload.asunto,
        text: payload.texto,
        html: payload.html,
        signatureHtml: "",
      },
    });
  };

  if (!open || loadingTemplate) return null;

  return (
    <CorreoComposerModal
      open={open}
      onClose={onClose}
      empresaId={empresaId}
      supabase={supabase}
      contexto={{
        tipo: "solicitud_firma_documento",
        documento_titulo: documentTitle || "Documento",
      }}
      initialValue={initialValue}
      onPrepared={handlePrepared}
      submitLabel="Enviar solicitud"
      busy={saving}
    />
  );
}

function FieldPropertiesPopover({
  field,
  signer,
  style,
  onPatch,
  onDelete,
  onClose,
}) {
  const [fontModalOpen, setFontModalOpen] = useState(false);

  if (!field || !style) return null;

  const showDefaultValue =
    !AUTO_SIGNER_FIELDS.has(field.tipo_campo) &&
    !EDITABLE_BY_SIGNER_FIELDS.has(field.tipo_campo) &&
    !OPTIONS_FIELDS.has(field.tipo_campo) &&
    field.tipo_campo !== "sello";

  const optionsText = (field.configuracion?.opciones || []).join("\n");

  return (
    <div
      style={style}
      className="absolute z-40 w-[340px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="flex items-center gap-3 bg-slate-100 px-4 py-3">
        <strong className="truncate text-sm text-slate-900">
          {field.etiqueta || "Campo"}
        </strong>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto text-lg leading-none text-slate-500 hover:text-slate-900"
          aria-label="Cerrar propiedades"
        >
          ×
        </button>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-4">
        <label className="col-span-2 block">
          <span className="text-[10px] font-black uppercase text-slate-500">
            Etiqueta
          </span>
          <input
            value={field.etiqueta || ""}
            onChange={(event) => onPatch({ etiqueta: event.target.value })}
            className="mt-1 w-full border-0 border-b border-slate-200 bg-transparent px-0 py-1.5 text-sm font-semibold outline-none focus:border-violet-500"
          />
        </label>

        {showDefaultValue && (
          <label className="col-span-2 block">
            <span className="text-[10px] font-black uppercase text-slate-500">
              Valor predeterminado
            </span>
            <input
              value={field.valor_predeterminado || ""}
              onChange={(event) =>
                onPatch({ valor_predeterminado: event.target.value })
              }
              className="mt-1 w-full border-0 border-b border-slate-200 bg-transparent px-0 py-1.5 text-sm font-semibold outline-none focus:border-violet-500"
            />
          </label>
        )}

        {OPTIONS_FIELDS.has(field.tipo_campo) && (
          <label className="col-span-2 block">
            <span className="text-[10px] font-black uppercase text-slate-500">
              {field.tipo_campo === "casilla"
                ? "Casillas"
                : field.tipo_campo === "opcion"
                  ? "Opciones"
                  : "Elementos de la lista"}
            </span>
            <textarea
              value={optionsText}
              onChange={(event) =>
                onPatch({
                  configuracion: {
                    ...(field.configuracion || {}),
                    opciones: event.target.value
                      .split("\n")
                      .map((item) => item.trim())
                      .filter(Boolean),
                  },
                })
              }
              placeholder={
                field.tipo_campo === "casilla"
                  ? "Una casilla por línea\nEjemplo:\nSí\nNo\nTal vez"
                  : field.tipo_campo === "opcion"
                    ? "Una opción por línea\nEjemplo:\nSí\nNo\nTal vez"
                    : "Un elemento por línea\nEjemplo:\nAdministrador\nGerente\nContador"
              }
              className="mt-1 min-h-24 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-violet-500"
            />
            <span className="mt-1 block text-[11px] leading-4 text-slate-500">
              {field.tipo_campo === "casilla"
                ? "El firmante podrá marcar una o varias casillas."
                : field.tipo_campo === "opcion"
                  ? "El firmante podrá elegir una sola opción."
                  : "El firmante elegirá un elemento del desplegable."}
            </span>
          </label>
        )}

        {EDITABLE_BY_SIGNER_FIELDS.has(field.tipo_campo) && (
          <div className="col-span-2 rounded-lg bg-cyan-50 px-3 py-2 text-xs font-semibold leading-5 text-cyan-800">
            Este campo será completado por la persona que reciba la solicitud.
          </div>
        )}

        {(field.tipo_campo === "firma" ||
          field.tipo_campo === "iniciales") && (
          <div className="col-span-2">
            <span className="text-[10px] font-black uppercase text-slate-500">
              Fuente estilo script
            </span>

            <button
              type="button"
              onClick={() => setFontModalOpen(true)}
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-violet-300 hover:bg-violet-50"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">
                    {
                      SCRIPT_FONT_OPTIONS.find(
                        (font) =>
                          font.value ===
                          (field.configuracion?.fuente_script ||
                            "monotype")
                      )?.label
                    }
                  </p>

                  <div
                    className="mt-0.5 truncate text-[19px] leading-tight text-violet-900"
                    style={{
                      fontFamily: getScriptFontFamily(
                        field.configuracion?.fuente_script ||
                          "monotype"
                      ),
                    }}
                  >
                    {signer?.nombre?.trim() ||
                      "Nombre del firmante"}
                  </div>
                </div>

                <span className="shrink-0 rounded-md bg-violet-100 px-2.5 py-1 text-[11px] font-black text-violet-700">
                  Elegir fuente
                </span>
              </div>
            </button>
          </div>
        )}

        {field.tipo_campo !== "sello" && (
          <div className="col-span-2">
            <span className="text-[10px] font-black uppercase text-slate-500">
              Tamaño máximo de fuente
            </span>

            <div className="mt-1 flex items-center gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <input
                  type="number"
                  min="6"
                  max="200"
                  step="1"
                  value={Number(
                    field.configuracion?.tamano_fuente ||
                      (field.tipo_campo === "firma"
                        ? 18
                        : field.tipo_campo === "iniciales"
                          ? 16
                          : 12)
                  )}
                  onChange={(event) =>
                    onPatch({
                      configuracion: {
                        ...(field.configuracion || {}),
                        tamano_fuente: Math.max(
                          6,
                          Math.min(
                            200,
                            Number(event.target.value) || 6
                          )
                        ),
                      },
                    })
                  }
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-violet-500"
                />
                <span className="text-sm font-semibold text-slate-500">
                  px
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onPatch({
                    obligatorio:
                      field.obligatorio === false,
                  })
                }
                className={`shrink-0 rounded-full border px-3 py-2 text-xs font-black transition ${
                  field.obligatorio !== false
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                }`}
                title="Alternar campo obligatorio"
              >
                {field.obligatorio !== false
                  ? "Obligatorio"
                  : "Opcional"}
              </button>

              <button
                type="button"
                onClick={onDelete}
                className="shrink-0 rounded-lg p-2 text-rose-500 transition hover:bg-rose-50 hover:text-rose-700"
                title="Eliminar campo"
                aria-label="Eliminar campo"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18" />
                  <path d="M8 6V4h8v2" />
                  <path d="M19 6l-1 14H6L5 6" />
                  <path d="M10 11v5" />
                  <path d="M14 11v5" />
                </svg>
              </button>
            </div>

            <p className="mt-1 text-[10px] font-semibold text-slate-400">
              Permitido: 6 a 200 px.
            </p>
          </div>
        )}

        {field.tipo_campo === "sello" && (
          <div className="col-span-2 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() =>
                onPatch({
                  obligatorio: field.obligatorio === false,
                })
              }
              className={`shrink-0 rounded-full border px-3 py-2 text-xs font-black transition ${
                field.obligatorio !== false
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              }`}
              title="Alternar campo obligatorio"
            >
              {field.obligatorio !== false ? "Obligatorio" : "Opcional"}
            </button>

            <button
              type="button"
              onClick={onDelete}
              className="shrink-0 rounded-lg p-2 text-rose-500 transition hover:bg-rose-50 hover:text-rose-700"
              title="Eliminar campo"
              aria-label="Eliminar campo"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 6h18" />
                <path d="M8 6V4h8v2" />
                <path d="M19 6l-1 14H6L5 6" />
                <path d="M10 11v5" />
                <path d="M14 11v5" />
              </svg>
            </button>
          </div>
        )}

        <label>
          <span className="text-[10px] font-black uppercase text-slate-500">
            Ancho %
          </span>
          <input
            type="number"
            min="3"
            max="100"
            value={field.ancho}
            onChange={(event) =>
              onPatch({ ancho: Number(event.target.value) })
            }
            className="mt-1 w-full border-0 border-b border-slate-200 bg-transparent py-1.5 text-sm outline-none focus:border-violet-500"
          />
        </label>

        <label>
          <span className="text-[10px] font-black uppercase text-slate-500">
            Alto %
          </span>
          <input
            type="number"
            min="2"
            max="100"
            value={field.alto}
            onChange={(event) =>
              onPatch({ alto: Number(event.target.value) })
            }
            className="mt-1 w-full border-0 border-b border-slate-200 bg-transparent py-1.5 text-sm outline-none focus:border-violet-500"
          />
        </label>


      </div>

      {fontModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => setFontModalOpen(false)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Elegir fuente de firma
                </h3>
                <p className="text-xs font-semibold text-slate-500">
                  Seleccioná el estilo que mejor represente al firmante.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setFontModalOpen(false)}
                className="ml-auto rounded-lg px-3 py-2 text-xl leading-none text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Cerrar selector de fuentes"
              >
                ×
              </button>
            </div>

            <div className="overflow-y-auto p-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {SCRIPT_FONT_OPTIONS.map((font) => {
                  const selectedFont =
                    (field.configuracion?.fuente_script || "monotype") ===
                    font.value;

                  return (
                    <button
                      key={font.value}
                      type="button"
                      onClick={() => {
                        onPatch({
                          configuracion: {
                            ...(field.configuracion || {}),
                            fuente_script: font.value,
                          },
                        });
                        setFontModalOpen(false);
                      }}
                      className={`rounded-xl border p-4 text-left transition ${
                        selectedFont
                          ? "border-violet-500 bg-violet-50 ring-2 ring-violet-200"
                          : "border-slate-200 bg-white hover:border-violet-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[10px] font-black uppercase tracking-wide text-slate-500">
                          {font.label}
                        </span>
                        {selectedFont && (
                          <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[9px] font-black uppercase text-white">
                            Seleccionada
                          </span>
                        )}
                      </div>

                      <div
                        className="mt-4 min-h-16 overflow-hidden text-[28px] leading-tight text-violet-900"
                        style={{ fontFamily: font.family }}
                      >
                        {signer?.nombre?.trim() || "Nombre del firmante"}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


function getSignedPdfReference(document) {
  return (
    document?.archivo_firmado_path ||
    document?.pdf_firmado_path ||
    document?.documento_firmado_path ||
    document?.archivo_firmado_url ||
    document?.pdf_firmado_url ||
    document?.metadata?.archivo_firmado_path ||
    document?.metadata?.pdf_firmado_path ||
    document?.metadata?.archivo_firmado_url ||
    ""
  );
}

function safePdfFilename(value) {
  const base = String(value || "documento")
    .replace(/\.pdf$/i, "")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .trim();

  return `${base || "documento"}-firmado.pdf`;
}

async function resolvePdfUrl(reference) {
  if (!reference) return "";

  if (
    /^https?:\/\//i.test(reference) ||
    /^blob:/i.test(reference) ||
    /^data:application\/pdf/i.test(reference)
  ) {
    return reference;
  }

  return getDocumentPdfUrl(reference);
}


function responsesToValues(rows = []) {
  return Object.fromEntries(
    (rows || []).map((row) => [row.campo_id, row.valor])
  );
}

async function createMissingSignedPdf({
  empresaId,
  document,
}) {
  const originalUrl = await getDocumentPdfUrl(
    document.archivo_original_path
  );
  const fields = document.documentos_firma_campos || [];
  const values = responsesToValues(
    document.documentos_firma_respuestas || []
  );

  if (!fields.length || !Object.keys(values).length) {
    throw new Error(
      "El documento está marcado como firmado, pero no tiene suficientes respuestas guardadas para reconstruir el PDF final."
    );
  }

  const bytes = await generateSignedPdf({
    pdfUrl: originalUrl,
    fields,
    values,
  });

  return saveSignedDocumentPdf(
    empresaId,
    document.id,
    bytes,
    safePdfFilename(
      document.archivo_nombre ||
        document.titulo ||
        "documento"
    )
  );
}

export default function FirmaDocumentoEditorPage({
  empresaActiva,
  documentId,
  initialFile,
  source,
  onBack,
  onSaved,
}) {
  const empresaId = getEmpresaId(empresaActiva);
  const canvasRef = useRef(null);
  const [document, setDocument] = useState(null);
  const [file, setFile] = useState(initialFile || null);
  const [title, setTitle] = useState(source?.titulo || "");
  const [pdfUrl, setPdfUrl] = useState(null);
  const [config, setConfig] = useState(null);
  const [signatureUrls, setSignatureUrls] = useState({
    firma: null,
    iniciales: null,
    sello: null,
  });
  const [fields, setFields] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [drag, setDrag] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [downloadingSignedPdf, setDownloadingSignedPdf] = useState(false);

  useEffect(() => {
    if (
      sessionStorage.getItem("firmaElectronica:returnToDocuments") !== "1"
    ) {
      return;
    }

    sessionStorage.removeItem("firmaElectronica:returnToDocuments");
    onBack?.();
  }, [onBack]);

  const [signer, setSigner] = useState({
    nombre: "",
    correo: "",
    telefono: "",
    empresa: "",
    rol: "",
  });

  useEffect(() => {
    let mounted = true;

    async function load() {
      if (!empresaId) return;

      try {
        const signatureConfig = await getMySignatureConfig(empresaId);
        if (!mounted) return;
        setConfig(signatureConfig);

        const [firma, iniciales, sello] = await Promise.all([
          getSignatureAssetUrl(signatureConfig?.firma_imagen_path),
          getSignatureAssetUrl(signatureConfig?.iniciales_imagen_path),
          getSignatureAssetUrl(signatureConfig?.sello_imagen_path),
        ]);

        if (mounted) setSignatureUrls({ firma, iniciales, sello });

        if (documentId) {
          const data = await getSignatureDocument(empresaId, documentId);
          if (!mounted) return;

          setDocument(data);
          setTitle(data.titulo || "");

          const firstSigner = data.documentos_firma_participantes?.[0];
          if (firstSigner) {
            setSigner((current) => ({
              ...current,
              nombre: firstSigner.nombre || current.nombre,
              correo: firstSigner.correo || current.correo,
              telefono: firstSigner.telefono || current.telefono,
              empresa: firstSigner.empresa || current.empresa,
              rol: firstSigner.rol_nombre || current.rol,
            }));
          }
          const signed =
            data.estado === "firmado" ||
            data.documentos_firma_participantes?.some(
              (participant) => participant.estado === "firmado"
            );

          let resolvedDocument = data;
          let signedPdfReference = getSignedPdfReference(resolvedDocument);

          if (signed && !signedPdfReference) {
            // Repara automáticamente documentos antiguos que fueron
            // marcados como firmados antes de que se persistiera el PDF final.
            resolvedDocument = await createMissingSignedPdf({
              empresaId,
              document: data,
            });
            setDocument((current) => ({
              ...current,
              ...resolvedDocument,
            }));
            signedPdfReference = getSignedPdfReference(resolvedDocument);
          }

          if (signed && signedPdfReference) {
            // El PDF firmado ya contiene las respuestas definitivas.
            // No volvemos a dibujar campos encima.
            setFields([]);
            setSelectedId(null);
            setPdfUrl(await resolvePdfUrl(signedPdfReference));
          } else {
            setFields(
              (data.documentos_firma_campos || []).map((field) => ({
                ...field,
                localId: field.id || crypto.randomUUID(),
              }))
            );
            setPdfUrl(await getDocumentPdfUrl(data.archivo_original_path));
          }
        } else if (initialFile) {
          setPdfUrl(URL.createObjectURL(initialFile));
          setTitle((current) => current || initialFile.name.replace(/\.pdf$/i, ""));
        }
      } catch (error) {
        console.error(error);
        if (mounted) setMessage(error.message || "No se pudo preparar el editor.");
      }
    }

    load();
    return () => {
      mounted = false;
    };
  }, [empresaId, documentId, initialFile]);

  const selected = useMemo(
    () => fields.find((field) => field.localId === selectedId),
    [fields, selectedId]
  );

  const isSigned =
    document?.estado === "firmado" ||
    document?.documentos_firma_participantes?.some(
      (participant) => participant.estado === "firmado"
    );

  const normalizedDocumentStatus = String(
    document?.estado || document?.status || ""
  )
    .trim()
    .toLowerCase();

  const isCancelled =
    normalizedDocumentStatus.startsWith("cancel") ||
    normalizedDocumentStatus.startsWith("anul") ||
    Boolean(document?.cancelado_at || document?.cancelled_at);

  const isReadOnly = isSigned || isCancelled;


  useEffect(() => {
    if (isReadOnly) {
      setSelectedId(null);
      setDrag(null);
    }
  }, [isReadOnly]);

  const selectedPopoverStyle = useMemo(() => {
    if (!selected) return null;

    const fieldRight = Number(selected.posicion_x) + Number(selected.ancho);
    const fieldBottom = Number(selected.posicion_y) + Number(selected.alto);

    if (fieldRight < 67) {
      return {
        left: `calc(${fieldRight}% + 12px)`,
        top: `${Math.max(1, Math.min(Number(selected.posicion_y), 74))}%`,
      };
    }

    if (Number(selected.posicion_x) > 33) {
      return {
        right: `calc(${100 - Number(selected.posicion_x)}% + 12px)`,
        top: `${Math.max(1, Math.min(Number(selected.posicion_y), 74))}%`,
      };
    }

    return {
      left: `${Math.max(1, Math.min(Number(selected.posicion_x), 64))}%`,
      top: `calc(${Math.min(fieldBottom, 76)}% + 12px)`,
    };
  }, [selected]);

  const patchField = (id, patch) => {
    if (isReadOnly) return;
    setFields((current) =>
      current.map((field) =>
        field.localId === id ? { ...field, ...patch } : field
      )
    );
  };

  const buildField = (type, index, signerValues = signer, valueOverride) => {
    const sizes = {
      firma: [24, 7],
      iniciales: [10, 5],
      multilinea: [28, 10],
      sello: [18, 10],
      casilla: [6, 5],
      opcion: [6, 5],
    };

    const [width, height] = sizes[type] || [22, 5];
    const offset = index % 5;

    return {
      localId: crypto.randomUUID(),
      tipo_campo: type,
      pagina: 1,
      posicion_x: 36 + offset * 2,
      posicion_y: 22 + offset * 6,
      ancho: width,
      alto: height,
      etiqueta: FIELD_TYPES.find(([key]) => key === type)?.[1] || type,
      valor_predeterminado:
        valueOverride !== undefined
          ? valueOverride
          : defaultFieldValue(type, signerValues),
      obligatorio: true,
      configuracion:
        type === "casilla" || type === "opcion"
          ? { opciones: ["Sí", "No", "Tal vez"] }
          : type === "seleccion"
            ? { opciones: ["Opción 1", "Opción 2"] }
            : type === "firma"
              ? {
                  fuente_script: "monotype",
                  tamano_fuente: 18,
                }
              : type === "iniciales"
                ? {
                    fuente_script: "monotype",
                    tamano_fuente: 16,
                  }
                : { tamano_fuente: 12 },
    };
  };

  const addField = (type) => {
    if (isReadOnly) return;
    const field = buildField(type, fields.length);
    setFields((current) => [...current, field]);
    setSelectedId(field.localId);
  };

  const useMySignature = () => {
    if (isReadOnly) return;

    if (!config) {
      setMessage("Primero configurá tu firma de documento en Configuración.");
      return;
    }

    const mySigner = {
      nombre: config.nombre_completo || signer.nombre || "",
      correo: config.correo || signer.correo || "",
      telefono: config.telefono || signer.telefono || "",
      empresa: config.empresa_nombre || signer.empresa || "",
      rol: config.cargo || signer.rol || "",
    };

    setSigner(mySigner);

    const multilineValue = [
      mySigner.nombre,
      mySigner.rol,
      mySigner.empresa,
      mySigner.correo,
      mySigner.telefono,
    ]
      .map((value) => String(value || "").trim())
      .filter(Boolean)
      .join("\n");

    // Firma e Iniciales siempre se crean como campos independientes.
    // Los datos personales se agrupan en un único campo Multilínea.
    const configuredTypes = [
      "firma",
      "iniciales",
      multilineValue && "multilinea",
      config.sello_imagen_path && "sello",
    ].filter(Boolean);

    const existingTypes = new Set(fields.map((field) => field.tipo_campo));
    const typesToAdd = configuredTypes.filter((type) => !existingTypes.has(type));

    if (!typesToAdd.length) {
      setMessage("Los campos de tu firma ya están colocados en el documento.");
      return;
    }

    const newFields = typesToAdd.map((type, index) =>
      buildField(
        type,
        fields.length + index,
        mySigner,
        type === "multilinea" ? multilineValue : undefined
      )
    );

    setFields((current) => [...current, ...newFields]);
    setSelectedId(newFields[0]?.localId || null);
    setMessage(`Se agregaron ${newFields.length} campo(s) de tu firma.`);
  };

  const startDrag = (event, field) => {
    if (isReadOnly) return;
    event.preventDefault();
    event.stopPropagation();

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    event.currentTarget.setPointerCapture?.(event.pointerId);
    setSelectedId(field.localId);
    setDrag({
      id: field.localId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originalX: Number(field.posicion_x),
      originalY: Number(field.posicion_y),
      width: Number(field.ancho),
      height: Number(field.alto),
      rect,
    });
  };

  useEffect(() => {
    if (!drag) return undefined;

    const move = (event) => {
      if (event.pointerId !== drag.pointerId) return;

      const dx = ((event.clientX - drag.startX) / drag.rect.width) * 100;
      const dy = ((event.clientY - drag.startY) / drag.rect.height) * 100;

      patchField(drag.id, {
        posicion_x: Math.max(
          0,
          Math.min(100 - drag.width, drag.originalX + dx)
        ),
        posicion_y: Math.max(
          0,
          Math.min(100 - drag.height, drag.originalY + dy)
        ),
      });
    };

    const stop = (event) => {
      if (event.pointerId === drag.pointerId) setDrag(null);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);

    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [drag]);

  const moveSelectedToCanvasPoint = (event) => {
    if (isReadOnly) return;
    if (!selected || event.target !== event.currentTarget) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

    patchField(selected.localId, {
      posicion_x: Math.max(
        0,
        Math.min(100 - Number(selected.ancho), x - Number(selected.ancho) / 2)
      ),
      posicion_y: Math.max(
        0,
        Math.min(100 - Number(selected.alto), y - Number(selected.alto) / 2)
      ),
    });
  };

  const ensureDocument = async () => {
    if (document) return document;
    if (!file) throw new Error("Seleccioná un archivo PDF.");

    const created = await createSignatureDocument(empresaId, file, {
      titulo: title,
      modulo_origen: source?.modulo_origen,
      documento_origen_id: source?.documento_origen_id,
      documento_origen_numero: source?.documento_origen_numero,
    });

    setDocument(created);
    return created;
  };

  const save = async () => {
    if (isReadOnly) {
      setMessage(
        isCancelled
          ? "Este documento está cancelado y no admite modificaciones."
          : "Este documento ya fue firmado y solo puede consultarse."
      );
      return document;
    }

    setSaving(true);
    setMessage("");

    try {
      const doc = await ensureDocument();
      await saveSignatureDocumentLayout(empresaId, doc.id, fields);
      setMessage("Diseño del documento guardado.");
      onSaved?.(doc);
      return doc;
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo guardar el documento.");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const requestSignature = async ({
    id,
    nombre,
    correo,
    emailConfig,
  }) => {
    if (isCancelled) {
      setMessage("Este documento fue cancelado y no puede enviarse.");
      setRequestModalOpen(false);
      return;
    }

    if (isSigned) {
      setMessage(
        "Este documento ya fue firmado y no puede solicitarse nuevamente."
      );
      return;
    }

    setSigner((current) => ({ ...current, nombre, correo }));
    setSaving(true);
    setMessage("");

    try {
      const doc = await ensureDocument();
      await saveSignatureDocumentLayout(empresaId, doc.id, fields);

      const result = await sendExternalSignatureRequest(
        empresaId,
        doc.id,
        { id, nombre, correo },
        fields,
        emailConfig
      );

      setDocument((current) => ({
        ...current,
        estado: "pendiente_firma",
        enviado_at: new Date().toISOString(),
      }));
      setRequestModalOpen(false);
      setMessage(
        result?.message ||
          `Solicitud enviada a ${correo}. El documento quedó pendiente de firma.`
      );
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo enviar la solicitud de firma.");
    } finally {
      setSaving(false);
    }
  };

  const downloadSignedDocument = async () => {
    let resolvedDocument = document;
    let signedPdfReference = getSignedPdfReference(resolvedDocument);

    setDownloadingSignedPdf(true);
    setMessage("");

    if (!signedPdfReference) {
      try {
        resolvedDocument = await createMissingSignedPdf({
          empresaId,
          document,
        });
        setDocument((current) => ({
          ...current,
          ...resolvedDocument,
        }));
        signedPdfReference =
          getSignedPdfReference(resolvedDocument);
      } catch (repairError) {
        setDownloadingSignedPdf(false);
        setMessage(
          repairError?.message ||
            "No se pudo reconstruir el PDF firmado."
        );
        return;
      }
    }

    try {
      const signedUrl = await resolvePdfUrl(signedPdfReference);
      if (!signedUrl) {
        throw new Error("No se pudo obtener la dirección del PDF firmado.");
      }

      const response = await fetch(signedUrl);
      if (!response.ok) {
        throw new Error("No se pudo descargar el PDF firmado.");
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(
        blob.type === "application/pdf"
          ? blob
          : new Blob([blob], { type: "application/pdf" })
      );

      const link = window.document.createElement("a");
      link.href = objectUrl;
      link.download = safePdfFilename(
        document?.archivo_nombre ||
          document?.titulo ||
          title
      );
      window.document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 1500);
    } catch (error) {
      console.error("Error descargando PDF firmado:", error);
      setMessage(
        error?.message ||
          "No se pudo descargar el PDF firmado."
      );
    } finally {
      setDownloadingSignedPdf(false);
    }
  };

  const signNow = async () => {
    if (isCancelled) {
      setMessage("Este documento está cancelado y no puede firmarse.");
      return;
    }

    if (isSigned) {
      await downloadSignedDocument();
      return;
    }

    sessionStorage.setItem(
      "firmaElectronica:returnToDocuments",
      "1"
    );

    const doc = await save();
    if (!doc) return;

    const params = new URLSearchParams({
      id: doc.id,
      empresaId,
    });

    window.location.assign(`/firmar-documento?${params.toString()}`);
  };

  return (
    <div className="space-y-3">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Alex+Brush&family=Allura&family=Caveat:wght@400;500&family=Dancing+Script:wght@400;500&family=Great+Vibes&family=Kaushan+Script&family=Marck+Script&family=Pacifico&family=Parisienne&family=Pinyon+Script&family=Sacramento&family=Satisfy&family=Tangerine:wght@400;700&family=Yellowtail&display=swap');
      `}</style>
      <section className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Firma electrónica / Editor
            </p>
            <input
              value={title}
              readOnly={isReadOnly}
              onChange={(event) => {
                if (!isReadOnly) setTitle(event.target.value);
              }}
              placeholder="Nombre del documento"
              className="mt-1 w-full border-0 bg-transparent p-0 text-2xl font-black text-slate-950 outline-none"
            />
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-4 text-sm font-semibold text-slate-600"
            >
              Volver
            </button>
            {isCancelled ? null : isSigned ? (
              <>
                <span className="rounded-full bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">
                  Documento firmado
                </span>
                <button
                  type="button"
                  onClick={downloadSignedDocument}
                  disabled={downloadingSignedPdf}
                  className="h-10 rounded-lg bg-emerald-600 px-5 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {downloadingSignedPdf
                    ? "Descargando..."
                    : "Descargar PDF firmado"}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="h-10 rounded-lg bg-slate-100 px-4 text-sm font-bold text-slate-700 disabled:opacity-50"
                >
                  Guardar
                </button>
                <button
                  type="button"
                  onClick={() => setRequestModalOpen(true)}
                  disabled={saving}
                  className="h-10 rounded-lg bg-cyan-50 px-4 text-sm font-black text-cyan-700 disabled:opacity-50"
                >
                  Solicitar firma
                </button>
                <button
                  type="button"
                  onClick={signNow}
                  disabled={saving}
                  className="h-10 rounded-lg bg-violet-600 px-5 text-sm font-black text-white disabled:opacity-50"
                >
                  Firmar ahora
                </button>
              </>
            )}
          </div>
        </div>


        {message && (
          <div className="mt-3 rounded-xl bg-violet-50 px-4 py-2 text-sm font-bold text-violet-700">
            {message}
          </div>
        )}
      </section>

      {!pdfUrl && (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <label className="mx-auto flex max-w-xl cursor-pointer flex-col items-center rounded-2xl border border-dashed border-slate-300 px-8 py-12 hover:bg-slate-50">
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(event) => {
                const selectedFile = event.target.files?.[0];
                if (!selectedFile) return;

                setFile(selectedFile);
                setTitle(selectedFile.name.replace(/\.pdf$/i, ""));
                setPdfUrl(URL.createObjectURL(selectedFile));
              }}
            />
            <span className="text-lg font-black text-slate-900">
              Subir documento PDF
            </span>
            <span className="mt-2 text-sm text-slate-500">
              El documento se guardará en un bucket privado.
            </span>
          </label>
        </section>
      )}

      {isSigned && pdfUrl && (
        <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">
          Se está mostrando el PDF final firmado. Los campos ya están incorporados
          dentro del archivo y no se reconstruyen sobre el documento.
        </div>
      )}

      {isCancelled && pdfUrl && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">
          Este documento fue cancelado. No se puede editar, agregar campos, enviar ni firmar.
        </div>
      )}

      {pdfUrl && (
        <div
          className={`grid min-h-[720px] gap-3 ${
            isReadOnly
              ? "grid-cols-1"
              : "xl:grid-cols-[285px_minmax(0,1fr)]"
          }`}
        >
          {!isReadOnly && (
          <aside className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="mb-4 rounded-xl bg-slate-50 p-3">
              <div className="mb-3 flex items-center gap-2">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-cyan-600">
                    Firmante
                  </p>
                  <p className="text-xs font-semibold text-slate-500">
                    Alimenta Firma, Iniciales y Nombre.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <input
                  value={signer.nombre}
                  onChange={(event) =>
                    setSigner((current) => ({
                      ...current,
                      nombre: event.target.value,
                    }))
                  }
                  placeholder="Nombre completo del firmante"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-violet-500"
                />

                <button
                  type="button"
                  onClick={useMySignature}
                  className="flex min-h-10 w-full items-center justify-center rounded-lg bg-slate-950 px-3 py-2 text-xs font-black text-white transition hover:bg-slate-800"
                >
                  Ocupar mi firma
                </button>
              </div>
            </div>

            <p className="px-2 py-2 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
              Agregar campos
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {FIELD_TYPES.map(([type, label]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => addField(type)}
                  className="min-h-11 rounded-lg bg-violet-50 px-2 py-2 text-left text-xs font-bold text-slate-800 transition hover:bg-violet-100"
                >
                  {label}
                </button>
              ))}
            </div>

          </aside>
          )}

          <main className="overflow-auto rounded-2xl border border-slate-200 bg-slate-200/70 p-5 shadow-inner">
            <PdfEditorCanvas
              pdfUrl={pdfUrl}
              canvasRef={canvasRef}
              onPointerDown={moveSelectedToCanvasPoint}
            >
              {isCancelled && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-30 grid place-items-center overflow-hidden"
                >
                  <div className="-rotate-[24deg] select-none rounded-2xl border-[10px] border-rose-600/55 px-12 py-5 text-[clamp(3rem,10vw,8rem)] font-black uppercase tracking-[0.15em] text-rose-600/45">
                    CANCELADO
                  </div>
                </div>
              )}

              {fields.map((field) => (
                <button
                  key={field.localId}
                  type="button"
                  onPointerDown={(event) => {
                    if (!isReadOnly) startDrag(event, field);
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (!isReadOnly) setSelectedId(field.localId);
                  }}
                  style={{
                    left: `${field.posicion_x}%`,
                    top: `${field.posicion_y}%`,
                    width: `${field.ancho}%`,
                    height: `${field.alto}%`,
                    touchAction: "none",
                  }}
                  className={`absolute select-none overflow-hidden bg-white p-0 text-left text-xs font-semibold text-violet-950 transition ${
                    selectedId === field.localId
                      ? "cursor-grabbing outline outline-2 outline-violet-600 ring-2 ring-violet-200"
                      : "cursor-grab outline-none hover:outline hover:outline-1 hover:outline-violet-300"
                  }`}
                >
                  <FieldPreview
                    field={field}
                    signer={signer}
                    signatureUrls={signatureUrls}
                  />

                  {!isReadOnly &&
                    selectedId === field.localId && (
                      <span className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-b bg-violet-600 px-2 py-0.5 text-[8px] font-black uppercase tracking-wide text-white">
                        Mover
                      </span>
                    )}
                </button>
              ))}

              {!isReadOnly && selected && (
                <FieldPropertiesPopover
                  field={selected}
                  signer={signer}
                  style={selectedPopoverStyle}
                  onPatch={(patch) =>
                    patchField(selected.localId, patch)
                  }
                  onClose={() => setSelectedId(null)}
                  onDelete={() => {
                    setFields((current) =>
                      current.filter(
                        (field) =>
                          field.localId !== selected.localId
                      )
                    );
                    setSelectedId(null);
                  }}
                />
              )}
            </PdfEditorCanvas>
          </main>
        </div>
      )}

      <SignatureRequestModal
        open={!isReadOnly && requestModalOpen}
        saving={saving}
        empresaId={empresaId}
        documentTitle={title || document?.titulo || "Documento"}
        initialName={signer.nombre}
        initialEmail={signer.correo}
        onClose={() => setRequestModalOpen(false)}
        onSubmit={requestSignature}
      />
    </div>
  );
}
