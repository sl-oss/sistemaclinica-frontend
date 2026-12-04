import CuentasContactoFields from "../../modules/contabilidad/catalogo/components/CuentasContactoFields";
import ContactoFiscalFields from "../../modules/contabilidad/fiscal/components/ContactoFiscalFields";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../../supabaseClient";
import ModuleTabs from "../../components/erp/ModuleTabs";
import CatalogosPage from "./CatalogosPage";

function AtlasContactosStyles() {
  return <style>{`
.atlas-contactos096,.atlas-contact-popup,.atlas-contact-overlay{--atc-ink:#052e2b;--atc-primary:#047857;--atc-line:#d5e3db;--atc-soft:#eaf4ee;min-width:0}
.atlas-contactos096>div.relative.z-30{padding:5px 10px;min-height:44px;border-radius:10px;border-color:var(--atc-line);box-shadow:none}
.atlas-contactos096>div.relative.z-30>div>div>button{min-height:32px;padding:6px 12px;font-size:12px;border-radius:7px}
.atlas-contactos096>div.relative.z-30 button[class~="bg-cyan-50"]{background:#e8f6ed;color:var(--atc-primary)}
.atlas-contactos096>div.relative.z-30 [class~="min-w-[280px]"]{min-width:220px;max-width:calc(100vw - 32px);border-radius:9px;border-color:var(--atc-line)}
.atlas-contactos096>div.relative.z-30 [class~="text-cyan-700"]{color:var(--atc-primary)}
.atlas-contact-toolbar,.atlas-contact-formhead{background:linear-gradient(110deg,#f0faf5,#fff)}
.atlas-contact-toolbar,.atlas-contact-list,.atlas-contact-form{border-color:var(--atc-line);box-shadow:none}
.atlas-contactos096 h1{font-size:21px;font-weight:700;letter-spacing:-.025em;line-height:1.3;color:var(--atc-ink)}
.atlas-contactos096 h3,.atlas-contact-overlay h3{font-size:17px;line-height:1.35;color:var(--atc-ink)}
.atlas-contact-list table th{background:#eaf4ee;color:#476b59;font-size:10px;text-transform:uppercase;letter-spacing:.04em;font-weight:650;padding:10px 12px;white-space:nowrap}
.atlas-contact-list table td{padding:9px 12px;font-size:12px;line-height:1.45;vertical-align:middle;border-color:#edf2ef}
.atlas-contact-list table tbody tr:hover{background:#f6fbf8}
.atlas-contact-list table td p.font-black{font-weight:650}
.atlas-contact-list table td .h-10.w-10{width:34px;height:34px;border-radius:9px}
.atlas-contact-list .overflow-x-auto{scrollbar-color:#b8d5c5 #f0f7f2}
.atlas-contact-searchbox,.atlas-contact-field{border:1px solid #cbdcd1;border-radius:7px}
.atlas-contact-field{height:36px;font-size:13px;font-weight:500;box-sizing:border-box;min-width:0}
.atlas-contact-field:disabled{background:#f4f7f5}
.atlas-contact-field:focus,.atlas-contact-searchbox:focus-within{border-color:#047857;box-shadow:0 0 0 2px #04785718}
.atlas-contactos096 :is(button,label)[class~="bg-emerald-700"],.atlas-contact-overlay button[class~="bg-emerald-700"]{background:#047857;border-radius:8px}
.atlas-contactos096 button[class~="bg-emerald-700"]:hover:not(:disabled),.atlas-contact-overlay button[class~="bg-emerald-700"]:hover:not(:disabled){background:#065f46}
.atlas-contactos096 :is(button,input,select,textarea):focus-visible,.atlas-contact-popup button:focus-visible,.atlas-contact-overlay :is(button,input,select):focus-visible{outline:2px solid #78b99b;outline-offset:2px}
.atlas-contact-tabs{background:#f9fcfa;gap:18px}
.atlas-contact-tabs button{height:39px;font-size:12px;font-weight:650}
.atlas-contact-tabs button:has(>span.absolute){color:#047857}
.atlas-contact-tabs button>span.absolute{background:#047857;height:2px}
.atlas-contact-popup{border-color:#cbdcd1;border-radius:9px;box-shadow:0 12px 30px #052e2b25}
.atlas-contact-overlay>div{border-color:#d5e3db;border-radius:12px;max-height:90vh;overflow-y:auto}
.atlas-contact-overlay>div>div:first-child{background:linear-gradient(110deg,#f0faf5,#fff)}
.atlas-contactos096 :is(input,select,textarea)[class~="border-slate-200"],.atlas-contact-overlay :is(input,select,textarea)[class~="border-slate-200"]{border-color:#cbdcd1;border-radius:7px}
.atlas-contactos096 input[type=checkbox]{accent-color:#047857}
@media(max-width:760px){.atlas-contact-toolbar>div:first-child{gap:8px}.atlas-contact-search{flex:1 1 100%;order:3;max-width:100%}.atlas-contact-toolbar>div:first-child>div:last-child{gap:8px}.atlas-contact-search>div.absolute{width:100%;max-height:60vh;overflow-y:auto}.atlas-contactos096 h1{font-size:19px}.atlas-contact-familygrid{overflow-y:auto;display:block}.atlas-contact-tabs{gap:14px}.atlas-contact-overlay{padding:10px}}
`}</style>;
}

const CONTACTOS_SCHEMA = "erp_core";
const CONTACTOS_TABLE = "contactos";
const CATALOGOS_SCHEMA = "erp_core";
const CATALOGOS_TABLE = "catalogos";
const MODULO_CATALOGOS = "clinica";

const CONTACTOS_MENU_GROUPS = [
  {
    id: "contactos",
    label: "Contactos",
    items: [
      {
        id: "lista",
        label: "Contactos",
        description: "Listado de contactos.",
      },
    ],
  },
  {
    id: "configuracion",
    label: "Configuración",
    items: [
      {
        id: "catalogos",
        label: "Catálogos",
        description: "Valores generales utilizados por Contactos.",
      },
    ],
  },
];

const EMPTY_FORM = {
  tipo_persona: "natural",
  nombre: "",
  razon_social: "",
  correo_electronico: "",
  telefono: "",
  foto_url: "",

  sexo_catalogo_id: "",
  estado_civil_catalogo_id: "",
  idioma_catalogo_id: "",
  profesion: "",

  pais_catalogo_id: "",
  departamento_catalogo_id: "",
  municipio_id: "",
  distrito_catalogo_id: "",
  estado_provincia: "",
  ciudad: "",
  calle: "",
  complemento_direccion: "",

  tipo_documento_catalogo_id: "",
  numero_documento: "",
  nit: "",
  nrc: "",
  dui: "",
  pasaporte: "",
  nif: "",
  actividad_economica_catalogo_id: "",
  giro: "",

  cuenta_por_cobrar_catalogo_id: "",
  cuenta_por_pagar_catalogo_id: "",
  cuenta_por_cobrar_id: "",
  cuenta_por_pagar_id: "",
};

const TABS = [
  ["datos", "Datos generales"],
  ["familia", "Familia"],
  ["direccion", "Dirección"],
  ["documentos", "Documentos y fiscal"],
  ["contabilidad", "Contabilidad"],
];

const CATALOG_CONFIG = {
  sexo: { label: "Sexo", singular: "sexo" },
  estado_civil: { label: "Estado civil", singular: "estado civil" },
  idioma: { label: "Idioma", singular: "idioma" },
  pais: { label: "País", singular: "país" },
  departamento: { label: "Departamento", singular: "departamento" },
  municipio: { label: "Municipio", singular: "municipio" },
  distrito: { label: "Distrito", singular: "distrito" },
  tipo_documento: {
    label: "Tipo de documento",
    singular: "tipo de documento",
  },
  tipo_relacion: { label: "Relación familiar", singular: "relación" },
  actividad_economica: {
    label: "Actividad económica",
    singular: "actividad económica",
    usaCodigo: true,
  },
};

function getInitials(value = "") {
  const parts = String(value)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  return parts.map((part) => part.charAt(0).toUpperCase()).join("") || "C";
}

function Avatar({ src, nombre, size = "md" }) {
  const cls =
    size === "xl" ? "h-24 w-24 text-3xl" : "h-10 w-10 text-sm";

  if (src) {
    return (
      <img
        src={src}
        alt={nombre || "Contacto"}
        className={`${cls} rounded-2xl object-cover ring-1 ring-slate-200`}
      />
    );
  }

  return (
    <div
      className={`${cls} grid place-items-center rounded-2xl bg-emerald-50 font-black text-emerald-700 ring-1 ring-emerald-100`}
    >
      {getInitials(nombre)}
    </div>
  );
}

function extraerEmpresaId(valor) {
  if (!valor) return null;
  if (typeof valor === "string") return valor;
  if (typeof valor === "number") return String(valor);

  return (
    valor.id ||
    valor.empresa_id ||
    valor.empresaId ||
    valor.value ||
    null
  );
}

function normalizarEmpresaIds(
  empresasSeleccionadas,
  empresaActiva,
  empresas = []
) {
  const seleccionadas = Array.isArray(empresasSeleccionadas)
    ? empresasSeleccionadas
    : empresasSeleccionadas
      ? [empresasSeleccionadas]
      : [];

  const seleccionadasIds = seleccionadas
    .map(extraerEmpresaId)
    .filter(Boolean)
    .map(String);

  if (seleccionadasIds.length) return [...new Set(seleccionadasIds)];

  const activaId = extraerEmpresaId(empresaActiva);
  if (activaId) return [String(activaId)];

  const empresasIds = (Array.isArray(empresas) ? empresas : [])
    .map(extraerEmpresaId)
    .filter(Boolean)
    .map(String);

  return empresasIds.length === 1 ? [empresasIds[0]] : [];
}

function getErrorMessage(error, fallback) {
  if (!error) return fallback;

  if (error.code === "23505") {
    return "Ya existe un registro con esos datos para la empresa.";
  }

  if (error.code === "23503") {
    return "El registro está relacionado con otros datos y no puede eliminarse.";
  }

  if (
    error.code === "42501" ||
    String(error.message || "").toLowerCase().includes("row-level security")
  ) {
    return "Supabase bloqueó la operación por RLS. Verificá que el usuario pertenezca a la empresa activa.";
  }

  if (error.code === "42P01") {
    return `No existe ${CONTACTOS_SCHEMA}.${CONTACTOS_TABLE}. Creá la tabla de contactos antes de utilizar esta pantalla.`;
  }

  return error.message || fallback;
}

function InputLinea({
  label,
  value,
  onChange,
  placeholder = "",
  type = "text",
  required = false,
  disabled = false,
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
        {required ? " *" : ""}
      </span>

      <input
        type={type}
        required={required}
        disabled={disabled}
        value={value || ""}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={placeholder}
        className={`atlas-contact-field h-9 w-full rounded-lg border bg-white px-3 text-sm font-semibold outline-none placeholder:text-slate-400 ${
          disabled
            ? "cursor-not-allowed border-slate-100 text-slate-400"
            : "border-slate-200 text-slate-800 focus:border-emerald-500"
        }`}
      />
    </label>
  );
}

function SelectLinea({
  label,
  value,
  onChange,
  options = [],
  placeholder = "Seleccionar",
  disabled = false,
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
      </span>

      <select
        disabled={disabled}
        value={value || ""}
        onChange={(event) => onChange?.(event.target.value)}
        className={`atlas-contact-field h-9 w-full rounded-lg border bg-white px-3 text-sm font-semibold outline-none ${
          disabled
            ? "cursor-not-allowed border-slate-100 text-slate-400"
            : "border-slate-200 text-slate-800 focus:border-emerald-500"
        }`}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function CatalogSelect({
  label,
  tipo,
  value,
  onChange,
  catalogos,
  parentId = null,
  disabled = false,
  onOpenCatalog,
  onSelectItem,
}) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [posicion, setPosicion] = useState(null);
  const inputRef = useRef(null);

  const disponibles = useMemo(() => {
    return catalogos
      .filter(
        (item) =>
          item.tipo === tipo &&
          item.activo !== false &&
          (!parentId || String(item.parent_id) === String(parentId))
      )
      .sort(
        (a, b) =>
          Number(a.orden || 0) - Number(b.orden || 0) ||
          String(a.nombre).localeCompare(String(b.nombre), "es")
      );
  }, [catalogos, tipo, parentId]);

  const seleccionado = catalogos.find(
    (item) => String(item.id) === String(value)
  );

  useEffect(() => {
    if (!abierto) {
      setTexto(
        seleccionado
          ? `${seleccionado.codigo ? `${seleccionado.codigo} · ` : ""}${seleccionado.nombre}`
          : ""
      );
    }
  }, [seleccionado?.id, abierto]);

  const filtrados = useMemo(() => {
    const q = texto.trim().toLowerCase();

    if (!q || (seleccionado && texto.includes(seleccionado.nombre))) {
      return disponibles.slice(0, 4);
    }

    return disponibles
      .filter((item) =>
        [item.codigo, item.nombre, item.descripcion]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 4);
  }, [disponibles, texto, seleccionado]);

  useEffect(() => {
    if (!abierto) {
      setPosicion(null);
      return;
    }

    const actualizarPosicion = () => {
      const input = inputRef.current;
      if (!input) return;

      const rect = input.getBoundingClientRect();
      const margen = 12;

      /*
       * La altura depende de cuántos resultados se muestran.
       * Así evitamos que un menú pequeño (por ejemplo, sin coincidencias)
       * salte innecesariamente hasta la parte superior de la pantalla.
       */
      const filasVisibles = Math.max(1, filtrados.length);
      const altoLista = filtrados.length === 0
        ? 72
        : Math.min(filasVisibles * 58, 232);
      const altoFooter = 52;
      const altoEstimado = altoLista + altoFooter + 12;

      const espacioAbajo = window.innerHeight - rect.bottom;
      const espacioArriba = rect.top;
      const abrirArriba =
        espacioAbajo < altoEstimado + margen &&
        espacioArriba > espacioAbajo &&
        espacioArriba >= altoEstimado + margen;

      setPosicion({
        left: Math.min(
          Math.max(margen, rect.left),
          window.innerWidth -
            Math.min(
              Math.max(rect.width, 280),
              window.innerWidth - margen * 2
            ) -
            margen
        ),
        width: Math.min(
          Math.max(rect.width, 280),
          window.innerWidth - margen * 2
        ),
        top: abrirArriba
          ? Math.max(margen, rect.top - altoEstimado - 6)
          : Math.min(
              rect.bottom + 6,
              window.innerHeight - altoEstimado - margen
            ),
        abrirArriba,
      });
    };

    actualizarPosicion();

    window.addEventListener("resize", actualizarPosicion);
    window.addEventListener("scroll", actualizarPosicion, true);

    return () => {
      window.removeEventListener("resize", actualizarPosicion);
      window.removeEventListener("scroll", actualizarPosicion, true);
    };
  }, [abierto, filtrados.length]);



  const seleccionar = (item) => {
    onChange?.(item.id);
    onSelectItem?.(item);
    setTexto(
      `${item.codigo ? `${item.codigo} · ` : ""}${item.nombre}`
    );
    setAbierto(false);
  };

  const cerrar = () => {
    setAbierto(false);
    setTexto(
      seleccionado
        ? `${seleccionado.codigo ? `${seleccionado.codigo} · ` : ""}${seleccionado.nombre}`
        : ""
    );
  };

  return (
    <div className="relative">
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
      </label>

      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          value={texto}
          onFocus={() => {
            if (!disabled) {
              setAbierto(true);
              if (seleccionado) setTexto("");
            }
          }}
          onChange={(event) => {
            setTexto(event.target.value);
            setAbierto(true);

            if (!event.target.value.trim()) {
              onChange?.("");
            }
          }}
          placeholder="Escribí para buscar..."
          className={`atlas-contact-field h-9 w-full rounded-lg border bg-white px-3 pr-8 text-sm font-semibold outline-none placeholder:text-slate-400 ${
            disabled
              ? "cursor-not-allowed border-slate-100 text-slate-400"
              : "border-slate-200 text-slate-800 focus:border-emerald-500"
          }`}
        />

        {!disabled && (
          <button
            type="button"
            onClick={() => setAbierto((current) => !current)}
            className="absolute right-0 top-1/2 -translate-y-1/2 px-2 text-slate-400 hover:text-slate-700"
            aria-label={`Abrir opciones de ${label}`}
          >
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className={`h-4 w-4 transition ${
                abierto ? "rotate-180" : ""
              }`}
            >
              <path
                fillRule="evenodd"
                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        )}

        {abierto &&
          !disabled &&
          posicion &&
          typeof document !== "undefined" &&
          createPortal(
            <>
              <button
                type="button"
                aria-label={`Cerrar opciones de ${label}`}
                onClick={cerrar}
                className="fixed inset-0 z-[9998] cursor-default bg-transparent"
              />

              <div
                style={{
                  position: "fixed",
                  left: posicion.left,
                  top: posicion.top,
                  width: posicion.width,
                }}
                className={`atlas-contact-popup z-[9999] max-h-[290px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl ${
                  posicion.abrirArriba
                    ? "origin-bottom"
                    : "origin-top"
                }`}
              >
                <div className="max-h-[235px] overflow-y-auto p-1.5">
                  {filtrados.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => seleccionar(item)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition ${
                        String(value) === String(item.id)
                          ? "bg-emerald-50 text-emerald-700"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-black">
                          {item.nombre}
                        </span>
                        {item.codigo && (
                          <span className="block truncate text-[11px] font-semibold text-slate-400">
                            Código: {item.codigo}
                          </span>
                        )}
                      </span>

                      {String(value) === String(item.id) && (
                        <span className="shrink-0 text-emerald-600">✓</span>
                      )}
                    </button>
                  ))}

                  {filtrados.length === 0 && (
                    <div className="px-3 py-6 text-center text-xs font-black text-slate-400">
                      No se encontraron coincidencias.
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-100 bg-slate-50 p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAbierto(false);
                      onOpenCatalog?.({
                        tipo,
                        label,
                        parentId,
                        value,
                        onSelect: onChange,
                      });
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-black text-emerald-700 transition hover:bg-emerald-100"
                  >
                    <span>Ver más resultados</span>
                    <span>→</span>
                  </button>
                </div>
              </div>
            </>,
            document.body
          )}
      </div>

      {disponibles.length === 0 && !disabled && (
        <p className="mt-1 text-[11px] font-semibold text-amber-600">
          No hay valores disponibles. Abrí el campo y usá “Ver más resultados”.
        </p>
      )}
    </div>
  );
}

function CatalogPickerModal({
  config,
  catalogos,
  empresaId,
  usuarioId,
  onClose,
  onCreated,
}) {
  const [busqueda, setBusqueda] = useState("");
  const [creando, setCreando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  if (!config) return null;

  const definicion = CATALOG_CONFIG[config.tipo] || {
    label: config.label,
    singular: "valor",
  };

  const opciones = catalogos
    .filter(
      (item) =>
        item.tipo === config.tipo &&
        item.activo !== false &&
        (!config.parentId ||
          String(item.parent_id) === String(config.parentId))
    )
    .filter((item) => {
      const q = busqueda.trim().toLowerCase();
      if (!q) return true;

      return [item.codigo, item.nombre, item.descripcion]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    })
    .sort(
      (a, b) =>
        Number(a.orden || 0) - Number(b.orden || 0) ||
        String(a.nombre).localeCompare(String(b.nombre), "es")
    );

  const crearValor = async () => {
    setMensaje("");

    if (!empresaId) {
      setMensaje("Seleccioná una sola empresa para crear valores.");
      return;
    }

    if (!nombre.trim()) {
      setMensaje(`Escribí el nombre del ${definicion.singular}.`);
      return;
    }

    setGuardando(true);

    const { data, error } = await supabase
      .schema(CATALOGOS_SCHEMA)
      .from(CATALOGOS_TABLE)
      .insert({
        empresa_id: empresaId,
        modulo: MODULO_CATALOGOS,
        tipo: config.tipo,
        codigo: codigo.trim() || null,
        nombre: nombre.trim(),
        parent_id: config.parentId || null,
        activo: true,
        es_principal: false,
        orden: 0,
        metadata: {
          origen: "creado_desde_contactos",
        },
        creado_por: usuarioId || null,
        actualizado_por: usuarioId || null,
      })
      .select(
        "id, empresa_id, modulo, tipo, codigo, nombre, descripcion, parent_id, activo, orden"
      )
      .single();

    setGuardando(false);

    if (error) {
      console.error("Error creando catálogo:", error);
      setMensaje(getErrorMessage(error, "No se pudo crear el valor."));
      return;
    }

    await onCreated?.(data);
    config.onSelect?.(data.id);
    config.onSelectItem?.(data);
    onClose();
  };

  return (
    <div
      className="atlas-contact-overlay fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !guardando) onClose();
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.24em] text-emerald-600">
              Catálogo
            </p>
            <h3 className="text-xl font-black text-slate-950">
              Seleccionar {definicion.label.toLowerCase()}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={guardando}
            className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-lg font-black text-slate-500 hover:bg-slate-100"
          >
            ×
          </button>
        </div>

        <div className="border-b border-slate-200 p-4">
          <div className="flex gap-2">
            <input
              autoFocus
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              placeholder={`Buscar ${definicion.label.toLowerCase()}...`}
              className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />

            <button
              type="button"
              onClick={() => setCreando((current) => !current)}
              className="h-10 rounded-xl bg-emerald-700 px-4 text-xs font-black text-white"
            >
              + Crear
            </button>
          </div>

          {creando && (
            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <p className="mb-3 text-xs font-black uppercase tracking-wide text-emerald-700">
                Crear {definicion.singular}
              </p>

              <div className="grid gap-3 md:grid-cols-[160px_minmax(0,1fr)_auto]">
                <input
                  value={codigo}
                  onChange={(event) => setCodigo(event.target.value)}
                  placeholder="Código (opcional)"
                  className="h-10 rounded-xl border border-emerald-200 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-500"
                />

                <input
                  value={nombre}
                  onChange={(event) => setNombre(event.target.value)}
                  placeholder="Nombre"
                  className="h-10 rounded-xl border border-emerald-200 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-500"
                />

                <button
                  type="button"
                  disabled={guardando}
                  onClick={crearValor}
                  className="h-10 rounded-xl bg-emerald-700 px-4 text-xs font-black text-white disabled:opacity-50"
                >
                  {guardando ? "Creando..." : "Guardar"}
                </button>
              </div>
            </div>
          )}

          {mensaje && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
              {mensaje}
            </div>
          )}
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {opciones.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                config.onSelect?.(item.id);
                config.onSelectItem?.(item);
                onClose();
              }}
              className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50 ${
                String(config.value) === String(item.id)
                  ? "bg-emerald-50"
                  : ""
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-black text-slate-900">
                  {item.nombre}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-slate-400">
                  {item.codigo ? `Código: ${item.codigo}` : "Sin código"}
                </p>
              </div>

              {String(config.value) === String(item.id) && (
                <span className="rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-black text-emerald-700">
                  Seleccionado
                </span>
              )}
            </button>
          ))}

          {opciones.length === 0 && (
            <div className="px-4 py-12 text-center text-sm font-black text-slate-400">
              No se encontraron valores.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


function limpiarTexto(value) {
  const texto = String(value ?? "").trim();
  return texto || null;
}

function normalizarDocumento(value = "") {
  return String(value).trim().toLowerCase();
}

function inferirDocumentoPaciente(paciente, catalogos) {
  const opciones = [
    ["dui", paciente?.dui],
    ["nit", paciente?.nit],
    ["nif", paciente?.nif],
    ["pasaporte", paciente?.pasaporte],
  ];

  const encontrado = opciones.find(([, numero]) => numero);
  if (!encontrado) {
    return { tipoDocumentoCatalogoId: "", numeroDocumento: "", tipoTexto: "Sin tipo" };
  }

  const [codigo, numero] = encontrado;
  const catalogo = catalogos.find((item) => {
    if (item.tipo !== "tipo_documento") return false;
    return (
      normalizarDocumento(item.codigo) === codigo ||
      normalizarDocumento(item.nombre).includes(codigo)
    );
  });

  return {
    tipoDocumentoCatalogoId: catalogo?.id || "",
    numeroDocumento: numero || "",
    tipoTexto: catalogo?.nombre || codigo.toUpperCase(),
  };
}

function construirCamposDocumento(tipoCatalogo, numero) {
  const campos = { nit: null, dui: null, nif: null, pasaporte: null };
  if (!tipoCatalogo || !limpiarTexto(numero)) return campos;

  const clave = normalizarDocumento(
    tipoCatalogo.codigo || tipoCatalogo.nombre
  );
  const valor = limpiarTexto(numero);

  if (clave.includes("dui")) campos.dui = valor;
  else if (clave.includes("nit")) campos.nit = valor;
  else if (clave.includes("nif")) campos.nif = valor;
  else if (clave.includes("pasaporte")) campos.pasaporte = valor;

  return campos;
}

export default function ContactosPage({
  empresaActiva = null,
  empresas = [],
  empresasSeleccionadas = [],
}) {
  const [vista, setVista] = useState("lista");
  const [pacientes, setPacientes] = useState([]);
  const [catalogos, setCatalogos] = useState([]);
  const [familias, setFamilias] = useState([]);
  const [familiasDisponibles, setFamiliasDisponibles] = useState(false);
  const [usuario, setUsuario] = useState(null);
  const [pacienteEditandoId, setPacienteEditandoId] = useState(null);

  const [busqueda, setBusqueda] = useState("");
  const [busquedaAbierta, setBusquedaAbierta] = useState(false);
  const [campoBusqueda, setCampoBusqueda] = useState("todos");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [filtroTipoPersona, setFiltroTipoPersona] = useState("todos");

  const [menuPacienteId, setMenuPacienteId] = useState(null);
  const [menuPacientePosicion, setMenuPacientePosicion] = useState(null);
  const [accionandoPacienteId, setAccionandoPacienteId] = useState(null);
  const botonesPacienteRef = useRef(new Map());

  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("error");

  const empresasConsultaIds = useMemo(
    () =>
      normalizarEmpresaIds(
        empresasSeleccionadas,
        empresaActiva,
        empresas
      ),
    [empresasSeleccionadas, empresaActiva, empresas]
  );

  const modoMultiempresa = empresasConsultaIds.length > 1;
  const empresaGuardarId =
    empresasConsultaIds.length === 1 ? empresasConsultaIds[0] : null;

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUsuario(data?.user || null);
    });
  }, []);

  useEffect(() => {
    cargarTodo();
  }, [empresasConsultaIds.join("|")]);

  useEffect(() => {
    if (!menuPacienteId) {
      setMenuPacientePosicion(null);
      return;
    }

    const actualizarPosicion = () => {
      const boton = botonesPacienteRef.current.get(menuPacienteId);

      if (!boton) {
        setMenuPacienteId(null);
        return;
      }

      const rect = boton.getBoundingClientRect();
      const ancho = 210;
      const alto = 194;
      const margen = 12;
      const espacioAbajo = window.innerHeight - rect.bottom;
      const abrirArriba =
        espacioAbajo < alto + margen && rect.top > alto + margen;

      setMenuPacientePosicion({
        width: ancho,
        left: Math.min(
          Math.max(margen, rect.right - ancho),
          window.innerWidth - ancho - margen
        ),
        top: abrirArriba
          ? Math.max(margen, rect.top - alto - 8)
          : Math.min(
              rect.bottom + 8,
              window.innerHeight - alto - margen
            ),
        abrirArriba,
      });
    };

    actualizarPosicion();

    window.addEventListener("resize", actualizarPosicion);
    window.addEventListener("scroll", actualizarPosicion, true);

    return () => {
      window.removeEventListener("resize", actualizarPosicion);
      window.removeEventListener("scroll", actualizarPosicion, true);
    };
  }, [menuPacienteId]);


  const mostrarMensaje = (texto, tipo = "error") => {
    setMensaje(texto);
    setTipoMensaje(tipo);
  };

  const cargarCatalogosCompletos = async () => {
    const pageSize = 1000;
    let desde = 0;
    const acumulados = [];

    while (true) {
      const hasta = desde + pageSize - 1;

      const { data, error } = await supabase
        .schema(CATALOGOS_SCHEMA)
        .from(CATALOGOS_TABLE)
        .select(
          "id, empresa_id, modulo, tipo, codigo, nombre, descripcion, parent_id, activo, orden, metadata"
        )
        .eq("modulo", MODULO_CATALOGOS)
        .in("empresa_id", empresasConsultaIds)
        .in("tipo", Object.keys(CATALOG_CONFIG))
        .eq("activo", true)
        .order("tipo", { ascending: true })
        .order("orden", { ascending: true })
        .order("nombre", { ascending: true })
        .range(desde, hasta);

      if (error) {
        return { data: null, error };
      }

      const lote = data || [];
      acumulados.push(...lote);

      if (lote.length < pageSize) break;

      desde += pageSize;
    }

    return {
      data: acumulados,
      error: null,
    };
  };

  const cargarTodo = async () => {
    if (!empresasConsultaIds.length) {
      setPacientes([]);
      setCatalogos([]);
      return;
    }

    setCargando(true);
    setFamiliasDisponibles(false);
    setMensaje("");

    const [pacientesResponse, catalogosResponse, familiasResponse] = await Promise.all([
      supabase
        .schema(CONTACTOS_SCHEMA)
        .from(CONTACTOS_TABLE)
        .select(
          `
            id,
            empresa_id,
            tipo_persona,
            nombre,
            razon_social,
            correo_electronico,
            telefono,
            foto_url,
            sexo_catalogo_id,
            estado_civil_catalogo_id,
            idioma_catalogo_id,
            profesion,
            pais_catalogo_id,
            departamento_catalogo_id,
            distrito_catalogo_id,
            estado_provincia,
            ciudad,
            calle,
            complemento_direccion,
            nit,
            nrc,
            dui,
            pasaporte,
            nif,
            actividad_economica_catalogo_id,
            giro,
            cuenta_por_cobrar_catalogo_id,
            cuenta_por_pagar_catalogo_id,
            cuenta_por_cobrar_id,
            cuenta_por_pagar_id,
            activo,
            estado,
            metadata,
            creado_por,
            actualizado_por,
            created_at,
            updated_at
          `
        )
        .in("empresa_id", empresasConsultaIds)
        .order("nombre", { ascending: true }),

      cargarCatalogosCompletos(),
      supabase
        .schema("erp_clinica")
        .from("familias")
        .select("id, empresa_id, codigo, nombre, domicilio, activo")
        .in("empresa_id", empresasConsultaIds)
        .eq("activo", true)
        .order("nombre", { ascending: true }),
    ]);

    setCargando(false);

    if (pacientesResponse.error) {
      console.error("Error cargando contactos:", pacientesResponse.error);
      setPacientes([]);
      mostrarMensaje(
        getErrorMessage(
          pacientesResponse.error,
          "No se pudieron cargar los contactos."
        )
      );
      return;
    }

    if (familiasResponse.error) {
      console.error("Error cargando familias:", familiasResponse.error);
      setFamilias([]);
      // La consulta clínica es opcional: no impedir el uso comercial de Contactos.
      setFamiliasDisponibles(false);
    }

    if (catalogosResponse.error) {
      console.error("Error cargando catálogos:", catalogosResponse.error);
      setCatalogos([]);
      mostrarMensaje(
        getErrorMessage(
          catalogosResponse.error,
          "No se pudieron cargar los catálogos."
        )
      );
      return;
    }

    setPacientes(pacientesResponse.data || []);
    setFamilias(familiasResponse.error ? [] : (familiasResponse.data || []));
    setFamiliasDisponibles(!familiasResponse.error);

    const catalogosCrudos = catalogosResponse.data || [];

    if (import.meta.env.DEV) {
      const actividadesCargadas = catalogosCrudos.filter(
        (item) => item.tipo === "actividad_economica"
      ).length;

      console.info(
        `[Contactos] Catálogos cargados: ${catalogosCrudos.length}. Actividades económicas: ${actividadesCargadas}.`
      );
    }

    // Los catálogos pertenecen exclusivamente a la empresa.
    // Esta protección elimina duplicados accidentales por tipo + código/nombre.
    const catalogosPorClave = new Map();

    for (const item of catalogosCrudos) {
      const clave = [
        item.empresa_id,
        item.tipo,
        String(item.codigo || "").trim().toLowerCase() ||
          String(item.nombre || "").trim().toLowerCase(),
        item.parent_id || "raiz",
      ].join("|");

      if (!catalogosPorClave.has(clave)) {
        catalogosPorClave.set(clave, item);
      }
    }

    setCatalogos([...catalogosPorClave.values()]);
  };

  const catalogoPorId = useMemo(
    () => new Map(catalogos.map((item) => [String(item.id), item])),
    [catalogos]
  );

  const pacientesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return pacientes.filter((paciente) => {
      if (
        filtroEstado === "activos" &&
        paciente.activo === false
      ) {
        return false;
      }

      if (
        filtroEstado === "inactivos" &&
        paciente.activo !== false
      ) {
        return false;
      }

      if (
        filtroTipoPersona !== "todos" &&
        paciente.tipo_persona !== filtroTipoPersona
      ) {
        return false;
      }

      if (!q) return true;

      const actividad = catalogoPorId.get(
        String(
          paciente.actividad_economica_catalogo_id || ""
        )
      );
      const documento = inferirDocumentoPaciente(
        paciente,
        catalogos
      );

      const campos = {
        nombre: [
          paciente.nombre,
          paciente.razon_social,
        ],
        documento: [
          documento.numeroDocumento,
          documento.tipoTexto,
        ],
        actividad: [
          actividad?.nombre,
          actividad?.codigo,
        ],
        contacto: [
          paciente.telefono,
          paciente.correo_electronico,
        ],
      };

      const valores =
        campoBusqueda === "todos"
          ? Object.values(campos).flat()
          : campos[campoBusqueda] || [];

      return valores
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [
    pacientes,
    busqueda,
    campoBusqueda,
    filtroEstado,
    filtroTipoPersona,
    catalogoPorId,
    catalogos,
  ]);

  const abrirNuevo = () => {
    if (!empresaGuardarId) {
      mostrarMensaje(
        "Seleccioná una sola empresa para registrar un contacto."
      );
      return;
    }

    setPacienteEditandoId(null);
    setVista("form");
  };

  const abrirEditar = (paciente) => {
    setPacienteEditandoId(paciente.id);
    setVista("form");
  };

  const duplicarPaciente = async (paciente) => {
    if (!empresaGuardarId) {
      mostrarMensaje(
        "Seleccioná una sola empresa para duplicar un contacto."
      );
      return;
    }

    setAccionandoPacienteId(paciente.id);
    setMenuPacienteId(null);

    const {
      id,
      created_at,
      updated_at,
      creado_por,
      actualizado_por,
      ...datosPaciente
    } = paciente;

    const { error } = await supabase
      .schema(CONTACTOS_SCHEMA)
      .from(CONTACTOS_TABLE)
      .insert({
        ...datosPaciente,
        cuenta_por_cobrar_id: String(paciente.empresa_id)===String(empresaGuardarId)?paciente.cuenta_por_cobrar_id||null:null,
        cuenta_por_pagar_id: String(paciente.empresa_id)===String(empresaGuardarId)?paciente.cuenta_por_pagar_id||null:null,
        empresa_id: empresaGuardarId,
        nombre: paciente.nombre
          ? `${paciente.nombre} (copia)`
          : paciente.nombre,
        razon_social:
          paciente.tipo_persona === "juridica" &&
          paciente.razon_social
            ? `${paciente.razon_social} (copia)`
            : paciente.razon_social,
        activo: true,
        estado: "activo",
        metadata: {
          ...(paciente.metadata || {}),
          origen: "contacto_duplicado",
          contacto_origen_id: paciente.id,
        },
        creado_por: usuario?.id || null,
        actualizado_por: usuario?.id || null,
      });

    setAccionandoPacienteId(null);

    if (error) {
      console.error("Error duplicando paciente:", error);
      mostrarMensaje(
        getErrorMessage(
          error,
          "No se pudo duplicar el contacto."
        )
      );
      return;
    }

    mostrarMensaje("Contacto duplicado correctamente.", "success");
    await cargarTodo();
  };

  const cambiarEstadoPaciente = async (paciente) => {
    if (!empresaGuardarId) {
      mostrarMensaje(
        "Seleccioná una sola empresa para cambiar el estado."
      );
      return;
    }

    setAccionandoPacienteId(paciente.id);
    setMenuPacienteId(null);

    const nuevoActivo = paciente.activo === false;

    const { error } = await supabase
      .schema(CONTACTOS_SCHEMA)
      .from(CONTACTOS_TABLE)
      .update({
        activo: nuevoActivo,
        estado: nuevoActivo ? "activo" : "inactivo",
        actualizado_por: usuario?.id || null,
      })
      .eq("id", paciente.id)
      .eq("empresa_id", empresaGuardarId);

    setAccionandoPacienteId(null);

    if (error) {
      console.error("Error cambiando estado:", error);
      mostrarMensaje(
        getErrorMessage(
          error,
          "No se pudo cambiar el estado del contacto."
        )
      );
      return;
    }

    await cargarTodo();
  };

  const eliminarPaciente = async (paciente) => {
    if (!empresaGuardarId) {
      mostrarMensaje(
        "Seleccioná una sola empresa para eliminar un Contacto."
      );
      return;
    }

    setMenuPacienteId(null);

    const confirmado = window.confirm(
      `¿Eliminar definitivamente a "${
        paciente.razon_social ||
        paciente.nombre ||
        "este contacto"
      }"?\n\nSi tiene citas, cobros u otros registros relacionados, Supabase impedirá eliminarlo. En ese caso podés desactivarlo.`
    );

    if (!confirmado) return;

    setAccionandoPacienteId(paciente.id);

    const { error } = await supabase
      .schema(CONTACTOS_SCHEMA)
      .from(CONTACTOS_TABLE)
      .delete()
      .eq("id", paciente.id)
      .eq("empresa_id", empresaGuardarId);

    setAccionandoPacienteId(null);

    if (error) {
      console.error("Error eliminando paciente:", error);
      mostrarMensaje(
        getErrorMessage(
          error,
          "No se pudo eliminar el Contacto."
        )
      );
      return;
    }

    mostrarMensaje("Contacto eliminado correctamente.", "success");
    await cargarTodo();
  };

  const pacienteEditando = pacientes.find(
    (item) => String(item.id) === String(pacienteEditandoId)
  );

  const cambiarVistaModulo = (nuevaVista) => {
    setMenuPacienteId(null);
    setBusquedaAbierta(false);
    setPacienteEditandoId(null);
    setVista(nuevaVista);
  };

  if (vista === "catalogos") {
    return (
      <div className="atlas-contactos096 space-y-3">
        <AtlasContactosStyles />
        <ModuleTabs
          groups={CONTACTOS_MENU_GROUPS}
          activeItem="catalogos"
          onChange={cambiarVistaModulo}
        />

        <CatalogosPage
          modulo={MODULO_CATALOGOS}
          tipos={Object.keys(CATALOG_CONFIG)}
          empresaActiva={empresaActiva}
          empresas={empresas}
          empresasSeleccionadas={empresasSeleccionadas}
        />
      </div>
    );
  }

  if (vista === "form") {
    return (
      <div className="atlas-contactos096 space-y-3">
        <AtlasContactosStyles />
        <ModuleTabs
          groups={CONTACTOS_MENU_GROUPS}
          activeItem="lista"
          onChange={cambiarVistaModulo}
        />

        <PacienteForm
          key={`${empresaGuardarId||"sin-empresa"}:${pacienteEditando?.id||"nuevo"}`}
          paciente={pacienteEditando}
          pacientes={pacientes}
          catalogos={catalogos}
          familias={familias}
          familiasDisponibles={familiasDisponibles}
          setFamilias={setFamilias}
          empresaId={empresaGuardarId}
          usuarioId={usuario?.id || null}
          onCatalogCreated={(item) => {
            setCatalogos((current) => [...current, item]);
          }}
          onVolver={() => {
            setPacienteEditandoId(null);
            setVista("lista");
          }}
          onSaved={async () => {
            await cargarTodo();
            setPacienteEditandoId(null);
            setVista("lista");
            mostrarMensaje("Contacto guardado correctamente.", "success");
          }}
        />
      </div>
    );
  }

  return (
    <div className="atlas-contactos096 space-y-3">
      <AtlasContactosStyles />
      <ModuleTabs
        groups={CONTACTOS_MENU_GROUPS}
        activeItem="lista"
        onChange={cambiarVistaModulo}
      />
      <section className="atlas-contact-toolbar rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="shrink-0">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-600">
              ATLAS ERP
            </p>
            <h1 className="text-2xl font-black text-slate-950">
              Contactos
            </h1>
          </div>

          <div className="atlas-contact-search relative min-w-0 flex-1 max-w-2xl">
            <div className="atlas-contact-searchbox flex min-h-9 items-center rounded-lg border border-slate-200 bg-white px-2 transition focus-within:border-emerald-500">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 px-1 py-1">
                {campoBusqueda !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-700">
                    {campoBusqueda === "nombre" && "Nombre"}
                    {campoBusqueda === "documento" && "Documento"}
                    {campoBusqueda === "actividad" &&
                      "Actividad económica"}
                    {campoBusqueda === "contacto" && "Contacto"}
                    <button
                      type="button"
                      onClick={() => setCampoBusqueda("todos")}
                      className="text-emerald-500 hover:text-emerald-900"
                    >
                      ×
                    </button>
                  </span>
                )}

                {filtroEstado !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-700">
                    {filtroEstado === "activos"
                      ? "Activos"
                      : "Inactivos"}
                    <button
                      type="button"
                      onClick={() => setFiltroEstado("todos")}
                      className="text-emerald-500 hover:text-emerald-900"
                    >
                      ×
                    </button>
                  </span>
                )}

                {filtroTipoPersona !== "todos" && (
                  <span className="flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-black text-violet-700">
                    {filtroTipoPersona === "natural"
                      ? "Persona natural"
                      : "Persona jurídica"}
                    <button
                      type="button"
                      onClick={() =>
                        setFiltroTipoPersona("todos")
                      }
                      className="text-violet-500 hover:text-violet-900"
                    >
                      ×
                    </button>
                  </span>
                )}

                <input
                  value={busqueda}
                  onChange={(event) =>
                    setBusqueda(event.target.value)
                  }
                                    placeholder="Buscar contactos..."
                  className="min-w-[180px] flex-1 bg-transparent py-0.5 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  setBusquedaAbierta((current) => !current)
                }
                className="px-2 text-slate-400 hover:text-slate-700"
                aria-label="Abrir opciones de búsqueda"
              >
                <svg
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className={`h-4 w-4 transition ${
                    busquedaAbierta ? "rotate-180" : ""
                  }`}
                >
                  <path
                    fillRule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>

            {busquedaAbierta && (
              <>
                <button
                  type="button"
                  aria-label="Cerrar opciones de búsqueda"
                  onClick={() => setBusquedaAbierta(false)}
                  className="fixed inset-0 z-30 cursor-default"
                />

                <div className="absolute left-0 top-full z-40 mt-1 w-[640px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="grid md:grid-cols-3 md:divide-x md:divide-slate-100">
                    <div className="p-3">
                      <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Buscar en
                      </p>

                      {[
                        ["todos", "Todos los campos"],
                        ["nombre", "Nombre"],
                        ["documento", "Documento"],
                        ["actividad", "Actividad económica"],
                        ["contacto", "Teléfono o correo"],
                      ].map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => {
                            setCampoBusqueda(value);
                            setBusquedaAbierta(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-black transition ${
                            campoBusqueda === value
                              ? "bg-emerald-50 text-emerald-700"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {label}
                          {campoBusqueda === value && "✓"}
                        </button>
                      ))}
                    </div>

                    <div className="p-3">
                      <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Estado
                      </p>

                      {[
                        ["todos", "Todos"],
                        ["activos", "Activos"],
                        ["inactivos", "Inactivos"],
                      ].map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => {
                            setFiltroEstado(value);
                            setBusquedaAbierta(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-black transition ${
                            filtroEstado === value
                              ? "bg-emerald-50 text-emerald-700"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {label}
                          {filtroEstado === value && "✓"}
                        </button>
                      ))}
                    </div>

                    <div className="p-3">
                      <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Tipo de persona
                      </p>

                      {[
                        ["todos", "Todos"],
                        ["natural", "Persona natural"],
                        ["juridica", "Persona jurídica"],
                      ].map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => {
                            setFiltroTipoPersona(value);
                            setBusquedaAbierta(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-black transition ${
                            filtroTipoPersona === value
                              ? "bg-violet-50 text-violet-700"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {label}
                          {filtroTipoPersona === value && "✓"}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => {
                          setBusqueda("");
                          setCampoBusqueda("todos");
                          setFiltroEstado("todos");
                          setFiltroTipoPersona("todos");
                          setBusquedaAbierta(false);
                        }}
                        className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-black text-slate-600 hover:bg-slate-50"
                      >
                        Limpiar búsqueda
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="ml-auto flex items-center gap-3">
            <span className="text-sm font-semibold text-slate-500">
              {pacientesFiltrados.length} Contactos
            </span>

            <button
              type="button"
              onClick={abrirNuevo}
              className="h-9 rounded-xl bg-emerald-700 px-4 text-xs font-black text-white shadow-sm hover:bg-emerald-800"
            >
              Nuevo contacto
            </button>
          </div>
        </div>

        {modoMultiempresa && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
            Vista multiempresa activa. Para crear o editar seleccioná una sola
            empresa.
          </div>
        )}

        {mensaje && (
          <div
            className={`mt-3 rounded-xl border px-3 py-2 text-sm font-bold ${
              tipoMensaje === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {mensaje}
          </div>
        )}
      </section>

      <section className="atlas-contact-list overflow-hidden rounded-xl border border-slate-200 bg-white">
        {cargando ? (
          <div className="p-10 text-center text-sm font-black text-slate-400">
            Cargando contactos...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse text-sm">
              <thead>
                <tr className="atlas-contact-tablehead">
                  <th className="px-4 py-3 text-left text-xs font-black">
                    Contacto
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black">
                    Documento
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black">
                    Actividad económica
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black">
                    Teléfono
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black">
                    Correo
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-black">
                    Dirección
                  </th>
                  {modoMultiempresa && (
                    <th className="px-4 py-3 text-left text-xs font-black">
                      Empresa
                    </th>
                  )}
                  <th className="px-4 py-3 text-right text-xs font-black">
                    Acción
                  </th>
                </tr>
              </thead>

              <tbody>
                {pacientesFiltrados.map((paciente) => {
                  const actividad = catalogoPorId.get(
                    String(paciente.actividad_economica_catalogo_id || "")
                  );
                  const documento = inferirDocumentoPaciente(
                    paciente,
                    catalogos
                  );
                  const departamento = catalogoPorId.get(
                    String(paciente.departamento_catalogo_id || "")
                  );
                  const municipio = catalogoPorId.get(
                    String(paciente.metadata?.municipio_catalogo_id || "")
                  );
                  const distrito = catalogoPorId.get(
                    String(paciente.distrito_catalogo_id || "")
                  );

                  const direccion = [
                    paciente.calle,
                    distrito?.nombre,
                    municipio?.nombre,
                    departamento?.nombre,
                  ]
                    .filter(Boolean)
                    .join(", ");

                  return (
                    <tr
                      key={paciente.id}
                      className="border-t border-slate-100 hover:bg-slate-50"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={paciente.foto_url}
                            nombre={
                              paciente.razon_social || paciente.nombre
                            }
                          />
                          <div>
                            <p className="font-black text-slate-900">
                              {paciente.razon_social ||
                                paciente.nombre ||
                                "Sin nombre"}
                            </p>
                            <p className="text-xs font-bold text-slate-400">
                              {paciente.tipo_persona === "juridica"
                                ? "Persona jurídica"
                                : "Persona natural"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <p className="font-black text-slate-800">
                          {documento.numeroDocumento || "-"}
                        </p>
                        <p className="text-xs font-semibold text-slate-400">
                          {documento.tipoTexto}
                        </p>
                      </td>

                      <td className="max-w-[280px] px-4 py-3">
                        <p className="truncate font-black text-slate-800">
                          {actividad?.nombre || "-"}
                        </p>
                        {actividad?.codigo && (
                          <p className="text-xs font-semibold text-violet-600">
                            {actividad.codigo}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3 font-bold text-slate-700">
                        {paciente.telefono || "-"}
                      </td>

                      <td className="px-4 py-3 font-bold text-slate-700">
                        {paciente.correo_electronico || "-"}
                      </td>

                      <td className="max-w-[260px] px-4 py-3 font-semibold text-slate-600">
                        <span className="block truncate">
                          {direccion || "-"}
                        </span>
                      </td>

                      {modoMultiempresa && (
                        <td className="px-4 py-3 font-bold text-slate-700">
                          {empresas.find(
                            (item) =>
                              String(item.id) ===
                              String(paciente.empresa_id)
                          )?.nombre || "Empresa"}
                        </td>
                      )}

                      <td className="px-4 py-3 text-right">
                        <div className="relative inline-block">
                          <button
                            ref={(node) => {
                              if (node) {
                                botonesPacienteRef.current.set(
                                  paciente.id,
                                  node
                                );
                              } else {
                                botonesPacienteRef.current.delete(
                                  paciente.id
                                );
                              }
                            }}
                            type="button"
                            aria-label={`Acciones de ${
                              paciente.razon_social ||
                              paciente.nombre ||
                              "paciente"
                            }`}
                            aria-expanded={
                              menuPacienteId === paciente.id
                            }
                            disabled={
                              accionandoPacienteId === paciente.id
                            }
                            onClick={() =>
                              setMenuPacienteId((current) =>
                                current === paciente.id
                                  ? null
                                  : paciente.id
                              )
                            }
                            className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-lg font-black leading-none text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            ⋮
                          </button>

                          {menuPacienteId === paciente.id &&
                            menuPacientePosicion &&
                            typeof document !== "undefined" &&
                            createPortal(
                              <>
                                <button
                                  type="button"
                                  aria-label="Cerrar menú de acciones"
                                  onClick={() =>
                                    setMenuPacienteId(null)
                                  }
                                  className="fixed inset-0 z-[9998] cursor-default bg-transparent"
                                />

                                <div
                                  role="menu"
                                  style={{
                                    position: "fixed",
                                    top: menuPacientePosicion.top,
                                    left: menuPacientePosicion.left,
                                    width:
                                      menuPacientePosicion.width,
                                  }}
                                  className={`atlas-contact-popup z-[9999] overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl ${
                                    menuPacientePosicion.abrirArriba
                                      ? "origin-bottom-right"
                                      : "origin-top-right"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setMenuPacienteId(null);
                                      abrirEditar(paciente);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black text-slate-700 hover:bg-slate-50"
                                  >
                                    <span className="grid h-6 w-6 place-items-center rounded-lg bg-slate-100">
                                      ✎
                                    </span>
                                    Ver / editar
                                  </button>

                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() =>
                                      duplicarPaciente(paciente)
                                    }
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black text-violet-700 hover:bg-violet-50"
                                  >
                                    <span className="grid h-6 w-6 place-items-center rounded-lg bg-violet-50">
                                      ⧉
                                    </span>
                                    Duplicar
                                  </button>

                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() =>
                                      cambiarEstadoPaciente(paciente)
                                    }
                                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black ${
                                      paciente.activo !== false
                                        ? "text-slate-700 hover:bg-slate-50"
                                        : "text-emerald-700 hover:bg-emerald-50"
                                    }`}
                                  >
                                    <span
                                      className={`grid h-6 w-6 place-items-center rounded-lg ${
                                        paciente.activo !== false
                                          ? "bg-slate-100"
                                          : "bg-emerald-50"
                                      }`}
                                    >
                                      {paciente.activo !== false
                                        ? "○"
                                        : "✓"}
                                    </span>
                                    {paciente.activo !== false
                                      ? "Desactivar"
                                      : "Activar"}
                                  </button>

                                  <div className="my-1 border-t border-slate-100" />

                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() =>
                                      eliminarPaciente(paciente)
                                    }
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black text-rose-700 hover:bg-rose-50"
                                  >
                                    <span className="grid h-6 w-6 place-items-center rounded-lg bg-rose-50">
                                      ×
                                    </span>
                                    Eliminar
                                  </button>
                                </div>
                              </>,
                              document.body
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {pacientesFiltrados.length === 0 && (
                  <tr>
                    <td
                      colSpan={modoMultiempresa ? 8 : 7}
                      className="px-4 py-12 text-center text-sm font-black text-slate-400"
                    >
                      No hay contactos registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function PacienteForm({
  paciente,
  catalogos,
  familias,
  familiasDisponibles,
  setFamilias,
  empresaId,
  usuarioId,
  onCatalogCreated,
  onVolver,
  onSaved,
}) {
  const [tab, setTab] = useState("datos");
  const [form, setForm] = useState(() => {
    const documento = inferirDocumentoPaciente(paciente, catalogos);

    const pacienteSeguro = Object.fromEntries(
      Object.entries(paciente || {}).map(([key, value]) => [
        key,
        value ?? "",
      ])
    );

    return {
      ...EMPTY_FORM,
      ...pacienteSeguro,
      metadata: paciente?.metadata || {},
      fiscal: paciente?.metadata?.fiscal || {},
      municipio_id: paciente?.metadata?.municipio_catalogo_id || "",
      tipo_documento_catalogo_id:
        documento.tipoDocumentoCatalogoId,
      numero_documento: documento.numeroDocumento || "",
    };
  });
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [catalogModal, setCatalogModal] = useState(null);
  const [familiaId, setFamiliaId] = useState("");
  const [familiaModificada, setFamiliaModificada] = useState(false);
  const [relacionFamiliaId, setRelacionFamiliaId] = useState("");
  const [familiaQuery, setFamiliaQuery] = useState("");
  const [nuevaFamiliaNombre, setNuevaFamiliaNombre] = useState("");
  const [creandoFamilia, setCreandoFamilia] = useState(false);
  const [familiaModalOpen, setFamiliaModalOpen] = useState(false);
  const [familiaModoCrear, setFamiliaModoCrear] = useState(false);
  const [rolesFamilia, setRolesFamilia] = useState({
    es_principal: false,
    es_responsable_pago: false,
    es_contacto_emergencia: false,
    puede_retirar: false,
  });

  useEffect(() => {
    if (!paciente?.id || !familiasDisponibles) return;
    supabase
      .schema("erp_clinica")
      .from("familia_miembros")
      .select("familia_id, relacion_catalogo_id, es_principal, es_responsable_pago, es_contacto_emergencia, puede_retirar")
      .eq("contacto_id", paciente.id)
      .eq("activo", true)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!error && data) {
          setFamiliaId(data.familia_id || "");
          setRelacionFamiliaId(data.relacion_catalogo_id || "");
          setRolesFamilia({
            es_principal: Boolean(data.es_principal),
            es_responsable_pago: Boolean(data.es_responsable_pago),
            es_contacto_emergencia: Boolean(data.es_contacto_emergencia),
            puede_retirar: Boolean(data.puede_retirar),
          });
        }
      });
  }, [paciente?.id, familiasDisponibles]);

  const familiasFiltradas = useMemo(() => {
    const q = normalizarDocumento(familiaQuery);
    return (familias || []).filter((item) =>
      !q || normalizarDocumento([item.nombre, item.codigo, item.domicilio].filter(Boolean).join(" ")).includes(q)
    ).slice(0, 8);
  }, [familias, familiaQuery]);

  const setCampo = (campo, value) => {
    setForm((current) => {
      const next = {
        ...current,
        [campo]: value ?? "",
      };

      if (campo === "pais_catalogo_id") {
        next.departamento_catalogo_id = "";
        next.municipio_id = "";
        next.distrito_catalogo_id = "";
      }

      if (campo === "departamento_catalogo_id") {
        next.municipio_id = "";
        next.distrito_catalogo_id = "";
      }

      if (campo === "municipio_id") {
        next.distrito_catalogo_id = "";
      }

      return next;
    });
  };

  const crearFamiliaDesdeContacto = async () => {
    if (!nuevaFamiliaNombre.trim() || !empresaId) return;
    setCreandoFamilia(true);
    setMensaje("");

    const { data, error } = await supabase
      .schema("erp_clinica")
      .from("familias")
      .insert({
        empresa_id: empresaId,
        nombre: nuevaFamiliaNombre.trim(),
        activo: true,
        metadata: { origen: "contactos" },
      })
      .select("id, empresa_id, codigo, nombre, domicilio, activo")
      .single();

    setCreandoFamilia(false);
    if (error) {
      setMensaje(getErrorMessage(error, "No se pudo crear la familia."));
      return;
    }

    setFamilias((current) => [...current, data].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es")));
    setFamiliaId(data.id);
    setNuevaFamiliaNombre("");
    return true;
  };

  const sincronizarFamiliaContacto = async (contactoId) => {
    const { error: deleteError } = await supabase
      .schema("erp_clinica")
      .from("familia_miembros")
      .delete()
      .eq("contacto_id", contactoId)
      .eq("empresa_id", empresaId);
    if (deleteError) throw deleteError;
    if (!familiaId) return;

    const { error: insertError } = await supabase
      .schema("erp_clinica")
      .from("familia_miembros")
      .insert({
        empresa_id: empresaId,
        familia_id: familiaId,
        paciente_id: null,
        contacto_id: contactoId,
        relacion_catalogo_id: relacionFamiliaId || null,
        relacion_texto: null,
        es_principal: Boolean(rolesFamilia.es_principal),
        es_responsable_pago: Boolean(rolesFamilia.es_responsable_pago),
        es_contacto_emergencia: Boolean(rolesFamilia.es_contacto_emergencia),
        puede_retirar: Boolean(rolesFamilia.puede_retirar),
        activo: true,
        metadata: { origen: "contactos" },
      });
    if (insertError) throw insertError;
  };

  const guardar = async (event) => {
    event.preventDefault();
    setMensaje("");

    if (!empresaId) {
      setMensaje("Seleccioná una sola empresa para guardar.");
      return;
    }

    if (!limpiarTexto(form.nombre) && !limpiarTexto(form.razon_social)) {
      setMensaje("Escribí el nombre del contacto o la razón social.");
      return;
    }

    if (familiaId && !relacionFamiliaId) {
      setMensaje("Seleccioná la relación del contacto con la familia.");
      setTab("familia");
      return;
    }

    if (paciente?.id && String(paciente.empresa_id) !== String(empresaId)) {
      setMensaje("El contacto pertenece a otra empresa. Actualizá el listado antes de editarlo.");
      return;
    }
    setGuardando(true);

    const payload = {
      empresa_id: empresaId,
      tipo_persona: form.tipo_persona,
      nombre: limpiarTexto(form.nombre),
      razon_social: limpiarTexto(form.razon_social),
      correo_electronico: limpiarTexto(form.correo_electronico),
      telefono: limpiarTexto(form.telefono),
      foto_url: form.foto_url || null,

      sexo_catalogo_id: form.sexo_catalogo_id || null,
      estado_civil_catalogo_id: form.estado_civil_catalogo_id || null,
      idioma_catalogo_id: form.idioma_catalogo_id || null,
      profesion: limpiarTexto(form.profesion),

      pais_catalogo_id: form.pais_catalogo_id || null,
      departamento_catalogo_id: form.departamento_catalogo_id || null,
      distrito_catalogo_id: form.distrito_catalogo_id || null,
      estado_provincia: limpiarTexto(form.estado_provincia),
      ciudad: limpiarTexto(form.ciudad),
      calle: limpiarTexto(form.calle),
      complemento_direccion:
        limpiarTexto(form.complemento_direccion),

      ...construirCamposDocumento(
        catalogos.find(
          (item) =>
            String(item.id) ===
            String(form.tipo_documento_catalogo_id || "")
        ),
        form.numero_documento
      ),
      nrc: limpiarTexto(form.nrc),
      actividad_economica_catalogo_id:
        form.actividad_economica_catalogo_id || null,
      giro: limpiarTexto(form.giro),

      cuenta_por_cobrar_catalogo_id:
        form.cuenta_por_cobrar_catalogo_id || null,
      cuenta_por_pagar_catalogo_id:
        form.cuenta_por_pagar_catalogo_id || null,
      cuenta_por_cobrar_id: form.cuenta_por_cobrar_id || null,
      cuenta_por_pagar_id: form.cuenta_por_pagar_id || null,

      metadata: {
        ...(paciente?.metadata || {}),
        municipio_catalogo_id: form.municipio_id || null,
        fiscal: form.fiscal || {},
      },

      actualizado_por: usuarioId || null,
    };

    let error;
    let contactoGuardadoId = paciente?.id || null;

    if (paciente?.id) {
      const response = await supabase
        .schema(CONTACTOS_SCHEMA)
        .from(CONTACTOS_TABLE)
        .update(payload)
        .eq("id", paciente.id)
        .eq("empresa_id", empresaId);

      error = response.error;
    } else {
      const response = await supabase
        .schema(CONTACTOS_SCHEMA)
        .from(CONTACTOS_TABLE)
        .insert({
          ...payload,
          activo: true,
          creado_por: usuarioId || null,
        })
        .select("id")
        .single();

      error = response.error;
      contactoGuardadoId = response.data?.id || null;
    }

    if (!error && contactoGuardadoId && familiasDisponibles && familiaModificada) {
      try {
        await sincronizarFamiliaContacto(contactoGuardadoId);
      } catch (familyError) {
        error = familyError;
      }
    }

    setGuardando(false);

    if (error) {
      console.error("Error guardando paciente:", error);
      setMensaje(
        getErrorMessage(error, "No se pudo guardar el contacto.")
      );
      return;
    }

    await onSaved?.();
  };

  const nombreVisible =
    form.tipo_persona === "juridica"
      ? form.razon_social || form.nombre || "Nueva persona jurídica"
      : form.nombre || "Nuevo contacto";

  return (
    <>
      <form
        onSubmit={guardar}
        className="atlas-contact-form overflow-visible rounded-xl border border-slate-200 bg-white"
      >
        <div className="atlas-contact-formhead flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-600">
              Contactos
            </p>
            <h1 className="text-2xl font-black text-slate-950">
              {paciente?.id ? "Editar contacto" : "Nuevo contacto"}
            </h1>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onVolver}
              disabled={guardando}
              className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={guardando}
              className="h-9 rounded-xl bg-emerald-700 px-4 text-xs font-black text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {guardando ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </div>

        <div className="atlas-contact-tabs flex gap-5 overflow-x-auto border-b border-slate-200 px-4">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`relative h-10 whitespace-nowrap text-sm font-black ${
                tab === key
                  ? "text-slate-950"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {label}
              {tab === key && (
                <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-full bg-emerald-500" />
              )}
            </button>
          ))}
        </div>

        <div className="p-4">
          {mensaje && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
              {mensaje}
            </div>
          )}

          {tab === "datos" && (
            <div className="grid gap-4 md:grid-cols-[150px_minmax(0,1fr)]">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                <div className="mx-auto flex justify-center">
                  <Avatar
                    src={form.foto_url}
                    nombre={nombreVisible}
                    size="xl"
                  />
                </div>

                <label className="mt-4 inline-flex h-9 cursor-pointer items-center rounded-xl bg-emerald-700 px-4 text-xs font-black text-white">
                  Subir foto
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;

                      const reader = new FileReader();
                      reader.onload = () =>
                        setCampo(
                          "foto_url",
                          String(reader.result || "")
                        );
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-xs font-black uppercase tracking-wide text-slate-500">
                    Tipo de persona
                  </label>

                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                    {[
                      ["natural", "Persona natural"],
                      ["juridica", "Persona jurídica"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() =>
                          setCampo("tipo_persona", value)
                        }
                        className={`rounded-lg px-4 py-2 text-xs font-black ${
                          form.tipo_persona === value
                            ? "bg-emerald-700 text-white"
                            : "text-slate-600 hover:bg-white"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  <InputLinea
                    label={
                      form.tipo_persona === "juridica"
                        ? "Nombre comercial"
                        : "Nombre completo"
                    }
                    value={form.nombre}
                    onChange={(value) => setCampo("nombre", value)}
                    required
                  />

                  {form.tipo_persona === "juridica" && (
                    <InputLinea
                      label="Razón social"
                      value={form.razon_social}
                      onChange={(value) =>
                        setCampo("razon_social", value)
                      }
                    />
                  )}

                  <InputLinea
                    label="Correo electrónico"
                    type="email"
                    value={form.correo_electronico}
                    onChange={(value) =>
                      setCampo("correo_electronico", value)
                    }
                  />

                  <InputLinea
                    label="Teléfono"
                    value={form.telefono}
                    onChange={(value) =>
                      setCampo("telefono", value)
                    }
                  />

                  {form.tipo_persona === "natural" && (
                    <>
                      <CatalogSelect
                        label="Sexo"
                        tipo="sexo"
                        value={form.sexo_catalogo_id}
                        onChange={(value) =>
                          setCampo("sexo_catalogo_id", value)
                        }
                        catalogos={catalogos}
                        onOpenCatalog={setCatalogModal}
                      />

                      <CatalogSelect
                        label="Estado civil"
                        tipo="estado_civil"
                        value={form.estado_civil_catalogo_id}
                        onChange={(value) =>
                          setCampo("estado_civil_catalogo_id", value)
                        }
                        catalogos={catalogos}
                        onOpenCatalog={setCatalogModal}
                      />

                      <InputLinea
                        label="Profesión"
                        value={form.profesion}
                        onChange={(value) =>
                          setCampo("profesion", value)
                        }
                      />

                      <CatalogSelect
                        label="Idioma"
                        tipo="idioma"
                        value={form.idioma_catalogo_id}
                        onChange={(value) =>
                          setCampo("idioma_catalogo_id", value)
                        }
                        catalogos={catalogos}
                        onOpenCatalog={setCatalogModal}
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === "familia" && (
            <>
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-950">
                    {(familias || []).find(
                      (item) => String(item.id) === String(familiaId)
                    )?.nombre || "Sin familia asignada"}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    {familiaId
                      ? [
                          catalogos.find(
                            (item) =>
                              item.tipo === "tipo_relacion" &&
                              String(item.id) === String(relacionFamiliaId)
                          )?.nombre,
                          rolesFamilia.es_principal && "Principal",
                          rolesFamilia.es_responsable_pago && "Responsable de pago",
                          rolesFamilia.es_contacto_emergencia && "Contacto de emergencia",
                          rolesFamilia.puede_retirar && "Puede retirar",
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Falta configurar relación y roles"
                      : "Seleccioná o creá una familia y configurá los roles del contacto."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setFamiliaModoCrear(false);
                    setFamiliaQuery("");
                    setFamiliaModalOpen(true);
                  }}
                  className="h-10 shrink-0 rounded-xl bg-emerald-700 px-4 text-xs font-black text-white"
                >
                  Gestionar familia
                </button>
              </div>

              {familiaModalOpen && (
                <div
                  className="atlas-contact-overlay fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
                  onMouseDown={(event) => {
                    if (
                      event.target === event.currentTarget &&
                      !creandoFamilia
                    ) {
                      setFamiliaModalOpen(false);
                    }
                  }}
                >
                  <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                    <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.24em] text-emerald-600">
                          Familia del contacto
                        </p>
                        <h3 className="text-xl font-black text-slate-950">
                          Seleccionar familia, relación y roles
                        </h3>
                      </div>
                      <button
                        type="button"
                        disabled={creandoFamilia}
                        onClick={() => setFamiliaModalOpen(false)}
                        className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-lg font-black text-slate-500"
                      >
                        ×
                      </button>
                    </div>

                    <div className="atlas-contact-familygrid grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_360px]">
                      <div className="min-h-0 border-b border-slate-200 lg:border-b-0 lg:border-r">
                        <div className="flex gap-2 border-b border-slate-200 p-4">
                          <button
                            type="button"
                            onClick={() => setFamiliaModoCrear(false)}
                            className={`h-10 rounded-xl px-4 text-xs font-black ${
                              !familiaModoCrear
                                ? "bg-emerald-700 text-white"
                                : "border border-slate-200 text-slate-700"
                            }`}
                          >
                            Familia existente
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFamiliaModoCrear(true);
                              setFamiliaId("");
                            }}
                            className={`h-10 rounded-xl px-4 text-xs font-black ${
                              familiaModoCrear
                                ? "bg-emerald-700 text-white"
                                : "border border-slate-200 text-slate-700"
                            }`}
                          >
                            + Crear nueva
                          </button>
                        </div>

                        {!familiaModoCrear ? (
                          <>
                            <div className="p-4">
                              <input
                                autoFocus
                                value={familiaQuery}
                                onChange={(event) =>
                                  setFamiliaQuery(event.target.value)
                                }
                                placeholder="Buscar familia por nombre, código o domicilio…"
                                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div className="max-h-[48vh] overflow-y-auto px-2 pb-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setFamiliaId("");
                                  setRelacionFamiliaId("");
                                  setRolesFamilia({
                                    es_principal: false,
                                    es_responsable_pago: false,
                                    es_contacto_emergencia: false,
                                    puede_retirar: false,
                                  });
                                }}
                                className={`mb-1 w-full rounded-xl px-3 py-3 text-left text-sm font-black ${
                                  !familiaId
                                    ? "bg-emerald-700 text-white"
                                    : "text-slate-700 hover:bg-slate-50"
                                }`}
                              >
                                Sin familia
                              </button>

                              {familiasFiltradas.map((familia) => (
                                <button
                                  key={familia.id}
                                  type="button"
                                  onClick={() => setFamiliaId(familia.id)}
                                  className={`mb-1 flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left ${
                                    String(familiaId) === String(familia.id)
                                      ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                                      : "text-slate-700 hover:bg-slate-50"
                                  }`}
                                >
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm font-black">
                                      {familia.nombre}
                                    </span>
                                    <span className="block truncate text-[11px] font-semibold text-slate-400">
                                      {[familia.codigo, familia.domicilio]
                                        .filter(Boolean)
                                        .join(" · ") || "Familia"}
                                    </span>
                                  </span>
                                  {String(familiaId) === String(familia.id) && (
                                    <span className="font-black">✓</span>
                                  )}
                                </button>
                              ))}
                            </div>
                          </>
                        ) : (
                          <div className="p-5">
                            <label>
                              <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">
                                Nombre de la nueva familia *
                              </span>
                              <input
                                autoFocus
                                value={nuevaFamiliaNombre}
                                onChange={(event) =>
                                  setNuevaFamiliaNombre(event.target.value)
                                }
                                placeholder="Ej. Familia Hernández"
                                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-500"
                              />
                            </label>
                          </div>
                        )}
                      </div>

                      <div className="overflow-y-auto p-5">
                        <CatalogSelect
                          label="Relación / tipo"
                          tipo="tipo_relacion"
                          value={relacionFamiliaId}
                          onChange={setRelacionFamiliaId}
                          catalogos={catalogos}
                          disabled={!familiaModoCrear && !familiaId}
                          onOpenCatalog={setCatalogModal}
                        />

                        <div className="mt-5">
                          <p className="text-xs font-black uppercase text-slate-500">
                            Roles que cumplirá
                          </p>
                          <div className="mt-2 grid gap-2">
                            {[
                              ["es_principal", "Miembro principal", "Referencia principal de la familia."],
                              ["es_responsable_pago", "Responsable de pago", "Puede asumir cobros de la familia."],
                              ["es_contacto_emergencia", "Contacto de emergencia", "Sus datos podrán llenar el contacto de emergencia."],
                              ["puede_retirar", "Puede retirar", "Autorizado para retirar al paciente."],
                            ].map(([key, label, description]) => (
                              <label
                                key={key}
                                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${
                                  rolesFamilia[key]
                                    ? "border-emerald-300 bg-emerald-50"
                                    : "border-slate-200 hover:bg-slate-50"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={rolesFamilia[key]}
                                  disabled={!familiaModoCrear && !familiaId}
                                  onChange={(event) =>
                                    setRolesFamilia((current) => ({
                                      ...current,
                                      [key]: event.target.checked,
                                    }))
                                  }
                                  className="mt-1 h-4 w-4 accent-emerald-600"
                                />
                                <span>
                                  <span className="block text-sm font-black text-slate-900">
                                    {label}
                                  </span>
                                  <span className="mt-0.5 block text-[11px] font-semibold text-slate-500">
                                    {description}
                                  </span>
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4">
                      <button
                        type="button"
                        disabled={creandoFamilia}
                        onClick={() => setFamiliaModalOpen(false)}
                        className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700"
                      >
                        Cancelar
                      </button>

                      {familiaModoCrear ? (
                        <button
                          type="button"
                          disabled={
                            creandoFamilia ||
                            !nuevaFamiliaNombre.trim() ||
                            !relacionFamiliaId
                          }
                          onClick={async () => {
                            if (!await crearFamiliaDesdeContacto()) return;
                            setFamiliaModificada(true);
                            setFamiliaModalOpen(false);
                          }}
                          className="h-10 rounded-xl bg-emerald-700 px-5 text-xs font-black text-white disabled:opacity-40"
                        >
                          {creandoFamilia
                            ? "Creando…"
                            : "Crear y guardar configuración"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={familiaId && !relacionFamiliaId}
                          onClick={() => { setFamiliaModificada(true); setFamiliaModalOpen(false); }}
                          className="h-10 rounded-xl bg-emerald-700 px-5 text-xs font-black text-white disabled:opacity-40"
                        >
                          Guardar configuración
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {tab === "direccion" && (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <CatalogSelect
                label="País"
                tipo="pais"
                value={form.pais_catalogo_id}
                onChange={(value) => setCampo("pais_catalogo_id", value)}
                catalogos={catalogos}
                onOpenCatalog={setCatalogModal}
              />

              <CatalogSelect
                label="Departamento"
                tipo="departamento"
                value={form.departamento_catalogo_id}
                onChange={(value) =>
                  setCampo("departamento_catalogo_id", value)
                }
                catalogos={catalogos}
                parentId={form.pais_catalogo_id}
                disabled={!form.pais_catalogo_id}
                onOpenCatalog={setCatalogModal}
              />

              <CatalogSelect
                label="Municipio"
                tipo="municipio"
                value={form.municipio_id}
                onChange={(value) =>
                  setCampo("municipio_id", value)
                }
                catalogos={catalogos}
                parentId={form.departamento_catalogo_id}
                disabled={!form.departamento_catalogo_id}
                onOpenCatalog={setCatalogModal}
              />

              <CatalogSelect
                label="Distrito"
                tipo="distrito"
                value={form.distrito_catalogo_id}
                onChange={(value) =>
                  setCampo("distrito_catalogo_id", value)
                }
                catalogos={catalogos}
                parentId={form.municipio_id}
                disabled={!form.municipio_id}
                onOpenCatalog={setCatalogModal}
              />

              <InputLinea
                label="Ciudad / colonia"
                value={form.ciudad}
                onChange={(value) => setCampo("ciudad", value)}
              />

              <InputLinea
                label="Calle y referencia"
                value={form.calle}
                onChange={(value) => setCampo("calle", value)}
              />

              <InputLinea
                label="Estado / provincia"
                value={form.estado_provincia}
                onChange={(value) =>
                  setCampo("estado_provincia", value)
                }
              />

              <InputLinea
                label="Complemento de dirección"
                value={form.complemento_direccion}
                onChange={(value) =>
                  setCampo("complemento_direccion", value)
                }
              />
            </div>
          )}

          {tab === "documentos" && (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <CatalogSelect
                label="Tipo de documento"
                tipo="tipo_documento"
                value={form.tipo_documento_catalogo_id}
                onChange={(value) =>
                  setCampo("tipo_documento_catalogo_id", value)
                }
                catalogos={catalogos}
                onOpenCatalog={setCatalogModal}
              />

              <InputLinea
                label="Número de documento"
                value={form.numero_documento}
                onChange={(value) =>
                  setCampo("numero_documento", value)
                }
                placeholder="DUI, NIT, NIF, pasaporte..."
              />

              <InputLinea
                label="NRC"
                value={form.nrc}
                onChange={(value) => setCampo("nrc", value)}
              />

              <div className="md:col-span-2 xl:col-span-3">
                <CatalogSelect
                  label="Actividad económica"
                  tipo="actividad_economica"
                  value={form.actividad_economica_catalogo_id}
                  onChange={(value) => {
                    setCampo(
                      "actividad_economica_catalogo_id",
                      value
                    );

                    const actividadSeleccionada = catalogos.find(
                      (item) =>
                        String(item.id) === String(value)
                    );

                    setCampo(
                      "giro",
                      actividadSeleccionada?.codigo || ""
                    );
                  }}
                  catalogos={catalogos}
                  onOpenCatalog={setCatalogModal}
                  onSelectItem={(item) =>
                    setCampo("giro", item?.codigo || "")
                  }
                />
              </div>

              <div className="md:col-span-2 xl:col-span-3">
                <InputLinea
                  label="Giro / código de actividad"
                  value={form.giro}
                  onChange={(value) => setCampo("giro", value)}
                />
              </div>
            </div>
          )}

          {tab === "contabilidad" && (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="md:col-span-2"><ContactoFiscalFields value={form.fiscal||{}} onChange={v=>setCampo('fiscal',v)} paisId={form.pais_catalogo_id} paises={catalogos.filter(c=>c.tipo==='pais'&&String(c.empresa_id)===String(empresaId))}/></div>
              <div className="md:col-span-2"><CuentasContactoFields empresaId={empresaId} cobrar={form.cuenta_por_cobrar_id} pagar={form.cuenta_por_pagar_id} onCobrar={value=>setCampo('cuenta_por_cobrar_id',value)} onPagar={value=>setCampo('cuenta_por_pagar_id',value)} disabled={guardando} legacyCobrar={form.cuenta_por_cobrar_catalogo_id} legacyPagar={form.cuenta_por_pagar_catalogo_id}/></div>
            </div>
          )}
        </div>
      </form>

      <CatalogPickerModal
        config={catalogModal}
        catalogos={catalogos}
        empresaId={empresaId}
        usuarioId={usuarioId}
        onClose={() => setCatalogModal(null)}
        onCreated={onCatalogCreated}
      />
    </>
  );
}
