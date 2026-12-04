import { useEffect, useMemo, useState } from "react";
import {
  listEmailTemplates,
  saveEmailTemplate,
  seedEmailTemplates,
} from "../services/correoService";

const empresaIdOf = (value) =>
  typeof value === "object" ? value?.id : value;

const DEFINICIONES = [
  {
    codigo: "solicitud_firma_documento",
    nombre: "Solicitud de firma de documento",
    modulo: "Firma electrónica",
    descripcion: "Se prepara al enviar un documento para firma.",
    asunto: "Solicitud de firma: {{documento_titulo}}",
    cuerpo:
      "Hola {{destinatario_nombre}},\n\nTenés un documento pendiente de firma: {{documento_titulo}}.\n\nAbrí el enlace para revisarlo y firmarlo:\n{{enlace_firma}}\n\nGracias.",
    variables: [
      "{{destinatario_nombre}}",
      "{{documento_titulo}}",
      "{{enlace_firma}}",
      "{{empresa_nombre}}",
    ],
  },
  {
    codigo: "autorizacion_presupuesto",
    nombre: "Autorización de presupuesto",
    modulo: "Ventas",
    descripcion: "Se prepara al solicitar autorización de un presupuesto.",
    asunto: "Autorización requerida: presupuesto {{presupuesto_numero}}",
    cuerpo:
      "Hola {{destinatario_nombre}},\n\nSe solicita tu autorización para el presupuesto {{presupuesto_numero}} por {{presupuesto_total}}.\n\n{{enlace_presupuesto}}\n\nGracias.",
    variables: [
      "{{destinatario_nombre}}",
      "{{presupuesto_numero}}",
      "{{presupuesto_total}}",
      "{{enlace_presupuesto}}",
      "{{empresa_nombre}}",
    ],
  },
  {
    codigo: "presupuesto_proveedor",
    nombre: "Envío de presupuesto a proveedor",
    modulo: "Compras",
    descripcion: "Se prepara para solicitar o enviar un presupuesto al proveedor.",
    asunto: "Solicitud de presupuesto {{referencia}}",
    cuerpo:
      "Hola {{proveedor_nombre}},\n\nAdjuntamos la solicitud de presupuesto {{referencia}}.\n\nAgradecemos confirmar disponibilidad, precios y fecha estimada de entrega.\n\nGracias.",
    variables: [
      "{{proveedor_nombre}}",
      "{{referencia}}",
      "{{fecha_entrega}}",
      "{{empresa_nombre}}",
    ],
  },
  {
    codigo: "solicitud_venta",
    nombre: "Solicitud de venta",
    modulo: "Ventas",
    descripcion: "Apartado preparado para el futuro flujo de solicitud de venta.",
    asunto: "Solicitud de venta {{solicitud_numero}}",
    cuerpo:
      "Hola {{destinatario_nombre}},\n\nSe ha preparado la solicitud de venta {{solicitud_numero}}.\n\n{{detalle_solicitud}}\n\nGracias.",
    variables: [
      "{{destinatario_nombre}}",
      "{{solicitud_numero}}",
      "{{detalle_solicitud}}",
      "{{empresa_nombre}}",
    ],
  },
];

function TemplateModal({
  template,
  definition,
  saving,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(() => ({
    id: template?.id || null,
    codigo: definition.codigo,
    nombre: template?.nombre || definition.nombre,
    modulo: template?.modulo || definition.modulo,
    asunto: template?.asunto || definition.asunto,
    cuerpo_texto: template?.cuerpo_texto || definition.cuerpo,
    activo: template?.activo !== false,
    adjuntar_documento: template?.adjuntar_documento !== false,
    incluir_firma_correo: template?.incluir_firma_correo !== false,
    metadata: template?.metadata || {},
  }));

  const insertVariable = (variable) => {
    setForm((current) => ({
      ...current,
      cuerpo_texto: `${current.cuerpo_texto}${current.cuerpo_texto ? " " : ""}${variable}`,
    }));
  };

  return (
    <div className="fixed inset-0 z-[170] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-cyan-600">
              Correo semiautomático
            </p>
            <h3 className="mt-1 text-xl font-black text-slate-950">
              {definition.nombre}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {definition.descripcion}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto text-2xl text-slate-400"
          >
            ×
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">
          <div className="grid gap-5 md:grid-cols-2">
            <label className="md:col-span-2">
              <span className="text-[10px] font-black uppercase text-slate-500">
                Asunto
              </span>
              <input
                value={form.asunto}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    asunto: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-cyan-500"
              />
            </label>

            <label className="md:col-span-2">
              <span className="text-[10px] font-black uppercase text-slate-500">
                Mensaje
              </span>
              <textarea
                value={form.cuerpo_texto}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    cuerpo_texto: event.target.value,
                  }))
                }
                className="mt-2 min-h-[280px] w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm leading-6 outline-none focus:border-cyan-500"
              />
            </label>
          </div>

          <div className="mt-4">
            <p className="text-[10px] font-black uppercase text-slate-500">
              Variables disponibles
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {definition.variables.map((variable) => (
                <button
                  key={variable}
                  type="button"
                  onClick={() => insertVariable(variable)}
                  className="rounded-full bg-violet-50 px-3 py-1.5 text-[10px] font-black text-violet-700 hover:bg-violet-100"
                >
                  {variable}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-xs font-black text-slate-700">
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
              Plantilla activa
            </label>

            <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-xs font-black text-slate-700">
              <input
                type="checkbox"
                checked={form.adjuntar_documento}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    adjuntar_documento: event.target.checked,
                  }))
                }
              />
              Adjuntar documento
            </label>

            <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-xs font-black text-slate-700">
              <input
                type="checkbox"
                checked={form.incluir_firma_correo}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    incluir_firma_correo: event.target.checked,
                  }))
                }
              />
              Incluir firma de correo
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-slate-600"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(form)}
            className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-black text-white disabled:opacity-50"
          >
            {saving ? "Guardando..." : "Guardar plantilla"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CorreosSemiautomaticosPage({
  empresaActiva,
}) {
  const empresaId = empresaIdOf(empresaActiva);
  const [templates, setTemplates] = useState([]);
  const [editingCode, setEditingCode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = async () => {
    if (!empresaId) return;

    setLoading(true);
    setMessage("");

    try {
      await seedEmailTemplates(empresaId, DEFINICIONES);
      setTemplates(await listEmailTemplates(empresaId));
    } catch (error) {
      setMessage(
        error?.message ||
          "No se pudieron cargar las plantillas."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [empresaId]);

  const byCode = useMemo(
    () =>
      Object.fromEntries(
        templates.map((template) => [template.codigo, template])
      ),
    [templates]
  );

  const editingDefinition = DEFINICIONES.find(
    (item) => item.codigo === editingCode
  );

  const save = async (form) => {
    setSaving(true);
    setMessage("");

    try {
      await saveEmailTemplate(empresaId, form);
      await load();
      setEditingCode(null);
      setMessage("Plantilla guardada.");
    } catch (error) {
      setMessage(
        error?.message || "No se pudo guardar la plantilla."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.22em] text-cyan-600">
            Correo
          </p>
          <h2 className="mt-1 text-2xl font-black text-slate-950">
            Correos semiautomáticos
          </h2>
          <p className="mt-2 text-sm font-semibold text-slate-500">
            Cada módulo prepara destinatario, variables y adjunto antes de enviar.
          </p>
        </div>
      </section>

      {message && (
        <div className="rounded-xl bg-cyan-50 px-4 py-3 text-sm font-bold text-cyan-700">
          {message}
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="grid grid-cols-[1fr_170px_110px_90px] gap-3 border-b border-slate-100 bg-slate-50 px-5 py-3 text-[10px] font-black uppercase tracking-wide text-slate-500">
          <span>Plantilla</span>
          <span>Módulo</span>
          <span>Estado</span>
          <span />
        </div>

        <div className="divide-y divide-slate-100">
          {DEFINICIONES.map((definition) => {
            const template = byCode[definition.codigo];
            const active = template?.activo !== false;

            return (
              <div
                key={definition.codigo}
                className="grid grid-cols-[1fr_170px_110px_90px] items-center gap-3 px-5 py-4"
              >
                <div>
                  <p className="text-sm font-black text-slate-950">
                    {definition.nombre}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {definition.descripcion}
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-600">
                  {definition.modulo}
                </span>
                <span
                  className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-black ${
                    active
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {active ? "Activo" : "Inactivo"}
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setEditingCode(definition.codigo)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-black text-slate-700 disabled:opacity-50"
                >
                  Editar
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {editingDefinition && (
        <TemplateModal
          key={editingDefinition.codigo}
          definition={editingDefinition}
          template={byCode[editingDefinition.codigo]}
          saving={saving}
          onClose={() => setEditingCode(null)}
          onSave={save}
        />
      )}
    </div>
  );
}
