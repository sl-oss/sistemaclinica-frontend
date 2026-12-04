export default function InvitacionRequeridaPage({
  onGoLogin,
}) {
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-slate-950 px-4 text-white">
      {/* FONDO */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-10 h-96 w-96 rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="absolute top-20 right-0 h-[32rem] w-[32rem] rounded-full bg-violet-500/20 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl" />
      </div>

      {/* CARD */}
      <div className="relative w-full max-w-5xl overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/10 shadow-2xl backdrop-blur-2xl">
        <div className="grid lg:grid-cols-2">
          {/* IZQUIERDA */}
          <div className="flex flex-col justify-center p-10 lg:p-14">
            <p className="text-xs font-black uppercase tracking-[0.35em] text-cyan-300">
              ERP PRIVADO
            </p>

            <h1 className="mt-5 text-5xl font-black leading-tight">
  Sistema
  <span className="bg-gradient-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">
    {" "}
    financiero y administrativo
  </span>
</h1>

<p className="mt-6 text-base font-medium leading-relaxed text-slate-300">
  Plataforma con desarrollos personalizados para empresas y grupos
  multiempresa.
  <br />
  <br />
  Incluye:
</p>

            <div className="mt-6 grid gap-3 text-sm font-bold text-slate-200">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                ✅ Desarrollos personalizados en base a tus necesidades
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                ✅ Caja diaria y bancos
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                ✅ Contabilidad y reportes
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                ✅ Multiempresa, multiusuarios y permisos avanzados
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                ✅ Facturación electrónica integrada
              </div>
            </div>
          </div>

          {/* DERECHA */}
          <div className="flex flex-col justify-center border-t border-white/10 bg-black/20 p-10 lg:border-l lg:border-t-0 lg:p-14">
            <div className="mx-auto grid h-24 w-24 place-items-center rounded-[2rem] bg-gradient-to-br from-cyan-400 to-violet-500 text-5xl shadow-2xl">
              🔐
            </div>

            <h2 className="mt-7 text-center text-4xl font-black">
              Acceso privado
            </h2>

            <p className="mt-4 text-center text-base font-medium leading-relaxed text-slate-300">
              Este sistema funciona mediante activación personalizada.
              <br />
              Contactanos para habilitar:
            </p>

            <div className="mt-7 grid gap-3">
              <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/10 px-5 py-4 text-sm font-bold text-cyan-100">
                • Empresas autorizadas
              </div>

              <div className="rounded-2xl border border-violet-400/20 bg-violet-400/10 px-5 py-4 text-sm font-bold text-violet-100">
                • Usuarios y accesos
              </div>

              <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-5 py-4 text-sm font-bold text-emerald-100">
                • Módulos personalizados
              </div>
            </div>

            <div className="mt-8 grid gap-3">
              <a
  href="https://wa.me/50375737886?text=Hola,%20quiero%20informaci%C3%B3n%20sobre%20el%20ERP%20financiero%20y%20administrativo."
  target="_blank"
  rel="noreferrer"
  className="grid h-14 place-items-center rounded-2xl bg-gradient-to-r from-cyan-400 to-violet-500 text-sm font-black text-white shadow-xl transition hover:scale-[1.02]"
>
  Contactar por WhatsApp
</a>

              <a
  href="https://mail.google.com/mail/?view=cm&fs=1&to=edsonmorales000@gmail.com&su=Informaci%C3%B3n%20ERP%20Financiero&body=Hola,%20quiero%20informaci%C3%B3n%20sobre%20el%20ERP%20financiero%20y%20administrativo."
  target="_blank"
  rel="noreferrer"
  className="grid h-14 place-items-center rounded-2xl border border-white/10 bg-white/10 text-sm font-black text-white transition hover:bg-white/20"
>
  Solicitar información
</a>

<button
  type="button"
  onClick={onGoLogin}
  className="grid h-14 place-items-center rounded-2xl border border-white/10 bg-white/5 text-sm font-black text-slate-300 transition hover:bg-white/10 hover:text-white"
>
  Volver al login
</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}