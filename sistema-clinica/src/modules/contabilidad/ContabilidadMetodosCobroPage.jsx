import {FORMAS_PAGO_MH} from '../ventas/utils/catalogosDte';
import useEmpresaActiva from "../../hooks/useEmpresaActiva";
import CuentaContableSelector from "./catalogo/components/CuentaContableSelector";
import {listarCuentas} from "./catalogo/services/cuentasService";
import "./catalogo/styles/cuentasContacto.css";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";

function safeJson(value) {
  try {
    return JSON.parse(value || "{}");
  } catch {
    return {};
  }
}

function esUuid(valor) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(valor || "")
  );
}

function getEmpresaId() {
  const posiblesObjetos = [
    "empresaActiva",
    "empresa_activa",
    "empresaSeleccionada",
    "empresa_seleccionada",
    "selectedEmpresa",
    "empresa",
  ];

  for (const key of posiblesObjetos) {
    const obj = safeJson(localStorage.getItem(key));

    if (esUuid(obj?.id)) {
      return obj.id;
    }

    if (esUuid(obj?.empresa_id)) {
      return obj.empresa_id;
    }
  }

  const posiblesIds = [
    localStorage.getItem("empresa_id"),
    localStorage.getItem("empresaId"),
    localStorage.getItem("empresa_activa_id"),
  ];

  const uuidValido = posiblesIds.find(
    (x) => x && esUuid(x)
  );

  return uuidValido || null;
}

const TIPOS = [
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia" },
  { value: "tarjeta", label: "Tarjeta" },
  { value: "cheque", label: "Cheque" },
  { value: "deposito", label: "Depósito" },
  { value: "wallet", label: "Wallet / billetera" },
  { value: "otro", label: "Otro" },
];

const ESTADO_INICIAL = {
  codigo_mh: "",
  id: null,
  codigo: "",
  nombre: "",
  tipo: "efectivo",
  para_ingresos_pendientes: false,
  requiere_referencia: false,
  cuenta_bancaria_id: "",
  cuenta_contable_id: "",
  metadata: {},
  activo: true,
  orden: 0,
  notas: "",
};

function normalizarCodigo(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
}

function tipoLabel(tipo) {
  return TIPOS.find((x) => x.value === tipo)?.label || tipo || "-";
}

function badgeTipo(tipo) {
  const clases = {
    efectivo: "bg-emerald-50 text-emerald-700 border-emerald-100",
    transferencia: "bg-blue-50 text-blue-700 border-blue-100",
    tarjeta: "bg-purple-50 text-purple-700 border-purple-100",
    cheque: "bg-amber-50 text-amber-700 border-amber-100",
    deposito: "bg-cyan-50 text-cyan-700 border-cyan-100",
    wallet: "bg-pink-50 text-pink-700 border-pink-100",
    otro: "bg-slate-50 text-slate-700 border-slate-100",
  };

  return `inline-flex rounded-full border px-2.5 py-1 text-[11px] font-black ${clases[tipo] || clases.otro}`;
}

export default function ContabilidadMetodosCobroPage({empresaActiva:prop}={}) {
  const {empresaActiva:local}=useEmpresaActiva();const activa=prop||local;
  const empresaId=(typeof activa==='string'?activa:activa?.id||activa?.empresa_id)||getEmpresaId();
  return <MetodosEmpresa key={empresaId||'sin-empresa'} empresaId={empresaId}/>;
}
function MetodosEmpresa({empresaId}) {

  const [metodos, setMetodos] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("activos");
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [form, setForm] = useState(ESTADO_INICIAL);
  const [modal, setModal] = useState(false);
  const [cuentas, setCuentas] = useState([]),[cuentasLoading,setCuentasLoading]=useState(false),[cuentasError,setCuentasError]=useState(''),[cuentasRevision,setCuentasRevision]=useState(0);
  useEffect(()=>{let vigente=true;if(!empresaId)return;setCuentasLoading(true);setCuentasError('');
   listarCuentas(empresaId).then(rows=>{if(vigente)setCuentas(rows.filter(c=>String(c.empresa_id)===String(empresaId)));}).catch(e=>{if(vigente)setCuentasError(e.message);}).finally(()=>{if(vigente)setCuentasLoading(false);});
   return()=>{vigente=false;};
  },[empresaId,cuentasRevision]);
  const cuentasPorId=useMemo(()=>new Map(cuentas.map(c=>[c.id,c])),[cuentas]);

  const [accesoEspecial, setAccesoEspecial] = useState(null);
  useEffect(() => {
    let vigente = true;
    if (empresaId) supabase.schema("erp_core").rpc("puede_configurar_ingreso_pendiente", { p_empresa: empresaId })
      .then(({ data, error }) => { if (vigente) setAccesoEspecial(!error && data === true ? empresaId : null); });
    return () => { vigente = false; };
  }, [empresaId]);

  const cargar = async () => {
    if (!empresaId) {
      setMetodos([]);
      setMensaje("No encontré empresa activa.");
      setCargando(false);
      return;
    }

    setCargando(true);
    setMensaje("");

    const { data, error } = await supabase
      .schema("erp_core")
      .from("metodos_cobro")
      .select("*")
      .eq("empresa_id", empresaId)
      .order("activo", { ascending: false })
      .order("orden", { ascending: true })
      .order("nombre", { ascending: true });

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudieron cargar los métodos de pago.");
      setMetodos([]);
      setCargando(false);
      return;
    }

    setMetodos(data || []);
    setCargando(false);
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return metodos.filter((m) => {
      if (filtro === "activos" && !m.activo) return false;
      if (filtro === "inactivos" && m.activo) return false;
      if (filtro !== "todos" && ["efectivo", "transferencia", "tarjeta", "cheque", "deposito", "wallet", "otro"].includes(filtro) && m.tipo !== filtro) return false;

      if (!q) return true;

      return [m.codigo, m.nombre, m.tipo, m.metadata?.notas, cuentasPorId.get(m.cuenta_contable_id)?.codigo, cuentasPorId.get(m.cuenta_contable_id)?.nombre]
        .some((x) => String(x || "").toLowerCase().includes(q));
    });
  }, [metodos, busqueda, filtro, cuentasPorId]);

  const abrirNuevo = () => {
    const ordenSiguiente = (metodos || []).length + 1;
    setForm({ ...ESTADO_INICIAL, orden: ordenSiguiente });
    setModal(true);
    setMensaje("");
  };

  const abrirEditar = (metodo) => {
    setForm({
      id: metodo.id,
      codigo_mh: metodo.codigo_mh || "",
      codigo: metodo.codigo || "",
      nombre: metodo.nombre || "",
      tipo: metodo.tipo || "otro",
      para_ingresos_pendientes: !!metodo.para_ingresos_pendientes,
      requiere_referencia: !!metodo.requiere_referencia,
      cuenta_bancaria_id: metodo.cuenta_bancaria_id || "",
      cuenta_contable_id: metodo.cuenta_contable_id || "",
      metadata: metodo.metadata || {},
      activo: metodo.activo !== false,
      orden: metodo.orden || 0,
      notas: metodo.metadata?.notas || "",
    });
    setModal(true);
    setMensaje("");
  };

  const actualizarCampo = (campo, valor) => {
    setForm((prev) => {
      const next = { ...prev, [campo]: valor };

      if (campo === "nombre" && !prev.id && !prev.codigo) {
        next.codigo = normalizarCodigo(valor);
      }

      if (campo === "codigo") {
        next.codigo = normalizarCodigo(valor);
      }

      return next;
    });
  };

  const guardar = async () => {
    if (!empresaId) return;

    const codigo = normalizarCodigo(form.codigo || form.nombre);
    const nombre = String(form.nombre || "").trim();

    if (!nombre) {
      setMensaje("Escribí el nombre del método de pago.");
      return;
    }

    if (!codigo) {
      setMensaje("Escribí o generá un código técnico.");
      return;
    }

    if (form.para_ingresos_pendientes && form.tipo !== "efectivo") {
      setMensaje("Los ingresos no facturados requieren un método de tipo Efectivo.");
      return;
    }
    setGuardando(true);
    setMensaje("");

    const payload = {
      empresa_id: empresaId,
      codigo_mh: form.codigo_mh || null,
      codigo,
      nombre,
      tipo: form.tipo || "otro",
      ...(accesoEspecial === empresaId ? { para_ingresos_pendientes: !!form.para_ingresos_pendientes } : {}),
      requiere_referencia: !!form.requiere_referencia,
      cuenta_bancaria_id: form.cuenta_bancaria_id || null,
      cuenta_contable_id: form.cuenta_contable_id || null,
      activo: !!form.activo,
      orden: Number(form.orden || 0),
      metadata: {
        ...(form.metadata || {}),
        notas: form.notas || "",
      },
    };

    const query = form.id
      ? supabase.schema("erp_core").from("metodos_cobro").update(payload).eq("id", form.id).eq("empresa_id", empresaId)
      : supabase.schema("erp_core").from("metodos_cobro").insert(payload);

    const { error } = await query.select("*").single();

    if (error) {
      console.error(error);
      setMensaje(error.code === "PGRST204" && String(error.message).includes("codigo_mh") ? "Falta la columna fiscal del método de pago. Ejecutá el SQL 049 en este proyecto Supabase y recargá la pantalla." : error.message || "No se pudo guardar el método de pago.");
      setGuardando(false);
      return;
    }

    setGuardando(false);
    setModal(false);
    setForm(ESTADO_INICIAL);
    await cargar();
  };

  const toggleActivo = async (metodo) => {
    const { error } = await supabase
      .schema("erp_core")
      .from("metodos_cobro")
      .update({ activo: !metodo.activo })
      .eq("id", metodo.id)
      .eq("empresa_id", empresaId);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo actualizar el estado.");
      return;
    }

    await cargar();
  };

  const duplicarBasicos = async () => {
    if (!empresaId) return;

    const basicos = [
      { codigo: "efectivo", nombre: "Efectivo", tipo: "efectivo", requiere_referencia: false, orden: 1 },
      { codigo: "transferencia", nombre: "Transferencia bancaria", tipo: "transferencia", requiere_referencia: true, orden: 2 },
      { codigo: "tarjeta", nombre: "Tarjeta", tipo: "tarjeta", requiere_referencia: true, orden: 3 },
      { codigo: "deposito", nombre: "Depósito bancario", tipo: "deposito", requiere_referencia: true, orden: 4 },
      { codigo: "cheque", nombre: "Cheque", tipo: "cheque", requiere_referencia: true, orden: 5 },
      { codigo: "wallet", nombre: "Wallet / billetera", tipo: "wallet", requiere_referencia: true, orden: 6 },
    ];

    const existentes = new Set(metodos.map((m) => m.codigo));
    const nuevos = basicos
      .filter((m) => !existentes.has(m.codigo))
      .map((m) => ({
        ...m,
        empresa_id: empresaId,
        activo: true,
        cuenta_bancaria_id: null,
        metadata: { creado_desde: "plantilla_basica" },
      }));

    if (!nuevos.length) {
      setMensaje("Ya tenés creados los métodos básicos.");
      return;
    }

    const { error } = await supabase.schema("erp_core").from("metodos_cobro").insert(nuevos);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudieron crear los métodos básicos.");
      return;
    }

    await cargar();
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-slate-100 p-3 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-3">
        <section className="atc-page-header rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
  <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
    <div className="flex min-w-0 flex-1 flex-col gap-3 lg:flex-row lg:items-center">
      <h1 className="shrink-0 text-2xl font-black text-slate-950">
        Métodos de pago
      </h1>

      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
        <div className="relative flex min-w-0 w-full max-w-[560px] items-center border-b-2 border-slate-200 transition-colors focus-within:border-cyan-500 lg:w-[520px]">
          <div className="flex flex-1 flex-wrap items-center gap-1 px-1 py-1">
            {filtro !== "activos" && (
              <span className="flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-black text-cyan-700">
                {filtro === "todos"
                  ? "Todos"
                  : filtro === "inactivos"
                    ? "Inactivos"
                    : tipoLabel(filtro)}
                <button
                  type="button"
                  onClick={() => setFiltro("activos")}
                  className="ml-0.5 text-cyan-500 hover:text-cyan-900"
                >
                  &times;
                </button>
              </span>
            )}

            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              onFocus={() => setDropdownAbierto(true)}
              placeholder="Buscar por código, nombre, tipo..."
              className="min-w-[180px] flex-1 bg-transparent py-0.5 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
            />
          </div>

          <button
            type="button"
            onClick={() => setDropdownAbierto((prev) => !prev)}
            className="flex h-full items-center px-2 text-slate-400 hover:text-slate-600"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>

          {dropdownAbierto && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setDropdownAbierto(false)} />
              <div className="absolute left-0 top-full z-20 mt-1 w-[min(620px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                <div className="grid gap-0 md:grid-cols-2 md:divide-x md:divide-slate-100">
                  <div className="p-4">
                    <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">Estado</p>
                    {[
                      { label: "Activos", value: "activos" },
                      { label: "Inactivos", value: "inactivos" },
                      { label: "Todos", value: "todos" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setFiltro(opt.value);
                          setDropdownAbierto(false);
                        }}
                        className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-semibold transition ${
                          filtro === opt.value
                            ? "bg-cyan-50 font-black text-cyan-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-4">
                    <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500">Tipo de pago</p>
                    {TIPOS.map((tipo) => (
                      <button
                        key={tipo.value}
                        type="button"
                        onClick={() => {
                          setFiltro(tipo.value);
                          setDropdownAbierto(false);
                        }}
                        className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-semibold transition ${
                          filtro === tipo.value
                            ? "bg-cyan-50 font-black text-cyan-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {tipo.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-500">
          {filtrados.length} de {metodos.length}
        </span>
      </div>
    </div>

    <div className="flex shrink-0 flex-wrap gap-2 xl:justify-end">
      <button
        type="button"
        onClick={duplicarBasicos}
        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-700 hover:bg-slate-50"
      >
        Crear básicos
      </button>
      <button
        type="button"
        onClick={abrirNuevo}
        className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-black text-white"
      >
        + Nuevo método
      </button>
    </div>
  </div>
</section>

        {mensaje && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-800">
            {mensaje}
          </div>
        )}

        <section className="atc-ledger overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead className="bg-slate-950 text-white">
                <tr>
                  <th className="px-4 py-3 text-xs font-black uppercase">Orden</th>
                  <th className="px-4 py-3 text-xs font-black uppercase">Método</th>
                  <th className="px-4 py-3 text-xs font-black uppercase">Tipo</th>
                  <th className="px-4 py-3 text-xs font-black uppercase">Cuenta contable</th>
                  <th className="px-4 py-3 text-xs font-black uppercase">Referencia</th>
                  <th className="px-4 py-3 text-xs font-black uppercase">Estado</th>
                  <th className="px-4 py-3 text-xs font-black uppercase text-right">Acción</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {cargando ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                      Cargando...
                    </td>
                  </tr>
                ) : filtrados.length ? (
                  filtrados.map((metodo) => (
                    <tr key={metodo.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm font-black text-slate-500">
                        {metodo.orden || 0}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm font-black text-slate-950">{metodo.nombre}</div>
                        <div className="mt-0.5 font-mono text-[11px] font-black text-slate-400">{metodo.codigo}</div>
                        {metodo.metadata?.notas && (
                          <div className="mt-1 text-xs font-bold text-slate-500">{metodo.metadata.notas}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={badgeTipo(metodo.tipo)}>{tipoLabel(metodo.tipo)}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{metodo.cuenta_contable_id?(cuentasPorId.has(metodo.cuenta_contable_id)?<><b>{cuentasPorId.get(metodo.cuenta_contable_id).codigo}</b><span className="block mt-1">{cuentasPorId.get(metodo.cuenta_contable_id).nombre}</span>{!cuentasPorId.get(metodo.cuenta_contable_id).activo&&<small className="text-amber-700">Inactiva · revisar</small>}</>:'Cuenta asignada'):<span className="text-slate-400">Sin asignar</span>}</td>
                      <td className="px-4 py-3 text-sm font-bold text-slate-600">
                        {metodo.requiere_referencia ? "Sí requiere" : "No requiere"}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ${
                          metodo.activo
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}>
                          {metodo.activo ? "Activo" : "Inactivo"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => abrirEditar(metodo)}
                            className="rounded-xl bg-slate-950 px-3 py-2 text-xs font-black text-white"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleActivo(metodo)}
                            className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-600"
                          >
                            {metodo.activo ? "Desactivar" : "Activar"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm font-black text-slate-400">
                      No hay métodos de pago con estos filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {modal && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm">
            <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl" style={{maxHeight:"95vh",display:"flex",flexDirection:"column"}}>
              <div className="border-b border-slate-200 px-5 py-4">
                <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
                  Método de pago
                </p>
                <h2 className="text-xl font-black text-slate-950">
                  {form.id ? "Editar método" : "Nuevo método"}
                </h2>
              </div>

              <div className="max-h-[calc(100vh-150px)] space-y-4 overflow-y-auto p-5">
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-black uppercase text-slate-500">Nombre</span>
                    <input
                      value={form.nombre}
                      onChange={(e) => actualizarCampo("nombre", e.target.value)}
                      placeholder="Ej. Efectivo, Transferencia BAC..."
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold outline-none focus:border-cyan-500"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-black uppercase text-slate-500">Código técnico</span>
                    <input
                      value={form.codigo}
                      onChange={(e) => actualizarCampo("codigo", e.target.value)}
                      placeholder="efectivo"
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm font-bold outline-none focus:border-cyan-500"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-black uppercase text-slate-500">Tipo</span>
                    <select
                      value={form.tipo}
                      onChange={(e) => actualizarCampo("tipo", e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-cyan-500"
                    >
                      {TIPOS.map((tipo) => (
                        <option key={tipo.value} value={tipo.value}>{tipo.label}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block md:col-span-2"><span className="text-xs font-black uppercase text-slate-500">Forma de pago MH · CAT-017</span><select value={form.codigo_mh||""} onChange={e=>actualizarCampo("codigo_mh",e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="">Sin configurar para emisión DTE</option>{FORMAS_PAGO_MH.map(([code,name])=><option key={code} value={code}>{code} · {name}</option>)}</select><p className="mt-1 text-xs text-slate-500">El código técnico sigue igual. Elegí aquí su equivalencia fiscal; para tarjetas especificá débito o crédito.</p></label>
                  <label className="block">
                    <span className="text-xs font-black uppercase text-slate-500">Orden</span>
                    <input
                      type="number"
                      value={form.orden}
                      onChange={(e) => actualizarCampo("orden", e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold outline-none focus:border-cyan-500"
                    />
                  </label>
                </div>

                <div className="cct-fields"><div className="cct-wide">{cuentasError&&<p role="alert" className="cct-error">{cuentasError}<button type="button" onClick={()=>setCuentasRevision(n=>n+1)}>Reintentar catálogo</button></p>}<CuentaContableSelector label="Cuenta contable" value={form.cuenta_contable_id} onChange={value=>actualizarCampo('cuenta_contable_id',value)} cuentas={cuentas} loading={cuentasLoading} disabled={guardando||!!cuentasError} portalDropdown/></div></div>
                {accesoEspecial === empresaId && <label className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 text-sm font-bold">
                  <input type="checkbox" checked={!!form.para_ingresos_pendientes}
                    disabled={form.tipo !== "efectivo" && !form.para_ingresos_pendientes}
                    onChange={e => actualizarCampo("para_ingresos_pendientes", e.target.checked)} />
                  Este método se usará para fondos de terceros de la doctora (solo Efectivo)
                </label>}
                <div className="grid gap-3 md:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => actualizarCampo("requiere_referencia", !form.requiere_referencia)}
                    className={`rounded-2xl border p-4 text-left ${
                      form.requiere_referencia
                        ? "border-cyan-200 bg-cyan-50"
                        : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <p className="text-sm font-black text-slate-950">
                      Requiere referencia {form.requiere_referencia ? "Sí" : "No"}
                    </p>
                    <p className="mt-1 text-xs font-bold text-slate-500">
                      Útil para transferencias, tarjetas, depósitos o cheques.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => actualizarCampo("activo", !form.activo)}
                    className={`rounded-2xl border p-4 text-left ${
                      form.activo
                        ? "border-emerald-200 bg-emerald-50"
                        : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <p className="text-sm font-black text-slate-950">
                      Estado {form.activo ? "Activo" : "Inactivo"}
                    </p>
                    <p className="mt-1 text-xs font-bold text-slate-500">
                      Los métodos inactivos no aparecen para cobrar.
                    </p>
                  </button>
                </div>

                <label className="block">
                  <span className="text-xs font-black uppercase text-slate-500">Notas internas</span>
                  <textarea
                    value={form.notas}
                    onChange={(e) => actualizarCampo("notas", e.target.value)}
                    placeholder="Ej. Solo para transferencias a cuenta corriente..."
                    className="mt-1 min-h-20 w-full resize-none rounded-xl border border-slate-200 p-3 text-sm font-bold outline-none focus:border-cyan-500"
                  />
                </label>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setModal(false)}
                  className="rounded-xl bg-white px-4 py-2 text-xs font-black text-slate-600"
                  disabled={guardando}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={guardar}
                  className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-black text-white"
                  disabled={guardando}
                >
                  {guardando ? "Guardando..." : "Guardar método"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
