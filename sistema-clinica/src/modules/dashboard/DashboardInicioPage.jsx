// ATLAS_USUARIOS_DASHBOARD_096
import UsuariosDashboard096 from "../../UsuariosAccesos";
// ATLAS_ACCESOS_096
import ModulesHome, { createDashboardGroups } from "./components/ModulesHome";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";
import { sesion096 } from "../accesos096/accesosService";
import ERPLayout from "../../layouts/ERPLayout";
import MontekidoModuleRouter from "../montekido/MontekidoModuleRouter";
import ContabilidadModuleRouter from "../contabilidad/ContabilidadModuleRouter";
import CitasPage from "../clinica/citas/CitasPage";
import PacientesModule from "../clinica/pacientes/PacientesModule";
import ContactosPage from "../../shared/Generales/ContactosPage";
import InventarioPage from "../../shared/Generales/Inventario/InventarioPage";
import { ComprasPage } from "../../modules/compras";
import ConfiguracionGeneralPage from "../configuracionesGenerales/pages/ConfiguracionGeneralPage";
import { FirmaElectronicaPage } from "../../shared/FirmaElectronica";
import { VentasPage } from "../ventas";
import { CajaChicaPage } from "../CajaChica";
import { CajaDiariaPage } from "../CajaDiaria";
import CajaDiariaBeta from "../../CajaDiariaBeta";

const MODULOS_INFO = {
  
  contactos: {
    nombre: "Contactos",
    descripcion: "Clientes y Proveedores",
    icono: "👤",
    colores: "from-teal-400 to-cyan-600",
  },
  montekido: {
    nombre: "Montekido",
    descripcion: "Agenda y terapias",
    icono: "🧠",
    colores: "from-cyan-400 to-violet-500",
  },
  pacientes: {
    nombre: "Pacientes",
    descripcion: "Expedientes",
    icono: "🧑‍⚕️",
    colores: "from-emerald-400 to-cyan-500",
  },

ventas: {
  nombre: "Ventas",
  descripcion: "Cotizaciones y ventas",
  icono: "🛒",
  colores: "from-blue-400 to-indigo-600",
},

  citas: {
    nombre: "Citas",
    descripcion: "Agenda clínica",
    icono: "📅",
    colores: "from-blue-400 to-indigo-500",
  },
  atencion_clinica: {
    nombre: "Atención clínica",
    descripcion: "Consultas",
    icono: "✨",
    colores: "from-fuchsia-400 to-violet-500",
  },
  usuarios: {
    nombre: "Usuarios",
    descripcion: "Permisos",
    icono: "👥",
    colores: "from-cyan-400 to-blue-500",
  },
  caja: {
    nombre: "Caja diaria",
    descripcion: "Ingresos",
    icono: "💵",
    colores: "from-green-400 to-emerald-600",
  },
  caja_beta: { nombre: "Caja diaria Beta", descripcion: "Registro manual e informes clásicos", icono: "💵", colores: "from-blue-400 to-indigo-600" },
  caja_chica: {
    nombre: "Caja chica",
    descripcion: "Gastos menores",
    icono: "🪙",
    colores: "from-yellow-400 to-orange-500",
  },
  deudas: {
    nombre: "Cuentas por cobrar",
    descripcion: "Saldos pendientes",
    icono: "📄",
    colores: "from-orange-400 to-red-500",
  },
  compras: {
    nombre: "Compras",
    descripcion: "Gastos y CCF",
    icono: "🧾",
    colores: "from-pink-400 to-rose-500",
  },
  bancos: {
    nombre: "Bancos",
    descripcion: "Movimientos",
    icono: "🏦",
    colores: "from-violet-400 to-purple-600",
  },
  contabilidad: {
    nombre: "Contabilidad",
    descripcion: "Asientos",
    icono: "Σ",
    colores: "from-slate-600 to-slate-950",
  },
  inventario: {
    nombre: "Inventario",
    descripcion: "Productos",
    icono: "📦",
    colores: "from-amber-400 to-orange-600",
  },
  rrhh: {
    nombre: "RRHH",
    descripcion: "Empleados",
    icono: "💼",
    colores: "from-indigo-400 to-blue-600",
  },
  reportes: {
    nombre: "Reportes",
    descripcion: "Indicadores",
    icono: "📊",
    colores: "from-sky-400 to-blue-600",
  },
  configuracion: {
    nombre: "Configuración",
    descripcion: "Ajustes",
    icono: "⚙️",
    colores: "from-slate-400 to-slate-700",
  },
  firma_electronica: {
    nombre: "Firma electrónica",
    descripcion: "Firmar y autorizar",
    icono: "✍️",
    colores: "from-violet-500 to-indigo-700",
  },
};

const STORAGE_EMPRESAS_IDS = "empresas_seleccionadas_ids";

export default function DashboardInicioPage({ user, onVolverEmpresas, onLogout }) {
  const [empresas, setEmpresas] = useState([]);
  const [empresasSeleccionadas, setEmpresasSeleccionadas] = useState([]);
  const [rol, setRol] = useState("");
  const [modulos, setModulos] = useState([]);
  const [permisoCajaBeta,setPermisoCajaBeta]=useState({usuario:null,empresas:[]});
  // El servidor devuelve empresas solo al operador explícitamente autorizado.
  useEffect(()=>{
    let vigente=true, solicitud=0;
    setPermisoCajaBeta({usuario:null,empresas:[]});
    if(!user?.id || user.id!=="12b5fd22-dc15-4f1a-969e-dda0c7529fa3")return;
    const cargar=async()=>{
      const numero=++solicitud;
      const {data,error}=await supabase.rpc("atlas_caja_beta_empresas");
      if(vigente && numero===solicitud)setPermisoCajaBeta({usuario:user.id,empresas:!error&&Array.isArray(data)?data:[]});
      if(error)console.error("Caja Beta:",error.message);
    };
    cargar();window.addEventListener("focus",cargar);
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{if(!session?.user||session.user.id!==user.id){solicitud++;if(vigente)setPermisoCajaBeta({usuario:null,empresas:[]});}});
    return()=>{vigente=false;window.removeEventListener("focus",cargar);subscription.unsubscribe();};
  },[user?.id]);
  const [pantallaActiva, setPantallaActiva] = useState(() => {
    const pendingScreen = localStorage.getItem(
      "erp:pantallaActivaAlEntrar"
    );

    if (pendingScreen) {
      localStorage.removeItem("erp:pantallaActivaAlEntrar");
      return pendingScreen;
    }

    return "dashboard";
  });
  const [cargando, setCargando] = useState(true);
  const [purchaseSignatureFlow, setPurchaseSignatureFlow] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("erp:purchaseSignatureFlow") || "null");
    } catch {
      return null;
    }
  });
  const [inventoryReceiptFlow, setInventoryReceiptFlow] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("erp:inventoryReceiptFlow") || "null");
    } catch {
      return null;
    }
  });

  const empresaActiva = empresasSeleccionadas[0] || empresas[0] || null;

  const idsEmpresasSeleccionadas = useMemo(
    () => empresasSeleccionadas.map((empresa) => empresa.id),
    [empresasSeleccionadas]
  );

  const empresasCajaBeta = permisoCajaBeta.usuario===user?.id?permisoCajaBeta.empresas:[];
  const empresaCajaBeta = empresasSeleccionadas.find(e=>empresasCajaBeta.some(b=>b.id===e.id));
  const mostrarCajaBeta = Boolean(empresaCajaBeta);
  const modulosVisibles = mostrarCajaBeta ? [...new Set([...modulos,"caja_beta"])] : modulos.filter(m=>m!=="caja_beta");

  useEffect(() => {
    const cargarContextoERP = async () => {
      setCargando(true);

      const empresaGuardada = JSON.parse(
        localStorage.getItem("empresa") || "null"
      );
      const rolGuardado = localStorage.getItem("rol") || "colaborador";
      setRol(rolGuardado);

      const { data: authData } = await supabase.auth.getUser();
      const userId = user?.id || authData?.user?.id;

      if (!userId) {
        setCargando(false);
        return;
      }

      const { data: membresias, error: errorEmpresas } = await supabase
        .from("empresa_usuarios")
        .select("empresa_id, rol, permisos, empresas(id, nombre, logo_url)")
        .eq("user_id", userId)
        .eq("activo", true);

      if (errorEmpresas) {
        console.error("Error cargando empresas:", errorEmpresas);
        setCargando(false);
        return;
      }

      const empresasDisponibles = (membresias || [])
        .map((item) => item.empresas)
        .filter(Boolean)
        .filter(
          (empresa, index, lista) =>
            lista.findIndex(
              (item) => String(item.id) === String(empresa.id)
            ) === index
        )
        .sort((a, b) =>
          String(a.nombre || "").localeCompare(String(b.nombre || ""))
        );

      setEmpresas(empresasDisponibles);

      const idsGuardados = JSON.parse(
        localStorage.getItem(STORAGE_EMPRESAS_IDS) || "[]"
      );

      let seleccionadas = empresasDisponibles.filter((empresa) =>
        Array.isArray(idsGuardados)
          ? idsGuardados.some((id) => String(id) === String(empresa.id))
          : false
      );

      if (seleccionadas.length === 0 && empresaGuardada?.id) {
        seleccionadas = empresasDisponibles.filter(
          (empresa) => String(empresa.id) === String(empresaGuardada.id)
        );
      }

      if (seleccionadas.length === 0 && empresasDisponibles.length > 0) {
        seleccionadas = [empresasDisponibles[0]];
      }

      setEmpresasSeleccionadas(seleccionadas);

      if (seleccionadas[0]) {
        localStorage.setItem("empresa", JSON.stringify(seleccionadas[0]));
        localStorage.setItem(
          STORAGE_EMPRESAS_IDS,
          JSON.stringify(seleccionadas.map((empresa) => empresa.id))
        );
      }

      setCargando(false);
    };

    cargarContextoERP();
  }, [user?.id]);

  // Los módulos visibles se derivan de los permisos efectivos del contrato 096.
  useEffect(() => {
    let vigente = true;
    let solicitud = 0;
    setModulos([]);
    const recargarModulos = async () => {
      const numero = ++solicitud;
      if (!user?.id || !idsEmpresasSeleccionadas.length) return;
      try {
        const sesion = await sesion096();
        const ids = new Set(idsEmpresasSeleccionadas.map(String));
        const autorizados = (sesion?.empresas || [])
          .filter(e => ids.has(String(e.empresa_id)))
          .flatMap(e => Array.isArray(e.modulos) ? e.modulos : []);
        if (vigente && numero === solicitud) setModulos([...new Set(autorizados)]);
      } catch (error) {
        console.error("Error cargando permisos 096:", error);
        if (vigente && numero === solicitud) setModulos([]);
      }
    };
    recargarModulos();
    window.addEventListener("focus", recargarModulos);
    const alMostrar = () => { if (document.visibilityState === "visible") recargarModulos(); };
    document.addEventListener("visibilitychange", alMostrar);
    return () => {
      vigente = false;
      window.removeEventListener("focus", recargarModulos);
      document.removeEventListener("visibilitychange", alMostrar);
    };
  }, [user?.id, idsEmpresasSeleccionadas.join("|")]);

  const permitirSalidaCajaBeta = () => pantallaActiva !== "caja_beta" || window.dispatchEvent(new Event("atlas:caja-beta-salir",{cancelable:true}));

  const cambiarEmpresasSeleccionadas = (nuevasEmpresas) => {
    if(!permitirSalidaCajaBeta())return;
    const unicas = (nuevasEmpresas || [])
      .filter(Boolean)
      .filter(
        (empresa, index, lista) =>
          lista.findIndex(
            (item) => String(item.id) === String(empresa.id)
          ) === index
      );

    if (unicas.length === 0) return;

    setEmpresasSeleccionadas(unicas);
    localStorage.setItem(
      STORAGE_EMPRESAS_IDS,
      JSON.stringify(unicas.map((empresa) => empresa.id))
    );

    // La primera seleccionada funciona como empresa principal cuando
    // algún flujo legado todavía necesita localStorage["empresa"].
    localStorage.setItem("empresa", JSON.stringify(unicas[0]));
  };

  const salir = async () => {
    if(!permitirSalidaCajaBeta())return;
    await supabase.auth.signOut();
    localStorage.clear();
    onLogout?.();
  };

  const abrirModulo = (modulo) => {
    if (modulo === "montekido") {
      setPantallaActiva("montekido_dashboard");
      return;
    }

    setPantallaActiva(modulo);
  };

  const renderPantalla = () => {
    const modulo096 = pantallaActiva?.startsWith('contabilidad_') ? 'contabilidad' : pantallaActiva?.startsWith('montekido_') ? 'montekido' : pantallaActiva;
    if (modulo096 && modulo096 !== 'dashboard' && !modulosVisibles.includes(modulo096)) return <div role="alert" style={{padding:24}}>No tenés acceso a este módulo en las empresas seleccionadas.</div>;

    if (pantallaActiva?.startsWith("montekido_")) {
      return <MontekidoModuleRouter pantallaActiva={pantallaActiva} />;
    }

    if (
      pantallaActiva === "contabilidad" ||
      pantallaActiva?.startsWith("contabilidad_")
    ) {
      return (
        <ContabilidadModuleRouter
          pantallaActiva={
            pantallaActiva === "contabilidad"
              ? "contabilidad_cuentas_por_cobrar"
              : pantallaActiva
          }
        />
      );
    }

    if (pantallaActiva === "citas") {
      return (
        <CitasPage
          onNavigate={setPantallaActiva}
          empresaActiva={empresaActiva}
          empresas={empresas}
          empresasSeleccionadas={empresasSeleccionadas}
        />
      );
    }

    if (pantallaActiva === "contactos") {
      return (
        <ContactosPage
          empresaActiva={empresaActiva}
          empresas={empresas}
          empresasSeleccionadas={empresasSeleccionadas}
        />
      );
    }

    if (pantallaActiva === "pacientes") {
      return (
        <PacientesModule
  empresaActiva={empresaActiva}
  empresas={empresas}
  empresasSeleccionadas={empresasSeleccionadas}
/>
      );
    }

if (pantallaActiva === "inventario") {
      return (
        <InventarioPage
          empresaActiva={empresaActiva}
          empresas={empresas}
          empresasSeleccionadas={empresasSeleccionadas}
          initialPurchaseOrderId={inventoryReceiptFlow?.pedidoId || null}
          onInitialPurchaseOrderOpened={() => {
            sessionStorage.removeItem("erp:inventoryReceiptFlow");
            setInventoryReceiptFlow(null);
          }}
        />
      );
    }

    if (pantallaActiva === "caja_beta") {
      if(!mostrarCajaBeta)return <div role="alert" style={{padding:24}}>No tenés acceso operativo a Caja diaria Beta en esta empresa.</div>;
      return <CajaDiariaBeta key={`${user.id}:${empresaCajaBeta.id}:${empresasCajaBeta.map(e=>e.id).sort().join("|")}`} empresasAutorizadas={empresasCajaBeta} empresaInicial={empresaCajaBeta} usuarioId={user.id}/>;
    }
    if (pantallaActiva === "caja") {
      return <CajaDiariaPage empresaActiva={empresaActiva} />;
    }

    if (pantallaActiva === "caja_chica") {
      return <CajaChicaPage empresaActiva={empresaActiva} />;
    }

    if (pantallaActiva === "ventas") {
  return (
    <VentasPage
      empresaActiva={empresaActiva}
      onOpenContacts={() => setPantallaActiva("contactos")}
    />
  );
}

    if (pantallaActiva === "compras") {
      return (
        <ComprasPage
          empresaActiva={empresaActiva}
          initialPurchaseOrderId={purchaseSignatureFlow?.pedidoId || null}
          onInitialPurchaseOrderOpened={() => {
            sessionStorage.removeItem("erp:purchaseSignatureFlow");
            setPurchaseSignatureFlow(null);
          }}
          onOpenContacts={() => setPantallaActiva("contactos")}
          onOpenInventoryReceipt={(pedido) => {
            if (!pedido?.id) {
              console.error("No se puede abrir la recepción: el pedido no tiene id.", pedido);
              return;
            }

            const flow = {
              pedidoId: pedido.id,
              pedidoNumero: pedido.numero || null,
              empresaId: pedido.empresa_id || empresaActiva?.id || null,
            };

            sessionStorage.setItem(
              "erp:inventoryReceiptFlow",
              JSON.stringify(flow)
            );
            setInventoryReceiptFlow(flow);
            setPantallaActiva("inventario");
          }}
          onOpenPurchaseAuthorizationSignature={async ({ pedido }) => {
            const documentId =
              pedido?.autorizacion_firma_documento_id ||
              pedido?.firma_documento_id ||
              pedido?.autorizacion?.firma_documento_id;

            if (!documentId) {
              throw new Error(
                "La solicitud no tiene un documento de firma vinculado. Restablecé y solicitá la autorización nuevamente."
              );
            }

            const flow = {
              pedidoId: pedido.id,
              pedidoNumero: pedido.numero || null,
              documentId,
              empresaId: empresaActiva?.id || empresaActiva,
            };

            sessionStorage.setItem(
              "erp:purchaseSignatureFlow",
              JSON.stringify(flow)
            );
            setPurchaseSignatureFlow(flow);
            setPantallaActiva("firma_electronica");
            return { deferred: true, documentId };
          }}
        />
      );
    }

    if (pantallaActiva === "firma_electronica") {
      return (
        <FirmaElectronicaPage
          empresaActiva={empresaActiva}
          usuarioActual={user}
          initialDocumentId={purchaseSignatureFlow?.documentId || null}
          source={
            purchaseSignatureFlow
              ? {
                  modulo_origen: "compras",
                  documento_origen_id: purchaseSignatureFlow.pedidoId,
                  documento_origen_numero: purchaseSignatureFlow.pedidoNumero,
                  returnTo: "compras",
                }
              : null
          }
          onBack={() => {
            if (purchaseSignatureFlow) {
              sessionStorage.removeItem("erp:purchaseSignatureFlow");
              setPurchaseSignatureFlow(null);
              setPantallaActiva("compras");
              return;
            }
            setPantallaActiva("dashboard");
          }}
        />
      );
    }

    if (pantallaActiva === "configuracion") {
      return (
        <ConfiguracionGeneralPage
          onEmpresaUpdated={actualizada=>{setEmpresas(rows=>rows.map(e=>e.id===actualizada.id?{...e,...actualizada}:e));setEmpresasSeleccionadas(rows=>rows.map(e=>e.id===actualizada.id?{...e,...actualizada}:e));}}
          empresaActiva={empresaActiva}
          empresas={empresas}
          empresasSeleccionadas={empresasSeleccionadas}
          onVolver={() => setPantallaActiva("dashboard")}
        />
      );
    }

    if (pantallaActiva === "usuarios") {
      return <UsuariosDashboard096 />;
    }

    if (pantallaActiva === "dashboard") {
      return (
        <DashboardHome
          key={`${user?.id || "sesion"}:${[...idsEmpresasSeleccionadas].sort().join("|")}`}
          storageKey={`erp:inicio:favoritos:${user?.id || "sesion"}:${[...idsEmpresasSeleccionadas].sort().join("|")}`}
          modulos={modulosVisibles}
          onAbrirModulo={abrirModulo}
        />
      );
    }

    const info = MODULOS_INFO[pantallaActiva] || {
      nombre: pantallaActiva,
      descripcion: "Módulo",
      icono: "◦",
      colores: "from-slate-500 to-slate-800",
    };

    return (
      <ModuloPlaceholder
        info={info}
        onVolver={() => setPantallaActiva("dashboard")}
      />
    );
  };

  if (cargando) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100">
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-5 font-black shadow-sm">
          Cargando ERP...
        </div>
      </div>
    );
  }

  return (
    <ERPLayout
      pantallaActiva={pantallaActiva}
      empresaActiva={empresaActiva}
      empresas={empresas}
      empresasSeleccionadas={empresasSeleccionadas}
      usuario={user}
      rolActivo={rol}
      modulosActivos={modulosVisibles}
      onCambiarEmpresas={cambiarEmpresasSeleccionadas}
      onCambiarPantalla={pantalla=>{if(pantalla===pantallaActiva || permitirSalidaCajaBeta())setPantallaActiva(pantalla);}}
      onLogout={salir}
    >
      {renderPantalla()}
    </ERPLayout>
  );
}

function DashboardHome({ modulos, onAbrirModulo, storageKey }) {
  const groups = useMemo(() => createDashboardGroups(modulos, MODULOS_INFO), [modulos]);
  return <ModulesHome groups={groups} onSelect={m => onAbrirModulo(m.id)} storageKey={storageKey} />;
}

function ModuloPlaceholder({ info, onVolver }) {
  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-8 shadow-sm">
      <button
        type="button"
        onClick={onVolver}
        className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-black text-slate-600 hover:bg-slate-100"
      >
        ← Volver al inicio
      </button>

      <div className="flex items-center gap-4">
        <div
          className={`grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br ${info.colores} text-3xl text-white shadow-lg`}
        >
          {info.icono}
        </div>

        <div>
          <h1 className="text-4xl font-black">{info.nombre}</h1>
          <p className="mt-1 text-sm font-semibold text-slate-500">
            {info.descripcion}
          </p>
        </div>
      </div>
    </div>
  );
}