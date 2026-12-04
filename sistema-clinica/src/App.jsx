// ATLAS_ACCESOS_096
import Invitacion096 from "./modules/accesos096/Invitacion096";
import AppShell from "./app/AppShell";
import FirmaDocumentoFirmarPage from "./shared/FirmaElectronica/FirmaDocumentoFirmarPage";
import FirmaPublicaPage from "./shared/FirmaElectronica/FirmaPublicaPage";

export default function App() {
  const pathname = window.location.pathname.replace(/\/+$/, "") || "/";

  if (pathname === "/firma") {
    return <FirmaPublicaPage />;
  }

  if (pathname === "/firmar-documento") {
    return <FirmaDocumentoFirmarPage mode="internal" />;
  }


  return <Invitacion096><AppShell /></Invitacion096>;
}
