import { useEffect, useRef, useState } from "react";
import UserSettingsModal from "./UserSettingsModal";
import { supabase } from "../supabaseClient";

const ESTADOS = [
  { id: "online", label: "En línea", dot: "bg-emerald-500" },
  { id: "away", label: "Ausente", dot: "bg-amber-400" },
  { id: "busy", label: "No molestar", dot: "bg-rose-500" },
  { id: "offline", label: "Desconectado", dot: "bg-slate-400" },
];

function fotoPersistente(value) {
  return typeof value === "string" && /^https?:\/\//i.test(value) ? value : "";
}

function perfilDesdeAuth(usuario) {
  return {
    nombre:
      usuario?.user_metadata?.nombre ||
      usuario?.user_metadata?.name ||
      usuario?.email?.split("@")?.[0] ||
      "Usuario",
    correo: usuario?.email || "",
    celular: usuario?.user_metadata?.celular || "",
    telefono: usuario?.user_metadata?.telefono || "",
    foto_url: fotoPersistente(usuario?.user_metadata?.avatar_url),
    idioma: usuario?.user_metadata?.idioma || "es",
    direccion: usuario?.user_metadata?.direccion || "",
    correo_privado: usuario?.user_metadata?.correoPrivado || "",
    telefono_privado: usuario?.user_metadata?.telefonoPrivado || "",
    contacto_emergencia_nombre: usuario?.user_metadata?.contactoEmergenciaNombre || "",
    contacto_emergencia_telefono: usuario?.user_metadata?.contactoEmergenciaTelefono || "",
    two_factor_enabled: Boolean(usuario?.user_metadata?.twoFactor),
    estado: "online",
  };
}

export default function UserMenu({
  usuario = null,
  rolActivo = "",
  onLogout = () => {},
}) {
  const [open, setOpen] = useState(false);
  const [openEstados, setOpenEstados] = useState(false);
  const [openSettings, setOpenSettings] = useState(false);
  const [estado, setEstado] = useState("online");
  const [perfil, setPerfil] = useState(() => perfilDesdeAuth(usuario));
  const [cargandoPerfil, setCargandoPerfil] = useState(false);
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);
  const [mensajePerfil, setMensajePerfil] = useState("");
  const menuRef = useRef(null);
  const [fotoFallida, setFotoFallida] = useState("");
  const fotoActual = fotoPersistente(perfil?.foto_url);

  const nombreUsuario =
    perfil?.nombre ||
    usuario?.user_metadata?.nombre ||
    usuario?.user_metadata?.name ||
    usuario?.email?.split("@")?.[0] ||
    "Usuario";

  const emailUsuario = perfil?.correo || usuario?.email || "";
  const inicialUsuario = nombreUsuario?.charAt(0)?.toUpperCase() || "U";
  const estadoActual = ESTADOS.find((item) => item.id === estado) || ESTADOS[0];

  useEffect(() => {
    let vigente = true;
    const base = perfilDesdeAuth(usuario);
    setPerfil(base);
    setFotoFallida("");
    if (!usuario?.id) return;
    setCargandoPerfil(true);
    supabase.schema("erp_core").from("usuario_perfiles").select("*")
      .eq("user_id", usuario.id).maybeSingle().then(({ data, error }) => {
        if (!vigente) return;
        if (error) { setMensajePerfil(error.message); return; }
        if (data) {
          setPerfil({ ...base, ...data, correo: data.correo_usuario || base.correo,
            foto_url: fotoPersistente(data.foto_url) || base.foto_url });
          if (data.estado) setEstado(data.estado);
        }
      }).catch(error => { if (vigente) setMensajePerfil(error.message); })
      .finally(() => { if (vigente) setCargandoPerfil(false); });
    return () => { vigente = false; };
  }, [usuario?.id]);

  useEffect(() => {
    const cerrar = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false);
        setOpenEstados(false);
      }
    };

    document.addEventListener("mousedown", cerrar);
    return () => document.removeEventListener("mousedown", cerrar);
  }, []);

  const cargarPerfil = async () => {
    if (!usuario?.id) return;

    setCargandoPerfil(true);
    setMensajePerfil("");

    const base = perfilDesdeAuth(usuario);

    try {
      const { data, error } = await supabase
        .schema("erp_core")
        .from("usuario_perfiles")
        .select("*")
        .eq("user_id", usuario.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        const perfilDb = {
          ...base,
          ...data,
          correo: data.correo_usuario || base.correo,
          foto_url: fotoPersistente(data.foto_url) || base.foto_url,
        };

        setPerfil(perfilDb);
        if (data.estado) setEstado(data.estado);
      } else {
        setPerfil(base);
      }
    } catch (error) {
      console.error("Error cargando perfil de usuario:", error);
      setMensajePerfil(error.message || "No se pudo cargar el perfil.");
    } finally {
      setCargandoPerfil(false);
    }
  };

  const subirFotoUsuario = async (fotoFile) => {
    if (!fotoFile || !usuario?.id) return perfil?.foto_url || "";

    const extension = {"image/jpeg":"jpg", "image/png":"png", "image/webp":"webp"}[fotoFile.type];
    if (!extension || fotoFile.size > 5 * 1024 * 1024) throw new Error("Seleccioná una imagen JPG, PNG o WebP de hasta 5 MB.");
    const path = `${usuario.id}/avatar-${Date.now()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("user-avatars")
      .upload(path, fotoFile, {
        cacheControl: "3600",
        upsert: false,
        contentType: fotoFile.type,
      });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from("user-avatars").getPublicUrl(path);
    const url = fotoPersistente(data?.publicUrl);
    if (!url) throw new Error("No se obtuvo la URL permanente de la foto.");
    return url;
  };

  const guardarPerfil = async (payload) => {
    if (!usuario?.id) return;

    setGuardandoPerfil(true);
    setMensajePerfil("");

    try {
      let fotoUrl = fotoPersistente(perfil?.foto_url);
      if (payload.passwordNueva && payload.passwordNueva !== payload.passwordConfirmar) throw new Error("La nueva contraseña y la confirmación no coinciden.");

      if (payload.fotoFile) {
        fotoUrl = await subirFotoUsuario(payload.fotoFile);
      }

      const cambiosAuth = {
        data: {
          nombre: payload.nombre || "",
          name: payload.nombre || "",
          celular: payload.celular || "",
          telefono: payload.telefono || "",
          avatar_url: fotoUrl || "",
          idioma: payload.idioma || "es",
        },
      };

      const { error: authError } = await supabase.auth.updateUser(cambiosAuth);
      if (authError) throw authError;

      if (payload.passwordNueva) {
        if (payload.passwordNueva !== payload.passwordConfirmar) {
          throw new Error("La nueva contraseña y la confirmación no coinciden.");
        }

        const { error: passwordError } = await supabase.auth.updateUser({
          password: payload.passwordNueva,
        });

        if (passwordError) throw passwordError;
      }

      const registro = {
        user_id: usuario.id,
        nombre: payload.nombre || "",
        correo_usuario: payload.correo || usuario.email || "",
        celular: payload.celular || "",
        telefono: payload.telefono || "",
        foto_url: fotoUrl || "",
        idioma: payload.idioma || "es",
        direccion: payload.direccion || "",
        correo_privado: payload.correoPrivado || "",
        telefono_privado: payload.telefonoPrivado || "",
        contacto_emergencia_nombre: payload.contactoEmergenciaNombre || "",
        contacto_emergencia_telefono: payload.contactoEmergenciaTelefono || "",
        estado,
        two_factor_enabled: Boolean(payload.twoFactor),
      };

      const { data, error } = await supabase
        .schema("erp_core")
        .from("usuario_perfiles")
        .upsert(registro, { onConflict: "user_id" })
        .select()
        .single();

      if (error) throw error;

      const perfilActualizado = {
        ...data,
        correo: data.correo_usuario || registro.correo_usuario,
      };

      setPerfil(perfilActualizado);
      setFotoFallida("");
      setMensajePerfil("Configuración guardada correctamente.");
      setOpenSettings(false);
    } catch (error) {
      console.error("Error guardando perfil de usuario:", error);
      setMensajePerfil(error.message || "No se pudo guardar la configuración.");
      throw error;
    } finally {
      setGuardandoPerfil(false);
    }
  };

  const cambiarEstado = async (nuevoEstado) => {
    setEstado(nuevoEstado);
    setOpenEstados(false);

    if (!usuario?.id) return;

    try {
      await supabase
        .schema("erp_core")
        .from("usuario_perfiles")
        .upsert(
          {
            user_id: usuario.id,
            nombre: nombreUsuario,
            correo_usuario: emailUsuario,
            estado: nuevoEstado,
          },
          { onConflict: "user_id" }
        );
    } catch (error) {
      console.error("Error actualizando estado:", error);
    }
  };

  return (
    <>
      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex h-7 items-center gap-1.5 rounded-lg bg-white/60 px-2.5 text-xs font-black text-slate-800 ring-1 ring-slate-300/70 transition hover:bg-white"
        >
          <span className="relative grid h-5 w-5 place-items-center overflow-hidden rounded-md bg-emerald-700 text-[11px] font-black text-white">
            {fotoActual && fotoFallida !== fotoActual ? (
              <img src={fotoActual} alt="Usuario" onError={() => setFotoFallida(fotoActual)} className="h-full w-full object-cover" />
            ) : (
              inicialUsuario
            )}
            <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${estadoActual.dot}`} />
          </span>
          <span className="hidden max-w-32 truncate sm:block">{nombreUsuario}</span>
        </button>

        {open && (
          <div className="absolute right-0 top-10 z-50 w-72 overflow-visible rounded-2xl border border-slate-200 bg-white py-2 shadow-2xl">
            <div className="px-4 py-3">
              <p className="truncate text-sm font-black text-slate-900">{nombreUsuario}</p>
              <p className="truncate text-xs text-slate-500">{emailUsuario}</p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-cyan-700">{rolActivo || "Usuario"}</p>
            </div>

            <div className="my-1 border-t border-slate-100" />

            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenEstados((prev) => !prev)}
                className="flex w-full items-center justify-between px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <span className={`h-3 w-3 rounded-full ${estadoActual.dot}`} />
                  {estadoActual.label}
                </span>
                <span className="text-slate-400">›</span>
              </button>

              {openEstados && (
                <div className="absolute right-full top-0 z-50 mr-1 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                  {ESTADOS.map((item) => {
                    const activo = item.id === estado;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => cambiarEstado(item.id)}
                        className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-semibold transition ${
                          activo ? "bg-slate-100 text-slate-900" : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span className="w-3 text-cyan-700">{activo ? "✓" : ""}</span>
                        <span className={`h-3 w-3 rounded-full ${item.dot}`} />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setOpenSettings(true);
                // El perfil ya se carga al iniciar la sesión.
              }}
              className="block w-full px-4 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Ajustes
            </button>

            <button type="button" className="block w-full px-4 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Instalar aplicación
            </button>

            <div className="my-1 border-t border-slate-100" />

            <button type="button" onClick={onLogout} className="block w-full px-4 py-2 text-left text-sm font-black text-rose-600 hover:bg-rose-50">
              Cerrar sesión
            </button>
          </div>
        )}
      </div>

      <UserSettingsModal
        open={openSettings}
        usuario={usuario}
        rolActivo={rolActivo}
        perfilInicial={perfil}
        estadoActual={estadoActual.label}
        cargando={cargandoPerfil}
        guardando={guardandoPerfil}
        mensaje={mensajePerfil}
        onClose={() => setOpenSettings(false)}
        onSave={guardarPerfil}
      />
    </>
  );
}
