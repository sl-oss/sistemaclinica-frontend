const PLANES_TEMPORALES = [
  {
    codigo: "basico_clinica",
    nombre: "Clínica Básica",
    precio: "$29",
    descripcion: "Para clínicas que quieren iniciar con pacientes y agenda.",
    modulos: ["Pacientes", "Citas", "Confirmación básica", "Dashboard"],
    recomendado: false,
  },
  {
    codigo: "clinica_caja",
    nombre: "Clínica + Caja",
    precio: "$49",
    descripcion: "Para clínicas que ya necesitan controlar cobros y operación diaria.",
    modulos: ["Todo Clínica Básica", "Caja diaria", "Métodos de pago", "Reportes"],
    recomendado: true,
  },
  {
    codigo: "erp_total",
    nombre: "ERP Total",
    precio: "$99",
    descripcion: "Para empresas que quieren operación, finanzas y administración completa.",
    modulos: ["Clínica", "Caja", "Compras", "Bancos", "Contabilidad", "RRHH"],
    recomendado: false,
  },
];

export default function PlanesPage({ onSelectPlan }) {
  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 text-center">
          <p className="text-xs font-black uppercase tracking-[0.3em] text-cyan-600">
            Elegí tu plan
          </p>
          <h1 className="mt-3 text-4xl font-black">Activá tu ERP</h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm font-semibold text-slate-500">
            El plan define qué módulos tendrá disponible tu empresa.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {PLANES_TEMPORALES.map((plan) => (
            <article
              key={plan.codigo}
              className={`relative rounded-[2rem] border bg-white p-6 shadow-sm ${
                plan.recomendado
                  ? "border-cyan-300 ring-4 ring-cyan-100"
                  : "border-slate-200"
              }`}
            >
              {plan.recomendado && (
                <div className="absolute right-5 top-5 rounded-full bg-cyan-500 px-3 py-1 text-xs font-black text-white">
                  Recomendado
                </div>
              )}

              <h2 className="text-2xl font-black">{plan.nombre}</h2>
              <p className="mt-2 min-h-12 text-sm font-semibold text-slate-500">
                {plan.descripcion}
              </p>

              <div className="mt-5 flex items-end gap-1">
                <strong className="text-4xl font-black">{plan.precio}</strong>
                <span className="pb-2 text-sm font-bold text-slate-400">/mes</span>
              </div>

              <ul className="mt-6 grid gap-3">
                {plan.modulos.map((modulo) => (
                  <li key={modulo} className="flex items-center gap-2 text-sm font-bold text-slate-600">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-100 text-xs text-emerald-700">
                      ✓
                    </span>
                    {modulo}
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => onSelectPlan?.(plan)}
                className="mt-7 h-12 w-full rounded-2xl bg-slate-950 font-black text-white shadow-lg hover:bg-slate-800"
              >
                Elegir plan
              </button>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
