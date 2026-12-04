// ATLAS_ACCESOS_096
import { sesion096 } from "../modules/accesos096/accesosService";
import { useEffect, useState } from "react";
import LoginPage from "../modules/auth/LoginPage";
import RegisterPage from "../modules/auth/RegisterPage";
import ForgotPasswordPage from "../modules/auth/ForgotPasswordPage";
import ResetPasswordPage from "../modules/auth/ResetPasswordPage";

import InvitacionRequeridaPage from "../modules/onboarding/InvitacionRequeridaPage";
import AceptarInvitacionPage from "../modules/onboarding/AceptarInvitacionPage";
import CompletarEmpresaPage from "../modules/onboarding/CompletarEmpresaPage";

import SeleccionarEmpresaPage from "../modules/empresas/SeleccionarEmpresaPage";
import InvitacionesPage from "../modules/superOwner/InvitacionesPage";
import DashboardInicioPage from "../modules/dashboard/DashboardInicioPage";

import { APP_ROUTES } from "./routesConfig";
import { supabase } from "../supabaseClient";

export default function AppRouter() {
  const [route, setRoute] = useState(APP_ROUTES.login);
  const [user, setUser] = useState(null);
  const [invitacionActiva, setInvitacionActiva] = useState(null);
  const [empresaPendiente, setEmpresaPendiente] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    cargarSesionInicial();
  }, []);

  const cargarInvitacionPorToken = async (token, usuarioActual = null) => {
    const { data, error } = await supabase.rpc("obtener_invitacion_por_token", {
      p_token: token,
    });

    const invitacion = data?.[0];

    if (error || !invitacion) {
      console.error("Error cargando invitación por token:", error);
      setRoute(APP_ROUTES.invitacionRequerida);
      return;
    }

    setInvitacionActiva(invitacion);

    if (!usuarioActual) {
      setRoute(APP_ROUTES.register);
      return;
    }

    setRoute(APP_ROUTES.aceptarInvitacion);
  };

  const cargarInvitacionPorEmail = async (email) => {
    if (!email) return null;

    const { data, error } = await supabase.rpc("obtener_invitacion_por_email", {
      p_email: email,
    });

    if (error) {
      console.error("Error cargando invitación por email:", error);
      return null;
    }

    return data?.[0] || null;
  };

  const cargarSesionInicial = async () => {
    const hash = window.location.hash || "";

    if (hash.includes("type=recovery") || hash.includes("access_token")) {
      setRoute(APP_ROUTES.resetPassword);
      setCargando(false);
      return;
    }

    const { data } = await supabase.auth.getUser();
    const usuario = data?.user || null;

    setUser(usuario);

    const tokenUrl = new URLSearchParams(window.location.search).get("inv");

    if (tokenUrl) {
      await cargarInvitacionPorToken(tokenUrl, usuario);
      setCargando(false);
      return;
    }

    if (!usuario) {
      setRoute(APP_ROUTES.login);
      setCargando(false);
      return;
    }

    const { data: membresias, error: errorMembresias } = await supabase
      .from("empresa_usuarios")
      .select("id, empresa_id, rol, activo, empresas(id, nombre)")
      .eq("user_id", usuario.id)
      .eq("activo", true);

    if (errorMembresias) {
      console.error("Error cargando empresas del usuario:", errorMembresias);
    }

    const acceso096 = await sesion096().catch(() => null);
    if (acceso096?.superowner === true) {
      setRoute(APP_ROUTES.superOwnerInvitaciones);
      setCargando(false);
      return;
    }

    if (membresias?.length > 0) {
      setRoute(APP_ROUTES.seleccionarEmpresa);
      setCargando(false);
      return;
    }

    const invitacionPendiente = null; // Sustituido por Invitacion096

    if (invitacionPendiente) {
      setInvitacionActiva(invitacionPendiente);
      setRoute(APP_ROUTES.aceptarInvitacion);
      setCargando(false);
      return;
    }

    setRoute(APP_ROUTES.invitacionRequerida);
    setCargando(false);
  };

  if (cargando) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 text-white">
        <div className="rounded-3xl border border-white/10 bg-white/10 px-6 py-5 font-bold shadow-2xl backdrop-blur-xl">
          Cargando ERP...
        </div>
      </div>
    );
  }

  if (route === APP_ROUTES.login) {
    return (
      <LoginPage
        onLogin={(usuario) => {
          setUser(usuario);
          cargarSesionInicial();
        }}
        onGoRegister={() => setRoute(APP_ROUTES.register)}
        onGoForgotPassword={() => setRoute(APP_ROUTES.forgotPassword)}
      />
    );
  }

  if (route === APP_ROUTES.register) {
    return (
      <RegisterPage
        invitacion={invitacionActiva}
        onRegister={(usuario) => {
          setUser(usuario);

          if (invitacionActiva) {
            setRoute(APP_ROUTES.aceptarInvitacion);
          } else {
            setRoute(APP_ROUTES.invitacionRequerida);
          }
        }}
        onGoLogin={() => setRoute(APP_ROUTES.login)}
      />
    );
  }

  if (route === APP_ROUTES.forgotPassword) {
    return <ForgotPasswordPage onGoLogin={() => setRoute(APP_ROUTES.login)} />;
  }

  if (route === APP_ROUTES.resetPassword) {
    return <ResetPasswordPage onGoLogin={() => setRoute(APP_ROUTES.login)} />;
  }

  if (route === APP_ROUTES.invitacionRequerida) {
    return (
      <InvitacionRequeridaPage
        onGoLogin={() => setRoute(APP_ROUTES.login)}
      />
    );
  }

  if (route === APP_ROUTES.aceptarInvitacion) {
    return (
      <AceptarInvitacionPage
        user={user}
        invitacion={invitacionActiva}
        onSeleccionarEmpresaPendiente={(empresa) => {
          setEmpresaPendiente(empresa);
          setRoute(APP_ROUTES.completarEmpresa);
        }}
        onFinalizado={() => setRoute(APP_ROUTES.seleccionarEmpresa)}
      />
    );
  }

  if (route === APP_ROUTES.completarEmpresa) {
    return (
      <CompletarEmpresaPage
        user={user}
        invitacion={invitacionActiva}
        empresaPendiente={empresaPendiente}
        onBack={() => setRoute(APP_ROUTES.aceptarInvitacion)}
        onFinalizado={() => setRoute(APP_ROUTES.seleccionarEmpresa)}
      />
    );
  }

  if (route === APP_ROUTES.seleccionarEmpresa) {
    return (
      <SeleccionarEmpresaPage
  user={user}
  onEntrarEmpresa={() => setRoute(APP_ROUTES.erpInicio)}
/>
    );
  }

  if (route === APP_ROUTES.superOwnerInvitaciones) {
    return (
      <InvitacionesPage
        user={user}
        onGoEmpresas={() => setRoute(APP_ROUTES.seleccionarEmpresa)}
      />
    );
  }

  if (route === APP_ROUTES.erpInicio) {
  return (
    <DashboardInicioPage
      user={user}
      onVolverEmpresas={() =>
        setRoute(APP_ROUTES.seleccionarEmpresa)
      }
      onLogout={() =>
        setRoute(APP_ROUTES.login)
      }
    />
  );
}

  return null;
}