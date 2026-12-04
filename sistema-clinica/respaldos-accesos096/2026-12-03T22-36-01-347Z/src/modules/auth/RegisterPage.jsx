import { useState } from "react";
import { supabase } from "../../supabaseClient";

export default function RegisterPage({ onRegister, onGoLogin }) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const registrar = async (event) => {
    event.preventDefault();
    setError("");
    setCargando(true);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { nombre },
      },
    });

    setCargando(false);

    if (error) {
      setError(error.message || "No se pudo crear la cuenta");
      return;
    }

    onRegister?.(data.user);
  };

  return (
    <div className="grid min-h-screen place-items-center bg-slate-950 px-4 text-white">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 left-10 h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="absolute right-0 top-20 h-96 w-96 rounded-full bg-violet-500/20 blur-3xl" />
      </div>

      <form
        onSubmit={registrar}
        className="relative w-full max-w-md rounded-[2rem] border border-white/10 bg-white/10 p-7 shadow-2xl backdrop-blur-2xl"
      >
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-emerald-300">
          Nuevo cliente
        </p>
        <h1 className="mt-3 text-3xl font-black">Crear cuenta</h1>
        <p className="mt-2 text-sm font-medium text-slate-300">
          Después de registrarte podrás elegir un plan y crear tu empresa.
        </p>

        <div className="mt-7 grid gap-4">
          <input
            placeholder="Nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="h-12 rounded-2xl border border-white/10 bg-white px-4 text-sm font-bold text-slate-900 outline-none focus:ring-4 focus:ring-emerald-400/20"
            required
          />

          <input
            type="email"
            placeholder="Correo electrónico"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 rounded-2xl border border-white/10 bg-white px-4 text-sm font-bold text-slate-900 outline-none focus:ring-4 focus:ring-emerald-400/20"
            required
          />

          <input
            type="password"
            placeholder="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 rounded-2xl border border-white/10 bg-white px-4 text-sm font-bold text-slate-900 outline-none focus:ring-4 focus:ring-emerald-400/20"
            required
          />

          {error && (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="h-12 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-500 font-black text-white shadow-lg hover:opacity-95 disabled:opacity-60"
          >
            {cargando ? "Creando..." : "Registrarme"}
          </button>
        </div>

        <button
          type="button"
          onClick={onGoLogin}
          className="mt-5 w-full text-sm font-bold text-cyan-200 hover:text-white"
        >
          Ya tengo cuenta
        </button>
      </form>
    </div>
  );
}
