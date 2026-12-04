import Header from "./Header";

export default function ERPLayout({
  children,
  pantallaActiva = "dashboard",
  onCambiarPantalla = () => {},
  empresaActiva = null,
  empresas = [],
  empresasSeleccionadas = [],
  onCambiarEmpresas = () => {},
  usuario = null,
  rolActivo = "owner",
  modulosActivos = [],
  onLogout = () => {},
}) {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <Header
        pantallaActiva={pantallaActiva}
        onCambiarPantalla={onCambiarPantalla}
        empresaActiva={empresaActiva}
        empresas={empresas}
        empresasSeleccionadas={empresasSeleccionadas}
        onCambiarEmpresas={onCambiarEmpresas}
        usuario={usuario}
        rolActivo={rolActivo}
        modulosActivos={modulosActivos}
        onLogout={onLogout}
      />

      <main className="min-h-screen">
        <section className="px-4 pb-8 pt-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1600px]">{children}</div>
        </section>
      </main>
    </div>
  );
}
