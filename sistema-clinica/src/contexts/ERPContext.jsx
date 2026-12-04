import { createContext, useContext, useMemo, useState } from "react";

const ERPContext = createContext(null);

export function ERPProvider({ children }) {
  const [empresaActiva, setEmpresaActiva] = useState(null);
  const [empresasSeleccionadas, setEmpresasSeleccionadas] = useState([]);
  const [rolActivo, setRolActivo] = useState("");
  const [permisosActivos, setPermisosActivos] = useState({});
  const [modulosActivos, setModulosActivos] = useState([]);

  const value = useMemo(
    () => ({
      empresaActiva,
      setEmpresaActiva,
      empresasSeleccionadas,
      setEmpresasSeleccionadas,
      rolActivo,
      setRolActivo,
      permisosActivos,
      setPermisosActivos,
      modulosActivos,
      setModulosActivos,
    }),
    [
      empresaActiva,
      empresasSeleccionadas,
      rolActivo,
      permisosActivos,
      modulosActivos,
    ]
  );

  return <ERPContext.Provider value={value}>{children}</ERPContext.Provider>;
}

export function useERP() {
  const context = useContext(ERPContext);

  if (!context) {
    throw new Error("useERP debe usarse dentro de ERPProvider");
  }

  return context;
}
