import { useMemo } from "react";

export default function useModulosActivos({ modulosEmpresa = [], rolActivo = "" } = {}) {
  const modulosActivos = useMemo(() => {
    const rol = String(rolActivo || "").toLowerCase();

    if (["owner", "admin", "propietario"].includes(rol)) {
      return modulosEmpresa.length ? modulosEmpresa : ["dashboard"];
    }

    return modulosEmpresa;
  }, [modulosEmpresa, rolActivo]);

  const moduloActivo = (moduloId) => {
    if (!moduloId) return false;
    return modulosActivos.includes("*") || modulosActivos.includes(moduloId);
  };

  return {
    modulosActivos,
    moduloActivo,
  };
}
