import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabaseClient";
import CampoFirmaInteractivo from "./components/CampoFirmaInteractivo";
import PdfCanvasDocument from "./components/PdfCanvasDocument";
import FirmaCapturaModal from "./components/FirmaCapturaModal";
import { GOOGLE_SCRIPT_FONT_IMPORT } from "./components/signatureFonts";
import { authorizePurchaseOrder } from "../../modules/compras/services/comprasService";
import {
  completeInternalSignatureSession,
  completePublicSignature,
  getInternalSignatureSession,
  getMySignaturePreset,
  getPublicSignatureRequest,
  saveSignedDocumentPdf,
} from "./services/firmaElectronicaService";
import {
  downloadSignedPdf,
  generateSignedPdf,
} from "./utils/generateSignedPdf";

function paramsFromLocation() {
  const params = new URLSearchParams(window.location.search);
  return {
    token: params.get("token") || "",
    documentId: params.get("id") || "",
    empresaId: params.get("empresaId") || "",
  };
}

function unwrapFieldValue(value) {
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return (
      value.fieldValue ??
      value.text ??
      value.dataUrl ??
      value.name ??
      ""
    );
  }

  return value;
}

function isEmptyValue(value) {
  const unwrapped = unwrapFieldValue(value);

  return (
    unwrapped == null ||
    unwrapped === "" ||
    (Array.isArray(unwrapped) && unwrapped.length === 0)
  );
}


function todayIsoDate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}


function normalizeSignaturePreset(raw) {
  if (!raw || typeof raw !== "object") return null;

  return {
    nombre_completo: raw.nombre_completo || raw.nombreCompleto || "",
    cargo: raw.cargo || "",
    correo: raw.correo || raw.email || "",
    telefono: raw.telefono || raw.phone || "",
    empresa_nombre: raw.empresa_nombre || raw.empresaNombre || "",
    firmaUrl:
      raw.firmaUrl ||
      raw.firma_url ||
      raw.firmaSignedUrl ||
      raw.firma_signed_url ||
      "",
    inicialesUrl:
      raw.inicialesUrl ||
      raw.iniciales_url ||
      raw.inicialesSignedUrl ||
      raw.iniciales_signed_url ||
      "",
    selloUrl:
      raw.selloUrl ||
      raw.sello_url ||
      raw.selloSignedUrl ||
      raw.sello_signed_url ||
      "",
  };
}

function buildSignerInformation(preset, participantName) {
  const lines = [
    preset?.nombre_completo || participantName || "",
    preset?.cargo || "",
    preset?.empresa_nombre || "",
    preset?.correo ? `Correo: ${preset.correo}` : "",
    preset?.telefono ? `Teléfono: ${preset.telefono}` : "",
  ];

  return lines
    .map((line) => String(line || "").trim())
    .filter(Boolean)
    .join("\n");
}

function presetValueForField(field, preset, participantName) {
  if (!preset) return undefined;

  const type = String(field?.tipo_campo || "").toLowerCase();
  const label = String(field?.etiqueta || "").toLowerCase();

  if ((type === "firma" || type === "firmar" || type.includes("firma")) && preset.firmaUrl) {
    return { dataUrl: preset.firmaUrl, imageScale: 100 };
  }
  if (type === "iniciales" && preset.inicialesUrl) {
    return { dataUrl: preset.inicialesUrl, imageScale: 100 };
  }
  if (type === "sello" && preset.selloUrl) {
    return { dataUrl: preset.selloUrl, imageScale: 100 };
  }
  if (
    type === "multilinea" &&
    (label.includes("información") ||
      label.includes("informacion") ||
      field?.configuracion?.origen_valor ===
        "configuracion_firma_usuario")
  ) {
    return buildSignerInformation(preset, participantName);
  }

  if (type === "fecha") return todayIsoDate();

  if (type === "nombre" || label.includes("nombre")) {
    return preset.nombre_completo || participantName || "";
  }
  if (label.includes("cargo")) return preset.cargo || "";
  if (label.includes("correo") || type === "correo") return preset.correo || "";
  if (label.includes("teléfono") || label.includes("telefono") || type === "telefono") {
    return preset.telefono || "";
  }
  if (label.includes("empresa")) return preset.empresa_nombre || "";

  return undefined;
}

function bytesToBase64(bytes) {
  const source =
    bytes instanceof Uint8Array
      ? bytes
      : new Uint8Array(bytes);

  let binary = "";
  const chunkSize = 0x8000;

  for (let index = 0; index < source.length; index += chunkSize) {
    binary += String.fromCharCode(
      ...source.subarray(index, index + chunkSize)
    );
  }

  return btoa(binary);
}

export default function FirmaDocumentoFirmarPage({ mode: modeProp }) {
  const params = useMemo(paramsFromLocation, []);
  const mode = modeProp || (params.token ? "public" : "internal");
  const [session, setSession] = useState(null);
  const [values, setValues] = useState({});
  const [activeSignatureField, setActiveSignatureField] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [completed, setCompleted] = useState(false);
  const [loggedUser, setLoggedUser] = useState(null);
  const [signedPdfBytes, setSignedPdfBytes] = useState(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [selectedFieldId, setSelectedFieldId] = useState(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    let mounted = true;

    async function load() {
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        console.group("[FirmaDebug] Carga de pantalla de firma");
        console.log("Modo:", mode);
        console.log("Parámetros de URL:", params);
        console.log("Usuario autenticado:", authData?.user || null);
        console.log("Error de autenticación:", authError || null);

        if (mounted) setLoggedUser(authData?.user || null);

        const data =
          mode === "public"
            ? await getPublicSignatureRequest(params.token)
            : await getInternalSignatureSession(params.empresaId, params.documentId);

        console.log("Sesión de firma recibida:", data);

        // La configuración de firma pertenece al usuario autenticado y no a la
        // solicitud. Por eso se carga aquí tanto para el enlace del correo como
        // para “Firmar ahora”.
        const signatureEmpresaId =
          data?.document?.empresa_id ||
          data?.participant?.empresa_id ||
          params.empresaId ||
          "";

        console.log("Empresa resuelta para buscar firma:", signatureEmpresaId);
        console.log("Preset recibido inicialmente en la sesión:", data?.signaturePreset || null);

        let signaturePreset = data?.signaturePreset || null;
        if (authData?.user?.id && signatureEmpresaId) {
          try {
            signaturePreset = await getMySignaturePreset(signatureEmpresaId);
            console.log("Preset obtenido para el usuario autenticado:", signaturePreset);
          } catch (presetError) {
            console.warn(
              "No se pudo precargar la firma configurada:",
              presetError
            );
          }
        } else {
          console.warn("No se buscó la firma configurada porque falta usuario autenticado o empresaId.", {
            userId: authData?.user?.id || null,
            signatureEmpresaId,
          });
        }

        const resolvedData = { ...data, signaturePreset };
        console.log("Sesión final con signaturePreset:", resolvedData);

        if (!mounted) {
          console.groupEnd();
          return;
        }
        setSession(resolvedData);

        const initial = { ...(resolvedData.responses || {}) };
        const signerName =
          resolvedData?.participant?.nombre ||
          authData?.user?.user_metadata?.full_name ||
          authData?.user?.email?.split("@")[0] ||
          "";
        const preset = normalizeSignaturePreset(resolvedData?.signaturePreset);
        console.log("Preset normalizado:", preset);
        console.log("Campos recibidos:", data.fields || []);

        (data.fields || []).forEach((field) => {
          if (initial[field.id] !== undefined) return;

          const presetValue = presetValueForField(field, preset, signerName);
          if (presetValue !== undefined && presetValue !== "") {
            initial[field.id] = presetValue;
            return;
          }

          if (field.valor_predeterminado) {
            initial[field.id] = field.valor_predeterminado;
          }
        });
        console.log("Valores iniciales precargados por campo:", initial);
        console.groupEnd();
        setValues(initial);
        setCompleted(false);
      } catch (error) {
        console.error("[FirmaDebug] Error cargando pantalla de firma:", error);
        try { console.groupEnd(); } catch {}
        if (mounted) setMessage(error.message || "No se pudo abrir el documento.");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();
    return () => {
      mounted = false;
    };
  }, [mode, params.documentId, params.empresaId, params.token]);

  const fields = session?.fields || [];
  const participantName =
    session?.participant?.nombre ||
    loggedUser?.user_metadata?.full_name ||
    loggedUser?.email?.split("@")[0] ||
    "";

  const selectedField = fields.find(
    (field) => field.id === selectedFieldId
  );

  const patchFieldDisplay = (patch) => {
    if (!selectedField) return;

    setValues((current) => {
      const previous = current[selectedField.id];
      const normalized =
        previous && typeof previous === "object" && !Array.isArray(previous)
          ? previous
          : { fieldValue: previous ?? "" };

      return {
        ...current,
        [selectedField.id]: {
          ...normalized,
          ...patch,
        },
      };
    });
    setSignedPdfBytes(null);
  };

  const moveField = (fieldId, positionPatch) => {
    setValues((current) => {
      const previous = current[fieldId];
      const normalized =
        previous && typeof previous === "object" && !Array.isArray(previous)
          ? previous
          : { fieldValue: previous ?? "" };

      return {
        ...current,
        [fieldId]: {
          ...normalized,
          ...positionPatch,
        },
      };
    });
    setSignedPdfBytes(null);
  };

  const nudgeSelectedField = (deltaX, deltaY) => {
    if (!selectedField) return;

    const currentValue = values[selectedField.id] || {};
    moveField(selectedField.id, {
      offsetX: Number(currentValue.offsetX || 0) + deltaX,
      offsetY: Number(currentValue.offsetY || 0) + deltaY,
    });
  };

  const resizeField = (fieldId, sizePatch) => {
    moveField(fieldId, sizePatch);
  };

  const selectedFieldSize = selectedField
    ? {
        width: Number(
          values[selectedField.id]?.widthPercent ??
            selectedField.ancho ??
            20
        ),
        height: Number(
          values[selectedField.id]?.heightPercent ??
            selectedField.alto ??
            5
        ),
      }
    : null;

  const signedFilename = () => {
    const original =
      session?.document?.archivo_nombre ||
      session?.document?.titulo ||
      "documento";

    const base = String(original)
      .replace(/\.pdf$/i, "")
      .trim();

    return `${base || "documento"}-firmado.pdf`;
  };

  const buildSignedPdf = async (download = false) => {
    setGeneratingPdf(true);
    setMessage("");

    try {
      const bytes = await generateSignedPdf({
        pdfUrl: session?.pdfUrl,
        fields,
        values,
      });

      setSignedPdfBytes(bytes);

      if (download) {
        downloadSignedPdf(bytes, signedFilename());
      }

      return bytes;
    } catch (error) {
      setMessage(
        error.message ||
          "No se pudo generar el PDF firmado."
      );
      throw error;
    } finally {
      setGeneratingPdf(false);
    }
  };

  const downloadCurrentSignedPdf = async () => {
    if (signedPdfBytes) {
      downloadSignedPdf(signedPdfBytes, signedFilename());
      return;
    }

    await buildSignedPdf(true);
  };

  const submit = async () => {
    if (session?.readonly || saving || generatingPdf) return;

    const missing = fields.filter(
      (field) => field.obligatorio !== false && isEmptyValue(values[field.id])
    );

    if (missing.length) {
      setMessage(`Completá los campos obligatorios: ${missing.map((item) => item.etiqueta || item.tipo_campo).join(", ")}.`);
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      // Abre el PDF original con pdf-lib y agrega únicamente
      // las respuestas encima. Nunca rasteriza las páginas.
      const finalPdfBytes = await buildSignedPdf(false);

      if (mode === "public") {
        await completePublicSignature(
          params.token,
          participantName,
          values,
          bytesToBase64(finalPdfBytes),
          signedFilename()
        );
      } else {
        await saveSignedDocumentPdf(
          params.empresaId,
          params.documentId,
          finalPdfBytes,
          signedFilename()
        );

        await completeInternalSignatureSession(
          params.empresaId,
          params.documentId,
          session?.participant?.id || null,
          values
        );

        const purchaseFlowRaw = sessionStorage.getItem(
          "erp:purchaseSignatureFlow"
        );
        if (purchaseFlowRaw) {
          const purchaseFlow = JSON.parse(purchaseFlowRaw);
          if (
            purchaseFlow?.pedidoId &&
            String(purchaseFlow?.documentId || "") ===
              String(params.documentId || "")
          ) {
            await authorizePurchaseOrder({
              empresaId: params.empresaId,
              pedidoId: purchaseFlow.pedidoId,
              signatureResult: {
                documentId: params.documentId,
                participantId: session?.participant?.id || null,
                signedAt: new Date().toISOString(),
              },
            });
          }
        }
      }
      setCompleted(true);
    } catch (error) {
      console.error("Error al validar y firmar:", error);
      setMessage(
        error?.message ||
          "No se pudo completar la firma. Revisá los campos e intentá nuevamente."
      );
    } finally {
      setSaving(false);
    }
  };

  const returnToDocuments = () => {
    const purchaseFlow = sessionStorage.getItem(
      "erp:purchaseSignatureFlow"
    );

    localStorage.setItem(
      "erp:pantallaActivaAlEntrar",
      purchaseFlow ? "compras" : "firma_electronica"
    );
    window.location.assign("/");
  };

  if (loading) {
    return <div className="grid min-h-screen place-items-center bg-slate-100 font-black">Abriendo documento...</div>;
  }

  if (!session) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 p-6">
        <div className="max-w-lg rounded-2xl bg-white p-8 text-center shadow-xl">
          <h1 className="text-xl font-black text-rose-700">No se pudo abrir el documento</h1>
          <p className="mt-3 text-sm font-semibold text-slate-500">{message}</p>
        </div>
      </div>
    );
  }

  if (completed && !session?.readonly) {
    const publicUserMatches =
      mode === "public" &&
      loggedUser?.email &&
      session?.participant?.correo &&
      loggedUser.email.toLowerCase() === session.participant.correo.toLowerCase();

    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 p-6">
        <div className="w-full max-w-lg rounded-3xl bg-white p-8 text-center shadow-xl">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-3xl text-emerald-600">✓</div>
          <h1 className="mt-5 text-2xl font-black text-slate-950">Documento firmado</h1>
          <p className="mt-2 text-sm font-semibold text-slate-500">La información fue registrada correctamente.</p>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={downloadCurrentSignedPdf}
              disabled={generatingPdf}
              className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-black text-white disabled:opacity-50"
            >
              {generatingPdf
                ? "Generando PDF..."
                : "Descargar PDF firmado"}
            </button>

            {(mode === "internal" || publicUserMatches) && (
              <button
                type="button"
                onClick={returnToDocuments}
                className="rounded-xl bg-violet-600 px-5 py-3 text-sm font-black text-white"
              >
                Volver a Documentos
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <style>{GOOGLE_SCRIPT_FONT_IMPORT}</style>
      <header className="sticky top-0 z-50 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-5 py-3 shadow-sm">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-600">Firma electrónica</p>
          <h1 className="text-lg font-black text-slate-950">{session.document?.titulo || "Documento para firma"}</h1>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700">
            {participantName || "Firmante"}
          </span>
          {session?.readonly ? (
            <>
              <button
                type="button"
                onClick={downloadCurrentSignedPdf}
                disabled={generatingPdf}
                className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-black text-white disabled:opacity-50"
              >
                {generatingPdf
                  ? "Generando..."
                  : "Descargar PDF firmado"}
              </button>

              <button
                type="button"
                onClick={returnToDocuments}
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-black text-white"
              >
                Volver a Documentos
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={saving || generatingPdf}
              className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {generatingPdf
                ? "Preparando PDF..."
                : saving
                  ? "Validando..."
                  : "Validar y firmar"}
            </button>
          )}
        </div>
      </header>

      {!session?.readonly && selectedField && (
        <div className="sticky top-[73px] z-40 border-b border-violet-200 bg-violet-50/95 px-4 py-3 shadow-sm backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
            <div className="min-w-[180px]">
              <p className="text-[9px] font-black uppercase tracking-[0.16em] text-violet-500">
                Campo seleccionado
              </p>
              <p className="truncate text-sm font-black text-slate-900">
                {selectedField.etiqueta || selectedField.tipo_campo}
              </p>
            </div>

            <label className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 shadow-sm">
              <span className="text-xs font-black text-slate-600">
                Letra
              </span>
              <input
                type="number"
                min="6"
                max="200"
                step="1"
                value={Number(
                  values[selectedField.id]?.fontSize ||
                    selectedField.configuracion?.tamano_fuente ||
                    (selectedField.tipo_campo === "firma"
                      ? 48
                      : selectedField.tipo_campo === "iniciales"
                        ? 40
                        : 12)
                )}
                onChange={(event) =>
                  patchFieldDisplay({
                    fontSize: Math.max(
                      6,
                      Math.min(200, Number(event.target.value) || 6)
                    ),
                  })
                }
                className="w-20 border-0 bg-transparent text-center text-sm font-black outline-none"
              />
              <span className="text-xs font-bold text-slate-400">px</span>
            </label>

            {(selectedField.tipo_campo === "firma" ||
              selectedField.tipo_campo === "iniciales" ||
              selectedField.tipo_campo === "sello") && (
              <label className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 shadow-sm">
                <span className="text-xs font-black text-slate-600">
                  Escala
                </span>
                <input
                  type="range"
                  min="25"
                  max="200"
                  step="5"
                  value={Number(
                    values[selectedField.id]?.imageScale || 100
                  )}
                  onChange={(event) =>
                    patchFieldDisplay({
                      imageScale: Number(event.target.value),
                    })
                  }
                  className="w-28"
                />
                <span className="w-11 text-right text-xs font-black text-slate-700">
                  {Number(
                    values[selectedField.id]?.imageScale || 100
                  )}%
                </span>
              </label>
            )}

            {(selectedField.tipo_campo === "firma" ||
              selectedField.tipo_campo === "iniciales") && (
              <button
                type="button"
                onClick={() => setActiveSignatureField(selectedField)}
                className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-black text-white"
              >
                Editar firma
              </button>
            )}

            <label className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 shadow-sm">
              <span className="text-xs font-black text-slate-600">
                Ancho
              </span>
              <input
                type="number"
                min="3"
                max="100"
                step="0.5"
                value={Number(selectedFieldSize?.width || 20)}
                onChange={(event) =>
                  resizeField(selectedField.id, {
                    widthPercent: Math.max(
                      3,
                      Math.min(100, Number(event.target.value) || 3)
                    ),
                  })
                }
                className="w-16 border-0 bg-transparent text-center text-sm font-black outline-none"
              />
              <span className="text-xs font-bold text-slate-400">%</span>
            </label>

            <label className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 shadow-sm">
              <span className="text-xs font-black text-slate-600">
                Alto
              </span>
              <input
                type="number"
                min="1"
                max="100"
                step="0.5"
                value={Number(selectedFieldSize?.height || 5)}
                onChange={(event) =>
                  resizeField(selectedField.id, {
                    heightPercent: Math.max(
                      1,
                      Math.min(100, Number(event.target.value) || 1)
                    ),
                  })
                }
                className="w-16 border-0 bg-transparent text-center text-sm font-black outline-none"
              />
              <span className="text-xs font-bold text-slate-400">%</span>
            </label>

            <div className="flex items-center gap-1 rounded-lg bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => nudgeSelectedField(-0.5, 0)}
                className="grid h-8 w-8 place-items-center rounded-md text-sm font-black text-slate-700 hover:bg-slate-100"
                title="Mover a la izquierda"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => nudgeSelectedField(0, -0.5)}
                className="grid h-8 w-8 place-items-center rounded-md text-sm font-black text-slate-700 hover:bg-slate-100"
                title="Mover arriba"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => nudgeSelectedField(0, 0.5)}
                className="grid h-8 w-8 place-items-center rounded-md text-sm font-black text-slate-700 hover:bg-slate-100"
                title="Mover abajo"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => nudgeSelectedField(0.5, 0)}
                className="grid h-8 w-8 place-items-center rounded-md text-sm font-black text-slate-700 hover:bg-slate-100"
                title="Mover a la derecha"
              >
                →
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                moveField(selectedField.id, {
                  offsetX: 0,
                  offsetY: 0,
                  widthPercent: Number(selectedField.ancho || 20),
                  heightPercent: Number(selectedField.alto || 5),
                })
              }
              className="rounded-lg bg-white px-3 py-2 text-xs font-black text-slate-600 shadow-sm hover:bg-slate-100"
            >
              Posición original
            </button>

            <p className="text-[10px] font-bold text-violet-600">
              Arrastrá el botón morado para mover y la esquina inferior derecha para estirar.
            </p>

            <button
              type="button"
              onClick={() => setSelectedFieldId(null)}
              className="ml-auto rounded-lg bg-white px-3 py-2 text-xs font-black text-slate-600 shadow-sm hover:bg-slate-100"
            >
              Cerrar ajustes
            </button>
          </div>
        </div>
      )}

      {message && (
        <div className="mx-auto mt-4 max-w-5xl rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{message}</div>
      )}

      <main className="mx-auto max-w-6xl p-4">
        {fields.length === 0 && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-black text-amber-800">
            Esta solicitud no contiene campos. Creá una solicitud nueva después de instalar V8.6.
          </div>
        )}

        <div ref={canvasRef} className="mx-auto w-full max-w-[900px]">
          <PdfCanvasDocument
            pdfUrl={session.pdfUrl}
            fields={fields}
            values={values}
            readonly={Boolean(session?.readonly)}
            selectedFieldId={selectedFieldId}
            onMoveField={moveField}
            onResizeField={resizeField}
            renderField={(field, value) => (
              <div
                className={`relative h-full w-full rounded-sm ${
                  !session?.readonly && selectedFieldId === field.id
                    ? "ring-2 ring-violet-500 ring-offset-1"
                    : ""
                }`}
                onClickCapture={() => {
                  if (!session?.readonly) {
                    setSelectedFieldId(field.id);
                  }
                }}
              >
                <CampoFirmaInteractivo
                  field={field}
                  value={value}
                  onChange={(nextValue) => {
                    setValues((current) => ({
                      ...current,
                      [field.id]: nextValue,
                    }));
                    setSignedPdfBytes(null);
                  }}
                  onOpenSignature={
                    session?.readonly
                      ? () => {}
                      : (nextField) => {
                          setSelectedFieldId(nextField.id);
                          setActiveSignatureField(nextField);
                        }
                  }
                />
              </div>
            )}
          />
        </div>
      </main>

      <FirmaCapturaModal
        open={Boolean(activeSignatureField)}
        type={activeSignatureField?.tipo_campo || "firma"}
        initialName={participantName}
        initialValue={activeSignatureField ? values[activeSignatureField.id] : null}
        onClose={() => setActiveSignatureField(null)}
        onAccept={(value) => {
          setValues((current) => ({
            ...current,
            [activeSignatureField.id]: {
              ...(current[activeSignatureField.id] &&
              typeof current[activeSignatureField.id] === "object"
                ? current[activeSignatureField.id]
                : {}),
              ...value,
            },
          }));
          setSignedPdfBytes(null);
          setSelectedFieldId(activeSignatureField.id);
          setActiveSignatureField(null);
        }}
      />
    </div>
  );
}
