const navigation = [
  {
    title: "Inicio",
    items: [{ key: "dashboard", label: "Dashboard", icon: "⌘", module: "core" }],
  },
  {
    title: "Montekido",
    module: "montekido",
    items: [
      { key: "montekido_dashboard", label: "Agenda semanal", icon: "⌘", module: "montekido" },
      { key: "montekido_pacientes", label: "Pacientes", icon: "☻", module: "montekido" },
      { key: "montekido_familias", label: "Familias", icon: "👨‍👩‍👧", module: "montekido" },
      { key: "montekido_terapeutas", label: "Terapeutas", icon: "✦", module: "montekido" },
      { key: "montekido_terapias", label: "Terapias", icon: "◎", module: "montekido" },
      { key: "montekido_planes", label: "Planes", icon: "▣", module: "montekido" },
      { key: "montekido_sesiones", label: "Sesiones", icon: "◷", module: "montekido" },
      { key: "montekido_evaluaciones", label: "Evaluaciones", icon: "◇", module: "montekido" },
      { key: "montekido_cobros", label: "Cobros", icon: "$", module: "montekido" },
      { key: "montekido_comisiones", label: "Pago terapeutas", icon: "↗", module: "montekido" },
      { key: "montekido_notificaciones", label: "Notificaciones", icon: "🔔", module: "montekido" },
      { key: "montekido_configuracion", label: "Configuración", icon: "⚙", module: "montekido" },
    ],
  },
  {
    title: "Clínica",
    items: [
      { key: "pacientes", label: "Pacientes", icon: "☻", module: "pacientes" },
      { key: "citas", label: "Citas", icon: "◷", module: "citas" },
      { key: "atencion_clinica", label: "Atención clínica", icon: "✦", module: "atencion_clinica" },
    ],
  },
  {
    title: "Finanzas",
    items: [
      { key: "caja", label: "Caja diaria", icon: "$", module: "caja" },
      { key: "caja_chica", label: "Caja chica", icon: "◉", module: "caja_chica" },
      { key: "deudas", label: "Cuentas por cobrar", icon: "↗", module: "deudas" },
      { key: "compras", label: "Compras", icon: "▤", module: "compras" },
      { key: "bancos", label: "Bancos", icon: "▥", module: "bancos" },
      { key: "contabilidad", label: "Contabilidad", icon: "Σ", module: "contabilidad" },
    ],
  },
  {
    title: "Administración",
    items: [
      { key: "usuarios", label: "Usuarios y accesos", icon: "⚙", module: "usuarios" },
      { key: "rrhh", label: "RRHH", icon: "♙", module: "rrhh" },
      { key: "reportes", label: "Reportes", icon: "▧", module: "reportes" },
      { key: "configuracion", label: "Configuración", icon: "⚙", module: "configuracion" },
    ],
  },
];

function moduleIsEnabled(module, modulosActivos) {
  if (module === "core") return true;
  if (!modulosActivos?.length) return false;
  return modulosActivos.includes(module);
}

export default function Sidebar({
  pantallaActiva,
  onCambiarPantalla,
  modulosActivos = [],
  empresaNombre,
  rolActivo,
  usuario,
  uiState,
}) {
  const { sidebarOpen, setSidebarOpen, sidebarCompact, setSidebarCompact } = uiState;

  const nombreUsuario =
    usuario?.user_metadata?.nombre ||
    usuario?.user_metadata?.name ||
    usuario?.email?.split("@")?.[0] ||
    "Usuario";

  const correoUsuario = usuario?.email || "Sin correo";

  const handleClick = (key) => {
    onCambiarPantalla(key);
    setSidebarOpen(false);
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex transform flex-col border-r border-white/10 bg-slate-950/90 shadow-2xl shadow-cyan-950/20 backdrop-blur-2xl transition-all duration-300 lg:translate-x-0 ${
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      } ${sidebarCompact ? "lg:w-24" : "lg:w-80"} w-80`}
    >
      <div className="flex h-20 items-center gap-3 border-b border-white/10 px-5">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-500 font-black text-white shadow-lg shadow-cyan-500/20">
          {empresaNombre?.charAt(0)?.toUpperCase() || "E"}
        </div>

        {!sidebarCompact && (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">ERP Administrativo</p>
            <p className="truncate text-xs text-slate-400">{empresaNombre}</p>
          </div>
        )}

        <button
          onClick={() => setSidebarCompact(!sidebarCompact)}
          className="ml-auto hidden rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/10 lg:block"
        >
          {sidebarCompact ? "→" : "←"}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        {navigation.map((section) => {
          const visibleItems = section.items.filter((item) =>
            moduleIsEnabled(item.module, modulosActivos)
          );

          if (!visibleItems.length) return null;

          return (
            <div key={section.title} className="mb-5">
              {!sidebarCompact && (
                <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.22em] text-slate-500">
                  {section.title}
                </p>
              )}

              <div className="space-y-1">
                {visibleItems.map((item) => {
                  const active = pantallaActiva === item.key;

                  return (
                    <button
                      key={item.key}
                      onClick={() => handleClick(item.key)}
                      className={`group flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm transition-all ${
                        active
                          ? "bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/20"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-base ${
                          active ? "bg-slate-950/10" : "bg-white/5"
                        }`}
                      >
                        {item.icon}
                      </span>

                      {!sidebarCompact && <span className="font-medium">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-4">
          {!sidebarCompact ? (
            <>
              <p className="text-xs text-slate-400">Usuario</p>
              <p className="mt-1 truncate font-semibold text-white">{nombreUsuario}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-400">{correoUsuario}</p>

              <div className="my-4 h-px bg-white/10" />

              <p className="text-xs text-slate-400">Rol activo</p>
              <p className="mt-1 font-semibold text-white">{rolActivo || "Sin rol"} 👑</p>
            </>
          ) : (
            <p className="text-center text-xs font-bold text-cyan-300">
              {rolActivo?.slice(0, 2) || "--"}
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}