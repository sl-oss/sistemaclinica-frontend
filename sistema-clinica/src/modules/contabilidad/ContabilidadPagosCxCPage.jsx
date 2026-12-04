import {cargarPagosRegistrados,anularPagoRegistrado} from './services/pagosRegistradosService';
import FacturaVentaDetallePage from "../ventas/pages/FacturaVentaDetallePage";
import { useEffect, useMemo, useRef, useState } from "react";

function safeJson(value) {
  try {
    return JSON.parse(value || "{}");
  } catch {
    return {};
  }
}

function esUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || "").trim()
  );
}

function extraerUuid(value) {
  const match = String(value || "").match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i
  );
  return match?.[0] || null;
}

function buscarUuidEmpresaEnValor(value) {
  if (!value) return null;

  if (typeof value === "string") {
    if (esUuid(value)) return value.trim();
    return buscarUuidEmpresaEnValor(safeJson(value));
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const id = buscarUuidEmpresaEnValor(item);
      if (id) return id;
    }
    return null;
  }

  if (typeof value === "object") {
    const posibles = [
      value.id,
      value.empresa_id,
      value.empresaId,
      value.empresa_activa_id,
      value?.empresa?.id,
      value?.empresaActiva?.id,
      value?.empresa_activa?.id,
    ];

    for (const id of posibles) {
      if (esUuid(id)) return String(id).trim();
    }
  }

  return null;
}

function getEmpresaId(empresaActivaProp = null) {
  const desdeProp = buscarUuidEmpresaEnValor(empresaActivaProp);
  if (desdeProp) return desdeProp;
  const llaves = [
    "empresaActiva",
    "empresa_activa",
    "empresaActual",
    "empresa_actual",
    "empresaSeleccionada",
    "empresa_seleccionada",
    "selectedEmpresa",
    "activeEmpresa",
    "empresa",
  ];

  for (const key of llaves) {
    const id = buscarUuidEmpresaEnValor(localStorage.getItem(key));
    if (id) return id;
  }

  const ids = [
    "empresa_id",
    "empresaId",
    "empresa_activa_id",
    "empresaActualId",
    "selectedEmpresaId",
    "activeEmpresaId",
  ];

  for (const key of ids) {
    const value = localStorage.getItem(key);
    if (esUuid(value)) return value.trim();
  }

  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i) || "";
    if (!key.toLowerCase().includes("empresa")) continue;

    const id = buscarUuidEmpresaEnValor(localStorage.getItem(key));
    if (id) return id;
  }

  return null;
}

function money(value) {
  return Number(value || 0).toLocaleString("es-SV", {
    style: "currency",
    currency: "USD",
  });
}

function fecha(value) {
  if (!value) return "-";
  const raw = String(value).slice(0, 10);
  const d = new Date(`${raw}T12:00:00`);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("es-SV", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function fechaHora(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return fecha(value);
  return d.toLocaleString("es-SV", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getMeta(row) {
  const meta = row?.metadata || {};
  if (typeof meta === "string") {
    try {
      return JSON.parse(meta);
    } catch {
      return {};
    }
  }
  return meta || {};
}

function estadoPagoLabel(estado) {
  const value = String(estado || "").toLowerCase();
  if (value === "aplicado") return "Aplicado";
  if (value === "conciliado") return "Conciliado";
  if (value === "anulado") return "Anulado";
  return estado || "-";
}

function estadoPagoClase(estado) {
  const value = String(estado || "").toLowerCase();
  if (value === "aplicado") return "border-blue-200 bg-blue-50 text-blue-700";
  if (value === "conciliado") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (value === "anulado") return "border-slate-200 bg-slate-100 text-slate-500";
  return "border-orange-200 bg-orange-50 text-orange-700";
}

function estadoCxcLabel(estado) {
  const value = String(estado || "").toLowerCase();
  if (value === "pagado") return "Pagado";
  if (value === "parcial") return "Parcial";
  if (value === "cancelado") return "Cancelado";
  if (value === "anulado") return "Anulado";
  return "Pendiente";
}

function estadoCxcClase(estado) {
  const value = String(estado || "").toLowerCase();
  if (value === "pagado") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (value === "parcial") return "border-blue-200 bg-blue-50 text-blue-700";
  if (["cancelado", "anulado"].includes(value)) return "border-slate-200 bg-slate-100 text-slate-500";
  return "border-orange-200 bg-orange-50 text-orange-700";
}

function normalizarTexto(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function fechaInput(value) {
  return value ? String(value).slice(0, 10) : "";
}

function getClienteCuenta(cuenta, pago) {
  return cuenta?.cliente_nombre || getMeta(pago).cliente_nombre || "Sin cliente";
}

function cuentaLabel(cuenta) {
  if (!cuenta) return "Seleccionar cuenta por cobrar";

  const detalle = [cuenta.concepto, cuenta.origen_detalle, cuenta.descripcion]
    .filter(Boolean)
    .join(" · ");

  return `${cuenta.cliente_nombre || "Sin cliente"} — ${detalle || "Cuenta por cobrar"} — Saldo ${money(cuenta.saldo)}`;
}

function FiltroBotonMenu({
  label,
  valueLabel,
  options,
  value,
  onChange,
  emptyText = "Sin opciones",
  multiple = false,
}) {
  const [open, setOpen] = useState(false);
  const selectedValues = multiple ? (Array.isArray(value) ? value.map(String) : []) : [];

  const seleccionar = (optionValue) => {
    if (!multiple) {
      onChange(optionValue);
      setOpen(false);
      return;
    }

    const id = String(optionValue);
    if (id === "todos" || id === "todas") {
      onChange([]);
      return;
    }

    const existe = selectedValues.includes(id);
    onChange(existe ? selectedValues.filter((item) => item !== id) : [...selectedValues, id]);
  };

  return (
    <div className="relative">
      <label className="mb-1 block text-[10px] font-black uppercase tracking-wide text-slate-500">
        {label}
      </label>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-10 w-full items-center justify-between gap-3 rounded-xl border px-3 text-left text-sm font-black transition ${
          open
            ? "border-cyan-400 bg-cyan-50 text-cyan-800 ring-2 ring-cyan-100"
            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
        }`}
      >
        <span className="min-w-0 truncate">{valueLabel}</span>
        <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>

      {open && (
        <>
          <button type="button" aria-label={`Cerrar filtro ${label}`} className="fixed inset-0 z-[60] cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-[70] mt-2 max-h-72 w-full min-w-[220px] overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl">
            {options.length ? (
              options.map((option) => {
                const optionId = String(option.value);
                const esTodos = optionId === "todos" || optionId === "todas";
                const selected = multiple
                  ? (esTodos ? selectedValues.length === 0 : selectedValues.includes(optionId))
                  : String(option.value) === String(value);

                return (
                  <button
                    key={optionId}
                    type="button"
                    onClick={() => seleccionar(option.value)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm font-bold transition ${
                      selected ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="truncate">{option.label}</span>
                    {selected && <span className="text-cyan-600">✓</span>}
                  </button>
                );
              })
            ) : (
              <p className="px-3 py-4 text-xs font-black text-slate-400">{emptyText}</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function ContabilidadPagosCxCPage({
  contextoNavegacion,
  empresaActiva,
  tipoOperacion = "entrante",
  origenModuloInicial = null,
  titulo,
  onOpenInvoice,
}) {
  const [ventaAbierta,setVentaAbierta]=useState(null);
  const [pagoLocal,setPagoLocal]=useState(null);
  const [anulacion,setAnulacion]=useState(null),[motivoAnulacion,setMotivoAnulacion]=useState(''),[anulando,setAnulando]=useState(false);
  const cargaRef=useRef(0),empresaRef=useRef(null);
  const empresaId = getEmpresaId(empresaActiva);
  empresaRef.current=empresaId;
  const esSaliente = tipoOperacion === "saliente";
  const tituloPagina = titulo || (esSaliente ? "Pagos salientes" : "Pagos CxC");

  const tipoOperacionDe = (row) => String(row?.tipo_operacion || getMeta(row).tipo_operacion || "entrante").toLowerCase();

  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("todos");
  const [cuentaFiltro, setCuentaFiltro] = useState("todas");
  const [clienteFiltro, setClienteFiltro] = useState([]);
  const [metodoFiltro, setMetodoFiltro] = useState([]);
  const [referenciaFiltro, setReferenciaFiltro] = useState([]);
  const [montoFiltro, setMontoFiltro] = useState([]);
  const [fechaDesdeFiltro, setFechaDesdeFiltro] = useState("");
  const [fechaHastaFiltro, setFechaHastaFiltro] = useState("");
  const [registradoDesdeFiltro, setRegistradoDesdeFiltro] = useState("");
  const [registradoHastaFiltro, setRegistradoHastaFiltro] = useState("");
  const [dropdownAbierto, setDropdownAbierto] = useState(false);

  const [pagos, setPagos] = useState([]);
  const [cuentas, setCuentas] = useState([]);
  const [metodos, setMetodos] = useState([]);

  const cuentasMap = useMemo(() => Object.fromEntries(cuentas.map((c) => [c.id, c])), [cuentas]);
  const pagoSeleccionadoId =
    pagoLocal?.id ||
    contextoNavegacion?.pagoId ||
    contextoNavegacion?.raw?.pago_id ||
    contextoNavegacion?.raw?.pagoId ||
    null;

  const metodosMap = useMemo(
    () => Object.fromEntries(metodos.map((metodo) => [metodo.id, metodo])),
    [metodos]
  );

  const estadoVisiblePago = (pago) => {
    const estadoDb = String(pago?.estado || "aplicado").toLowerCase();
    if (estadoDb === "anulado" || estadoDb === "conciliado") return estadoDb;

    const metodo = metodosMap[pago?.metodo_cobro_id];
    const tipoMetodo = String(
      metodo?.tipo || getMeta(pago).metodo_tipo || pago?.metodo_tipo || ""
    ).toLowerCase();

    return tipoMetodo === "efectivo" ? "conciliado" : "aplicado";
  };

  const facturaProveedorIdDe = (pago, cuenta) => {
    const pagoMeta = getMeta(pago);
    const cuentaMeta = getMeta(cuenta);

    const candidatos = [
      pagoMeta.factura_proveedor_id,
      pagoMeta.origen_id,
      cuentaMeta.factura_proveedor_id,
      cuentaMeta.origen_id,
      cuenta?.origen_id,
      extraerUuid(cuenta?.origen_detalle),
      extraerUuid(cuenta?.concepto),
      extraerUuid(pagoMeta.cuenta_concepto),
    ];

    return candidatos.find((value) => esUuid(value)) || null;
  };

  const cargar = async () => {
    if(empresaRef.current!==empresaId)return;
    if (!empresaId) {
      setMensaje("No encontré un UUID válido de empresa activa.");
      setPagos([]);
      setCuentas([]);
      setCargando(false);
      return;
    }

    setCargando(true);
    setMensaje("");

    const version=++cargaRef.current;
    if(empresaRef.current!==empresaId)return;
    try {
      const data=await cargarPagosRegistrados(empresaId,{tipo:tipoOperacion,modulo:origenModuloInicial});
      if(version!==cargaRef.current||empresaRef.current!==empresaId)return;
      setPagos(data.pagos);setCuentas(data.cuentas);setMetodos(data.metodos);
    } catch(error) {
      if(version!==cargaRef.current||empresaRef.current!==empresaId)return;
      setPagos([]);setCuentas([]);setMensaje(error.message||'No se pudieron cargar los pagos.');
    }
    setCargando(false);
  };

  useEffect(() => {
    setAnulacion(null);setPagoLocal(null);cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId, tipoOperacion, origenModuloInicial]);

  useEffect(() => {
    const cuentaId =
      contextoNavegacion?.id ||
      contextoNavegacion?.raw?.cuenta_por_pagar_id ||
      contextoNavegacion?.raw?.cuenta_por_cobrar_id ||
      contextoNavegacion?.raw?.cxc_id ||
      null;

    if (!cuentaId || !cuentas.length) return;

    const cuenta = cuentas.find((c) => c.id === cuentaId);
    if (!cuenta) return;

    setCuentaFiltro(cuenta.id);

  }, [contextoNavegacion?.ts, contextoNavegacion?.id, contextoNavegacion?.action, cuentas]);

  const cuentasPendientes = useMemo(() => {
    return cuentas
      .filter((c) => Number(c.saldo || 0) > 0 && ["pendiente", "parcial"].includes(String(c.estado || "").toLowerCase()))
      .sort((a, b) => String(a.cliente_nombre || "").localeCompare(String(b.cliente_nombre || "")));
  }, [cuentas]);

  const clientesFiltroOptions = useMemo(() => {
    const map = new Map();

    cuentas.forEach((cuenta) => {
      const nombre = String(cuenta.cliente_nombre || "").trim();
      if (!nombre) return;
      const key = normalizarTexto(nombre);
      if (!map.has(key)) map.set(key, nombre);
    });

    pagos.forEach((pago) => {
      const nombre = String(getMeta(pago).cliente_nombre || "").trim();
      if (!nombre) return;
      const key = normalizarTexto(nombre);
      if (!map.has(key)) map.set(key, nombre);
    });

    return Array.from(map.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [cuentas, pagos]);

  const metodosFiltroOptions = useMemo(() => {
    const map = new Map();


    pagos.forEach((pago) => {
      const nombre = String(pago.metodo_nombre || "").trim();
      if (!nombre) return;
      const id = pago.metodo_cobro_id || normalizarTexto(nombre);
      if (!map.has(id)) map.set(id, nombre);
    });

    return Array.from(map.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [pagos]);

  const clientesFiltroVisibles = useMemo(() => {
    const q = normalizarTexto(busqueda);
    return clientesFiltroOptions.filter((cliente) => !q || normalizarTexto(cliente.nombre).includes(q));
  }, [clientesFiltroOptions, busqueda]);

  const metodosFiltroVisibles = useMemo(() => {
    const q = normalizarTexto(busqueda);
    return metodosFiltroOptions.filter((metodo) => !q || normalizarTexto(metodo.nombre).includes(q));
  }, [metodosFiltroOptions, busqueda]);

  const referenciasFiltroOptions = useMemo(() => {
    const map = new Map();

    pagos.forEach((pago) => {
      const referencia = String(pago.referencia || "").trim();
      if (!referencia) return;
      const id = normalizarTexto(referencia);
      if (!map.has(id)) map.set(id, referencia);
    });

    return Array.from(map.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true }));
  }, [pagos]);

  const referenciasFiltroVisibles = useMemo(() => {
    const q = normalizarTexto(busqueda);
    return referenciasFiltroOptions.filter((referencia) =>
      !q || normalizarTexto(referencia.nombre).includes(q)
    );
  }, [referenciasFiltroOptions, busqueda]);

  const montosFiltroOptions = useMemo(() => {
    const map = new Map();

    pagos.forEach((pago) => {
      const monto = Number(pago.monto || 0);
      if (!Number.isFinite(monto)) return;
      const id = monto.toFixed(2);
      if (!map.has(id)) map.set(id, money(monto));
    });

    return Array.from(map.entries())
      .map(([id, nombre]) => ({ id, nombre, monto: Number(id) }))
      .sort((a, b) => a.monto - b.monto);
  }, [pagos]);

  const montosFiltroVisibles = useMemo(() => {
    const q = normalizarTexto(busqueda);
    return montosFiltroOptions.filter((monto) => {
      if (!q) return true;
      const texto = normalizarTexto(`${monto.nombre} ${monto.id}`);
      return texto.includes(q);
    });
  }, [montosFiltroOptions, busqueda]);

  const pagosFiltrados = useMemo(() => {
    const q = normalizarTexto(busqueda);

    return pagos.filter((pago) => {
      const cuenta = cuentasMap[pago.cuenta_por_cobrar_id];
      const estado = estadoVisiblePago(pago);
      const clienteNombre = getClienteCuenta(cuenta, pago);
      const metodoId = pago.metodo_cobro_id || normalizarTexto(pago.metodo_nombre);
      const fechaPago = fechaInput(pago.fecha_pago);
      const fechaRegistro = fechaInput(pago.created_at);

      if (estadoFiltro === "aplicados" && estado !== "aplicado") return false;
      if (estadoFiltro === "conciliados" && estado !== "conciliado") return false;
      if (estadoFiltro === "anulados" && estado !== "anulado") return false;
      if (!["todos", "aplicados", "conciliados", "anulados"].includes(estadoFiltro) && estado !== estadoFiltro) return false;

      if (cuentaFiltro !== "todas" && pago.cuenta_por_cobrar_id !== cuentaFiltro) return false;
      if (clienteFiltro.length && !clienteFiltro.includes(normalizarTexto(clienteNombre))) return false;
      if (metodoFiltro.length && !metodoFiltro.includes(String(metodoId))) return false;
      if (referenciaFiltro.length && !referenciaFiltro.includes(normalizarTexto(pago.referencia))) return false;

      const montoPago = Number(pago.monto || 0);
      if (montoFiltro.length && !montoFiltro.includes(montoPago.toFixed(2))) return false;

      if (fechaDesdeFiltro && fechaPago < fechaDesdeFiltro) return false;
      if (fechaHastaFiltro && fechaPago > fechaHastaFiltro) return false;
      if (registradoDesdeFiltro && fechaRegistro < registradoDesdeFiltro) return false;
      if (registradoHastaFiltro && fechaRegistro > registradoHastaFiltro) return false;

      if (!q) return true;

      const texto = normalizarTexto([
        clienteNombre,
        cuenta?.concepto,
        cuenta?.descripcion,
        cuenta?.origen_detalle,
        pago.metodo_nombre,
        pago.referencia,
        pago.comentario,
        pago.monto,
        pago.fecha_pago,
        pago.created_at,
        pago.estado,
      ].join(" "));

      return texto.includes(q);
    });
  }, [
    pagos,
    cuentasMap,
    busqueda,
    estadoFiltro,
    cuentaFiltro,
    clienteFiltro,
    metodoFiltro,
    referenciaFiltro,
    montoFiltro,
    fechaDesdeFiltro,
    fechaHastaFiltro,
    registradoDesdeFiltro,
    registradoHastaFiltro,
  ]);

  useEffect(() => {
    if (!pagoSeleccionadoId || cargando) return;
    const target = document.getElementById(`pago-${pagoSeleccionadoId}`);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [pagoSeleccionadoId, cargando, pagosFiltrados.length]);

  const limpiarFiltros = () => {
    setBusqueda("");
    setEstadoFiltro("todos");
    setCuentaFiltro("todas");
    setClienteFiltro([]);
    setMetodoFiltro([]);
    setReferenciaFiltro([]);
    setMontoFiltro([]);
    setFechaDesdeFiltro("");
    setFechaHastaFiltro("");
    setRegistradoDesdeFiltro("");
    setRegistradoHastaFiltro("");
  };


  const resumen = useMemo(() => {
    const aplicados = pagos.filter((p) => estadoVisiblePago(p) === "aplicado");
    const conciliados = pagos.filter((p) => estadoVisiblePago(p) === "conciliado");
    const anulados = pagos.filter((p) => estadoVisiblePago(p) === "anulado");

    return {
      aplicado: aplicados.reduce((acc, p) => acc + Number(p.monto || 0), 0),
      conciliado: conciliados.reduce((acc, p) => acc + Number(p.monto || 0), 0),
      anulado: anulados.reduce((acc, p) => acc + Number(p.monto || 0), 0),
      pendientesCxC: cuentasPendientes.length,
      saldoPendiente: cuentasPendientes.reduce((acc, c) => acc + Number(c.saldo || 0), 0),
    };
  }, [pagos, cuentasPendientes, metodosMap]);

  const abrirDocumentoOrigen = (pago, cuenta) => {
    if(cuenta?.origen_modulo==="ventas" && cuenta?.origen_tabla==="facturas_venta") {
      setVentaAbierta(cuenta.origen_id);return;
    }
    const facturaProveedorId = facturaProveedorIdDe(pago, cuenta);

    if (esSaliente && facturaProveedorId && typeof onOpenInvoice === "function") {
      onOpenInvoice(facturaProveedorId);
      return;
    }

    window.dispatchEvent(new CustomEvent("contabilidad:navigate", {
      detail: {
        modulo: esSaliente ? "cuentas_por_pagar" : "cuentas_por_cobrar",
        id: cuenta?.id || pago?.cuenta_por_cobrar_id,
        action: "ver_cuenta",
        cuenta_por_cobrar_id: cuenta?.id || pago?.cuenta_por_cobrar_id,
      },
    }));
  };

  const anularPago = (pago) => {
    if(anulando||estadoVisiblePago(pago)==='anulado')return;
    setMensaje('');setMotivoAnulacion('');setAnulacion({...pago,empresa_accion:empresaId});
  };
  const confirmarAnulacion=async()=>{
    if(anulando||!anulacion||motivoAnulacion.trim().length<3)return;
    if(anulacion.empresa_accion!==empresaRef.current){setAnulacion(null);return;}
    setAnulando(true);setMensaje('');
    try {
      const resultado=await anularPagoRegistrado(empresaId,anulacion,motivoAnulacion.trim());
      if(empresaRef.current!==empresaId)return;
      setAnulacion(null);await cargar();setMensaje('Pago anulado. El saldo pendiente fue actualizado.'+(resultado?.ajuste_cierre?' El ajuste de caja corresponde al '+fecha(resultado.fecha_efecto)+'.':''));
    } catch(error){if(empresaRef.current===empresaId)setMensaje(error.message||'No se pudo anular el pago.');}
    finally{setAnulando(false);}
  };
  useEffect(()=>{
    if(!pagoSeleccionadoId)return;
    setBusqueda('');setEstadoFiltro('todos');setCuentaFiltro('todas');setClienteFiltro([]);setMetodoFiltro([]);setReferenciaFiltro([]);setMontoFiltro([]);
    setFechaDesdeFiltro('');setFechaHastaFiltro('');setRegistradoDesdeFiltro('');setRegistradoHastaFiltro('');
  },[pagoSeleccionadoId,contextoNavegacion?.ts,pagoLocal?.ts]);

  const filtrosActivosCantidad =
    (estadoFiltro !== "todos" ? 1 : 0) +
    (cuentaFiltro !== "todas" ? 1 : 0) +
    clienteFiltro.length +
    metodoFiltro.length +
    referenciaFiltro.length +
    montoFiltro.length +
    (fechaDesdeFiltro || fechaHastaFiltro ? 1 : 0) +
    (registradoDesdeFiltro || registradoHastaFiltro ? 1 : 0);

  if(ventaAbierta) return <FacturaVentaDetallePage key={ventaAbierta} empresaActiva={empresaActiva} facturaId={ventaAbierta} onOpenPayment={p=>{setPagoLocal({id:p.id,ts:Date.now()});setVentaAbierta(null);cargar();}} onBack={()=>{setVentaAbierta(null);cargar();}}/>;
  return (
    <div className="min-h-[calc(100vh-80px)] bg-slate-100 p-3 text-slate-900">
      {anulacion&&<section role="dialog" aria-modal="true" aria-label="Anular pago" className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4">
        <div className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-5 shadow-xl">
          <h2 className="text-lg font-black">Anular pago</h2>
          {mensaje&&<p role="alert" className="text-sm text-rose-600">{mensaje}</p>}
          <p className="text-sm text-slate-600">Se anularán {money(anulacion.monto)} y se restablecerá el saldo pendiente. También se permite si está conciliado; el estado anterior quedará en el historial.</p>
          <p className="text-xs text-slate-500">Si pertenece a un corte cerrado, se conservará ese cierre y se registrará el ajuste en el siguiente día disponible. Esta acción no ejecuta una devolución bancaria.</p>
          <label className="block text-xs font-bold">Motivo de anulación<textarea autoFocus disabled={anulando} value={motivoAnulacion} onChange={e=>setMotivoAnulacion(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-slate-200 p-2"/></label>
          <div className="flex justify-end gap-2"><button type="button" disabled={anulando} onClick={()=>setAnulacion(null)} className="px-3 py-2 text-sm">Cerrar</button><button type="button" disabled={anulando||motivoAnulacion.trim().length<3} onClick={confirmarAnulacion} className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-40">{anulando?'Anulando…':'Confirmar anulación'}</button></div>
        </div>
      </section>}

      <div className="w-full space-y-3">
        <section className="atc-page-header rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex min-w-0 flex-1 flex-col gap-3 lg:flex-row lg:items-center">
              <h1 className="shrink-0 text-2xl font-black text-slate-950">
                {tituloPagina}
              </h1>

              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                <div className="relative flex h-11 min-w-0 w-full max-w-[680px] items-center border-b-2 border-slate-200 transition-colors focus-within:border-cyan-500 lg:w-[620px]">
                  <div className="flex min-w-0 flex-1 items-center gap-2 px-1 py-1">
                    {filtrosActivosCantidad > 0 && (
                      <button
                        type="button"
                        onClick={() => setDropdownAbierto(true)}
                        title="Ver filtros seleccionados"
                        className="flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-cyan-50 px-2.5 text-[11px] font-black text-cyan-700 ring-1 ring-cyan-100 hover:bg-cyan-100"
                      >
                        <span>{filtrosActivosCantidad}</span>
                        <span className="hidden sm:inline">filtro{filtrosActivosCantidad === 1 ? "" : "s"}</span>
                      </button>
                    )}

                    <input
                      value={busqueda}
                      onChange={(e) => setBusqueda(e.target.value)}
                      onFocus={() => setDropdownAbierto(true)}
                      placeholder={esSaliente ? "Buscar pago, proveedor, factura, referencia o cuenta..." : "Buscar pago, cliente, cuenta, referencia, método..."}
                      className="h-9 min-w-0 flex-1 bg-transparent px-1 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setDropdownAbierto((prev) => !prev)}
                    className="flex h-full items-center px-2 text-slate-400 hover:text-slate-600"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>

                  {dropdownAbierto && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setDropdownAbierto(false)}
                      />
                      <div className="absolute left-0 top-full z-50 mt-2 w-[min(760px,calc(100vw-2rem))] overflow-visible rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="rounded-t-2xl border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-600">
                            Filtros de pagos
                          </p>
                          <p className="mt-0.5 text-xs font-bold text-slate-500">
                            Refiná por cliente, método, referencia y fechas.
                          </p>
                        </div>

                        <div className="grid gap-4 p-4 md:grid-cols-[1fr_1fr]">
                          <div className="space-y-3">
                            <FiltroBotonMenu
                              label="Estado"
                              value={estadoFiltro}
                              valueLabel={
                                estadoFiltro === "aplicados"
                                  ? "Aplicados"
                                  : estadoFiltro === "conciliados"
                                    ? "Conciliados"
                                    : estadoFiltro === "anulados"
                                      ? "Anulados"
                                      : "Todos"
                              }
                              onChange={setEstadoFiltro}
                              options={[
                                { value: "todos", label: "Todos" },
                                { value: "aplicados", label: "Aplicados" },
                                { value: "conciliados", label: "Conciliados" },
                                { value: "anulados", label: "Anulados" },
                              ]}
                            />

                            <FiltroBotonMenu
                              label={esSaliente ? "Proveedor" : "Cliente / paciente"}
                              value={clienteFiltro}
                              valueLabel={clienteFiltro.length ? `${clienteFiltro.length} ${esSaliente ? "proveedor" : "cliente"}${clienteFiltro.length === 1 ? "" : "es"} seleccionado${clienteFiltro.length === 1 ? "" : "s"}` : esSaliente ? "Todos los proveedores" : "Todos los clientes"}
                              onChange={setClienteFiltro}
                              multiple
                              emptyText={busqueda ? `Ningún ${esSaliente ? "proveedor" : "cliente"} coincide con la búsqueda principal.` : esSaliente ? "Sin proveedores disponibles." : "Sin clientes disponibles."}
                              options={[
                                { value: "todos", label: esSaliente ? "Todos los proveedores" : "Todos los clientes" },
                                ...clientesFiltroVisibles.map((cliente) => ({
                                  value: cliente.id,
                                  label: cliente.nombre,
                                })),
                              ]}
                            />

                            {busqueda && (
                              <p className="rounded-xl bg-cyan-50 px-3 py-2 text-[11px] font-bold text-cyan-700">
                                Las opciones de cliente, método, referencia y monto se filtran con la búsqueda principal.
                              </p>
                            )}
                          </div>

                          <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-3">
                              <FiltroBotonMenu
                                label="Método"
                                value={metodoFiltro}
                                valueLabel={metodoFiltro.length ? `${metodoFiltro.length} método${metodoFiltro.length === 1 ? "" : "s"} seleccionado${metodoFiltro.length === 1 ? "" : "s"}` : "Todos los métodos"}
                                onChange={setMetodoFiltro}
                                multiple
                                emptyText={busqueda ? "Ningún método coincide con la búsqueda principal." : "Sin métodos disponibles."}
                                options={[
                                  { value: "todos", label: "Todos los métodos" },
                                  ...metodosFiltroVisibles.map((metodo) => ({
                                    value: metodo.id,
                                    label: metodo.nombre,
                                  })),
                                ]}
                              />

                              <FiltroBotonMenu
                                label="Referencia"
                                value={referenciaFiltro}
                                valueLabel={referenciaFiltro.length ? `${referenciaFiltro.length} referencia${referenciaFiltro.length === 1 ? "" : "s"} seleccionada${referenciaFiltro.length === 1 ? "" : "s"}` : "Todas las referencias"}
                                onChange={setReferenciaFiltro}
                                multiple
                                emptyText={busqueda ? "Ninguna referencia coincide con la búsqueda principal." : "No hay referencias registradas."}
                                options={[
                                  { value: "todas", label: "Todas las referencias" },
                                  ...referenciasFiltroVisibles.map((referencia) => ({
                                    value: referencia.id,
                                    label: referencia.nombre,
                                  })),
                                ]}
                              />
                            </div>

                            <FiltroBotonMenu
                              label="Monto pagado"
                              value={montoFiltro}
                              valueLabel={montoFiltro.length ? `${montoFiltro.length} monto${montoFiltro.length === 1 ? "" : "s"} seleccionado${montoFiltro.length === 1 ? "" : "s"}` : "Todos los montos"}
                              onChange={setMontoFiltro}
                              multiple
                              emptyText={busqueda ? "Ningún monto coincide con la búsqueda principal." : "No hay montos registrados."}
                              options={[
                                { value: "todos", label: "Todos los montos" },
                                ...montosFiltroVisibles.map((monto) => ({
                                  value: monto.id,
                                  label: monto.nombre,
                                })),
                              ]}
                            />

                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                              <p className="mb-2 text-[10px] font-black uppercase tracking-wide text-slate-500">
                                Fecha de pago
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  type="date"
                                  value={fechaDesdeFiltro}
                                  onChange={(e) => setFechaDesdeFiltro(e.target.value)}
                                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 outline-none focus:border-cyan-500"
                                />
                                <input
                                  type="date"
                                  value={fechaHastaFiltro}
                                  onChange={(e) => setFechaHastaFiltro(e.target.value)}
                                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 outline-none focus:border-cyan-500"
                                />
                              </div>
                            </div>

                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                              <p className="mb-2 text-[10px] font-black uppercase tracking-wide text-slate-500">
                                Fecha registrado
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  type="date"
                                  value={registradoDesdeFiltro}
                                  onChange={(e) => setRegistradoDesdeFiltro(e.target.value)}
                                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 outline-none focus:border-cyan-500"
                                />
                                <input
                                  type="date"
                                  value={registradoHastaFiltro}
                                  onChange={(e) => setRegistradoHastaFiltro(e.target.value)}
                                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 outline-none focus:border-cyan-500"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-500">
                  {pagosFiltrados.length} de {pagos.length}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-3 xl:flex-row xl:items-center xl:justify-end">
              <div className="flex flex-wrap items-center justify-start gap-x-5 gap-y-1 text-xs font-bold text-slate-700 xl:justify-end">
                <span>
                  Aplicados: <b className="text-slate-950">{money(resumen.aplicado)}</b>
                </span>
                <span>
                  Conciliados: <b className="text-emerald-700">{money(resumen.conciliado)}</b>
                </span>
                <span>
                  Anulados: <b className="text-orange-600">{money(resumen.anulado)}</b>
                </span>
                <span>
                  {esSaliente ? "CxP pendientes" : "CxC pendientes"}: <b className="text-slate-950">{resumen.pendientesCxC}</b>
                </span>
                <span>
                  Saldo pendiente: <b className="text-rose-600">{money(resumen.saldoPendiente)}</b>
                </span>
              </div>

              <div className="flex shrink-0 flex-wrap gap-2 xl:justify-end">
                <button
                  type="button"
                  onClick={cargar}
                  className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-black text-white hover:bg-slate-800"
                >
                  Recargar
                </button>
              </div>
            </div>
          </div>
        </section>

        {mensaje && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-800">{mensaje}</div>
        )}

        <section className="atc-ledger overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-left">
              <thead className="bg-slate-950 text-white">
                <tr>
                  <th className="px-4 py-3 text-xs font-black uppercase">Fecha</th>
                  <th className="px-4 py-3 text-xs font-black uppercase">{esSaliente ? "Proveedor / factura" : "Cliente / cuenta"}</th>
                  <th className="px-4 py-3 text-xs font-black uppercase">Método</th>
                  <th className="px-4 py-3 text-xs font-black uppercase">Referencia</th>
                  <th className="px-4 py-3 text-right text-xs font-black uppercase">Monto</th>
                  <th className="px-4 py-3 text-xs font-black uppercase">Estado</th>
                  <th className="px-4 py-3 text-xs font-black uppercase">Registrado</th>
                  <th className="px-4 py-3 text-right text-xs font-black uppercase">Acción</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {cargando ? (
                  <tr><td colSpan={8} className="px-4 py-10 text-center text-sm font-black text-slate-400">Cargando pagos...</td></tr>
                ) : pagosFiltrados.length ? (
                  pagosFiltrados.map((pago) => {
                    const cuenta = cuentasMap[pago.cuenta_por_cobrar_id];

                    return (
                      <tr
                        id={`pago-${pago.id}`}
                        key={pago.id}
                        className={`hover:bg-slate-50 ${
                          String(pago.id) === String(pagoSeleccionadoId)
                            ? "bg-cyan-50 ring-2 ring-inset ring-cyan-300"
                            : ""
                        }`}
                      >
                        <td className="px-4 py-3 text-sm font-bold text-slate-600">{fecha(pago.fecha_pago)}</td>

                        <td className="px-4 py-3">
                          <button type="button" onClick={() => abrirDocumentoOrigen(pago, cuenta)} className="block max-w-[380px] truncate text-left text-sm font-black text-slate-950 hover:text-cyan-700 hover:underline">
                            {cuenta?.cliente_nombre || getMeta(pago).cliente_nombre || "Sin cliente"}
                          </button>
                          <p className="max-w-[420px] truncate text-xs font-bold text-slate-500">
                            {cuenta?.concepto || getMeta(pago).cuenta_concepto || "Cuenta por cobrar"}
                          </p>
                          {pago.anulacion?.motivo&&<p className="mt-1 max-w-[420px] text-xs text-rose-700">Anulación: {pago.anulacion.motivo}{pago.anulacion.ajuste_cierre?' · Ajuste de caja: '+fecha(pago.anulacion.fecha_efecto):''}</p>}
                          {cuenta && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-black ${estadoCxcClase(cuenta.estado)}`}>{esSaliente ? "CxP" : "CxC"} {estadoCxcLabel(cuenta.estado)}</span>
                              <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-600">Saldo {money(cuenta.saldo)}</span>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 text-sm font-bold text-slate-600">{pago.metodo_nombre || "Sin método"}</td>
                        <td className="px-4 py-3 text-sm font-bold text-slate-600">{pago.referencia || "-"}</td>
                        <td className="px-4 py-3 text-right text-sm font-black text-slate-950">{money(pago.monto)}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-black ${estadoPagoClase(estadoVisiblePago(pago))}`}>
                            {estadoPagoLabel(estadoVisiblePago(pago))}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs font-bold text-slate-500">{fechaHora(pago.created_at)}</td>
                        <td className="px-4 py-3 text-right">
                          {estadoVisiblePago(pago) !== "anulado" ? (
                            <button
                              type="button"
                              disabled={anulando}
                              onClick={() => anularPago(pago)}
                              className="rounded-xl bg-red-50 px-3 py-2 text-xs font-black text-red-600 hover:bg-red-100"
                            >
                              Anular
                            </button>
                          ) : (
                            <span className="text-xs font-black text-slate-400">Sin acción</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr><td colSpan={8} className="px-4 py-10 text-center text-sm font-black text-slate-400">No hay pagos con estos filtros.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

      </div>
    </div>
  );
}

function ResumenCard({ titulo, valor, subtitulo }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{titulo}</p>
      <p className="mt-1 text-xl font-black text-slate-950">{valor}</p>
      <p className="text-[11px] font-bold text-slate-500">{subtitulo}</p>
    </div>
  );
}
