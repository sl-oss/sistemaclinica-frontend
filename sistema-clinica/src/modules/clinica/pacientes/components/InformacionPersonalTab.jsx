import SectionCard from "./SectionCard";
const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100";
const fields = [["grado","Grado que cursa"],["colegio","Colegio"],["mascota","Nombre de mascota"],["hobbies","Hobbies"],["programas_favoritos","Programas favoritos"],["deportes","Deportes"],["mejor_amigo","Nombre del mejor amigo"]];
export default function InformacionPersonalTab({ expediente, setExpediente }) {
  const data = expediente.datos_personales || {};
  const set = (key, value) => setExpediente({ ...expediente, datos_personales: { ...data, [key]: value } });
  return <SectionCard title="Información personal y escolar" description="Campos especialmente útiles para pacientes infantiles y adolescentes."><div className="grid gap-4 md:grid-cols-2">{fields.map(([key,label]) => <label key={key}><span className="mb-1.5 block text-xs font-black uppercase text-slate-500">{label}</span><input className={inputClass} value={data[key] || ""} onChange={(e) => set(key,e.target.value)} /></label>)}</div></SectionCard>;
}
