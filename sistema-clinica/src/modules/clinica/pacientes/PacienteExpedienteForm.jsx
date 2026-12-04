import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../supabaseClient";
import DatosGeneralesTab from "./components/DatosGeneralesTab";
import FamiliaContactosTab from "./components/FamiliaContactosTab";
import ConsultaTab from "./components/ConsultaTab";
import InformacionPersonalTab from "./components/InformacionPersonalTab";
import QuestionSection from "./components/QuestionSection";
import SectionCard from "./components/SectionCard";
import { EXPEDIENTE_SECTIONS } from "./constants/expedienteQuestions";
import {
  fetchCatalogosClinica,
  fetchContactos,
  fetchFamilias,
} from "./services/clinicaPacientesService";
import { usePacienteExpediente } from "./hooks/usePacienteExpediente";

const tabs = [
  ["generales", "Datos generales"],
  ["familia", "Familia y contactos"],
  ["personal", "Información personal"],
  ["consulta", "Consulta"],
  ["medicos", "Antecedentes médicos"],
  ["odontologia", "Odontología y hábitos"],
  ["adicional", "Información adicional"],
];

function empresaIdFrom(value) {
  return typeof value === "object" ? value?.id : value;
}

export default function PacienteExpedienteForm({
  empresaActiva,
  pacienteId: initialId,
  onBack,
  onSaved,
}) {
  const empresaId = empresaIdFrom(empresaActiva);
  const [tab, setTab] = useState("generales");
  const [catalogos, setCatalogos] = useState({});
  const [contactos, setContactos] = useState([]);
  const [familias, setFamilias] = useState([]);
  const [usuarioId, setUsuarioId] = useState(null);
  const [message, setMessage] = useState("");

  const form = usePacienteExpediente({ empresaId, usuarioId, onSaved });

  useEffect(() => {
    supabase.auth
      .getUser()
      .then(({ data }) => setUsuarioId(data?.user?.id || null));
  }, []);

  useEffect(() => {
    if (!empresaId) return;

    Promise.all([
      fetchCatalogosClinica(empresaId),
      fetchContactos(empresaId),
      fetchFamilias(empresaId),
    ])
      .then(([catalogosData, contactosData, familiasData]) => {
        setCatalogos(catalogosData);
        setContactos(contactosData);
        setFamilias(familiasData);
      })
      .catch((error) => setMessage(error.message));
  }, [empresaId]);

  useEffect(() => {
    if (initialId) form.load(initialId);
    else form.reset();
  }, [initialId]);

  const isEditing = Boolean(form.pacienteId || initialId);
  const pageTitle = isEditing ? "Editar expediente" : "Nuevo expediente";
  const patientTitle = useMemo(
    () => form.paciente.nombre?.trim() || "Paciente sin nombre",
    [form.paciente.nombre],
  );

  const setAnswer = (code, value) => {
    form.setRespuestas((current) => ({ ...current, [code]: value }));
  };

  const save = async () => {
    console.log("🔥 BOTÓN GUARDAR PRESIONADO");
    setMessage("");
    try {
      await form.save();
      setMessage("Expediente guardado correctamente.");
    } catch {
      // El hook ya expone el mensaje detallado.
    }
  };

  const cancel = () => {
    if (form.saving) return;
    onBack?.();
  };

  if (form.loading) {
    return (
      <div className="p-10 text-center font-bold text-slate-500">
        Cargando expediente…
      </div>
    );
  }

  return (
    <div className="min-h-full w-full bg-slate-50 p-4 md:p-5 xl:p-6">
      <div className="w-full max-w-none overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="mb-2 text-[10px] font-black uppercase tracking-[0.28em] text-cyan-700">
              Clínica
            </p>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-2xl font-black text-slate-950">{pageTitle}</h1>
              {isEditing && (
                <span className="truncate text-sm font-semibold text-slate-500">
                  {patientTitle}
                  {form.paciente.codigo ? ` · ${form.paciente.codigo}` : ""}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={cancel}
              disabled={form.saving}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={form.saving}
              onClick={save}
              className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {form.saving ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </header>

        <nav className="overflow-x-auto border-b border-slate-200 px-4 md:px-5">
          <div className="flex min-w-max gap-5">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative px-3 py-3 text-sm font-semibold transition ${
                  tab === id
                    ? "text-slate-950 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-cyan-500"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </nav>

        <main className="p-4 md:p-5">
          {(message || form.error) && (
            <div
              className={`mb-4 rounded-xl border px-4 py-3 text-sm font-bold ${
                form.error || !message.includes("correctamente")
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {form.error || message}
            </div>
          )}

          <div className="grid gap-5">
            {tab === "generales" && (
              <DatosGeneralesTab
                paciente={form.paciente}
                onChange={form.setPaciente}
                catalogos={catalogos}
                fotoFile={form.fotoFile}
                onFotoFileChange={form.setFotoFile}
              />
            )}

            {tab === "familia" && (
              <FamiliaContactosTab
                contactosExpediente={form.contactosExpediente}
                setContactosExpediente={form.setContactosExpediente}
                contactos={contactos}
                familias={familias}
                setFamilias={setFamilias}
                expediente={form.expediente}
                setExpediente={form.setExpediente}
                empresaId={empresaId}
                pacienteId={form.pacienteId || initialId}
                usuarioId={usuarioId}
                relaciones={catalogos.tipo_relacion || []}
              />
            )}

            {tab === "personal" && (
              <InformacionPersonalTab
                expediente={form.expediente}
                setExpediente={form.setExpediente}
              />
            )}

            {tab === "consulta" && (
              <ConsultaTab
                expediente={form.expediente}
                setExpediente={form.setExpediente}
              />
            )}

            {tab === "medicos" && (
              <QuestionSection
                config={EXPEDIENTE_SECTIONS.antecedentes_medicos}
                values={form.respuestas}
                onChange={setAnswer}
              />
            )}

            {tab === "odontologia" &&
              [
                "experiencia_dentista",
                "habitos_orales",
                "habitos_dentales",
                "datos_informativos",
              ].map((key) => (
                <QuestionSection
                  key={key}
                  config={EXPEDIENTE_SECTIONS[key]}
                  values={form.respuestas}
                  onChange={setAnswer}
                />
              ))}

            {tab === "adicional" &&
              [
                "medicamento_actual",
                "alergias",
                "hospitalizacion_accidentes",
                "antecedentes_familiares",
                "pep",
              ].map((key) => (
                <QuestionSection
                  key={key}
                  config={EXPEDIENTE_SECTIONS[key]}
                  values={form.respuestas}
                  onChange={setAnswer}
                />
              ))}

            {tab === "adicional" && (
              <SectionCard title="Observaciones generales">
                <textarea
                  rows={5}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100"
                  value={form.expediente.observaciones || ""}
                  onChange={(event) =>
                    form.setExpediente({
                      ...form.expediente,
                      observaciones: event.target.value,
                    })
                  }
                />
              </SectionCard>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
