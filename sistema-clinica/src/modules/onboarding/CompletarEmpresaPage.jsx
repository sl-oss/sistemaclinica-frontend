import { useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";

export default function CompletarEmpresaPage({
  user,
  invitacion,
  empresaPendiente,
  onBack,
  onFinalizado,
}) {
  const [logo, setLogo] = useState(null);

  const [nombreCorto, setNombreCorto] = useState("");
  const [representanteLegal, setRepresentanteLegal] = useState("");

  const [gmail, setGmail] = useState("");
  const [nit, setNit] = useState("");
  const [nif, setNif] = useState("");
  const [nrc, setNrc] = useState("");

  const [telefono, setTelefono] = useState("");
  const [telefonoFijo, setTelefonoFijo] = useState("");

  const [numeroPatronalIsss, setNumeroPatronalIsss] = useState("");

  const [paginaWeb, setPaginaWeb] = useState("");
  const [giro, setGiro] = useState("");
  const [pais, setPais] = useState("El Salvador");

  const [direccion, setDireccion] = useState("");

  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const previewLogo = useMemo(() => {
    if (!logo) return null;
    return URL.createObjectURL(logo);
  }, [logo]);

  const subirLogo = async () => {
    if (!logo) return null;

    const extension = logo.name.split(".").pop();

    const ruta = `${user.id}/${Date.now()}.${extension}`;

    const { error } = await supabase.storage
      .from("logos-empresas")
      .upload(ruta, logo, {
        upsert: true,
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from("logos-empresas")
      .getPublicUrl(ruta);

    return data?.publicUrl || null;
  };

  const completarEmpresa = async (event) => {
    event.preventDefault();

    setError("");
    setCargando(true);

    try {
      const logoUrl = await subirLogo();

      const { data: empresa, error: errorEmpresa } = await supabase.rpc(
  "crear_empresa_desde_invitacion",
  {
    p_nombre: empresaPendiente.nombre,
    p_nombre_corto: nombreCorto,
    p_representante_legal: representanteLegal,
    p_logo_url: logoUrl,
    p_gmail: gmail,
    p_nit: nit,
    p_nif: nif,
    p_nrc: nrc,
    p_telefono: telefono,
    p_telefono_fijo: telefonoFijo,
    p_numero_patronal_isss: numeroPatronalIsss,
    p_pagina_web: paginaWeb,
    p_giro: giro,
    p_pais: pais,
    p_direccion: direccion,
  }
);

      if (errorEmpresa) throw errorEmpresa;

      const { error: errorUsuario } = await supabase
        .from("empresa_usuarios")
        .insert([
          {
            empresa_id: empresa.id,
            user_id: user.id,
            rol: "owner",
            activo: true,
            nombre_mostrar:
              user?.user_metadata?.nombre || user.email,
          },
        ]);

      if (errorUsuario) throw errorUsuario;

      const modulos = empresaPendiente.modulos || [];

      if (modulos.length > 0) {
        await supabase.rpc("activar_modulos_empresa", {
          p_empresa_id: empresa.id,
          p_modulos: modulos,
          p_activado_por:
            invitacion?.creado_por || null,
        });
      }

      if (invitacion?.id) {
        await supabase.rpc(
          "marcar_invitacion_usada",
          {
            p_invitacion_id: invitacion.id,
          }
        );
      }

      setCargando(false);
      onFinalizado?.();
    } catch (err) {
      console.error(err);

      setError(
        err.message ||
          "No se pudo completar la empresa."
      );

      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-7xl">
        <button
          type="button"
          onClick={onBack}
          className="mb-5 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-600 shadow-sm"
        >
          ← Volver
        </button>

        <form
          onSubmit={completarEmpresa}
          className="overflow-hidden rounded-[2.5rem] border border-slate-200 bg-white shadow-xl"
        >
          <div className="grid xl:grid-cols-[340px_1fr]">
            {/* PANEL IZQUIERDO */}
            <div className="border-b border-slate-200 bg-slate-950 p-8 text-white xl:border-b-0 xl:border-r">
              <p className="text-xs font-black uppercase tracking-[0.35em] text-cyan-300">
                Completar empresa
              </p>

              <h1 className="mt-5 text-4xl font-black leading-tight">
                {empresaPendiente?.nombre}
              </h1>

              <p className="mt-4 text-sm font-semibold text-slate-300">
                Terminá la configuración inicial
                de tu empresa para activar el ERP.
              </p>

              <label className="mt-8 flex cursor-pointer flex-col items-center rounded-[2rem] border border-dashed border-white/20 bg-white/5 p-6 transition hover:bg-white/10">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setLogo(
                      e.target.files?.[0] || null
                    )
                  }
                  className="hidden"
                />

                {previewLogo ? (
                  <img
                    src={previewLogo}
                    alt="Logo"
                    className="h-32 w-32 rounded-3xl object-cover shadow-2xl"
                  />
                ) : (
                  <div className="grid h-32 w-32 place-items-center rounded-3xl bg-white/10 text-center text-sm font-black text-slate-300">
                    Subir logo
                  </div>
                )}

                <span className="mt-4 text-sm font-black text-cyan-300">
                  {logo
                    ? "Cambiar logo"
                    : "Seleccionar imagen"}
                </span>
              </label>

              <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-5">
                <p className="text-xs font-black uppercase tracking-[0.25em] text-cyan-300">
                  Módulos activos
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {(empresaPendiente?.modulos || []).map(
                    (modulo) => (
                      <span
                        key={modulo}
                        className="rounded-full bg-cyan-400/10 px-3 py-1 text-xs font-black text-cyan-200"
                      >
                        {modulo}
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* PANEL DERECHO */}
            <div className="p-8">
              <div className="grid gap-6">
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  <Campo
                    label="Nombre corto"
                    value={nombreCorto}
                    onChange={setNombreCorto}
                    placeholder="EPSA"
                  />

                  <Campo
                    label="Representante legal"
                    value={representanteLegal}
                    onChange={setRepresentanteLegal}
                    placeholder="Juan Pérez"
                  />

                  <Campo
                    label="Correo empresa"
                    type="email"
                    value={gmail}
                    onChange={setGmail}
                    placeholder="empresa@gmail.com"
                  />

                  <Campo
                    label="NIT"
                    value={nit}
                    onChange={setNit}
                    placeholder="0614..."
                  />

                  <Campo
                    label="NIF"
                    value={nif}
                    onChange={setNif}
                    placeholder="NIF"
                  />

                  <Campo
                    label="NRC"
                    value={nrc}
                    onChange={setNrc}
                    placeholder="12345-6"
                  />

                  <Campo
                    label="Teléfono celular"
                    value={telefono}
                    onChange={setTelefono}
                    placeholder="7000-0000"
                  />

                  <Campo
                    label="Teléfono fijo"
                    value={telefonoFijo}
                    onChange={setTelefonoFijo}
                    placeholder="2200-0000"
                  />

                  <Campo
                    label="Número patronal ISSS"
                    value={numeroPatronalIsss}
                    onChange={
                      setNumeroPatronalIsss
                    }
                    placeholder="ISSS"
                  />

                  <Campo
                    label="Página web"
                    value={paginaWeb}
                    onChange={setPaginaWeb}
                    placeholder="www..."
                  />

                  <Campo
                    label="Giro"
                    value={giro}
                    onChange={setGiro}
                    placeholder="Actividad económica"
                  />

                  <Campo
                    label="País"
                    value={pais}
                    onChange={setPais}
                    placeholder="País"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-black text-slate-700">
                    Dirección
                  </label>

                  <textarea
                    value={direccion}
                    onChange={(e) =>
                      setDireccion(e.target.value)
                    }
                    placeholder="Dirección fiscal"
                    className="min-h-32 w-full rounded-[1.5rem] border border-slate-200 bg-slate-50 px-5 py-4 text-sm font-semibold outline-none transition focus:border-cyan-400 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                  />
                </div>

                {error && (
                  <div className="rounded-3xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-black text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={cargando}
                  className="h-14 rounded-[1.5rem] bg-gradient-to-r from-cyan-500 to-violet-500 text-sm font-black text-white shadow-xl transition hover:scale-[1.01] disabled:opacity-60"
                >
                  {cargando
                    ? "Guardando empresa..."
                    : "Completar y activar empresa"}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function Campo({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-black text-slate-700">
        {label}
      </label>

      <input
        type={type}
        value={value}
        onChange={(e) =>
          onChange(e.target.value)
        }
        placeholder={placeholder}
        className="h-14 w-full rounded-[1.3rem] border border-slate-200 bg-slate-50 px-5 text-sm font-semibold outline-none transition focus:border-cyan-400 focus:bg-white focus:ring-4 focus:ring-cyan-100"
      />
    </div>
  );
}