import { useEffect, useState } from "react";

export default function useEmpresaActiva() {
  const [empresaActiva, setEmpresaActiva] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("empresa") || "null");
    } catch {
      return null;
    }
  });

  const guardarEmpresaActiva = (empresa) => {
    if (!empresa) {
      localStorage.removeItem("empresa");
      setEmpresaActiva(null);
      return;
    }

    localStorage.setItem("empresa", JSON.stringify(empresa));
    setEmpresaActiva(empresa);
    window.dispatchEvent(new Event("empresaActivaActualizada"));
  };

  useEffect(() => {
    const actualizar = () => {
      try {
        setEmpresaActiva(JSON.parse(localStorage.getItem("empresa") || "null"));
      } catch {
        setEmpresaActiva(null);
      }
    };

    window.addEventListener("empresaActivaActualizada", actualizar);
    window.addEventListener("storage", actualizar);

    return () => {
      window.removeEventListener("empresaActivaActualizada", actualizar);
      window.removeEventListener("storage", actualizar);
    };
  }, []);

  return {
    empresaActiva,
    setEmpresaActiva: guardarEmpresaActiva,
  };
}
