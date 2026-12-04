import SectionCard from "./SectionCard";
import PacientePhotoField from "./PacientePhotoField";

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100";

const Field = ({ label, children }) => (
  <label className="block">
    <span className="mb-1.5 block text-xs font-black uppercase tracking-wide text-slate-500">
      {label}
    </span>
    {children}
  </label>
);

function calculateAge(date) {
  if (!date) return "";
  const birth = new Date(`${date}T00:00:00`);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const month = today.getMonth() - birth.getMonth();
  if (month < 0 || (month === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age >= 0 ? age : "";
}

export default function DatosGeneralesTab({
  paciente,
  onChange,
  catalogos,
  fotoFile,
  onFotoFileChange,
}) {
  const set = (key, value) => onChange({ ...paciente, [key]: value });

  const handlePhotoChange = (file, options = {}) => {
    onFotoFileChange(file);
    if (options.remove) set("foto_url", "");
  };

  return (
    <SectionCard
      title="Datos del paciente"
      description="El código se genera automáticamente a partir del nombre y la secuencia de la empresa."
    >
      <div className="grid gap-5 lg:grid-cols-[180px_minmax(0,1fr)]">
        <PacientePhotoField
          paciente={paciente}
          file={fotoFile}
          onFileChange={handlePhotoChange}
        />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Field label="Código automático">
            <input
              className={`${inputClass} bg-slate-100`}
              value={paciente.codigo || "Se generará al guardar"}
              disabled
            />
          </Field>

          <Field label="Nombres">
            <input
              className={inputClass}
              value={paciente.nombre || ""}
              onChange={(event) => set("nombre", event.target.value)}
            />
          </Field>

          <Field label="Sexo">
            <select
              className={inputClass}
              value={paciente.sexo_catalogo_id || ""}
              onChange={(event) => set("sexo_catalogo_id", event.target.value)}
            >
              <option value="">Seleccionar</option>
              {(catalogos.sexo || []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nombre}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Clasificación">
            <select
              className={inputClass}
              value={paciente.clasificacion_catalogo_id || ""}
              onChange={(event) =>
                set("clasificacion_catalogo_id", event.target.value)
              }
            >
              <option value="">Seleccionar</option>
              {(catalogos.clasificacion_paciente || []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nombre}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Fecha de nacimiento">
            <input
              type="date"
              className={inputClass}
              value={paciente.fecha_nacimiento || ""}
              onChange={(event) => set("fecha_nacimiento", event.target.value)}
            />
          </Field>

          <Field label="Edad automática">
            <input
              className={`${inputClass} bg-slate-100`}
              value={calculateAge(paciente.fecha_nacimiento)}
              disabled
            />
          </Field>

          <Field label="Tipo de sangre">
            <select
              className={inputClass}
              value={paciente.tipo_sangre_catalogo_id || ""}
              onChange={(event) =>
                set("tipo_sangre_catalogo_id", event.target.value)
              }
            >
              <option value="">Seleccionar</option>
              {(catalogos.tipo_sangre || []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nombre}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Peso (lb)">
            <input
              type="number"
              min="0"
              step="0.01"
              className={inputClass}
              value={paciente.peso_lb ?? ""}
              onChange={(event) => set("peso_lb", event.target.value)}
            />
          </Field>

          <Field label="Perfil">
            <select
              className={inputClass}
              value={paciente.perfil_paciente_catalogo_id || ""}
              onChange={(event) =>
                set("perfil_paciente_catalogo_id", event.target.value)
              }
            >
              <option value="">Seleccionar</option>
              {(catalogos.perfil_paciente || []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nombre}
                </option>
              ))}
            </select>
          </Field>

          <div className="md:col-span-2 xl:col-span-3">
            <Field label="Domicilio">
              <textarea
                rows={3}
                className={inputClass}
                value={paciente.domicilio || ""}
                onChange={(event) => set("domicilio", event.target.value)}
              />
            </Field>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
