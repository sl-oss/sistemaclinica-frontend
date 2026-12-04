/* ATLAS095 */
import PartidasPage from './partidas/PartidasPage';
import CatalogoCuentasPage from "./catalogo/pages/CatalogoCuentasPage";
import LibrosIvaPage from "./fiscal/pages/LibrosIvaPage";
import { useEffect, useMemo, useRef, useState } from "react";
import ContabilidadCuentasPorCobrarPage from "./ContabilidadCuentasPorCobrarPage";
import ContabilidadMetodosCobroPage from "./ContabilidadMetodosCobroPage";
import ContabilidadPagosCxCPage from "./ContabilidadPagosCxCPage";
import ContabilidadImpuestosPage from "./ContabilidadImpuestosPage";
import ContabilidadPosicionesFiscalesPage from "./ContabilidadPosicionesFiscalesPage";

import "./styles/atlasContabilidad096.css";

const MENU_CONTABILIDAD = [
  {label:"Partidas",items:[{key:"contabilidad_partidas",label:"Partidas contables"}]},
  { label: "Tributos", items: [{ key: "contabilidad_libros_iva", label: "Libros de IVA, anexos y PAC" }] },
  {
    label: "Clientes",
    items: [
      { key: "contabilidad_cuentas_por_cobrar", label: "Antigüedad de saldos" },
      { key: "contabilidad_Pagos_CXC", label: "Pagos Entrantes" },
    ],
  },
  {
    label: "Proveedores",
    items: [
      { key: "contabilidad_cuentas_por_pagar", label: "Cuentas por pagar" },
      { key: "contabilidad_pagos_salientes", label: "Pagos salientes" },
    ],
  },
  {
    label: "Configuración",
    items: [
      { key: "contabilidad_catalogo_cuentas", label: "Catálogo de cuentas" },
      { key: "contabilidad_metodos_cobro", label: "Métodos de pago" },
      { key: "contabilidad_impuestos", label: "Impuestos" },
      { key: "contabilidad_posiciones_fiscales", label: "Posiciones fiscales" },
    ],
  },
];

const MODULO_TO_TAB = {
  partidas: "contabilidad_partidas",
  asientos: "contabilidad_partidas",
  catalogo_cuentas: "contabilidad_catalogo_cuentas",
  cuentas_contables: "contabilidad_catalogo_cuentas",
  plan_cuentas: "contabilidad_catalogo_cuentas",
  cuentas_por_cobrar: "contabilidad_cuentas_por_cobrar",
  antiguedad_saldos: "contabilidad_cuentas_por_cobrar",
  antigüedad_saldos: "contabilidad_cuentas_por_cobrar",
  cxc: "contabilidad_cuentas_por_cobrar",
  cobros: "contabilidad_cuentas_por_cobrar",
  contabilidad: "contabilidad_cuentas_por_cobrar",
  cuentas_por_pagar: "contabilidad_cuentas_por_pagar",
  cxp: "contabilidad_cuentas_por_pagar",
  antiguedad_proveedores: "contabilidad_cuentas_por_pagar",
  pagos_salientes: "contabilidad_pagos_salientes",
  egresos: "contabilidad_pagos_salientes",
  metodos_pago: "contabilidad_metodos_cobro",
  metodos_cobro: "contabilidad_metodos_cobro",
  formas_pago: "contabilidad_metodos_cobro",
  libros_iva: "contabilidad_libros_iva",
  fiscal: "contabilidad_libros_iva",
  impuestos: "contabilidad_impuestos",
  tax: "contabilidad_impuestos",
  posiciones_fiscales: "contabilidad_posiciones_fiscales",
  posicion_fiscal: "contabilidad_posiciones_fiscales",
};

function normalizarDestino(payload = {}) {
  const pantallaDirecta = payload.pantalla || payload.tab || payload.key;

  if (pantallaDirecta) {
    return {
      tab: pantallaDirecta,
      id: payload.id || null,
      action: payload.action || payload.accion || "view",
      filtros: payload.filtros || {},
    };
  }

  const modulo = String(payload.modulo || payload.module || "").toLowerCase();
  const tab = MODULO_TO_TAB[modulo] || null;

  return {
    tab,
    id: payload.id || null,
    action: payload.action || payload.accion || "view",
    filtros: payload.filtros || {},
  };
}

export default function ContabilidadModuleRouter({ pantallaActiva, empresaActiva }) {
  const [tabActiva, setTabActiva] = useState(
    pantallaActiva || "contabilidad_cuentas_por_cobrar"
  );
  const [menuAbierto, setMenuAbierto] = useState(null);
  const navRef = useRef(null);
  useEffect(() => {
    if (!menuAbierto) return;
    const outside = e => { if (!navRef.current?.contains(e.target)) setMenuAbierto(null); };
    const escape = e => { if (e.key === 'Escape') setMenuAbierto(null); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [menuAbierto]);
  const [contextoNavegacion, setContextoNavegacion] = useState(null);

  useEffect(() => {
    if (pantallaActiva) setTabActiva(pantallaActiva);
  }, [pantallaActiva]);

  useEffect(() => {
    const handleNavigate = (event) => {
      const destino = normalizarDestino(event.detail || {});
      if (!destino.tab) return;

      setTabActiva(destino.tab);
      setMenuAbierto(null);
      setContextoNavegacion({
        id: destino.id,
        action: destino.action,
        filtros: destino.filtros || {},
        raw: event.detail || {},
        ts: Date.now(),
      });
    };

    window.addEventListener("contabilidad:navigate", handleNavigate);
    window.addEventListener("montekido:navigate", handleNavigate);

    return () => {
      window.removeEventListener("contabilidad:navigate", handleNavigate);
      window.removeEventListener("montekido:navigate", handleNavigate);
    };
  }, []);

  const navegar = (modulo, id, action = "view") => {
    const destino = normalizarDestino({ modulo, id, action });
    if (!destino.tab) return;

    setTabActiva(destino.tab);
    setMenuAbierto(null);
    setContextoNavegacion({
      id: destino.id,
      action: destino.action,
      filtros: destino.filtros || {},
      raw: { modulo, id, action },
      ts: Date.now(),
    });
  };

  const renderPantalla = () => {
    switch (tabActiva) {
      case "contabilidad_partidas": return <PartidasPage key={typeof empresaActiva==='object'?empresaActiva?.id:empresaActiva} empresaActiva={empresaActiva}/>;
      case "contabilidad_catalogo_cuentas":
        return <CatalogoCuentasPage empresaActiva={empresaActiva}/>;
      case "contabilidad_libros_iva": return <LibrosIvaPage empresaActiva={empresaActiva}/>;
      case "contabilidad_cuentas_por_cobrar":
        return (
          <ContabilidadCuentasPorCobrarPage
            onNavigate={navegar}
            contextoNavegacion={contextoNavegacion}
            empresaActiva={empresaActiva}
          />
        );

      case "contabilidad_cuentas_por_pagar":
        return (
          <ContabilidadCuentasPorCobrarPage
            onNavigate={navegar}
            contextoNavegacion={contextoNavegacion}
            empresaActiva={empresaActiva}
            tipoOperacion="saliente"
            titulo="Cuentas por pagar"
          />
        );

      case "contabilidad_pagos_salientes":
        return (
          <ContabilidadPagosCxCPage
            contextoNavegacion={contextoNavegacion}
            empresaActiva={empresaActiva}
            tipoOperacion="saliente"
            titulo="Pagos salientes"
          />
        );

      case "contabilidad_metodos_cobro":
        return (
          <ContabilidadMetodosCobroPage
            contextoNavegacion={contextoNavegacion}
          />
        );

      case "contabilidad_impuestos":
        return (
          <ContabilidadImpuestosPage
            contextoNavegacion={contextoNavegacion}
            empresaActiva={empresaActiva}
          />
        );

      case "contabilidad_posiciones_fiscales":
        return (
          <ContabilidadPosicionesFiscalesPage
            contextoNavegacion={contextoNavegacion}
            empresaActiva={empresaActiva}
          />
        );

      case "contabilidad_Pagos_CXC":
        return (
          <ContabilidadPagosCxCPage
            contextoNavegacion={contextoNavegacion}
            empresaActiva={empresaActiva}
            tipoOperacion="entrante"
            titulo="Pagos CxC"
          />
        );

      default:
        return (
          <ContabilidadCuentasPorCobrarPage
            onNavigate={navegar}
            contextoNavegacion={contextoNavegacion}
            empresaActiva={empresaActiva}
          />
        );
    }
  };

  const tabActual = useMemo(() => {
    for (const grupo of MENU_CONTABILIDAD) {
      const item = grupo.items.find((x) => x.key === tabActiva);
      if (item) return item;
    }
    return MENU_CONTABILIDAD.flatMap(grupo=>grupo.items).find(item=>item.key==="contabilidad_cuentas_por_cobrar");
  }, [tabActiva]);

  return (
    <div className="atlas-contabilidad096 space-y-3 pt-3">
      <nav ref={navRef} aria-label="Navegación de contabilidad" className="atc-nav">
        {MENU_CONTABILIDAD.filter(grupo=>!(tabActiva==='contabilidad_partidas'&&grupo.items.length===1&&grupo.items[0].key==='contabilidad_partidas')).map((grupo) => (
          <div key={grupo.label} className="atc-nav-group">
            <button
              type="button"
              onClick={() =>
                setMenuAbierto(menuAbierto === grupo.label ? null : grupo.label)
              }
              aria-expanded={menuAbierto === grupo.label}
              className={`atc-nav-trigger ${
                grupo.items.some((item) => item.key === tabActiva)
                  ? "atc-current"
                  : ""
              }`}
            >
              {grupo.label}<span aria-hidden="true" className="atc-chevron">⌄</span>
            </button>

            {menuAbierto === grupo.label && (
              <div className="atc-nav-menu">
                {grupo.items.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setTabActiva(item.key);
                      setMenuAbierto(null);
                      setContextoNavegacion(null);
                    }}
                    aria-current={tabActiva === item.key ? "page" : undefined}
                    className={`atc-nav-item ${
                      tabActiva === item.key
                        ? "atc-current"
                        : ""
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {/* ATLAS095: se elimina la etiqueta repetida del módulo */}
      </nav>

      {renderPantalla()}
    </div>
  );
}
