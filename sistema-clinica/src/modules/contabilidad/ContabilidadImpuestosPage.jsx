import ReglaIvaImpuesto from './impuestos/components/ReglaIvaImpuesto';
import {TRIBUTACIONES_DTE} from '../ventas/utils/catalogosDte';
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabaseClient";
import { ErpActionsMenu, ErpListPage } from "../../shared/ui/erp";

import CuentasImpuestoFields from "./impuestos/components/CuentasImpuestoFields";
import { guardarImpuestoConCuentas } from "./impuestos/services/impuestosService";
import useEmpresaActiva from "../../hooks/useEmpresaActiva";

const CALCULOS = [
  { value: "porcentaje", label: "Porcentaje" },
  { value: "fijo", label: "Impuesto fijo" },
];

const TIPOS = [
  { value: "ventas", label: "Ventas" },
  { value: "compras", label: "Compras" },
  { value: "ninguno", label: "Ninguno" },
  { value: "ambos", label: "Ambos" },
];

const AMBITOS = [
  { value: "todos", label: "Bienes y servicios" },
  { value: "servicios", label: "Solo para servicios" },
  { value: "bienes", label: "Solo para bienes" },
];

const INCLUIDO_PRECIO = [
  { value: "predeterminado", label: "Predeterminado" },
  { value: "incluido", label: "Incluido en el precio" },
  { value: "no_incluido", label: "No incluido en el precio" },
];

const PAISES = [
  ["SV", "El Salvador"], ["GT", "Guatemala"], ["HN", "Honduras"],
  ["NI", "Nicaragua"], ["CR", "Costa Rica"], ["PA", "Panamá"],
  ["BZ", "Belice"], ["MX", "México"], ["US", "Estados Unidos"],
  ["CO", "Colombia"], ["ES", "España"], ["OTRO", "Otro país"],
];

const EMPTY_FORM = {
  tributacion_dte: "",
  id: null,
  nombre: "",
  calculo: "porcentaje",
  importe: "",
  tipo_impuesto: "ventas",
  posicion_fiscal_id: "",
  descripcion: "",
  ambito: "todos",
  pais_codigo: "",
  incluido_precio: "predeterminado",
  companias: [],
  cuentas: {},
  activo: true,
};

function labelOf(options, value) {
  return options.find((item) => item.value === value)?.label || value || "—";
}

function empresaNombre(empresa) {
  return empresa?.nombre_comercial || empresa?.razon_social || empresa?.nombre || empresa?.empresa || "Empresa";
}

function formatImporte(impuesto) {
  const valor = Number(impuesto?.importe || 0);
  if (impuesto?.calculo === "porcentaje") return `${valor.toFixed(2)}%`;
  return `$${valor.toFixed(2)}`;
}


function DropdownField({ label, value, onChange, options = [], placeholder = "Seleccionar" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const selected = options.find((item) => item.value === value);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!ref.current?.contains(event.target)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <label ref={ref} className="relative grid gap-1.5">
      <span className="text-[9px] font-black uppercase text-slate-500">{label}</span>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className={`flex h-9 w-full items-center justify-between rounded-lg border bg-white px-3 text-left text-sm outline-none transition ${open ? "border-cyan-500 ring-2 ring-cyan-100" : "border-slate-300 hover:border-slate-400"}`}
      >
        <span className={selected ? "font-medium text-slate-800" : "text-slate-400"}>{selected?.label || placeholder}</span>
        <span className={`ml-3 text-xs text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}>⌄</span>
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full z-[80] mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl">
          {options.map((item) => (
            <button
              key={item.value || "empty"}
              type="button"
              onClick={() => { onChange(item.value); setOpen(false); }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${value === item.value ? "bg-cyan-50 font-semibold text-cyan-700" : "text-slate-700 hover:bg-slate-50"}`}
            >
              <span>{item.label}</span>
              {value === item.value ? <span className="text-cyan-600">✓</span> : null}
            </button>
          ))}
        </div>
      )}
    </label>
  );
}

export default function ContabilidadImpuestosPage({ empresaActiva: prop } = {}) {
  const { empresaActiva: actual } = useEmpresaActiva();
  const empresaActiva = prop || actual;
  const id = typeof empresaActiva === 'string' ? empresaActiva : empresaActiva?.id || empresaActiva?.empresa_id;
  return <ImpuestosEmpresa key={id || 'sin-empresa'} empresaActiva={typeof empresaActiva === 'string' ? {id} : empresaActiva} />;
}
function ImpuestosEmpresa({ empresaActiva }) {
  const [impuestos, setImpuestos] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [posicionesFiscales, setPosicionesFiscales] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [vistaFormulario, setVistaFormulario] = useState(false);
  const [tab, setTab] = useState("general");
  const [form, setForm] = useState(EMPTY_FORM);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("activos");
  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [filtroCalculo, setFiltroCalculo] = useState("todos");
  const [filtroAmbito, setFiltroAmbito] = useState("todos");

  const empresaActivaId = empresaActiva?.id || empresaActiva?.empresa_id || null;

  const cargarEmpresas = async () => {
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id;
    if (!userId) return [];

    const { data: membresias, error: membresiasError } = await supabase
      .from("empresa_usuarios")
      .select("empresa_id")
      .eq("user_id", userId)
      .eq("activo", true);

    if (membresiasError) throw membresiasError;
    const ids = [...new Set((membresias || []).map((item) => item.empresa_id).filter(Boolean))];
    if (!ids.length) return [];

    const { data, error } = await supabase
      .from("empresas")
      .select("*")
      .in("id", ids);

    if (error) throw error;
    return (data || []).filter((empresa) => empresa.activo !== false).sort((a, b) => empresaNombre(a).localeCompare(empresaNombre(b)));
  };

  const cargar = async () => {
    setCargando(true);
    setMensaje("");
    try {
      const empresasDisponibles = await cargarEmpresas();
      setEmpresas(empresasDisponibles);

      const { data: posicionesRows, error: posicionesError } = await supabase
        .schema("erp_core")
        .from("posiciones_fiscales")
        .select("id, nombre, activo, posicion_fiscal_empresas(empresa_id)")
        .eq("activo", true)
        .order("nombre", { ascending: true });
      if (posicionesError) throw posicionesError;
      const empresasPermitidas = new Set(empresasDisponibles.map((item) => item.id));
      setPosicionesFiscales((posicionesRows || []).filter((posicion) =>
        (posicion.posicion_fiscal_empresas || []).some((rel) => empresasPermitidas.has(rel.empresa_id)),
      ));

      const { data: rows, error } = await supabase
        .schema("erp_core")
        .from("impuestos")
        .select("*, impuesto_empresas(empresa_id, cuenta_contable_id, cuenta_iva_compra_id, cuenta_iva_ccf_id, cuenta_iva_fcf_id, cuenta_anticipo_iva_id)")
        .order("activo", { ascending: false })
        .order("nombre", { ascending: true });

      if (error) throw error;
      const permitidas = new Set(empresasDisponibles.map((item) => item.id));
      setImpuestos((rows || []).filter((impuesto) =>
        (impuesto.impuesto_empresas || []).some((rel) => permitidas.has(rel.empresa_id)),
      ));
    } catch (error) {
      console.error(error);
      setMensaje(error.message || "No se pudieron cargar los impuestos.");
      setImpuestos([]);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const filtered = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return impuestos.filter((item) => {
      if (filtroEstado === "activos" && !item.activo) return false;
      if (filtroEstado === "inactivos" && item.activo) return false;
      if (filtroTipo !== "todos" && item.tipo_impuesto !== filtroTipo) return false;
      if (filtroCalculo !== "todos" && item.calculo !== filtroCalculo) return false;
      if (filtroAmbito !== "todos" && item.ambito !== filtroAmbito) return false;
      if (!q) return true;
      return [item.nombre, item.descripcion, item.pais_nombre, labelOf(TIPOS, item.tipo_impuesto)]
        .some((value) => String(value || "").toLowerCase().includes(q));
    });
  }, [impuestos, busqueda, filtroEstado, filtroTipo, filtroCalculo, filtroAmbito]);

  const abrirNuevo = () => {
    const defaultCompany = empresaActivaId && empresas.some((item) => item.id === empresaActivaId)
      ? [empresaActivaId]
      : empresas[0]?.id ? [empresas[0].id] : [];
    setForm({ ...EMPTY_FORM, companias: defaultCompany });
    setTab("general");
    setVistaFormulario(true);
    setMensaje("");
  };

  const abrirEditar = (impuesto) => {
    setForm({
      id: impuesto.id,
      tributacion_dte: impuesto.tributacion_dte || "",
      nombre: impuesto.nombre || "",
      calculo: impuesto.calculo || "porcentaje",
      importe: impuesto.importe ?? "",
      tipo_impuesto: impuesto.tipo_impuesto || "ventas",
      posicion_fiscal_id: impuesto.posicion_fiscal_id || "",
      descripcion: impuesto.descripcion || "",
      ambito: impuesto.ambito || "todos",
      pais_codigo: impuesto.pais_codigo || "",
      incluido_precio: impuesto.incluido_precio || "predeterminado",
      companias: (impuesto.impuesto_empresas || []).map((rel) => rel.empresa_id),
      cuentas: Object.fromEntries((impuesto.impuesto_empresas || []).map(rel => [rel.empresa_id, Object.fromEntries(["cuenta_contable_id","cuenta_iva_compra_id","cuenta_iva_ccf_id","cuenta_iva_fcf_id","cuenta_anticipo_iva_id"].map(k=>[k,rel[k]||""]))])),
      activo: impuesto.activo !== false,
    });
    setTab("general");
    setVistaFormulario(true);
    setMensaje("");
  };

  const toggleCompania = (id) => {
    setForm((current) => ({
      ...current,
      companias: current.companias.includes(id)
        ? current.companias.filter((empresaId) => empresaId !== id)
        : [...current.companias, id],
    }));
  };

  const guardar = async (event) => {
    event.preventDefault();
    const nombre = form.nombre.trim();
    const importe = Number(form.importe);
    if (!nombre) return setMensaje("Ingresá el nombre del impuesto.");
    if (!Number.isFinite(importe) || importe < 0) return setMensaje("Ingresá un importe válido.");
    if (!form.companias.length) return setMensaje("Seleccioná al menos una compañía.");

    setGuardando(true);
    setMensaje("");
    try {
      const pais = PAISES.find(([codigo]) => codigo === form.pais_codigo);
      const { data: authData } = await supabase.auth.getUser();
      const payload = {
        nombre,
        tributacion_dte: form.tributacion_dte || null,
        calculo: form.calculo,
        importe,
        tipo_impuesto: form.tipo_impuesto,
        posicion_fiscal_id: form.posicion_fiscal_id || null,
        descripcion: form.descripcion.trim() || null,
        ambito: form.ambito,
        pais_codigo: form.pais_codigo || null,
        pais_nombre: pais?.[1] || null,
        incluido_precio: form.incluido_precio,
        activo: form.activo,
        creado_por: authData?.user?.id || null,
      };

      await guardarImpuestoConCuentas(form.id, payload, form.companias, form.cuentas);

      setVistaFormulario(false);
      setForm(EMPTY_FORM);
      await cargar();
    } catch (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo guardar el impuesto.");
    } finally {
      setGuardando(false);
    }
  };

  const toggleActivo = async (impuesto) => {
    const { error } = await supabase.schema("erp_core").from("impuestos").update({ activo: !impuesto.activo }).eq("id", impuesto.id);
    if (error) return setMensaje(error.message);
    await cargar();
  };

  const eliminar = async (impuesto) => {
    if (!window.confirm(`¿Eliminar el impuesto “${impuesto.nombre}”?`)) return;
    const { error } = await supabase.schema("erp_core").from("impuestos").delete().eq("id", impuesto.id);
    if (error) return setMensaje(error.message);
    await cargar();
  };


  if (vistaFormulario) {
    return (
      <form onSubmit={guardar} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="atc-page-header flex min-h-[62px] items-center justify-between gap-4 border-b border-slate-200 px-4 py-3">
          <div>
            <p className="mb-1 text-[9px] font-black tracking-[.22em] text-cyan-700">CONFIGURACIÓN CONTABLE</p>
            <h1 className="text-xl font-black text-slate-950">{form.id ? "Editar impuesto" : "Nuevo impuesto"}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={guardando} onClick={() => setVistaFormulario(false)} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
            <button type="submit" disabled={guardando} className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-black text-white disabled:opacity-50">{guardando ? "Guardando..." : "Guardar"}</button>
          </div>
        </header>

        <nav className="flex gap-7 border-b border-slate-200 px-4">
          {[['general', 'Datos generales'], ['avanzadas', 'Opciones avanzadas']].map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={`border-b-2 px-0 py-3 text-xs ${tab === id ? 'border-cyan-500 font-bold text-slate-950' : 'border-transparent text-slate-500'}`}>{label}</button>
          ))}
        </nav>

        {mensaje && <div className="mx-4 mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{mensaje}</div>}

        <fieldset disabled={guardando} className="min-h-[330px] p-4">
          {tab === "general" && (
            <div className="grid gap-5 lg:grid-cols-3">
              <label className="grid gap-1.5 lg:col-span-2">
                <span className="text-[9px] font-black uppercase text-slate-500">Nombre del impuesto *</span>
                <input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className="h-9 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-500" placeholder="Ej. IVA 13%" />
              </label>
              <div className="md:col-span-2"><ReglaIvaImpuesto empresaId={empresaActivaId} impuestoId={form.id}/></div><DropdownField label="Tributación para DTE" value={form.tributacion_dte} onChange={value=>setForm({...form,tributacion_dte:value})} options={[["","Automática: solo IVA 13%; otros requieren configurar"],...TRIBUTACIONES_DTE].map(([value,label])=>({value,label}))} />
              <DropdownField label="Tipo de impuesto" value={form.tipo_impuesto} onChange={(value) => setForm({ ...form, tipo_impuesto: value })} options={TIPOS} />
              <DropdownField label="Cálculo de impuestos" value={form.calculo} onChange={(value) => setForm({ ...form, calculo: value })} options={CALCULOS} />
              <label className="grid gap-1.5">
                <span className="text-[9px] font-black uppercase text-slate-500">Importe *</span>
                <div className="relative">
                  <input type="number" min="0" step="0.0001" value={form.importe} onChange={(e) => setForm({ ...form, importe: e.target.value })} className="h-9 w-full rounded-lg border border-slate-300 px-3 pr-10 text-sm outline-none focus:border-cyan-500" />
                  <span className="absolute right-3 top-2 text-sm font-bold text-slate-400">{form.calculo === "porcentaje" ? "%" : "$"}</span>
                </div>
              </label>
              <DropdownField
                label="Posición fiscal"
                value={form.posicion_fiscal_id}
                onChange={(value) => setForm({ ...form, posicion_fiscal_id: value })}
                options={[
                  { value: "", label: "Sin posición fiscal" },
                  ...posicionesFiscales.map((item) => ({ value: item.id, label: item.nombre })),
                ]}
                placeholder="Sin posición fiscal"
              />
              <CuentasImpuestoFields companias={form.companias} empresas={empresas} values={form.cuentas}
                onChange={(id, cuenta) => setForm(current => ({ ...current, cuentas: { ...current.cuentas, [id]: cuenta } }))}
                disabled={guardando} />
              <label className="grid gap-1.5 lg:col-span-3">
                <span className="text-[9px] font-black uppercase text-slate-500">Descripción</span>
                <textarea rows="4" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-cyan-500" placeholder="Descripción o indicaciones internas del impuesto" />
              </label>
            </div>
          )}

          {tab === "avanzadas" && (
            <div className="grid gap-5 lg:grid-cols-3">
              <DropdownField label="Ámbito del impuesto" value={form.ambito} onChange={(value) => setForm({ ...form, ambito: value })} options={AMBITOS} />
              <DropdownField
                label="País"
                value={form.pais_codigo}
                onChange={(value) => setForm({ ...form, pais_codigo: value })}
                options={[{ value: "", label: "Todos los países" }, ...PAISES.map(([codigo, nombre]) => ({ value: codigo, label: nombre }))]}
              />
              <DropdownField label="Incluido en el precio" value={form.incluido_precio} onChange={(value) => setForm({ ...form, incluido_precio: value })} options={INCLUIDO_PRECIO} />

              <section className="lg:col-span-3 rounded-xl border border-slate-200 p-4">
                <div className="mb-3">
                  <h2 className="text-sm font-black text-slate-900">Compañías</h2>
                  <p className="mt-1 text-xs text-slate-500">Seleccioná una o varias compañías donde estará disponible este impuesto.</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {empresas.map((empresa) => {
                    const checked = form.companias.includes(empresa.id);
                    return (
                      <button key={empresa.id} type="button" onClick={() => toggleCompania(empresa.id)} className={`flex min-h-[46px] items-center gap-3 rounded-xl border px-3 text-left transition ${checked ? 'border-cyan-300 bg-cyan-50 text-cyan-900' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>
                        <span className={`grid h-5 w-5 shrink-0 place-items-center rounded border text-xs font-black ${checked ? 'border-cyan-500 bg-cyan-500 text-white' : 'border-slate-300 bg-white text-transparent'}`}>✓</span>
                        <span className="text-sm font-semibold">{empresaNombre(empresa)}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </fieldset>
      </form>
    );
  }

  const filtrosLista = [
    {
      id: "estado",
      label: "Estado",
      value: filtroEstado,
      defaultValue: "todos",
      tone: "emerald",
      onChange: setFiltroEstado,
      options: [
        { value: "todos", label: "Todos" },
        { value: "activos", label: "Activos" },
        { value: "inactivos", label: "Inactivos" },
      ],
    },
    {
      id: "tipo",
      label: "Tipo",
      value: filtroTipo,
      defaultValue: "todos",
      tone: "cyan",
      onChange: setFiltroTipo,
      options: [
        { value: "todos", label: "Todos" },
        ...TIPOS,
      ],
    },
    {
      id: "calculo",
      label: "Cálculo",
      value: filtroCalculo,
      defaultValue: "todos",
      tone: "violet",
      onChange: setFiltroCalculo,
      options: [
        { value: "todos", label: "Todos" },
        ...CALCULOS,
      ],
    },
    {
      id: "ambito",
      label: "Ámbito",
      value: filtroAmbito,
      defaultValue: "todos",
      tone: "amber",
      onChange: setFiltroAmbito,
      options: [
        { value: "todos", label: "Todos" },
        { value: "servicios", label: "Solo para servicios" },
        { value: "bienes", label: "Solo para bienes" },
      ],
    },
  ];

  const columnasLista = [
    {
      key: "impuesto",
      header: "Impuesto",
      render: (impuesto) => (
        <div>
          <p className="font-black text-slate-900">{impuesto.nombre}</p>
          <p className="mt-0.5 max-w-[280px] truncate text-xs font-bold text-slate-400">
            {impuesto.descripcion || (impuesto.activo ? "Activo" : "Inactivo")}
          </p>
        </div>
      ),
    },
    {
      key: "calculo",
      header: "Cálculo",
      cellClassName: "font-bold text-slate-700",
      render: (impuesto) => labelOf(CALCULOS, impuesto.calculo),
    },
    {
      key: "importe",
      header: "Importe",
      cellClassName: "font-black text-slate-900",
      render: formatImporte,
    },
    {
      key: "tipo",
      header: "Tipo",
      render: (impuesto) => (
        <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-[11px] font-black text-cyan-700 ring-1 ring-cyan-100">
          {labelOf(TIPOS, impuesto.tipo_impuesto)}
        </span>
      ),
    },
    {
      key: "ambito",
      header: "Ámbito",
      cellClassName: "font-semibold text-slate-600",
      render: (impuesto) => labelOf(AMBITOS, impuesto.ambito),
    },
    {
      key: "companias",
      header: "Compañías",
      cellClassName: "font-semibold text-slate-600",
      render: (impuesto) => {
        const nombres = (impuesto.impuesto_empresas || [])
          .map((rel) => empresaNombre(empresas.find((empresa) => empresa.id === rel.empresa_id)))
          .filter(Boolean);
        return (
          <>
            {nombres.slice(0, 2).join(", ")}
            {nombres.length > 2 ? ` +${nombres.length - 2}` : ""}
          </>
        );
      },
    },
    {
      key: "acciones",
      header: "Acción",
      align: "right",
      render: (impuesto) => (
        <ErpActionsMenu
          label={impuesto.nombre}
          actions={[
            {
              key: "editar",
              label: "Ver / editar",
              icon: "✎",
              onClick: () => abrirEditar(impuesto),
            },
            {
              key: "estado",
              label: impuesto.activo ? "Desactivar" : "Activar",
              icon: impuesto.activo ? "○" : "✓",
              variant: impuesto.activo ? "default" : "emerald",
              onClick: () => toggleActivo(impuesto),
            },
            { separator: true },
            {
              key: "eliminar",
              label: "Eliminar",
              icon: "×",
              variant: "danger",
              onClick: () => eliminar(impuesto),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="atc-shared-list">
    <ErpListPage
      toolbar={{
        eyebrow: "CONTABILIDAD",
        title: "Impuestos",
        searchValue: busqueda,
        onSearchChange: setBusqueda,
        searchPlaceholder: "Buscar impuestos...",
        filters: filtrosLista,
        countLabel: `${filtered.length} Impuestos`,
        primaryLabel: "Nuevo impuesto",
        onPrimary: abrirNuevo,
        message: mensaje,
        messageType: "error",
      }}
      table={{
        columns: columnasLista,
        rows: filtered,
        rowKey: "id",
        loading: cargando,
        loadingText: "Cargando impuestos...",
        emptyText: "No hay impuestos registrados.",
        minWidth: 1080,
        onRowDoubleClick: abrirEditar,
      }}
    />
    </div>
  );
}
