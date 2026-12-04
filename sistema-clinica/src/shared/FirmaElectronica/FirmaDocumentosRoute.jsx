import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import FirmaElectronicaPage from "./FirmaElectronicaPage";

function readActiveCompany() {
  const keys = ["empresa", "empresaActiva", "empresa_activa"];

  for (const key of keys) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      if (value?.id) return value;
    } catch {
      // Continuar con la siguiente clave.
    }
  }

  return null;
}

export default function FirmaDocumentosRoute() {
  const [empresaActiva] = useState(readActiveCompany);
  const [usuarioActual, setUsuarioActual] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUsuarioActual(data?.user || null);
      setLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 text-sm font-black text-slate-600">
        Abriendo Documentos para firma...
      </div>
    );
  }

  if (!usuarioActual) {
    window.location.assign("/");
    return null;
  }

  if (!empresaActiva?.id) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 p-6">
        <div className="max-w-lg rounded-2xl bg-white p-8 text-center shadow-xl">
          <h1 className="text-xl font-black text-slate-950">
            No hay empresa activa
          </h1>
          <p className="mt-2 text-sm font-semibold text-slate-500">
            Volvé al ERP, seleccioná una empresa e intentá nuevamente.
          </p>
          <button
            type="button"
            onClick={() => window.location.assign("/")}
            className="mt-5 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-black text-white"
          >
            Volver al ERP
          </button>
        </div>
      </div>
    );
  }

  return (
    <FirmaElectronicaPage
      empresaActiva={empresaActiva}
      usuarioActual={usuarioActual}
      onBack={() => window.location.assign("/")}
    />
  );
}
