import { useEffect, useMemo, useState } from "react";
import {
  getMySignatureConfig,
  getSignatureAssetUrl,
  saveMySignatureConfig,
} from "./services/firmaElectronicaService";

const emptyForm = {
  nombre_completo: "",
  cargo: "",
  correo: "",
  telefono: "",
  empresa_nombre: "",
  firma_imagen_path: null,
  iniciales_imagen_path: null,
  sello_imagen_path: null,
  activo: true,
};

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

function UploadCard({ title, description, preview, onFile, accept = "image/*" }) {
  return (
    <label className="group block min-h-44 cursor-pointer rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-5 transition hover:border-violet-300 hover:bg-violet-50/40">
      <input
        type="file"
        accept={accept}
        className="hidden"
        onChange={(event) => onFile(event.target.files?.[0] || null)}
      />
      <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-500">{title}</p>
      <p className="mt-1 text-xs text-slate-400">{description}</p>
      <div className="mt-4 flex h-20 items-center justify-center overflow-hidden rounded-xl bg-white">
        {preview ? (
          <img src={preview} alt={title} className="max-h-16 max-w-[90%] object-contain" />
        ) : (
          <span className="text-sm font-semibold text-slate-400">Seleccionar imagen</span>
        )}
      </div>
    </label>
  );
}

export default function FirmaConfiguracionPage({ empresaActiva, usuarioActual, onBack }) {
  const empresaId = getEmpresaId(empresaActiva);
  const [form, setForm] = useState(emptyForm);
  const [files, setFiles] = useState({ firma: null, iniciales: null, sello: null });
  const [urls, setUrls] = useState({ firma: null, iniciales: null, sello: null });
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
        setForm({
          ...emptyForm,
          nombre_completo: data?.nombre_completo || usuarioActual?.nombre || usuarioActual?.user_metadata?.nombre || "",
          cargo: data?.cargo || usuarioActual?.cargo || "",
          correo: data?.correo || usuarioActual?.email || "",
          telefono: data?.telefono || usuarioActual?.telefono || "",
          empresa_nombre: data?.empresa_nombre || empresaActiva?.nombre || "",
          firma_imagen_path: data?.firma_imagen_path || null,
          iniciales_imagen_path: data?.iniciales_imagen_path || null,
          sello_imagen_path: data?.sello_imagen_path || null,
          activo: data?.activo !== false,
        });
        const [firma, iniciales, sello] = await Promise.all([
          getSignatureAssetUrl(data?.firma_imagen_path),
          getSignatureAssetUrl(data?.iniciales_imagen_path),
          getSignatureAssetUrl(data?.sello_imagen_path),
        ]);
        if (mounted) setUrls({ firma, iniciales, sello });
      } catch (error) {
        console.error(error);
        if (mounted) setMessage(error.message || "No se pudo cargar la configuración de firma.");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, [empresaId, empresaActiva?.nombre, usuarioActual]);

  const localUrls = useMemo(() => ({
    firma: files.firma ? URL.createObjectURL(files.firma) : urls.firma,
    iniciales: files.iniciales ? URL.createObjectURL(files.iniciales) : urls.iniciales,
    sello: files.sello ? URL.createObjectURL(files.sello) : urls.sello,
  }), [files, urls]);

  const save = async () => {
    setSaving(true);
    setMessage("");
    try {
      const saved = await saveMySignatureConfig(empresaId, form, files);
      setForm((current) => ({ ...current, ...saved }));
      setFiles({ firma: null, iniciales: null, sello: null });
      setMessage("Configuración de firma guardada correctamente.");
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo guardar la configuración.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="rounded-2xl bg-white p-12 text-center text-sm font-bold text-slate-400">Cargando firma...</div>;
  }

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.28em] text-cyan-600">Firma electrónica / Configuración</p>
            <h1 className="mt-1 text-2xl font-black text-slate-950">Mi firma</h1>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {onBack && <button type="button" onClick={onBack} className="h-10 px-4 text-sm font-semibold text-slate-600">Volver</button>}
            <button type="button" onClick={save} disabled={saving} className="h-10 rounded-lg bg-slate-950 px-5 text-sm font-black text-white disabled:opacity-40">
              {saving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </div>
        {message && <div className="mt-3 rounded-xl bg-violet-50 px-4 py-2 text-sm font-bold text-violet-700">{message}</div>}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
          {[
            ["nombre_completo", "Nombre completo", "Nombre que aparecerá al firmar"],
            ["cargo", "Cargo", "Administrador, gerente, autorizador..."],
            ["correo", "Correo electrónico", "Correo asociado a la firma"],
            ["telefono", "Teléfono", "Número del firmante"],
            ["empresa_nombre", "Empresa", "Nombre legal o comercial"],
          ].map(([key, label, placeholder]) => (
            <label key={key} className="block">
              <span className="block text-[10px] font-black uppercase tracking-[0.1em] text-slate-500">{label}</span>
              <input
                value={form[key] || ""}
                onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                placeholder={placeholder}
                className="mt-2 h-9 w-full border-0 bg-transparent p-0 text-sm font-semibold text-slate-800 outline-none ring-0 placeholder:text-slate-400"
              />
            </label>
          ))}
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-3">
        <UploadCard title="Firma" description="PNG o JPG con fondo transparente recomendado" preview={localUrls.firma} onFile={(file) => setFiles((current) => ({ ...current, firma: file }))} />
        <UploadCard title="Iniciales" description="Imagen corta para campos de iniciales" preview={localUrls.iniciales} onFile={(file) => setFiles((current) => ({ ...current, iniciales: file }))} />
        <UploadCard title="Sello" description="Opcional para autorizaciones internas" preview={localUrls.sello} onFile={(file) => setFiles((current) => ({ ...current, sello: file }))} />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="flex items-center gap-3">
          <input type="checkbox" checked={form.activo} onChange={(event) => setForm((current) => ({ ...current, activo: event.target.checked }))} />
          <span>
            <span className="block text-sm font-black text-slate-900">Firma activa</span>
            <span className="block text-xs text-slate-500">Permite utilizar esta firma en autorizaciones y documentos internos.</span>
          </span>
        </label>
      </section>
    </div>
  );
}
