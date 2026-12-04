import { YES_NO, YES_NO_NS } from "../constants/expedienteQuestions";

export default function YesNoQuestion({ label, value = "", onChange, allowUnknown = false }) {
  const options = allowUnknown ? YES_NO_NS : YES_NO;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 md:flex-row md:items-center md:justify-between">
      <span className="text-sm font-semibold leading-5 text-slate-700">{label}</span>
      <div className="flex shrink-0 flex-wrap gap-2">
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              className={`rounded-lg border px-3 py-2 text-xs font-black transition ${
                selected
                  ? "border-cyan-600 bg-cyan-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:border-cyan-300 hover:text-cyan-700"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
