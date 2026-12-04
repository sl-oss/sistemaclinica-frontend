import YesNoQuestion from "./YesNoQuestion";

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100";

export default function DynamicQuestion({ question, values, onChange }) {
  const dependency = question.dependsOn;
  if (dependency && values[dependency.codigo] !== dependency.value) return null;

  const value = values[question.codigo] ?? "";
  if (question.tipo === "si_no" || question.tipo === "si_no_ns") {
    return (
      <YesNoQuestion
        label={question.etiqueta}
        value={value}
        allowUnknown={question.tipo === "si_no_ns"}
        onChange={(next) => onChange(question.codigo, next)}
      />
    );
  }

  return (
    <label className="block rounded-xl border border-slate-200 bg-slate-50/50 p-4">
      <span className="mb-2 block text-sm font-semibold text-slate-700">{question.etiqueta}</span>
      {question.tipo === "textarea" ? (
        <textarea rows={4} className={inputClass} value={value} onChange={(e) => onChange(question.codigo, e.target.value)} />
      ) : question.tipo === "select" ? (
        <select className={inputClass} value={value} onChange={(e) => onChange(question.codigo, e.target.value)}>
          <option value="">Seleccionar</option>
          {(question.options || []).map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : (
        <input type={question.tipo === "date" ? "date" : "text"} className={inputClass} value={value} onChange={(e) => onChange(question.codigo, e.target.value)} />
      )}
    </label>
  );
}
