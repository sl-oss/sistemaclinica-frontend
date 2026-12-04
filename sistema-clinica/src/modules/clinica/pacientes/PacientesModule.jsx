import { useState } from "react";
import PacientesLayout from "./PacientesLayout";
import PacientesPage from "./PacientesPage";
import ClasificacionesPacientesPage from "./ClasificacionesPacientesPage";
import FamiliasPage from "../familias/FamiliasPage";
import CatalogosPage from "../../../shared/Generales/CatalogosPage";

export default function PacientesModule({
  empresaActiva,
  empresas,
  empresasSeleccionadas,
}) {
  const [vistaActiva, setVistaActiva] = useState("lista");

  return (
    <PacientesLayout
      vistaActiva={vistaActiva}
      onChangeView={setVistaActiva}
    >
      {vistaActiva === "lista" && (
        <PacientesPage
          empresaActiva={empresaActiva}
          empresas={empresas}
          empresasSeleccionadas={empresasSeleccionadas}
        />
      )}

      {vistaActiva === "clasificaciones" && (
        <ClasificacionesPacientesPage
          empresaActiva={empresaActiva}
          empresas={empresas}
          empresasSeleccionadas={empresasSeleccionadas}
        />
      )}

      
      {vistaActiva === "familias" && (
        <FamiliasPage
          empresaActiva={empresaActiva}
          empresas={empresas}
          empresasSeleccionadas={empresasSeleccionadas}
        />
      )}

      {vistaActiva === "configuracion" && (
        <CatalogosPage
          modulo="clinica"
          tipos={[
            "sexo",
            "estado_civil",
            "idioma",
            "tipo_relacion",
            "tipo_documento",
            "actividad_economica",
            "pais",
            "departamento",
            "distrito",
          ]}
          empresaActiva={empresaActiva}
          empresas={empresas}
          empresasSeleccionadas={empresasSeleccionadas}
        />
      )}
    </PacientesLayout>
  );
}
