import { useEffect, useMemo, useRef, useState } from "react";
import { hoyTexto, normalizarPrefijo, obtenerPrefijoEmpresa, limpiarDecimalInput, soloEntero, numero, money, calcularGastosConBalance } from "../utils/cajaChicaUtils";
import { getCajaChicaUser, listCajaChicaCompanies, listCajaChicaLiquidaciones, getUltimaCajaChicaLiquidacion, findCajaChicaCorrelativo, updateCajaChicaLiquidacion, insertCajaChicaLiquidacion, getCajaChicaConfiguracion, saveCajaChicaFondo } from "../services/cajaChicaService";
import { exportarCajaChicaExcel, exportarCajaChicaPDF } from "../utils/cajaChicaExportaciones";

export default function useCajaChica(empresaActiva) {
const empresaGlobal = empresaActiva || JSON.parse(localStorage.getItem("empresa") || "null");

const empresaCajaChicaGuardada = empresaActiva ? null : JSON.parse(localStorage.getItem("caja_chica_empresa") || "null");

const empresaInicial = empresaCajaChicaGuardada || empresaGlobal;

const [empresa, setEmpresa] = useState(empresaInicial);

const [empresasDisponibles, setEmpresasDisponibles] = useState(
    empresaInicial?.id ? [empresaInicial] : []
  );

const [fechaDesde, setFechaDesde] = useState(hoyTexto());

const [fechaHasta, setFechaHasta] = useState(hoyTexto());

const [prefijoEmpresa, setPrefijoEmpresa] = useState("");

const [correlativoNum, setCorrelativoNum] = useState("");

const [correlativo, setCorrelativo] = useState("");

const [saldoInicial, setSaldoInicial] = useState("");

const [fondoCajaChica, setFondoCajaChica] = useState("500");

const [observaciones, setObservaciones] = useState("");

const [elaboradoPor, setElaboradoPor] = useState("");

const [revisadoPor, setRevisadoPor] = useState("");

const [autorizadoPor, setAutorizadoPor] = useState("");

const [billetes, setBilletes] = useState([
    { denom: 100, cantidad: "0" },
    { denom: 50, cantidad: "0" },
    { denom: 20, cantidad: "0" },
    { denom: 10, cantidad: "0" },
    { denom: 5, cantidad: "0" },
    { denom: 1, cantidad: "0" },
  ]);

const [monedas, setMonedas] = useState([
    { denom: 1, cantidad: "0" },
    { denom: 0.25, cantidad: "0" },
    { denom: 0.1, cantidad: "0" },
    { denom: 0.05, cantidad: "0" },
    { denom: 0.01, cantidad: "0" },
  ]);

const [gastos, setGastos] = useState([
    {
      id: crypto.randomUUID(),
      tipoDoc: "",
      fecha: "",
      concepto: "",
      proveedor: "",
      comprobante: "",
      ingreso: "",
      egreso: "",
    },
  ]);

const [historial, setHistorial] = useState([]);

const [cargandoHistorial, setCargandoHistorial] = useState(false);

const [mostrarHistorial, setMostrarHistorial] = useState(false);

const [idActual, setIdActual] = useState(null);

const [autosaveStatus, setAutosaveStatus] = useState("");

const autosaveTimerRef = useRef(null);

const primeraCargaRef = useRef(true);
const documentoIdRef = useRef(null);
const guardandoRef = useRef(false);
const fondoEmpresaRef = useRef("500");
const cargaVersionRef = useRef(0);
const [cargandoModulo,setCargandoModulo]=useState(true);
const [errorInicio,setErrorInicio]=useState("");
const [guardandoFondo,setGuardandoFondo]=useState(false);
const [errorFondo,setErrorFondo]=useState("");
const finalizarCarga=()=>setTimeout(()=>{primeraCargaRef.current=false;},0);
const guardarFondoEmpresa=async(valor)=>{
 const fondo=Number(String(valor).replace(/,/g,""));
 if(!String(valor).trim()||!Number.isFinite(fondo)||fondo<0){setErrorFondo("Ingresá un fondo válido de cero o mayor.");return false;}
 setGuardandoFondo(true);setErrorFondo("");
 try {
  const {error}=await saveCajaChicaFondo(empresa.id,fondo);
  if(error)throw error;
  fondoEmpresaRef.current=String(fondo);setFondoCajaChica(String(fondo));return true;
 } catch(error){setErrorFondo(error.message||"No se pudo guardar el fondo.");return false;}
 finally {setGuardandoFondo(false);}
};

const gastoVacio = () => ({
    id: crypto.randomUUID(),
    tipoDoc: "",
    fecha: hoyTexto(),
    concepto: "",
    proveedor: "",
    comprobante: "",
    ingreso: "",
    egreso: "",
  });

const [modalGasto, setModalGasto] = useState({
    open: false,
    editando: false,
    gastoId: null,
    gasto: gastoVacio(),
  });

const cargarEmpresasDisponibles = async () => {
    try {
      const { data: userData, error: userError } = await getCajaChicaUser();
      if (userError) {
        console.error(userError);
        return;
      }

      const userId = userData?.user?.id;
      if (!userId) return;

      const { data, error } = await listCajaChicaCompanies(userId);

      if (error) {
        console.error(error);
        return;
      }

      const empresas = (data || [])
        .map((item) => item.empresas)
        .filter(Boolean);

      const mapa = new Map();
      empresas.forEach((emp) => mapa.set(emp.id, emp));
      if (empresa?.id) mapa.set(empresa.id, empresa);

      const lista = Array.from(mapa.values());
      setEmpresasDisponibles(lista);

      if (lista.length > 0 && !lista.some((emp) => emp.id === empresa?.id)) {
        setEmpresa(lista[0]);
        localStorage.setItem("caja_chica_empresa", JSON.stringify(lista[0]));
      }
    } catch (error) {
      console.error("Error cargando empresas disponibles:", error);
    }
  };

const cambiarEmpresaActiva = (empresaId) => {
    const seleccionada = empresasDisponibles.find((emp) => String(emp.id) === String(empresaId));
    if (!seleccionada) return;

    setEmpresa(seleccionada);
    localStorage.setItem("caja_chica_empresa", JSON.stringify(seleccionada));
    window.dispatchEvent(new Event("cajaChicaEmpresaActualizada"));
  };

useEffect(() => {
    cargarEmpresasDisponibles();
  }, []);

useEffect(() => {
    if (!empresa?.id) return;
    inicializarModulo();
  }, [empresa?.id]);

useEffect(() => {
    if (!prefijoEmpresa || !fechaHasta || correlativoNum === "") return;

    const yyyymm = fechaHasta.slice(0, 7).replace("-", "");
    const correlativoTexto = `${prefijoEmpresa}-${yyyymm}-${String(
      Number(correlativoNum || 0)
    ).padStart(3, "0")}`;

    setCorrelativo(correlativoTexto);
  }, [prefijoEmpresa, fechaHasta, correlativoNum]);

useEffect(() => {
    programarAutosave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    fechaDesde,
    fechaHasta,
    correlativoNum,
    saldoInicial,
    fondoCajaChica,
    observaciones,
    elaboradoPor,
    revisadoPor,
    autorizadoPor,
    billetes,
    monedas,
    gastos,
  ]);

useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, []);

const inicializarModulo = async () => {
    const version=++cargaVersionRef.current;
    primeraCargaRef.current=true;
    if(autosaveTimerRef.current)clearTimeout(autosaveTimerRef.current);
    setCargandoModulo(true);setErrorInicio("");
    try {
      const [{data,error},{data:config,error:configError}]=await Promise.all([
        getUltimaCajaChicaLiquidacion(empresa.id),getCajaChicaConfiguracion(empresa.id)
      ]);
      if(version!==cargaVersionRef.current)return;
      if(error||configError)throw error||configError;
      const ultima=data?.[0];
      fondoEmpresaRef.current=String(config?.fondo??ultima?.fondo_caja_chica??500);
      if(ultima)cargarLiquidacionEnPantalla(ultima);
      else await prepararNuevaLiquidacion();
      await cargarHistorial();
    } catch(error){setErrorInicio("No se pudo recuperar la caja chica: "+error.message);}
    finally {if(version===cargaVersionRef.current)setCargandoModulo(false);}
  };

const cargarHistorial = async () => {
    setCargandoHistorial(true);

    const { data, error } = await listCajaChicaLiquidaciones(empresa.id);

    setCargandoHistorial(false);

    if (error) {
      console.error(error);
      return;
    }

    setHistorial(data || []);
  };

const abrirHistorial = async () => {
    setMostrarHistorial(true);
    await cargarHistorial();
  };

const cerrarHistorial = () => {
    setMostrarHistorial(false);
    setTimeout(() => {
      primeraCargaRef.current = false;
    }, 0);
  };

const prepararNuevaLiquidacion = async (prefijoManual = null) => {
    primeraCargaRef.current = true;
    const prefijo = prefijoManual || obtenerPrefijoEmpresa(empresa);
    setPrefijoEmpresa(prefijo);

    const { data, error } = await getUltimaCajaChicaLiquidacion(empresa.id);

    if (error) {
      console.error(error);
      alert("Error al consultar correlativo de caja chica");
      return;
    }

    const ultima = data?.[0];

    if (ultima) {
      setCorrelativoNum(String(Number(ultima.correlativo_num || 0) + 1));
      setSaldoInicial(String(Number(ultima.efectivo_contado_cierre || 0)));
      setFechaDesde(ultima.fecha_hasta || ultima.fecha || hoyTexto());
      setFechaHasta(hoyTexto());
      setElaboradoPor(ultima.elaborado_por || "");
      setRevisadoPor(ultima.revisado_por || "");
      setAutorizadoPor(ultima.autorizado_por || "");
    } else {
      setCorrelativoNum("1");
      setSaldoInicial("");
      setFechaDesde(hoyTexto());
      setFechaHasta(hoyTexto());
      setElaboradoPor("");
      setRevisadoPor("");
      setAutorizadoPor("");
    }

    setFondoCajaChica(fondoEmpresaRef.current);
    setObservaciones("");
    documentoIdRef.current=null;
    setIdActual(null);

    setBilletes([
      { denom: 100, cantidad: "0" },
      { denom: 50, cantidad: "0" },
      { denom: 20, cantidad: "0" },
      { denom: 10, cantidad: "0" },
      { denom: 5, cantidad: "0" },
      { denom: 1, cantidad: "0" },
    ]);

    setMonedas([
      { denom: 1, cantidad: "0" },
      { denom: 0.25, cantidad: "0" },
      { denom: 0.1, cantidad: "0" },
      { denom: 0.05, cantidad: "0" },
      { denom: 0.01, cantidad: "0" },
    ]);

    setGastos([gastoVacio()]);

    finalizarCarga();
  };

const cargarLiquidacionEnPantalla = (liq) => {
    primeraCargaRef.current = true;
    if(autosaveTimerRef.current)clearTimeout(autosaveTimerRef.current);
    documentoIdRef.current=liq.id||null;
    setIdActual(liq.id || null);
    setPrefijoEmpresa(liq.prefijo_empresa || obtenerPrefijoEmpresa(empresa));
    setCorrelativoNum(String(liq.correlativo_num || ""));
    setFechaDesde(liq.fecha_desde || "");
    setFechaHasta(liq.fecha_hasta || liq.fecha || "");
    setSaldoInicial(String(liq.saldo_inicial ?? ""));
    setFondoCajaChica(String(liq.fondo_caja_chica ?? "500"));
    setObservaciones(liq.observaciones || "");
    setCorrelativo(liq.correlativo || "");
    setElaboradoPor(liq.elaborado_por || "");
    setRevisadoPor(liq.revisado_por || "");
    setAutorizadoPor(liq.autorizado_por || "");

    const efectivo = liq.efectivo || {};
    const billetesGuardados = efectivo.billetes || [];
    const monedasGuardadas = efectivo.monedas || [];

    setBilletes([
      {
        denom: 100,
        cantidad: String(
          billetesGuardados.find((x) => Number(x.denom) === 100)?.cantidad ?? 0
        ),
      },
      {
        denom: 50,
        cantidad: String(
          billetesGuardados.find((x) => Number(x.denom) === 50)?.cantidad ?? 0
        ),
      },
      {
        denom: 20,
        cantidad: String(
          billetesGuardados.find((x) => Number(x.denom) === 20)?.cantidad ?? 0
        ),
      },
      {
        denom: 10,
        cantidad: String(
          billetesGuardados.find((x) => Number(x.denom) === 10)?.cantidad ?? 0
        ),
      },
      {
        denom: 5,
        cantidad: String(
          billetesGuardados.find((x) => Number(x.denom) === 5)?.cantidad ?? 0
        ),
      },
      {
        denom: 1,
        cantidad: String(
          billetesGuardados.find((x) => Number(x.denom) === 1)?.cantidad ?? 0
        ),
      },
    ]);

    setMonedas([
      {
        denom: 1,
        cantidad: String(
          monedasGuardadas.find((x) => Number(x.denom) === 1)?.cantidad ?? 0
        ),
      },
      {
        denom: 0.25,
        cantidad: String(
          monedasGuardadas.find((x) => Number(x.denom) === 0.25)?.cantidad ?? 0
        ),
      },
      {
        denom: 0.1,
        cantidad: String(
          monedasGuardadas.find((x) => Number(x.denom) === 0.1)?.cantidad ?? 0
        ),
      },
      {
        denom: 0.05,
        cantidad: String(
          monedasGuardadas.find((x) => Number(x.denom) === 0.05)?.cantidad ?? 0
        ),
      },
      {
        denom: 0.01,
        cantidad: String(
          monedasGuardadas.find((x) => Number(x.denom) === 0.01)?.cantidad ?? 0
        ),
      },
    ]);

    const gastosGuardados = Array.isArray(liq.gastos) ? liq.gastos : [];
    if (gastosGuardados.length > 0) {
      setGastos(
        gastosGuardados.map((g) => ({
          id: crypto.randomUUID(),
          tipoDoc: g.tipoDoc || "",
          fecha: g.fecha || "",
          concepto: g.concepto || "",
          proveedor: g.proveedor || "",
          comprobante: g.comprobante || "",
          ingreso:
            g.ingreso === null || g.ingreso === undefined ? "" : String(g.ingreso),
          egreso:
            g.egreso === null || g.egreso === undefined ? "" : String(g.egreso),
        }))
      );
    } else {
      setGastos([gastoVacio()]);
    }

    setMostrarHistorial(false);
    finalizarCarga();
  };

const setCantidadBillete = (index, value) => {
    const limpio = String(value).replace(/\D/g, "");
    const copia = [...billetes];
    copia[index].cantidad = limpio;
    setBilletes(copia);
  };

const setCantidadMoneda = (index, value) => {
    const limpio = String(value).replace(/\D/g, "");
    const copia = [...monedas];
    copia[index].cantidad = limpio;
    setMonedas(copia);
  };

const totalBilletes = useMemo(() => {
    return billetes.reduce(
      (acc, item) => acc + numero(item.denom) * numero(item.cantidad),
      0
    );
  }, [billetes]);

const totalMonedas = useMemo(() => {
    return monedas.reduce(
      (acc, item) => acc + numero(item.denom) * numero(item.cantidad),
      0
    );
  }, [monedas]);

const totalEfectivoDisponible = useMemo(() => {
    return totalBilletes + totalMonedas;
  }, [totalBilletes, totalMonedas]);

const gastosConBalance = useMemo(() => {
    return calcularGastosConBalance(gastos, saldoInicial);
  }, [gastos, saldoInicial]);

const totalIngresos = useMemo(() => {
    return gastos.reduce((acc, g) => acc + numero(g.ingreso), 0);
  }, [gastos]);

const totalEgresos = useMemo(() => {
    return gastos.reduce((acc, g) => acc + numero(g.egreso), 0);
  }, [gastos]);

const montoTotalDisponible = useMemo(() => {
    return numero(saldoInicial) + totalIngresos;
  }, [saldoInicial, totalIngresos]);

const montoDeberiaQuedar = useMemo(() => {
    return montoTotalDisponible - totalEgresos;
  }, [montoTotalDisponible, totalEgresos]);

const efectivoContadoCierre = useMemo(() => {
    return totalEfectivoDisponible;
  }, [totalEfectivoDisponible]);

const diferencia = useMemo(() => {
  const valor = montoDeberiaQuedar - efectivoContadoCierre;

  // Si falta efectivo = negativo
  // Si sobra efectivo = positivo
  return Number(valor.toFixed(2));
}, [montoDeberiaQuedar, efectivoContadoCierre]);

const fechaRegistro = useMemo(() => {
    return fechaHasta || fechaDesde || hoyTexto();
  }, [fechaDesde, fechaHasta]);

const abrirModalGastoNuevo = () => {
    setModalGasto({
      open: true,
      editando: false,
      gastoId: null,
      gasto: gastoVacio(),
    });
  };

const abrirModalGastoEditar = (gasto) => {
    setModalGasto({
      open: true,
      editando: true,
      gastoId: gasto.id,
      gasto: {
        id: gasto.id,
        tipoDoc: gasto.tipoDoc || "",
        fecha: gasto.fecha || hoyTexto(),
        concepto: gasto.concepto || "",
        proveedor: gasto.proveedor || "",
        comprobante: gasto.comprobante || "",
        ingreso: gasto.ingreso || "",
        egreso: gasto.egreso || "",
      },
    });
  };

const cerrarModalGasto = () => {
    setModalGasto({
      open: false,
      editando: false,
      gastoId: null,
      gasto: gastoVacio(),
    });
  };

const actualizarModalGasto = (campo, valor) => {
    setModalGasto((prev) => ({
      ...prev,
      gasto: {
        ...(prev.gasto || {}),
        [campo]:
          campo === "ingreso" || campo === "egreso"
            ? limpiarDecimalInput(valor)
            : valor,
      },
    }));
  };

const guardarGastoModal = async () => {
    const g = modalGasto.gasto || {};

    if (!g.fecha) return alert("Ingresá la fecha del documento.");
    if (!String(g.concepto || "").trim()) return alert("Ingresá el concepto.");
    if (!String(g.proveedor || "").trim()) return alert("Ingresá el proveedor.");
    if (numero(g.ingreso) <= 0 && numero(g.egreso) <= 0) {
      return alert("Ingresá un ingreso o un egreso.");
    }

    const gastoFinal = {
      ...g,
      id: modalGasto.editando ? modalGasto.gastoId : crypto.randomUUID(),
      tipoDoc: String(g.tipoDoc || "").trim(),
      fecha: g.fecha || hoyTexto(),
      concepto: String(g.concepto || "").trim(),
      proveedor: String(g.proveedor || "").trim(),
      comprobante: String(g.comprobante || "").trim(),
      ingreso: g.ingreso || "",
      egreso: g.egreso || "",
    };

    const nuevosGastos = modalGasto.editando
      ? gastos.map((item) => (item.id === modalGasto.gastoId ? gastoFinal : item))
      : [...gastos.filter((item) => tieneContenidoGasto(item)), gastoFinal];

    setGastos(nuevosGastos);
    cerrarModalGasto();

    await guardarLiquidacion({
      silencioso: true,
      gastosOverride: nuevosGastos,
    });

    setAutosaveStatus("Guardado automático");
    setTimeout(() => setAutosaveStatus(""), 2200);
  };

const agregarFila = () => {
    abrirModalGastoNuevo();
  };

const eliminarFila = async (id) => {
    const nuevosGastos = gastos.filter((g) => g.id !== id);

    const listaFinal = nuevosGastos.length > 0 ? nuevosGastos : [gastoVacio()];

    setGastos(listaFinal);

    await guardarLiquidacion({
      silencioso: true,
      gastosOverride: listaFinal,
    });

    setAutosaveStatus("Guardado automático");
    setTimeout(() => setAutosaveStatus(""), 2200);
  };

const actualizarGasto = (id, campo, valor) => {
    setGastos((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              [campo]:
                campo === "ingreso" || campo === "egreso"
                  ? limpiarDecimalInput(valor)
                  : valor,
            }
          : g
      )
    );
  };

const tieneContenidoGasto = (g) => {
    return Boolean(
      String(g?.tipoDoc || "").trim() ||
      String(g?.fecha || "").trim() ||
      String(g?.concepto || "").trim() ||
      String(g?.proveedor || "").trim() ||
      String(g?.comprobante || "").trim() ||
      numero(g?.ingreso) > 0 ||
      numero(g?.egreso) > 0
    );
  };

const programarAutosave = () => {
    if (!empresa?.id || primeraCargaRef.current || cargandoModulo || errorInicio || modalGasto.open) return;

    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }

    setAutosaveStatus("Guardando cambios...");

    autosaveTimerRef.current = setTimeout(async () => {
      const ok = await guardarLiquidacion({ silencioso: true });
      if (ok !== false) {
        setAutosaveStatus("Guardado automático");
        setTimeout(() => setAutosaveStatus(""), 2200);
      } else {
        setAutosaveStatus("Cambios pendientes");
      }
    }, 1000);
  };

const validar = (silencioso = false) => {
    if (!empresa?.id) {
      if (!silencioso) alert("No hay empresa seleccionada");
      return false;
    }
    if (!fechaDesde || !fechaHasta) {
      if (!silencioso) alert("Debes ingresar el rango del período");
      return false;
    }
    if (correlativoNum === "" || Number(correlativoNum) <= 0) {
      if (!silencioso) alert("Debes ingresar un correlativo válido");
      return false;
    }
    return true;
  };

const guardarLiquidacion = async (opciones = {}) => {
    const silencioso = Boolean(opciones?.silencioso);
    if(primeraCargaRef.current||cargandoModulo||errorInicio)return false;
    if(guardandoRef.current)return false;
    if(autosaveTimerRef.current)clearTimeout(autosaveTimerRef.current);
    guardandoRef.current=true;
    try {
    const gastosTrabajo = Array.isArray(opciones?.gastosOverride) ? opciones.gastosOverride : gastos;

    if (!validar(silencioso)) return false;

    const correlativoNumeroFinal = Number(correlativoNum);

    const gastosBalanceTrabajo = calcularGastosConBalance(gastosTrabajo, saldoInicial);
    const totalIngresosTrabajo = gastosTrabajo.reduce((acc, g) => acc + numero(g.ingreso), 0);
    const totalEgresosTrabajo = gastosTrabajo.reduce((acc, g) => acc + numero(g.egreso), 0);
    const montoTotalDisponibleTrabajo = numero(saldoInicial) + totalIngresosTrabajo;
    const montoDeberiaQuedarTrabajo = montoTotalDisponibleTrabajo - totalEgresosTrabajo;
    const diferenciaTrabajo = montoDeberiaQuedarTrabajo - efectivoContadoCierre;

    if (!documentoIdRef.current) {
      const { data: repetidos, error: errorRepetidos } = await findCajaChicaCorrelativo(empresa.id, correlativoNumeroFinal);

      if (errorRepetidos) {
        console.error(errorRepetidos);
        return silencioso ? false : alert("Error al validar correlativo");
      }

      if (repetidos && repetidos.length > 0) {
        return silencioso ? false : alert("Ese correlativo ya existe para esta empresa");
      }
    }

    const payload = {
      empresa_id: empresa.id,
      prefijo_empresa: prefijoEmpresa,
      correlativo_num: correlativoNumeroFinal,
      correlativo,
      fecha: fechaRegistro,
      fecha_desde: fechaDesde || null,
      fecha_hasta: fechaHasta || null,
      saldo_inicial: numero(saldoInicial),
      fondo_caja_chica: numero(fondoCajaChica),
      efectivo: {
        billetes: billetes.map((b) => ({
          denom: numero(b.denom),
          cantidad: numero(b.cantidad),
          total: numero(b.denom) * numero(b.cantidad),
        })),
        monedas: monedas.map((m) => ({
          denom: numero(m.denom),
          cantidad: numero(m.cantidad),
          total: numero(m.denom) * numero(m.cantidad),
        })),
      },
      gastos: gastosBalanceTrabajo.map((g) => ({
        tipoDoc: g.tipoDoc || "",
        fecha: g.fecha || null,
        concepto: g.concepto || "",
        proveedor: g.proveedor || "",
        comprobante: g.comprobante || "",
        ingreso: g.ingresoNum || 0,
        egreso: g.egresoNum || 0,
        balance: g.balance || 0,
      })),
      total_billetes: totalBilletes,
      total_monedas: totalMonedas,
      total_efectivo_disponible: totalEfectivoDisponible,
      total_ingresos: totalIngresosTrabajo,
      total_egresos: totalEgresosTrabajo,
      monto_total_disponible: montoTotalDisponibleTrabajo,
      monto_deberia_quedar: montoDeberiaQuedarTrabajo,
      efectivo_contado_cierre: efectivoContadoCierre,
      diferencia: diferenciaTrabajo,
      observaciones,
      elaborado_por: elaboradoPor,
      revisado_por: revisadoPor,
      autorizado_por: autorizadoPor,
    };

    let error = null;

    if (documentoIdRef.current) {
      const res = await updateCajaChicaLiquidacion(empresa.id, documentoIdRef.current, payload);
      error = res.error;
    } else {
      const res = await insertCajaChicaLiquidacion(payload);

      error = res.error;

      if (!error && res.data?.id) {
        documentoIdRef.current=res.data.id;
        setIdActual(res.data.id);
      }
    }

    if (error) {
      console.error(error);
      if (error.code === "23505") {
        return silencioso ? false : alert("Ya existe ese correlativo para esta empresa");
      }
      return silencioso ? false : alert("Error al guardar la liquidación");
    }

    if (!silencioso) {
      alert(
        idActual
          ? "Liquidación actualizada correctamente"
          : "Liquidación guardada correctamente"
      );
    }

    await cargarHistorial();
    return true;
    } finally {guardandoRef.current=false;}
  };

const colorDiferencia =
  Math.abs(diferencia) < 0.009
    ? "#ecfdf5"
    : diferencia < 0
    ? "#fef2f2"
    : "#fcf7dc";

const borderDiferencia =
  Math.abs(diferencia) < 0.009
    ? "#bbf7d0"
    : diferencia < 0
    ? "#fecaca"
    : "#e4ef86";
  const exportarExcel=()=>exportarCajaChicaExcel({empresa, fechaDesde, fechaHasta, correlativo, saldoInicial, fondoCajaChica, observaciones, elaboradoPor, revisadoPor, autorizadoPor, billetes, monedas, totalBilletes, totalMonedas, totalEfectivoDisponible, gastosConBalance, totalIngresos, totalEgresos, montoTotalDisponible, montoDeberiaQuedar, efectivoContadoCierre, diferencia});
  const exportarPDF=()=>exportarCajaChicaPDF({empresa, fechaDesde, fechaHasta, correlativo, saldoInicial, fondoCajaChica, observaciones, elaboradoPor, revisadoPor, autorizadoPor, billetes, monedas, totalBilletes, totalMonedas, totalEfectivoDisponible, gastosConBalance, totalIngresos, totalEgresos, montoTotalDisponible, montoDeberiaQuedar, efectivoContadoCierre, diferencia});
return { cargandoModulo,errorInicio,guardarFondoEmpresa,guardandoFondo,errorFondo, empresaGlobal, empresaCajaChicaGuardada, empresaInicial, empresa, setEmpresa, empresasDisponibles, setEmpresasDisponibles, fechaDesde, setFechaDesde, fechaHasta, setFechaHasta, prefijoEmpresa, setPrefijoEmpresa, correlativoNum, setCorrelativoNum, correlativo, setCorrelativo, saldoInicial, setSaldoInicial, fondoCajaChica, setFondoCajaChica, observaciones, setObservaciones, elaboradoPor, setElaboradoPor, revisadoPor, setRevisadoPor, autorizadoPor, setAutorizadoPor, billetes, setBilletes, monedas, setMonedas, gastos, setGastos, historial, setHistorial, cargandoHistorial, setCargandoHistorial, mostrarHistorial, setMostrarHistorial, idActual, setIdActual, autosaveStatus, setAutosaveStatus, autosaveTimerRef, primeraCargaRef, gastoVacio, modalGasto, setModalGasto, cargarEmpresasDisponibles, cambiarEmpresaActiva, inicializarModulo, cargarHistorial, abrirHistorial, cerrarHistorial, prepararNuevaLiquidacion, cargarLiquidacionEnPantalla, setCantidadBillete, setCantidadMoneda, totalBilletes, totalMonedas, totalEfectivoDisponible, gastosConBalance, totalIngresos, totalEgresos, montoTotalDisponible, montoDeberiaQuedar, efectivoContadoCierre, diferencia, fechaRegistro, abrirModalGastoNuevo, abrirModalGastoEditar, cerrarModalGasto, actualizarModalGasto, guardarGastoModal, agregarFila, eliminarFila, actualizarGasto, tieneContenidoGasto, programarAutosave, validar, guardarLiquidacion, exportarExcel, exportarPDF, colorDiferencia, borderDiferencia };
}
