import { useCallback, useState } from "react";
import {
  createPaciente,
  loadPacienteExpediente,
  savePacienteExpediente,
  uploadPacienteFoto,
} from "../services/clinicaPacientesService";

export const EMPTY_PATIENT = {
  nombre: "",
  domicilio: "",
  sexo_catalogo_id: "",
  clasificacion_catalogo_id: "",
  fecha_nacimiento: "",
  tipo_sangre_catalogo_id: "",
  perfil_paciente_catalogo_id: "",
  peso_lb: "",
  foto_url: "",
  activo: true,
};

export const EMPTY_EXPEDIENTE = {
  motivo_consulta: "",
  quien_brinda_informacion: "",
  fecha_apertura: new Date().toISOString().slice(0, 10),
  datos_personales: {
    grado: "",
    colegio: "",
    mascota: "",
    hobbies: "",
    programas_favoritos: "",
    deportes: "",
    mejor_amigo: "",
  },
  observaciones: "",
};

export function usePacienteExpediente({ empresaId, usuarioId, onSaved }) {
  const [pacienteId, setPacienteId] = useState(null);
  const [paciente, setPaciente] = useState(EMPTY_PATIENT);
  const [expediente, setExpediente] = useState(EMPTY_EXPEDIENTE);
  const [respuestas, setRespuestas] = useState({});
  const [contactosExpediente, setContactosExpediente] = useState([]);
  const [fotoFile, setFotoFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const reset = useCallback(() => {
    setPacienteId(null);
    setPaciente(EMPTY_PATIENT);
    setExpediente(EMPTY_EXPEDIENTE);
    setRespuestas({});
    setContactosExpediente([]);
    setFotoFile(null);
    setError("");
  }, []);

  const load = useCallback(async (id) => {
    setLoading(true);
    setError("");
    try {
      const data = await loadPacienteExpediente(id);
      setPacienteId(id);
      setPaciente({ ...EMPTY_PATIENT, ...data.paciente });
      setExpediente({
        ...EMPTY_EXPEDIENTE,
        ...data.expediente,
        datos_personales: {
          ...EMPTY_EXPEDIENTE.datos_personales,
          ...(data.expediente.datos_personales || {}),
        },
      });
      setRespuestas(data.respuestas);
      setContactosExpediente(data.contactos);
      setFotoFile(null);
    } catch (loadError) {
      setError(loadError.message || "No se pudo cargar el expediente.");
    } finally {
      setLoading(false);
    }
  }, []);

  const save = useCallback(async () => {
    if (!empresaId) throw new Error("No se detectó la empresa activa.");
    if (!paciente.nombre.trim()) throw new Error("Escribí el nombre del paciente.");

    setSaving(true);
    setError("");

    try {
      let fotoUrl = paciente.foto_url || null;
      if (fotoFile) {
        fotoUrl = await uploadPacienteFoto({
          empresaId,
          pacienteId,
          file: fotoFile,
        });
      }

      const pacientePayload = {
        ...paciente,
        foto_url: fotoUrl,
        peso_lb: paciente.peso_lb === "" ? null : Number(paciente.peso_lb),
        sexo_catalogo_id: paciente.sexo_catalogo_id || null,
        clasificacion_catalogo_id: paciente.clasificacion_catalogo_id || null,
        tipo_sangre_catalogo_id: paciente.tipo_sangre_catalogo_id || null,
        perfil_paciente_catalogo_id:
          paciente.perfil_paciente_catalogo_id || null,
        fecha_nacimiento: paciente.fecha_nacimiento || null,
      };

      console.log("========== SAVE ==========");
console.log("Expediente completo:", expediente);
console.log("Metadata:", expediente.metadata);
console.log("Familia que se enviará:", expediente.metadata?.familia_id);

      const payload = {
        empresaId,
        pacienteId,
        paciente: pacientePayload,
        expediente,
        respuestas,
        contactos: contactosExpediente,
        usuarioId,
      };

      const saved = pacienteId
        ? (await savePacienteExpediente(payload), { id: pacienteId })
        : await createPaciente(payload);

      setPaciente((current) => ({ ...current, foto_url: fotoUrl }));
      setFotoFile(null);
      setPacienteId(saved.id);
      onSaved?.(saved.id);
      return saved;
    } catch (saveError) {
      setError(saveError.message || "No se pudo guardar el expediente.");
      throw saveError;
    } finally {
      setSaving(false);
    }
  }, [
    empresaId,
    usuarioId,
    pacienteId,
    paciente,
    expediente,
    respuestas,
    contactosExpediente,
    fotoFile,
    onSaved,
  ]);

  return {
    pacienteId,
    paciente,
    setPaciente,
    expediente,
    setExpediente,
    respuestas,
    setRespuestas,
    contactosExpediente,
    setContactosExpediente,
    fotoFile,
    setFotoFile,
    loading,
    saving,
    error,
    reset,
    load,
    save,
  };
}
