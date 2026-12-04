import { useMemo } from "react";

export default function AceptarInvitacionPage({
  invitacion,
  onSeleccionarEmpresaPendiente,
  onFinalizado,
}) {
  const empresas = useMemo(() => {
    return invitacion?.empresas_autorizadas?.empresas || [];
  }, [invitacion]);

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-5xl">
        <div className="mb-7">
          <p className="text-xs font-black uppercase tracking-[0.3em] text-cyan-600">
            Invitación personalizada
          </p>

          <h1 className="mt-3 text-4xl font-black">Empresas autorizadas</h1>

          <p className="mt-2 text-sm font-semibold text-slate-500">
            Estas empresas fueron creadas para vos. Hacé clic en una empresa
            para completar sus datos y activarla.
          </p>
        </div>

        {empresas.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h2 className="text-2xl font-black">Invitación sin empresas</h2>

            <p className="mt-2 text-sm font-semibold text-slate-500">
              Contactá al administrador para corregir la invitación.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {empresas.map((empresa, index) => (
              <button
                key={`${empresa.nombre}-${index}`}
                type="button"
                onClick={() =>
                  onSeleccionarEmpresaPendiente?.({
                    ...empresa,
                    index,
                  })
                }
                className="group rounded-[2rem] border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:border-cyan-300 hover:shadow-xl"
              >
                <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-500 text-xl font-black text-white">
                  {(empresa.nombre || "E").charAt(0)}
                </div>

                <h2 className="text-xl font-black text-slate-950">
                  {empresa.nombre}
                </h2>

                <p className="mt-2 text-sm font-bold text-slate-500">
                  {empresa.modulos?.length || 0} módulo(s) autorizado(s)
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {(empresa.modulos || []).slice(0, 5).map((modulo) => (
                    <span
                      key={modulo}
                      className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-black text-cyan-700"
                    >
                      {modulo}
                    </span>
                  ))}
                </div>

                <span className="mt-5 inline-flex rounded-2xl bg-slate-950 px-4 py-2 text-sm font-black text-white transition group-hover:bg-cyan-500">
                  Completar datos
                </span>
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={onFinalizado}
          className="mt-7 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 shadow-sm hover:bg-slate-50"
        >
          Completar después
        </button>
      </div>
    </div>
  );
}