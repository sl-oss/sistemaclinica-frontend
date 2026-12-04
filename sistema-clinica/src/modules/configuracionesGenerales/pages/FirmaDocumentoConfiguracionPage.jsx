import { useEffect, useMemo, useState } from "react";
import FirmaCapturaModal from "../../../shared/FirmaElectronica/components/FirmaCapturaModal";
import {
  getMySignatureConfig,
  getSignatureAssetUrl,
  saveMySignatureConfig,
} from "../../../shared/FirmaElectronica/services/firmaElectronicaService";

const empresaIdOf = (value) =>
  typeof value === "object" ? value?.id : value;

async function dataUrlToFile(dataUrl, filename) {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return new File([blob], filename, {
    type: blob.type || "image/png",
  });
}

function SignatureCard({
  title,
  description,
  previewUrl,
  typedText,
  onType,
  onTrace,
  onUpload,
  onClear,
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div>
          <h3 className="text-sm font-black text-slate-950">{title}</h3>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
        {(previewUrl || typedText) && (
          <button
            type="button"
            onClick={onClear}
            className="ml-auto rounded-lg px-2 py-1 text-xs font-black text-rose-600 hover:bg-rose-50"
          >
            Quitar
          </button>
        )}
      </div>

      <div className="mt-4 grid min-h-[150px] place-items-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={title}
            className="max-h-[120px] max-w-full object-contain"
          />
        ) : typedText ? (
          <span
            className="max-w-full truncate text-3xl text-violet-900"
            style={{
              fontFamily:
                '"Monotype Corsiva","Segoe Script","Brush Script MT",cursive',
            }}
          >
            {typedText}
          </span>
        ) : (
          <span className="text-xs font-semibold text-slate-400">
            Sin configurar
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onType}
          className="rounded-lg bg-violet-50 px-2 py-2 text-xs font-black text-violet-700 hover:bg-violet-100"
        >
          Escribir
        </button>
        <button
          type="button"
          onClick={onTrace}
          className="rounded-lg bg-cyan-50 px-2 py-2 text-xs font-black text-cyan-700 hover:bg-cyan-100"
        >
          Trazar
        </button>
        <label className="cursor-pointer rounded-lg bg-slate-100 px-2 py-2 text-center text-xs font-black text-slate-700 hover:bg-slate-200">
          Imagen
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUpload(file);
              event.target.value = "";
            }}
          />
        </label>
      </div>
    </article>
  );
}

export default function FirmaDocumentoConfiguracionPage({
  empresaActiva,
}) {
  const empresaId = empresaIdOf(empresaActiva);

  const [form, setForm] = useState({
    nombre_completo: "",
    cargo: "",
    correo: "",
    telefono: "",
    empresa_nombre: empresaActiva?.nombre || "",
    activo: true,
    metadata: {},
  });

  const [paths, setPaths] = useState({
    firma_imagen_path: null,
    iniciales_imagen_path: null,
    sello_imagen_path: null,
  });

  const [previews, setPreviews] = useState({
    firma: "",
    iniciales: "",
    sello: "",
  });

  const [files, setFiles] = useState({
    firma: null,
    iniciales: null,
    sello: null,
  });

  const [capture, setCapture] = useState(null);
  const [typedModal, setTypedModal] = useState(null);
  const [typedValue, setTypedValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let mounted = true;

    async function load() {
      if (!empresaId) return;
      setLoading(true);

      try {
        const data = await getMySignatureConfig(empresaId);
        if (!mounted) return;

        if (data) {
          setForm({
            nombre_completo: data.nombre_completo || "",
            cargo: data.cargo || "",
            correo: data.correo || "",
            telefono: data.telefono || "",
            empresa_nombre:
              data.empresa_nombre || empresaActiva?.nombre || "",
            activo: data.activo !== false,
            metadata: data.metadata || {},
          });

          setPaths({
            firma_imagen_path: data.firma_imagen_path || null,
            iniciales_imagen_path: data.iniciales_imagen_path || null,
            sello_imagen_path: data.sello_imagen_path || null,
          });

          const [firma, iniciales, sello] = await Promise.all([
            getSignatureAssetUrl(data.firma_imagen_path),
            getSignatureAssetUrl(data.iniciales_imagen_path),
            getSignatureAssetUrl(data.sello_imagen_path),
          ]);

          if (!mounted) return;
          setPreviews({
            firma: firma || "",
            iniciales: iniciales || "",
            sello: sello || "",
          });
        }
      } catch (error) {
        if (mounted) {
          setMessage(
            error?.message ||
              "No se pudo cargar la firma del documento."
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
  }, [empresaId, empresaActiva?.nombre]);

  const initials = useMemo(
    () =>
      String(form.nombre_completo || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase())
        .join(""),
    [form.nombre_completo]
  );

  const setAssetFile = (type, file) => {
    setFiles((current) => ({ ...current, [type]: file }));
    setPreviews((current) => ({
      ...current,
      [type]: URL.createObjectURL(file),
    }));
  };

  const clearAsset = (type) => {
    const pathKey = `${type}_imagen_path`;
    setFiles((current) => ({ ...current, [type]: null }));
    setPreviews((current) => ({ ...current, [type]: "" }));
    setPaths((current) => ({ ...current, [pathKey]: null }));
  };

  const acceptCapturedValue = async (value) => {
    const type = capture;
    if (!type) return;

    try {
      if (value?.dataUrl) {
        const file = await dataUrlToFile(
          value.dataUrl,
          `${type}-trazada.png`
        );
        setAssetFile(type, file);
      } else if (value?.text) {
        const canvas = document.createElement("canvas");
        canvas.width = 1200;
        canvas.height = 320;
        const context = canvas.getContext("2d");
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "#312e81";
        context.textBaseline = "middle";
        context.font =
          '150px "Monotype Corsiva","Segoe Script","Brush Script MT",cursive';
        context.fillText(value.text, 30, canvas.height / 2);
        const file = await dataUrlToFile(
          canvas.toDataURL("image/png"),
          `${type}-escrita.png`
        );
        setAssetFile(type, file);
      }
    } finally {
      setCapture(null);
    }
  };

  const save = async () => {
    if (!empresaId) {
      setMessage("Seleccioná una empresa.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const data = await saveMySignatureConfig(
        empresaId,
        {
          ...form,
          ...paths,
          metadata: {
            ...(form.metadata || {}),
            firma_documento_configurada_desde:
              "configuraciones_generales",
          },
        },
        files
      );

      setPaths({
        firma_imagen_path: data.firma_imagen_path || null,
        iniciales_imagen_path: data.iniciales_imagen_path || null,
        sello_imagen_path: data.sello_imagen_path || null,
      });
      setFiles({ firma: null, iniciales: null, sello: null });
      setMessage("Firma de documento guardada.");
    } catch (error) {
      setMessage(
        error?.message ||
          "No se pudo guardar la firma del documento."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="grid min-h-[360px] place-items-center rounded-2xl border border-slate-200 bg-white text-sm font-black text-slate-500">
        Cargando firma de documento...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.22em] text-cyan-600">
              Configuraciones generales
            </p>
            <h2 className="mt-1 text-2xl font-black text-slate-950">
              Firma de documento
            </h2>
            <p className="mt-2 text-sm font-semibold text-slate-500">
              Esta configuración se reutiliza al firmar documentos.
            </p>
          </div>

          <label className="ml-auto flex items-center gap-2 rounded-full bg-slate-50 px-3 py-2 text-xs font-black text-slate-700">
            <input
              type="checkbox"
              checked={form.activo}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  activo: event.target.checked,
                }))
              }
            />
            Firma activa
          </label>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[
            ["nombre_completo", "Nombre completo"],
            ["cargo", "Cargo"],
            ["correo", "Correo electrónico"],
            ["telefono", "Teléfono"],
            ["empresa_nombre", "Empresa"],
          ].map(([key, label]) => (
            <label key={key}>
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-500">
                {label}
              </span>
              <input
                value={form[key] || ""}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    [key]: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-cyan-500"
              />
            </label>
          ))}
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <SignatureCard
          title="Firma"
          description="Escribila, trazala o subí una imagen."
          previewUrl={previews.firma}
          typedText={
            !previews.firma
              ? form.nombre_completo || ""
              : ""
          }
          onType={() => {
            setTypedModal("firma");
            setTypedValue(form.nombre_completo || "");
          }}
          onTrace={() => setCapture("firma")}
          onUpload={(file) => setAssetFile("firma", file)}
          onClear={() => clearAsset("firma")}
        />

        <SignatureCard
          title="Iniciales"
          description="Escribilas, trazalas o subí una imagen."
          previewUrl={previews.iniciales}
          typedText={!previews.iniciales ? initials : ""}
          onType={() => {
            setTypedModal("iniciales");
            setTypedValue(initials);
          }}
          onTrace={() => setCapture("iniciales")}
          onUpload={(file) => setAssetFile("iniciales", file)}
          onClear={() => clearAsset("iniciales")}
        />

        <SignatureCard
          title="Sello"
          description="Opcional para autorizaciones internas."
          previewUrl={previews.sello}
          typedText=""
          onType={() => {
            setTypedModal("sello");
            setTypedValue(form.empresa_nombre || "");
          }}
          onTrace={() => setCapture("sello")}
          onUpload={(file) => setAssetFile("sello", file)}
          onClear={() => clearAsset("sello")}
        />
      </section>

      {message && (
        <div className="rounded-xl bg-cyan-50 px-4 py-3 text-sm font-bold text-cyan-700">
          {message}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-xl bg-slate-950 px-5 py-2.5 text-xs font-black text-white disabled:opacity-50"
        >
          {saving ? "Guardando..." : "Guardar firma de documento"}
        </button>
      </div>

      <FirmaCapturaModal
        open={Boolean(capture)}
        type={capture === "iniciales" ? "iniciales" : "firma"}
        initialName={
          capture === "iniciales"
            ? initials
            : form.nombre_completo
        }
        initialValue={null}
        onClose={() => setCapture(null)}
        onAccept={acceptCapturedValue}
      />

      {typedModal && (
        <div className="fixed inset-0 z-[180] grid place-items-center bg-slate-950/45 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <h3 className="text-lg font-black text-slate-950">
              Escribir {typedModal}
            </h3>
            <input
              autoFocus
              value={typedValue}
              onChange={(event) => setTypedValue(event.target.value)}
              className="mt-4 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-violet-500"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTypedModal(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const canvas = document.createElement("canvas");
                  canvas.width = 1200;
                  canvas.height = 320;
                  const context = canvas.getContext("2d");
                  context.clearRect(0, 0, canvas.width, canvas.height);
                  context.fillStyle = "#312e81";
                  context.textBaseline = "middle";
                  context.font =
                    '150px "Monotype Corsiva","Segoe Script","Brush Script MT",cursive';
                  context.fillText(
                    typedValue || "",
                    30,
                    canvas.height / 2
                  );
                  const file = await dataUrlToFile(
                    canvas.toDataURL("image/png"),
                    `${typedModal}-escrita.png`
                  );
                  setAssetFile(typedModal, file);
                  setTypedModal(null);
                }}
                className="rounded-xl bg-violet-600 px-5 py-2 text-sm font-black text-white"
              >
                Usar texto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
