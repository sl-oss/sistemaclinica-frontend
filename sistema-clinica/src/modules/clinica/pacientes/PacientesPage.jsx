import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../supabaseClient";
import PacienteExpedienteForm from "./PacienteExpedienteForm";
import { fetchPacientes } from "./services/clinicaPacientesService";
import ActionMenu from "./components/ActionMenu";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

function getAge(date) {
  if (!date) return "—";

  const birthDate = new Date(`${date}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return "—";

  const today = new Date();
  let years = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birthDate.getDate())
  ) {
    years -= 1;
  }

  return `${years} años`;
}

function getInitials(name) {
  const words = String(name || "P")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!words.length) return "P";
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function stripPatientForDuplicate(patient) {
  return {
    empresa_id: patient.empresa_id,
    nombre: `${patient.nombre || "Paciente"} (copia)`,
    domicilio: patient.domicilio || null,
    sexo_catalogo_id: patient.sexo_catalogo_id || null,
    clasificacion_catalogo_id: patient.clasificacion_catalogo_id || null,
    fecha_nacimiento: patient.fecha_nacimiento || null,
    tipo_sangre_catalogo_id: patient.tipo_sangre_catalogo_id || null,
    perfil_paciente_catalogo_id: patient.perfil_paciente_catalogo_id || null,
    peso_lb: patient.peso_lb ?? null,
    foto_url: patient.foto_url || null,
    activo: true,
    metadata: patient.metadata || {},
    creado_por: patient.creado_por || null,
    actualizado_por: patient.actualizado_por || null,
  };
}

function IconEdit() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.1 2.1 0 0 1 2.97 2.97L8.25 18.04 4 19l.96-4.25L16.862 3.487Z" />
    </svg>
  );
}

function IconCopy() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <rect x="8" y="8" width="11" height="11" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </svg>
  );
}

function IconStatus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <circle cx="12" cy="12" r="8" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5" />
    </svg>
  );
}

export default function PacientesPage({ empresaActiva }) {
  const empresaId = getEmpresaId(empresaActiva);

  const [view, setView] = useState("list");
  const [selectedId, setSelectedId] = useState(null);
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [ageFilter, setAgeFilter] = useState("todos");
  const [actionId, setActionId] = useState(null);

  const load = async () => {
    if (!empresaId) {
      setPatients([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const data = await fetchPacientes(empresaId);
      setPatients(data || []);
      setError("");
    } catch (loadError) {
      console.error(loadError);
      setError(loadError?.message || "No se pudieron cargar los expedientes.");
      setPatients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [empresaId]);

  const filteredPatients = useMemo(() => {
    const query = search.trim().toLowerCase();

    return patients.filter((patient) => {
      const birthDate = patient.fecha_nacimiento
        ? new Date(`${patient.fecha_nacimiento}T00:00:00`)
        : null;

      let years = null;
      if (birthDate && !Number.isNaN(birthDate.getTime())) {
        const today = new Date();
        years = today.getFullYear() - birthDate.getFullYear();
        const monthDifference = today.getMonth() - birthDate.getMonth();
        if (
          monthDifference < 0 ||
          (monthDifference === 0 && today.getDate() < birthDate.getDate())
        ) {
          years -= 1;
        }
      }

      if (ageFilter === "menores" && (years === null || years >= 18)) return false;
      if (ageFilter === "adultos" && (years === null || years < 18)) return false;
      if (!query) return true;

      return [patient.codigo, patient.nombre, patient.domicilio]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [patients, search, ageFilter]);

  const totalMenores = useMemo(
    () => patients.filter((patient) => getAge(patient.fecha_nacimiento) !== "—" && Number.parseInt(getAge(patient.fecha_nacimiento), 10) < 18).length,
    [patients]
  );

  const totalAdultos = useMemo(
    () => patients.filter((patient) => getAge(patient.fecha_nacimiento) !== "—" && Number.parseInt(getAge(patient.fecha_nacimiento), 10) >= 18).length,
    [patients]
  );

  const openForm = (patientId = null) => {
    setSelectedId(patientId);
    setView("form");
  };

  const duplicatePatient = async (patient) => {
    if (!patient?.id || actionId) return;

    const accepted = window.confirm(
      `¿Duplicar el expediente de ${patient.nombre || "este paciente"}?`
    );
    if (!accepted) return;

    setActionId(patient.id);
    setError("");

    try {
      const { data: duplicatedPatient, error: patientError } = await supabase
        .schema("erp_clinica")
        .from("pacientes")
        .insert(stripPatientForDuplicate(patient))
        .select("*")
        .single();

      if (patientError) throw patientError;

      const [{ data: sourceExpediente }, { data: targetExpediente }] = await Promise.all([
        supabase
          .schema("erp_clinica")
          .from("expedientes")
          .select("*")
          .eq("paciente_id", patient.id)
          .order("numero_version", { ascending: false })
          .limit(1)
          .maybeSingle()
          .then(({ data, error }) => {
            if (error) throw error;
            return { data };
          }),
        supabase
          .schema("erp_clinica")
          .from("expedientes")
          .select("*")
          .eq("paciente_id", duplicatedPatient.id)
          .order("numero_version", { ascending: false })
          .limit(1)
          .maybeSingle()
          .then(({ data, error }) => {
            if (error) throw error;
            return { data };
          }),
      ]);

      if (sourceExpediente && targetExpediente) {
        const { error: updateExpedienteError } = await supabase
          .schema("erp_clinica")
          .from("expedientes")
          .update({
            motivo_consulta: sourceExpediente.motivo_consulta || null,
            quien_brinda_informacion: sourceExpediente.quien_brinda_informacion || null,
            datos_personales: sourceExpediente.datos_personales || {},
            estado: "borrador",
            observaciones: sourceExpediente.observaciones || null,
            metadata: sourceExpediente.metadata || {},
          })
          .eq("id", targetExpediente.id);

        if (updateExpedienteError) throw updateExpedienteError;

        const [{ data: answers, error: answersError }, { data: contacts, error: contactsError }] = await Promise.all([
          supabase
            .schema("erp_clinica")
            .from("expediente_respuestas")
            .select("pregunta_codigo,seccion,respuesta,respuesta_boolean,respuesta_fecha,respuesta_numero,detalle,metadata")
            .eq("expediente_id", sourceExpediente.id),
          supabase
            .schema("erp_clinica")
            .from("expediente_contactos")
            .select("tipo,contacto_id,nombre_manual,telefono_manual,celular_manual,correo_manual,relacion,es_principal,observaciones,metadata")
            .eq("expediente_id", sourceExpediente.id),
        ]);

        if (answersError) throw answersError;
        if (contactsError) throw contactsError;

        if (answers?.length) {
          const { error: insertAnswersError } = await supabase
            .schema("erp_clinica")
            .from("expediente_respuestas")
            .insert(
              answers.map((answer) => ({
                ...answer,
                empresa_id: duplicatedPatient.empresa_id,
                expediente_id: targetExpediente.id,
              }))
            );
          if (insertAnswersError) throw insertAnswersError;
        }

        if (contacts?.length) {
          const { error: insertContactsError } = await supabase
            .schema("erp_clinica")
            .from("expediente_contactos")
            .insert(
              contacts.map((contact) => ({
                ...contact,
                empresa_id: duplicatedPatient.empresa_id,
                expediente_id: targetExpediente.id,
              }))
            );
          if (insertContactsError) throw insertContactsError;
        }
      }

      await load();
      openForm(duplicatedPatient.id);
    } catch (actionError) {
      console.error(actionError);
      setError(actionError?.message || "No se pudo duplicar el expediente.");
    } finally {
      setActionId(null);
    }
  };

  const togglePatientStatus = async (patient) => {
    if (!patient?.id || actionId) return;

    setActionId(patient.id);
    setError("");

    try {
      const { error: updateError } = await supabase
        .schema("erp_clinica")
        .from("pacientes")
        .update({ activo: !patient.activo })
        .eq("id", patient.id)
        .eq("empresa_id", empresaId);

      if (updateError) throw updateError;
      await load();
    } catch (actionError) {
      console.error(actionError);
      setError(actionError?.message || "No se pudo cambiar el estado del paciente.");
    } finally {
      setActionId(null);
    }
  };

  const deletePatient = async (patient) => {
    if (!patient?.id || actionId) return;

    const accepted = window.confirm(
      `¿Eliminar definitivamente a ${patient.nombre || "este paciente"} y todo su expediente? Esta acción no se puede deshacer.`
    );
    if (!accepted) return;

    setActionId(patient.id);
    setError("");

    try {
      const { error: deleteError } = await supabase
        .schema("erp_clinica")
        .from("pacientes")
        .delete()
        .eq("id", patient.id)
        .eq("empresa_id", empresaId);

      if (deleteError) throw deleteError;
      await load();
    } catch (actionError) {
      console.error(actionError);
      setError(actionError?.message || "No se pudo eliminar el paciente.");
    } finally {
      setActionId(null);
    }
  };

  if (view === "form") {
    return (
      <PacienteExpedienteForm
        empresaActiva={empresaActiva}
        pacienteId={selectedId}
        onBack={() => {
          setView("list");
          load();
        }}
        onSaved={() => load()}
      />
    );
  }

  return (
    <div className="space-y-3">
      <section className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center">
          <div className="shrink-0">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Clínica
            </p>
            <h1 className="text-2xl font-black text-slate-950">Expedientes clínicos</h1>
          </div>

          <div className="relative flex min-w-0 flex-1 items-center border-b-2 border-slate-200 transition-colors focus-within:border-cyan-500 lg:max-w-[440px]">
            {ageFilter !== "todos" && (
              <span className="ml-1 flex shrink-0 items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-black text-cyan-700">
                {ageFilter === "menores" ? "Menores" : "Adultos"}
                <button type="button" onClick={() => setAgeFilter("todos")} className="text-cyan-500 hover:text-cyan-900" aria-label="Quitar filtro">×</button>
              </span>
            )}

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onFocus={() => setFilterOpen(true)}
              placeholder="Buscar código, paciente o domicilio..."
              className="min-w-[160px] flex-1 bg-transparent px-2 py-1.5 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
            />

            <button type="button" onClick={() => setFilterOpen((current) => !current)} className="px-2 text-slate-400 hover:text-slate-700" aria-label="Mostrar filtros">
              <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 transition-transform ${filterOpen ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {filterOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setFilterOpen(false)} />
                <div className="absolute left-0 top-full z-30 mt-1 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                  {[
                    ["todos", "Todos los pacientes"],
                    ["menores", "Menores de edad"],
                    ["adultos", "Pacientes adultos"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        setAgeFilter(value);
                        setFilterOpen(false);
                      }}
                      className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold ${ageFilter === value ? "bg-cyan-50 font-black text-cyan-700" : "text-slate-700 hover:bg-slate-50"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end">
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-black text-slate-700">{filteredPatients.length} visibles</span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700">{totalMenores} menores</span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-black text-slate-600">{totalAdultos} adultos</span>
            <button type="button" onClick={() => openForm(null)} className="ml-1 h-10 rounded-xl bg-slate-950 px-4 text-sm font-black text-white shadow-sm transition hover:bg-slate-800">+ Nuevo expediente</button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div>
      )}

      <section className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto rounded-2xl">
          <table className="min-w-full border-collapse">
            <thead>
              <tr className="bg-slate-950 text-white">
                <th className="rounded-tl-2xl px-3 py-2.5 text-left text-xs font-black">Código</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Paciente</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Edad</th>
                <th className="px-3 py-2.5 text-left text-xs font-black">Domicilio</th>
                <th className="rounded-tr-2xl px-3 py-2.5 text-right text-xs font-black">Acción</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm font-black text-slate-400">Cargando expedientes...</td>
                </tr>
              ) : (
                filteredPatients.map((patient) => (
                  <tr key={patient.id} className={`transition hover:bg-slate-50 ${patient.activo === false ? "bg-slate-50/70 opacity-70" : "bg-white"}`}>
                    <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                      <button type="button" onClick={() => openForm(patient.id)} className="text-left text-sm font-black text-cyan-700 hover:text-cyan-900">{patient.codigo || "—"}</button>
                    </td>

                    <td className="min-w-[240px] px-3 py-3.5 align-middle">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-cyan-200 bg-cyan-50 text-sm font-black text-cyan-700">
                          {patient.foto_url ? (
                            <img
                              src={patient.foto_url}
                              alt={`Foto de ${patient.nombre || "paciente"}`}
                              className="h-full w-full object-cover"
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                                const fallback = event.currentTarget.nextElementSibling;
                                if (fallback) fallback.style.display = "flex";
                              }}
                            />
                          ) : null}
                          <span
                            className={`h-full w-full items-center justify-center ${patient.foto_url ? "hidden" : "flex"}`}
                          >
                            {getInitials(patient.nombre)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-black text-slate-950">{patient.nombre || "Paciente sin nombre"}</p>
                          <p className="mt-0.5 text-xs font-semibold text-slate-400">{patient.activo === false ? "Inactivo" : "Expediente clínico"}</p>
                        </div>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-3 py-3.5 text-sm font-semibold text-slate-600 align-middle">{getAge(patient.fecha_nacimiento)}</td>
                    <td className="min-w-[260px] px-3 py-3.5 text-sm font-semibold text-slate-600 align-middle">{patient.domicilio || "Sin domicilio"}</td>

                    <td className="relative whitespace-nowrap px-3 py-3.5 text-right align-middle">
                      <ActionMenu
                        disabled={actionId === patient.id}
                        loading={actionId === patient.id}
                        ariaLabel={`Acciones de ${patient.nombre || "paciente"}`}
                      >
                        <button type="button" onClick={() => openForm(patient.id)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><IconEdit /></span>
                          Ver / editar
                        </button>

                        <button type="button" onClick={() => duplicatePatient(patient)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-violet-600 transition hover:bg-violet-50">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600"><IconCopy /></span>
                          Duplicar
                        </button>

                        <button type="button" onClick={() => togglePatientStatus(patient)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><IconStatus /></span>
                          {patient.activo === false ? "Activar" : "Desactivar"}
                        </button>

                        <div className="my-1 border-t border-slate-100" />

                        <button type="button" onClick={() => deletePatient(patient)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600"><IconTrash /></span>
                          Eliminar
                        </button>
                      </ActionMenu>
                    </td>
                  </tr>
                ))
              )}

              {!loading && filteredPatients.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm font-black text-slate-400">No hay expedientes para mostrar.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
