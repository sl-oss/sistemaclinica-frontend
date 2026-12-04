import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

const TABS = [
  { id: "perfil", label: "Perfil", icon: "👤" },
  { id: "preferencias", label: "Preferencias", icon: "🌐" },
  { id: "privada", label: "Información privada", icon: "🔒" },
  { id: "seguridad", label: "Seguridad", icon: "🛡️" },
];

const IDIOMAS = [
  { value: "es", label: "Español" },
  { value: "en", label: "English" },
];

export default function UserSettingsModal({
  open = false,
  usuario = null,
  rolActivo = "",
  onClose = () => {},
  onSave = () => {},
  perfilInicial = null,
  cargando = false,
  mensaje = "",
}) {
  const nombreInicial =
    usuario?.user_metadata?.nombre ||
    usuario?.user_metadata?.name ||
    usuario?.email?.split("@")?.[0] ||
    "Usuario";

  const [tab, setTab] = useState("perfil");
  const [fotoPreview, setFotoPreview] = useState("");
  const [form, setForm] = useState({
    nombre: nombreInicial,
    correo: usuario?.email || "",
    celular: usuario?.user_metadata?.celular || "",
    telefono: usuario?.user_metadata?.telefono || "",
    idioma: usuario?.user_metadata?.idioma || "es",
    direccion: usuario?.user_metadata?.direccion || "",
    correoPrivado: usuario?.user_metadata?.correoPrivado || "",
    telefonoPrivado: usuario?.user_metadata?.telefonoPrivado || "",
    contactoEmergenciaNombre: usuario?.user_metadata?.contactoEmergenciaNombre || "",
    contactoEmergenciaTelefono: usuario?.user_metadata?.contactoEmergenciaTelefono || "",
    passwordActual: "",
    passwordNueva: "",
    passwordConfirmar: "",
    twoFactor: Boolean(usuario?.user_metadata?.twoFactor),
  });
  const [guardando, setGuardando] = useState(false);
  const [fotoFile, setFotoFile] = useState(null);
  const [errorLocal, setErrorLocal] = useState("");

  const inicialUsuario = useMemo(() => form.nombre?.charAt(0)?.toUpperCase() || "U", [form.nombre]);
  const [viewportHeight, setViewportHeight] = useState(640);

  useEffect(() => {
    if (!open) return;

    const actualizarAlto = () => {
      const altoReal = window.visualViewport?.height || window.innerHeight || 640;
      setViewportHeight(Math.max(420, Math.floor(altoReal)));
    };

    actualizarAlto();
    window.addEventListener("resize", actualizarAlto);
    window.visualViewport?.addEventListener("resize", actualizarAlto);

    return () => {
      window.removeEventListener("resize", actualizarAlto);
      window.visualViewport?.removeEventListener("resize", actualizarAlto);
    };
  }, [open]);

  useEffect(() => {
    if (!open || cargando) return;
    const p = perfilInicial || {};
    const md = usuario?.user_metadata || {};
    const foto = p.foto_url || md.avatar_url || "";
    setFotoPreview(/^https?:\/\//i.test(foto) ? foto : "");
    setFotoFile(null);
    setErrorLocal("");
    setForm({ nombre: p.nombre || nombreInicial, correo: p.correo || usuario?.email || "",
      celular: p.celular ?? md.celular ?? "", telefono: p.telefono ?? md.telefono ?? "",
      idioma: p.idioma || md.idioma || "es", direccion: p.direccion ?? md.direccion ?? "",
      correoPrivado: p.correo_privado ?? md.correoPrivado ?? "", telefonoPrivado: p.telefono_privado ?? md.telefonoPrivado ?? "",
      contactoEmergenciaNombre: p.contacto_emergencia_nombre ?? md.contactoEmergenciaNombre ?? "",
      contactoEmergenciaTelefono: p.contacto_emergencia_telefono ?? md.contactoEmergenciaTelefono ?? "",
      passwordActual: "", passwordNueva: "", passwordConfirmar: "",
      twoFactor: Boolean(p.two_factor_enabled ?? md.twoFactor) });
  }, [open, cargando, perfilInicial]);

  useEffect(() => {
    if (!open || !fotoFile) return;
    const url = URL.createObjectURL(fotoFile);
    setFotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [open, fotoFile]);

  if (!open) return null;

  const actualizar = (campo, valor) => setForm((prev) => ({ ...prev, [campo]: valor }));

  const manejarFoto = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setErrorLocal("Seleccioná una imagen JPG, PNG o WebP de hasta 5 MB.");
      return;
    }
    setErrorLocal("");
    setFotoFile(file);
  };

  const guardar = async () => {
    if (guardando || cargando) return;

    try {
      setGuardando(true);
      setErrorLocal("");
      await onSave({ ...form, fotoFile });
      onClose();
    } catch (error) {
      console.error("Error guardando ajustes de usuario:", error);
      setErrorLocal(error?.message || "No se pudieron guardar los cambios.");
    } finally {
      setGuardando(false);
    }
  };

  const modalHeight = Math.min(viewportHeight - 24, 620);

  return createPortal(
    <div className="fixed inset-0 z-[9999] overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm">
      <div
        className="mx-auto flex min-h-0 w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 sm:rounded-3xl"
        style={{ height: modalHeight, maxHeight: modalHeight }}
      >
        <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-2 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-700">Ajustes de usuario</p>
              <h2 className="text-lg font-black leading-tight text-slate-950">Mi cuenta</h2>
            </div>

            <button
              type="button"
              onClick={onClose} disabled={guardando}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-slate-100 text-xl font-black text-slate-600 transition hover:bg-slate-200"
              aria-label="Cerrar"
            >
              ×
            </button>
          </div>

          <div className="mt-2 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-cyan-950 p-3 text-white">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl bg-white/10 ring-2 ring-white/20 sm:h-14 sm:w-14">
              {fotoPreview ? (
                <img src={fotoPreview} onError={() => setFotoPreview("")} alt="Foto de usuario" className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full w-full place-items-center bg-gradient-to-br from-cyan-400 to-violet-500 text-2xl font-black">
                  {inicialUsuario}
                </div>
              )}

              <label className="absolute inset-x-0 bottom-0 cursor-pointer bg-slate-950/75 py-0.5 text-center text-[9px] font-black uppercase tracking-wide text-white hover:bg-slate-950">
                Foto
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={guardando || cargando} onChange={manejarFoto} className="hidden" />
              </label>
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="truncate text-base font-black leading-tight sm:text-lg">{form.nombre || "Usuario"}</h3>
              <p className="truncate text-xs text-slate-300 sm:text-sm">{form.correo || "Sin correo"}</p>
              <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-bold">
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 ring-1 ring-white/15">Rol: {rolActivo || "Usuario"}</span>
                <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-emerald-100 ring-1 ring-emerald-300/20">● En línea</span>
              </div>
            </div>
          </div>
        </div>

        {(errorLocal || mensaje) && <p role="alert" className="px-4 py-2 text-sm text-rose-700">{errorLocal || mensaje}</p>}
        <div className="grid min-h-0 flex-1 md:grid-cols-[230px_1fr]">
          <aside className="flex shrink-0 gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50 p-2 md:block md:overflow-y-auto md:border-b-0 md:border-r md:p-3">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`mb-0 flex shrink-0 items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-xs font-black transition md:mb-1 md:w-full md:text-sm ${
                  tab === item.id
                    ? "bg-white text-cyan-700 shadow-sm ring-1 ring-slate-200"
                    : "text-slate-600 hover:bg-white hover:text-slate-900"
                }`}
              >
                <span>{item.icon}</span>
                {item.label}
              </button>
            ))}
          </aside>

          <main className="min-h-0 overflow-y-auto bg-slate-50/40 p-3 sm:p-4">
            {tab === "perfil" && (
              <Card title="Datos principales" description="Información visible dentro del ERP.">
                <div className="grid gap-3 md:grid-cols-2">
                  <Campo label="Nombre" value={form.nombre} onChange={(v) => actualizar("nombre", v)} />
                  <Campo label="Correo de usuario" type="email" value={form.correo} onChange={(v) => actualizar("correo", v)} />
                  <Campo label="Celular" value={form.celular} onChange={(v) => actualizar("celular", v)} />
                  <Campo label="Teléfono" value={form.telefono} onChange={(v) => actualizar("telefono", v)} />
                </div>
              </Card>
            )}

            {tab === "preferencias" && (
              <Card title="Preferencias" description="Estas opciones servirán para personalizar todo el ERP por usuario.">
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="block">
                    <span className="text-[11px] font-black uppercase tracking-wide text-slate-500">Idioma del ERP</span>
                    <select
                      value={form.idioma}
                      onChange={(e) => actualizar("idioma", e.target.value)}
                      className="mt-1 h-10 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
                    >
                      {IDIOMAS.map((idioma) => (
                        <option key={idioma.value} value={idioma.value}>{idioma.label}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </Card>
            )}

            {tab === "privada" && (
              <Card title="Información privada" description="Información personal separada del correo de acceso al sistema.">
                <div className="grid gap-3 md:grid-cols-2">
                  <Campo label="Dirección" value={form.direccion} onChange={(v) => actualizar("direccion", v)} className="md:col-span-2" />
                  <Campo label="Correo privado" type="email" value={form.correoPrivado} onChange={(v) => actualizar("correoPrivado", v)} />
                  <Campo label="Teléfono privado" value={form.telefonoPrivado} onChange={(v) => actualizar("telefonoPrivado", v)} />
                  <Campo label="Contacto de emergencia" value={form.contactoEmergenciaNombre} onChange={(v) => actualizar("contactoEmergenciaNombre", v)} />
                  <Campo label="Teléfono de emergencia" value={form.contactoEmergenciaTelefono} onChange={(v) => actualizar("contactoEmergenciaTelefono", v)} />
                </div>
              </Card>
            )}

            {tab === "seguridad" && (
              <div className="space-y-3">
                <Card title="Cambiar contraseña">
                  <div className="grid gap-3 md:grid-cols-3">
                    <Campo label="Contraseña actual" type="password" value={form.passwordActual} onChange={(v) => actualizar("passwordActual", v)} />
                    <Campo label="Nueva contraseña" type="password" value={form.passwordNueva} onChange={(v) => actualizar("passwordNueva", v)} />
                    <Campo label="Confirmar contraseña" type="password" value={form.passwordConfirmar} onChange={(v) => actualizar("passwordConfirmar", v)} />
                  </div>
                </Card>

                <Card title="Autenticación de 2 pasos" description="Mayor seguridad para el ingreso al ERP.">
                  <button
                    type="button"
                    onClick={() => actualizar("twoFactor", !form.twoFactor)}
                    className={`rounded-2xl px-4 py-2 text-sm font-black transition ${
                      form.twoFactor
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-slate-100 text-slate-700 ring-1 ring-slate-200"
                    }`}
                  >
                    {form.twoFactor ? "Activada" : "Desactivada"}
                  </button>
                </Card>

                <Card title="Dispositivos conectados">
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    <Dispositivo nombre="Este dispositivo" detalle="Sesión actual · Navegador web" estado="Activo ahora" />
                    <Dispositivo nombre="Dispositivo anterior" detalle="Último ingreso registrado" estado="Pendiente Supabase" />
                  </div>
                </Card>
              </div>
            )}
          </main>
        </div>

        <div className="shrink-0 flex flex-col-reverse gap-2 border-t border-slate-200 bg-white px-4 py-2.5 sm:flex-row sm:justify-end sm:px-5">
          <button type="button" onClick={onClose} disabled={guardando} className="rounded-2xl px-5 py-2 text-sm font-black text-slate-600 transition hover:bg-slate-100">
            Cancelar
          </button>
          <button type="button" onClick={guardar} disabled={guardando || cargando} className="rounded-2xl bg-slate-950 px-5 py-2 text-sm font-black text-white shadow-sm transition hover:bg-slate-800">
            {guardando ? "Guardando..." : cargando ? "Cargando..." : "Guardar cambios"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function Card({ title, description, children }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h3 className="text-base font-black text-slate-900 sm:text-lg">{title}</h3>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Campo({ label, value, onChange, type = "text", className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="text-[11px] font-black uppercase tracking-wide text-slate-500">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-10 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
      />
    </label>
  );
}

function Dispositivo({ nombre, detalle, estado }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0">
      <div>
        <p className="text-sm font-black text-slate-800">{nombre}</p>
        <p className="text-xs text-slate-500">{detalle}</p>
      </div>
      <span className="shrink-0 rounded-full bg-cyan-50 px-3 py-1 text-[11px] font-black text-cyan-700 ring-1 ring-cyan-100">
        {estado}
      </span>
    </div>
  );
}
