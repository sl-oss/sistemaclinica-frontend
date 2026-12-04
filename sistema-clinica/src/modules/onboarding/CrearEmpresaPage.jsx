import { useState } from "react";
import { supabase } from "../../supabaseClient";

export default function CrearEmpresaPage({ user, plan, onEmpresaCreada, onBack }) {
  const [nombre, setNombre] = useState("");
  const [nit, setNit] = useState("");
  const [telefono, setTelefono] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const crearEmpresa = async (event) => {
    event.preventDefault();

    if (!user?.id) {
      setError("No hay usuario autenticado.");
      return;
    }

    setError("");
    setCargando(true);

    const { data: empresa, error: errorEmpresa } = await supabase
      .from("empresas")
      .insert([{ nombre, nit, telefono }])
      .select()
      .single();

    if (errorEmpresa) {
      setCargando(false);
      setError(errorEmpresa.message || "No se pudo crear la empresa.");
      return;
    }

    const { error: errorUsuario } = await supabase
      .from("empresa_usuarios")
      .insert([
        {
          empresa_id: empresa.id,
          user_id: user.id,
          rol: "owner",
          nombre_mostrar: user?.user_metadata?.nombre || user.email,
          permisos: {},
          activo: true,
        },
      ]);

    if (errorUsuario) {
      setCargando(false);
      setError(errorUsuario.message || "No se pudo asignar el propietario.");
      return;
    }

    const modulosPorPlan = {
      basico_clinica: ["dashboard", "pacientes", "citas"],
      clinica_caja: ["dashboard", "pacientes", "citas", "caja"],
      erp_total: [
        "dashboard",
        "usuarios",
        "pacientes",
        "citas",
        "atencion_clinica",
        "caja",
        "caja_chica",
        "compras",
        "bancos",
        "contabilidad",
        "inventario",
        "rrhh",
        "reportes",
        "configuracion",
      ],
    };

    const modulos = modulosPorPlan[plan?.codigo] || ["dashboard", "pacientes", "citas"];

    const { error: errorModulos } = await supabase
      .schema("erp_core")
      .from("empresas_modulos")
      .insert(
        modulos.map((modulo_id) => ({
          empresa_id: empresa.id,
          modulo_id,
          activo: true,
          activado_por: user.id,
        }))
      );

    setCargando(false);

    if (errorModulos) {
      setError(errorModulos.message || "Empresa creada, pero no se activaron módulos.");
      return;
    }

    localStorage.setItem("empresa", JSON.stringify(empresa));
    localStorage.setItem("rol", "owner");

    onEmpresaCreada?.();
  };

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-2xl">
        <button
          type="button"
          onClick={onBack}
          className="mb-5 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-600 shadow-sm"
        >
          ← Volver a planes
        </button>

        <form
          onSubmit={crearEmpresa}
          className="rounded-[2rem] border border-slate-200 bg-white p-7 shadow-sm"
        >
          <p className="text-xs font-black uppercase tracking-[0.3em] text-cyan-600">
            Crear empresa
          </p>
          <h1 className="mt-3 text-3xl font-black">Datos iniciales</h1>
          <p className="mt-2 text-sm font-semibold text-slate-500">
            Plan seleccionado: <strong>{plan?.nombre || "Clínica Básica"}</strong>
          </p>

          <div className="mt-7 grid gap-4">
            <input
              placeholder="Nombre comercial / razón social"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-900 outline-none focus:ring-4 focus:ring-cyan-100"
              required
            />

            <input
              placeholder="NIT / identificación fiscal"
              value={nit}
              onChange={(e) => setNit(e.target.value)}
              className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-900 outline-none focus:ring-4 focus:ring-cyan-100"
            />

            <input
              placeholder="Teléfono"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-900 outline-none focus:ring-4 focus:ring-cyan-100"
            />

            {error && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={cargando}
              className="h-12 rounded-2xl bg-gradient-to-r from-cyan-500 to-violet-500 font-black text-white shadow-lg disabled:opacity-60"
            >
              {cargando ? "Creando..." : "Crear empresa y activar módulos"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
