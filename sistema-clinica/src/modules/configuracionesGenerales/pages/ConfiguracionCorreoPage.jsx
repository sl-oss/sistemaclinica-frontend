import { useState } from "react";
import ConfiguracionCorreoHeader from "../components/ConfiguracionCorreoHeader";
import CorreoSalientePage from "./CorreoSalientePage";
import FirmaCorreoPage from "./FirmaCorreoPage";
import FirmaDocumentoConfiguracionPage from "./FirmaDocumentoConfiguracionPage";
import CorreosSemiautomaticosPage from "./CorreosSemiautomaticosPage";

export default function ConfiguracionCorreoPage({
  empresaActiva,
  empresas,
  empresasSeleccionadas,
  onVolver,
}) {
  const [pantalla, setPantalla] = useState("correo-saliente");

  return (
    <div>
      <ConfiguracionCorreoHeader
        pantallaActiva={pantalla}
        onCambiarPantalla={setPantalla}
        onVolver={onVolver}
      />

      {pantalla === "correo-saliente" && (
        <CorreoSalientePage
          empresaActiva={empresaActiva}
          empresas={empresas}
          empresasSeleccionadas={empresasSeleccionadas}
        />
      )}

      {pantalla === "firma-correo" && (
        <FirmaCorreoPage empresaActiva={empresaActiva} />
      )}

      {pantalla === "firma-documento" && (
        <FirmaDocumentoConfiguracionPage empresaActiva={empresaActiva} />
      )}

      {pantalla === "correos-semiautomaticos" && (
        <CorreosSemiautomaticosPage empresaActiva={empresaActiva} />
      )}
    </div>
  );
}
