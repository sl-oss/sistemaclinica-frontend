import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../../supabaseClient";

const SECCIONES_BASE = [
  {
    id: "sexo",
    label: "Sexo",
    singular: "sexo",
    description: "Opciones disponibles para pacientes.",
  },
  {
    id: "clasificacion_paciente",
    label: "Clasificación",
    singular: "clasificación",
    description: "Clasificaciones disponibles para identificar a los pacientes.",
  },
  {
    id: "tipo_sangre",
    label: "Tipo de sangre",
    singular: "tipo de sangre",
    description: "Tipos de sangre disponibles para el expediente clínico.",
  },
  {
    id: "perfil_paciente",
    label: "Perfil",
    singular: "perfil",
    description: "Perfiles etarios utilizados en el expediente del paciente.",
  },
  {
    id: "estado_civil",
    label: "Estado civil",
    singular: "estado civil",
    description: "Estados civiles disponibles.",
  },
  {
    id: "idioma",
    label: "Idiomas",
    singular: "idioma",
    description: "Idiomas principales de atención.",
  },
  {
    id: "tipo_relacion",
    label: "Tipos de relación",
    singular: "tipo de relación",
    description: "Relaciones entre pacientes y contactos.",
  },
  {
    id: "tipo_documento",
    label: "Tipos de documento",
    singular: "tipo de documento",
    description: "Documentos de identificación.",
  },
  {
    id: "actividad_economica",
    label: "Actividades económicas",
    singular: "actividad económica",
    description:
      "Código de actividad del Ministerio de Hacienda y descripción del giro económico.",
    usaCodigoMh: true,
  },
];

const UBICACIONES = [
  {
    id: "pais",
    label: "Países",
    singular: "país",
    parentType: null,
  },
  {
    id: "departamento",
    label: "Departamentos",
    singular: "departamento",
    parentType: "pais",
  },
  {
    id: "municipio",
    label: "Municipios",
    singular: "municipio",
    parentType: "departamento",
  },
  {
    id: "distrito",
    label: "Distritos",
    singular: "distrito",
    parentType: "municipio",
  },
];

const VALORES_INICIALES = {
  sexo: [
    { nombre: "Masculino", codigo: "masculino", orden: 10 },
    { nombre: "Femenino", codigo: "femenino", orden: 20 },
    { nombre: "Otro", codigo: "otro", orden: 30 },
    {
      nombre: "Prefiere no indicar",
      codigo: "prefiere_no_indicar",
      orden: 40,
    },
  ],
  clasificacion_paciente: [
    { nombre: "Primera vez", codigo: "primera_vez", orden: 10 },
    { nombre: "Recurrente", codigo: "recurrente", orden: 20 },
    { nombre: "Seguimiento", codigo: "seguimiento", orden: 30 },
    { nombre: "Emergencia", codigo: "emergencia", orden: 40 },
    { nombre: "Referido", codigo: "referido", orden: 50 },
  ],
  tipo_sangre: [
    { nombre: "A+", codigo: "a_positivo", orden: 10 },
    { nombre: "A-", codigo: "a_negativo", orden: 20 },
    { nombre: "B+", codigo: "b_positivo", orden: 30 },
    { nombre: "B-", codigo: "b_negativo", orden: 40 },
    { nombre: "AB+", codigo: "ab_positivo", orden: 50 },
    { nombre: "AB-", codigo: "ab_negativo", orden: 60 },
    { nombre: "O+", codigo: "o_positivo", orden: 70 },
    { nombre: "O-", codigo: "o_negativo", orden: 80 },
    { nombre: "Desconocido", codigo: "desconocido", orden: 90 },
  ],
  perfil_paciente: [
    { nombre: "Infantil", codigo: "infantil", orden: 10 },
    { nombre: "Adolescente", codigo: "adolescente", orden: 20 },
    { nombre: "Adulto", codigo: "adulto", orden: 30 },
  ],
  estado_civil: [
    { nombre: "Soltero/a", codigo: "soltero", orden: 10 },
    { nombre: "Casado/a", codigo: "casado", orden: 20 },
    { nombre: "Divorciado/a", codigo: "divorciado", orden: 30 },
    { nombre: "Viudo/a", codigo: "viudo", orden: 40 },
    { nombre: "Unión libre", codigo: "union_libre", orden: 50 },
  ],
  idioma: [
    { nombre: "Español", codigo: "es", orden: 10 },
    { nombre: "Inglés", codigo: "en", orden: 20 },
    { nombre: "Francés", codigo: "fr", orden: 30 },
    { nombre: "Portugués", codigo: "pt", orden: 40 },
  ],
  tipo_relacion: [
    { nombre: "Madre", codigo: "madre", orden: 10 },
    { nombre: "Padre", codigo: "padre", orden: 20 },
    { nombre: "Hermano/a", codigo: "hermano", orden: 30 },
    { nombre: "Cónyuge", codigo: "conyuge", orden: 40 },
    { nombre: "Encargado/a", codigo: "encargado", orden: 50 },
  ],
  tipo_documento: [
    { nombre: "DUI", codigo: "dui", orden: 10 },
    { nombre: "NIT", codigo: "nit", orden: 20 },
    { nombre: "Pasaporte", codigo: "pasaporte", orden: 30 },
    { nombre: "NIF", codigo: "nif", orden: 40 },
    { nombre: "NRC", codigo: "nrc", orden: 50 },
  ],
  pais: [
    { nombre: "El Salvador", codigo: "SV", orden: 10 },
    { nombre: "Guatemala", codigo: "GT", orden: 20 },
    { nombre: "Honduras", codigo: "HN", orden: 30 },
  ],
};

const EMPTY_FORM = {
  nombre: "",
  codigo: "",
  descripcion: "",
  parent_id: "",
  orden: 0,
};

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

function leerEmpresaLocalStorage() {
  if (typeof window === "undefined") return null;

  const claves = [
    "empresaActiva",
    "empresa_activa",
    "empresaId",
    "empresa_id",
    "selectedCompany",
    "selectedEmpresa",
  ];

  for (const clave of claves) {
    const valor = window.localStorage.getItem(clave);
    if (!valor) continue;

    try {
      const parseado = JSON.parse(valor);
      const id = extraerEmpresaId(parseado);
      if (id) return String(id);
    } catch {
      if (valor && valor !== "null" && valor !== "undefined") {
        return String(valor).replace(/^"|"$/g, "");
      }
    }
  }

  return null;
}

function normalizeIds(
  empresasSeleccionadas,
  empresaActiva,
  empresasDisponibles = []
) {
  const seleccionadas = Array.isArray(empresasSeleccionadas)
    ? empresasSeleccionadas
    : empresasSeleccionadas
      ? [empresasSeleccionadas]
      : [];

  const idsSeleccionados = seleccionadas
    .map(extraerEmpresaId)
    .filter(Boolean)
    .map(String);

  if (idsSeleccionados.length > 0) {
    return [...new Set(idsSeleccionados)];
  }

  const activaId = extraerEmpresaId(empresaActiva);
  if (activaId) return [String(activaId)];

  const localId = leerEmpresaLocalStorage();
  if (localId) return [String(localId)];

  const empresasValidas = (Array.isArray(empresasDisponibles)
    ? empresasDisponibles
    : []
  )
    .map(extraerEmpresaId)
    .filter(Boolean)
    .map(String);

  if (empresasValidas.length === 1) {
    return [empresasValidas[0]];
  }

  return [];
}

function etiquetaTipoUbicacion(tipo) {
  const etiquetas = {
    pais: "País",
    departamento: "Departamento",
    municipio: "Municipio",
    distrito: "Distrito",
  };

  return etiquetas[tipo] || tipo;
}

function getErrorMessage(error, fallback) {
  if (!error) return fallback;

  if (
    error.code === "42501" ||
    String(error.message || "").toLowerCase().includes("row-level security")
  ) {
    return "Supabase bloqueó la operación por RLS. Verificá que el usuario autenticado pertenezca a la empresa activa en public.empresa_usuarios.";
  }

  if (error.code === "23505") {
    return "Ya existe un valor con ese nombre o código para esta empresa.";
  }

  return error.message || fallback;
}

function CatalogBadge({ children, tone = "slate" }) {
  const tones = {
    slate: "border-slate-200 bg-slate-50 text-slate-600",
    cyan: "border-cyan-200 bg-cyan-50 text-cyan-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
    rose: "border-rose-200 bg-rose-50 text-rose-700",
    violet: "border-violet-200 bg-violet-50 text-violet-700",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-black ${
        tones[tone] || tones.slate
      }`}
    >
      {children}
    </span>
  );
}

export default function CatalogosPage({
  modulo = "clinica",
  tipos = [],
  empresaActiva = null,
  empresas = [],
  empresasSeleccionadas = [],
}) {
  const secciones = useMemo(() => {
    /*
     * Cuando CatalogosPage se abre desde Clínica, estas secciones deben
     * mostrarse siempre. Antes podían quedar ocultas si el componente padre
     * enviaba un arreglo `tipos` antiguo que todavía no incluía los nuevos IDs.
     */
    const tiposClinicaObligatorios = [
      "sexo",
      "clasificacion_paciente",
      "tipo_sangre",
      "perfil_paciente",
    ];

    if (!Array.isArray(tipos) || tipos.length === 0) {
      return SECCIONES_BASE;
    }

    const tiposVisibles =
      modulo === "clinica"
        ? [...new Set([...tipos, ...tiposClinicaObligatorios])]
        : tipos;

    return SECCIONES_BASE.filter((section) =>
      tiposVisibles.includes(section.id)
    );
  }, [tipos, modulo]);

  const [seccionActiva, setSeccionActiva] = useState(
    secciones[0]?.id || "sexo"
  );
  const [tabUbicacion, setTabUbicacion] = useState("pais");

  const [usuario, setUsuario] = useState(null);
  const [items, setItems] = useState([]);
  const [todosUbicaciones, setTodosUbicaciones] = useState([]);

  const [form, setForm] = useState(EMPTY_FORM);
  const [editandoId, setEditandoId] = useState(null);
  const [modalAbierto, setModalAbierto] = useState(false);

  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [menuFiltroAbierto, setMenuFiltroAbierto] = useState(false);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [accionandoId, setAccionandoId] = useState(null);
  const [menuAccionesId, setMenuAccionesId] = useState(null);
  const [menuAccionesPosicion, setMenuAccionesPosicion] = useState(null);
  const botonesAccionesRef = useRef(new Map());
  const [creandoIniciales, setCreandoIniciales] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("error");

  const empresasVistaIds = useMemo(
    () =>
      normalizeIds(
        empresasSeleccionadas,
        empresaActiva,
        empresas
      ),
    [empresasSeleccionadas, empresaActiva, empresas]
  );

  const modoMultiempresa = empresasVistaIds.length > 1;
  const puedeEditar = empresasVistaIds.length === 1;
  const empresaGuardarId = puedeEditar ? empresasVistaIds[0] : null;

  const esUbicaciones = seccionActiva === "ubicaciones";
  const tipoActivo = esUbicaciones ? tabUbicacion : seccionActiva;

  const seccion = useMemo(() => {
    if (esUbicaciones) {
      return UBICACIONES.find((item) => item.id === tabUbicacion);
    }

    return secciones.find((item) => item.id === seccionActiva);
  }, [esUbicaciones, seccionActiva, tabUbicacion, secciones]);

  useEffect(() => {
    if (
      seccionActiva !== "ubicaciones" &&
      !secciones.some((section) => section.id === seccionActiva)
    ) {
      setSeccionActiva(secciones[0]?.id || "sexo");
    }
  }, [secciones, seccionActiva]);

  useEffect(() => {
    cargarUsuario();
  }, []);

  useEffect(() => {
    limpiarFormulario();
    cargarCatalogos();
  }, [modulo, tipoActivo, empresasVistaIds.join("|")]);

  useEffect(() => {
    if (esUbicaciones) {
      cargarUbicacionesRelacionadas();
    }
  }, [esUbicaciones, empresasVistaIds.join("|")]);

  useEffect(() => {
    if (!menuAccionesId) {
      setMenuAccionesPosicion(null);
      return;
    }

    const actualizarPosicionMenu = () => {
      const boton = botonesAccionesRef.current.get(menuAccionesId);

      if (!boton) {
        setMenuAccionesId(null);
        setMenuAccionesPosicion(null);
        return;
      }

      const rect = boton.getBoundingClientRect();
      const anchoMenu = 208;
      const altoMenuEstimado = 210;
      const margen = 12;
      const espacioAbajo = window.innerHeight - rect.bottom;
      const abrirArriba =
        espacioAbajo < altoMenuEstimado + margen &&
        rect.top > altoMenuEstimado + margen;

      const left = Math.min(
        Math.max(margen, rect.right - anchoMenu),
        window.innerWidth - anchoMenu - margen
      );

      const top = abrirArriba
        ? Math.max(margen, rect.top - altoMenuEstimado - 8)
        : Math.min(
            rect.bottom + 8,
            window.innerHeight - altoMenuEstimado - margen
          );

      setMenuAccionesPosicion({
        top,
        left,
        width: anchoMenu,
        abrirArriba,
      });
    };

    actualizarPosicionMenu();

    window.addEventListener("resize", actualizarPosicionMenu);
    window.addEventListener("scroll", actualizarPosicionMenu, true);

    return () => {
      window.removeEventListener("resize", actualizarPosicionMenu);
      window.removeEventListener("scroll", actualizarPosicionMenu, true);
    };
  }, [menuAccionesId]);


  const cargarUsuario = async () => {
    const { data, error } = await supabase.auth.getUser();

    if (error) {
      console.error("Error obteniendo usuario:", error);
      mostrarMensaje("No se pudo identificar al usuario autenticado.");
      return;
    }

    setUsuario(data?.user || null);
  };

  const mostrarMensaje = (texto, tipo = "error") => {
    setMensaje(texto);
    setTipoMensaje(tipo);
  };

  const limpiarMensaje = () => {
    setMensaje("");
    setTipoMensaje("error");
  };

  const queryEmpresas = (query) => {
    if (empresasVistaIds.length === 0) {
      return query.eq("empresa_id", "00000000-0000-0000-0000-000000000000");
    }

    if (empresasVistaIds.length === 1) {
      return query.eq("empresa_id", empresasVistaIds[0]);
    }

    return query.in("empresa_id", empresasVistaIds);
  };

  const cargarCatalogos = async () => {
    if (!tipoActivo) return;

    setCargando(true);
    limpiarMensaje();

    let query = supabase
      .schema("erp_core")
      .from("catalogos")
      .select(
        `
          id,
          empresa_id,
          modulo,
          tipo,
          codigo,
          nombre,
          descripcion,
          parent_id,
          orden,
          activo,
          es_principal,
          metadata,
          created_at,
          updated_at,
          creado_por,
          actualizado_por
        `
      )
      .eq("modulo", modulo)
      .eq("tipo", tipoActivo)
      .order("es_principal", { ascending: false })
      .order("orden", { ascending: true })
      .order("nombre", { ascending: true });

    query = queryEmpresas(query);

    const { data, error } = await query;

    setCargando(false);

    if (error) {
      console.error("Error cargando catálogos:", error);
      setItems([]);
      mostrarMensaje(
        getErrorMessage(error, "No se pudieron cargar los catálogos.")
      );
      return;
    }

    setItems(data || []);
  };

  const cargarUbicacionesRelacionadas = async () => {
    let query = supabase
      .schema("erp_core")
      .from("catalogos")
      .select("id, empresa_id, tipo, nombre, parent_id, activo")
      .eq("modulo", modulo)
      .in("tipo", ["pais", "departamento", "municipio", "distrito"])
      .eq("activo", true)
      .order("nombre", { ascending: true });

    query = queryEmpresas(query);

    const { data, error } = await query;

    if (error) {
      console.error("Error cargando ubicaciones:", error);
      return;
    }

    setTodosUbicaciones(data || []);
  };

  const crearValoresIniciales = async () => {
    limpiarMensaje();

    if (!usuario?.id) {
      mostrarMensaje("No hay un usuario autenticado.");
      return;
    }

    if (!puedeEditar || !empresaGuardarId) {
      mostrarMensaje(
        "Seleccioná una sola empresa para crear los valores iniciales."
      );
      return;
    }

    setCreandoIniciales(true);

    try {
      const propuestas = (VALORES_INICIALES[tipoActivo] || []).map((item) => ({
        ...item,
        descripcion: item.descripcion || null,
        parent_id: null,
        activo: true,
        metadata: {},
      }));

      if (propuestas.length === 0) {
        mostrarMensaje(
          "El sistema todavía no tiene valores iniciales propuestos para este catálogo."
        );
        return;
      }

      const { data: existentes, error: existentesError } = await supabase
        .schema("erp_core")
        .from("catalogos")
        .select("id, codigo, nombre, parent_id")
        .eq("empresa_id", empresaGuardarId)
        .eq("modulo", modulo)
        .eq("tipo", tipoActivo);

      if (existentesError) throw existentesError;

      const normalizarTexto = (valor) =>
        String(valor || "")
          .trim()
          .toLocaleLowerCase("es");

      const crearClaveCodigo = (codigo) => {
        const valor = normalizarTexto(codigo);
        return valor ? `codigo:${valor}` : null;
      };

      const crearClaveNombre = (nombre, parentId) => {
        const valor = normalizarTexto(nombre);
        if (!valor) return null;

        return `nombre:${valor}|parent:${parentId || "raiz"}`;
      };

      /*
       * El código identifica de forma única los catálogos que lo poseen.
       * Para valores sin código, el nombre se compara dentro de su padre.
       *
       * Ejemplo permitido:
       * - San Lorenzo / Ahuachapán
       * - San Lorenzo / San Vicente
       */
      const clavesExistentes = new Set();

      for (const item of existentes || []) {
        const codigoKey = crearClaveCodigo(item.codigo);
        const nombreKey = crearClaveNombre(item.nombre, item.parent_id);

        if (codigoKey) clavesExistentes.add(codigoKey);
        if (nombreKey) clavesExistentes.add(nombreKey);
      }

      const registros = [];

      for (const propuesta of propuestas) {
        let parentIdEmpresa = null;

        if (propuesta.parent_id) {
          const { data: parentGlobal, error: parentGlobalError } =
            await supabase
              .schema("erp_core")
              .from("catalogos")
              .select("tipo, codigo, nombre")
              .eq("id", propuesta.parent_id)
              .maybeSingle();

          if (parentGlobalError) throw parentGlobalError;

          if (!parentGlobal) {
            console.warn(
              "No se encontró el padre global de la plantilla:",
              propuesta
            );
            continue;
          }

          let parentQuery = supabase
            .schema("erp_core")
            .from("catalogos")
            .select("id")
            .eq("empresa_id", empresaGuardarId)
            .eq("modulo", modulo)
            .eq("tipo", parentGlobal.tipo);

          if (parentGlobal.codigo) {
            parentQuery = parentQuery.eq("codigo", parentGlobal.codigo);
          } else {
            parentQuery = parentQuery.eq("nombre", parentGlobal.nombre);
          }

          const {
            data: parentEmpresa,
            error: parentEmpresaError,
          } = await parentQuery.maybeSingle();

          if (parentEmpresaError) throw parentEmpresaError;

          if (!parentEmpresa?.id) {
            mostrarMensaje(
              `Primero creá los valores iniciales de ${
                parentGlobal.tipo === "pais"
                  ? "Países"
                  : parentGlobal.tipo === "departamento"
                    ? "Departamentos"
                    : parentGlobal.tipo === "municipio"
                      ? "Municipios"
                      : parentGlobal.tipo
              }.`
            );
            return;
          }

          parentIdEmpresa = parentEmpresa.id;
        }

        const codigoKey = crearClaveCodigo(propuesta.codigo);
        const nombreKey = crearClaveNombre(
          propuesta.nombre,
          parentIdEmpresa
        );

        /*
         * Si existe código, se usa como identificador principal.
         * Si no existe código, se valida nombre + parent_id.
         */
        const yaExiste = codigoKey
          ? clavesExistentes.has(codigoKey)
          : nombreKey && clavesExistentes.has(nombreKey);

        if (yaExiste) continue;

        registros.push({
          empresa_id: empresaGuardarId,
          modulo,
          tipo: tipoActivo,
          codigo: propuesta.codigo || null,
          nombre: propuesta.nombre,
          descripcion: propuesta.descripcion || null,
          parent_id: parentIdEmpresa,
          orden: Number(propuesta.orden || 0),
          activo: propuesta.activo !== false,
          es_principal: false,
          metadata: {
            ...(propuesta.metadata || {}),
            origen: "valores_iniciales_sistema",
          },
          creado_por: usuario.id,
          actualizado_por: usuario.id,
        });

        /*
         * También se registran las claves del lote actual para impedir
         * duplicados dentro del mismo INSERT.
         */
        if (codigoKey) clavesExistentes.add(codigoKey);
        if (nombreKey) clavesExistentes.add(nombreKey);
      }

      if (registros.length === 0) {
        mostrarMensaje(
          "La empresa ya tiene todos los valores iniciales de este catálogo.",
          "success"
        );
        return;
      }

      const { error: insertarError } = await supabase
        .schema("erp_core")
        .from("catalogos")
        .insert(registros);

      if (insertarError) throw insertarError;

      mostrarMensaje(
        `Se crearon ${registros.length} valores iniciales para ${seccion?.label || "el catálogo"}.`,
        "success"
      );

      await Promise.all([cargarCatalogos(), cargarUbicacionesRelacionadas()]);
    } catch (error) {
      console.error("Error creando valores iniciales:", error);
      mostrarMensaje(
        getErrorMessage(
          error,
          "No se pudieron crear los valores iniciales."
        )
      );
    } finally {
      setCreandoIniciales(false);
    }
  };

  const obtenerNombreEmpresa = (empresaId) => {
    if (!empresaId) return "Sin empresa";

    return (
      empresas.find(
        (empresa) => String(empresa.id) === String(empresaId)
      )?.nombre ||
      empresasSeleccionadas.find(
        (empresa) => String(empresa.id) === String(empresaId)
      )?.nombre ||
      (empresas.length === 1 ? empresas[0]?.nombre : null) ||
      (typeof empresaActiva === "object" ? empresaActiva?.nombre : null) ||
      "Empresa"
    );
  };

  const limpiarFormulario = () => {
    setForm(EMPTY_FORM);
    setEditandoId(null);
    setModalAbierto(false);
    limpiarMensaje();
  };

  const abrirNuevo = () => {
    limpiarMensaje();

    if (!puedeEditar || !empresaGuardarId) {
      mostrarMensaje(
        "No se detectó una empresa activa. Seleccioná una empresa e intentá nuevamente."
      );
      return;
    }

    setForm(EMPTY_FORM);
    setEditandoId(null);
    setModalAbierto(true);
  };

  const actualizarForm = (campo, valor) => {
    setForm((current) => ({
      ...current,
      [campo]: valor,
    }));
  };

  const guardar = async () => {
    limpiarMensaje();

    if (!usuario?.id) {
      mostrarMensaje("No hay un usuario autenticado.");
      return;
    }

    if (!puedeEditar || !empresaGuardarId) {
      mostrarMensaje(
        "Seleccioná una sola empresa para crear o editar valores."
      );
      return;
    }

    if (!form.nombre.trim()) {
      mostrarMensaje(`Escribí el nombre del ${seccion?.singular || "valor"}.`);
      return;
    }

    if (seccion?.usaCodigoMh && !form.codigo.trim()) {
      mostrarMensaje(
        "Escribí el código de actividad económica asignado por el Ministerio de Hacienda."
      );
      return;
    }

    if (seccion?.parentType && !form.parent_id) {
      mostrarMensaje(
        `Seleccioná el ${seccion.parentType} relacionado antes de guardar.`
      );
      return;
    }

    setGuardando(true);

    const payload = {
      empresa_id: empresaGuardarId,
      modulo,
      tipo: tipoActivo,
      codigo: form.codigo.trim() || null,
      nombre: form.nombre.trim(),
      descripcion: form.descripcion.trim() || null,
      parent_id: form.parent_id || null,
      orden: Number(form.orden || 0),
      metadata: seccion?.usaCodigoMh
        ? {
            origen_codigo: "Ministerio de Hacienda",
            giro_economico: form.nombre.trim(),
          }
        : {},
      actualizado_por: usuario.id,
    };

    let error;

    if (editandoId) {
      const itemActual = items.find((item) => item.id === editandoId);

      if (!itemActual) {
        setGuardando(false);
        mostrarMensaje("No se encontró el valor que intentás editar.");
        return;
      }

      if (!itemActual.empresa_id) {
        setGuardando(false);
        mostrarMensaje(
          "Este valor no pertenece a la empresa activa y no puede modificarse."
        );
        return;
      }

      const response = await supabase
        .schema("erp_core")
        .from("catalogos")
        .update(payload)
        .eq("id", editandoId)
        .eq("empresa_id", empresaGuardarId);

      error = response.error;
    } else {
      const response = await supabase
        .schema("erp_core")
        .from("catalogos")
        .insert({
          ...payload,
          activo: true,
          es_principal: false,
          creado_por: usuario.id,
        });

      error = response.error;
    }

    setGuardando(false);

    if (error) {
      console.error("Error guardando catálogo:", error);
      mostrarMensaje(
        getErrorMessage(error, "No se pudo guardar el valor del catálogo.")
      );
      return;
    }

    mostrarMensaje(
      editandoId
        ? "Valor actualizado correctamente."
        : "Valor agregado correctamente.",
      "success"
    );

    setForm(EMPTY_FORM);
    setEditandoId(null);
    setModalAbierto(false);
    await Promise.all([cargarCatalogos(), cargarUbicacionesRelacionadas()]);
  };

  const editar = (item) => {
    limpiarMensaje();

    if (!puedeEditar) {
      mostrarMensaje(
        "Seleccioná una sola empresa para editar valores del catálogo."
      );
      return;
    }

    if (!item.empresa_id) {
      mostrarMensaje(
        "Este valor no pertenece a la empresa activa y no puede editarse."
      );
      return;
    }

    if (String(item.empresa_id) !== String(empresaGuardarId)) {
      mostrarMensaje(
        `Seleccioná únicamente ${obtenerNombreEmpresa(
          item.empresa_id
        )} para editar este valor.`
      );
      return;
    }

    setEditandoId(item.id);
    setForm({
      nombre: item.nombre || "",
      codigo: item.codigo || "",
      descripcion: item.descripcion || "",
      parent_id: item.parent_id || "",
      orden: item.orden ?? 0,
    });
    setModalAbierto(true);
  };

  const cambiarActivo = async (item) => {
    limpiarMensaje();

    if (!puedeEditar || !empresaGuardarId) {
      mostrarMensaje(
        "Seleccioná una sola empresa para cambiar el estado."
      );
      return;
    }

    if (!item.empresa_id) {
      mostrarMensaje(
        "Este valor no pertenece a la empresa activa y no puede cambiarse."
      );
      return;
    }

    setAccionandoId(item.id);

    const { error } = await supabase
      .schema("erp_core")
      .from("catalogos")
      .update({
        activo: !item.activo,
        actualizado_por: usuario?.id || null,
      })
      .eq("id", item.id)
      .eq("empresa_id", empresaGuardarId);

    setAccionandoId(null);

    if (error) {
      console.error("Error cambiando estado:", error);
      mostrarMensaje(
        getErrorMessage(error, "No se pudo cambiar el estado.")
      );
      return;
    }

    await cargarCatalogos();
  };

  const marcarPrincipal = async (item) => {
    limpiarMensaje();

    if (!usuario?.id) {
      mostrarMensaje("No hay un usuario autenticado.");
      return;
    }

    if (!puedeEditar || !empresaGuardarId) {
      mostrarMensaje(
        "Seleccioná una sola empresa para definir el valor principal."
      );
      return;
    }

    if (!item.empresa_id) {
      mostrarMensaje(
        "Este valor no pertenece a la empresa activa y no puede definirse como principal."
      );
      return;
    }

    if (!item.activo) {
      mostrarMensaje("Un valor inactivo no puede marcarse como principal.");
      return;
    }

    setAccionandoId(item.id);

    const { error: limpiarError } = await supabase
      .schema("erp_core")
      .from("catalogos")
      .update({
        es_principal: false,
        actualizado_por: usuario.id,
      })
      .eq("empresa_id", empresaGuardarId)
      .eq("modulo", modulo)
      .eq("tipo", tipoActivo)
      .eq("es_principal", true);

    if (limpiarError) {
      setAccionandoId(null);
      console.error("Error quitando principal anterior:", limpiarError);
      mostrarMensaje(
        getErrorMessage(
          limpiarError,
          "No se pudo actualizar el valor principal."
        )
      );
      return;
    }

    const { error } = await supabase
      .schema("erp_core")
      .from("catalogos")
      .update({
        es_principal: true,
        actualizado_por: usuario.id,
      })
      .eq("id", item.id)
      .eq("empresa_id", empresaGuardarId);

    setAccionandoId(null);

    if (error) {
      console.error("Error marcando principal:", error);
      mostrarMensaje(
        getErrorMessage(error, "No se pudo marcar como principal.")
      );
      return;
    }

    mostrarMensaje(
      `"${item.nombre}" ahora es el valor principal.`,
      "success"
    );
    await cargarCatalogos();
  };

  const eliminar = async (item) => {
    limpiarMensaje();

    if (!puedeEditar || !empresaGuardarId) {
      mostrarMensaje("Seleccioná una sola empresa para eliminar valores.");
      return;
    }

    if (!item.empresa_id) {
      mostrarMensaje(
        "Este valor no pertenece a la empresa activa y no puede eliminarse."
      );
      return;
    }

    const confirmado = window.confirm(
      `¿Eliminar definitivamente "${item.nombre}"?\n\nSi ya está relacionado con pacientes u otros registros, Supabase impedirá la eliminación. En ese caso podés dejarlo inactivo.`
    );

    if (!confirmado) return;

    setAccionandoId(item.id);

    const { error } = await supabase
      .schema("erp_core")
      .from("catalogos")
      .delete()
      .eq("id", item.id)
      .eq("empresa_id", empresaGuardarId);

    setAccionandoId(null);

    if (error) {
      console.error("Error eliminando catálogo:", error);

      if (error.code === "23503") {
        mostrarMensaje(
          "Este valor ya está siendo utilizado. No puede eliminarse; podés desactivarlo."
        );
        return;
      }

      mostrarMensaje(
        getErrorMessage(error, "No se pudo eliminar el valor.")
      );
      return;
    }

    if (editandoId === item.id) limpiarFormulario();

    mostrarMensaje("Valor eliminado correctamente.", "success");
    await Promise.all([cargarCatalogos(), cargarUbicacionesRelacionadas()]);
  };

  const parentOptions = useMemo(() => {
    if (!seccion?.parentType) return [];

    return todosUbicaciones.filter(
      (item) =>
        item.tipo === seccion.parentType &&
        item.activo &&
        empresasVistaIds.includes(String(item.empresa_id))
    );
  }, [todosUbicaciones, seccion?.parentType, empresasVistaIds]);

  const parentById = useMemo(() => {
    return new Map(todosUbicaciones.map((item) => [item.id, item]));
  }, [todosUbicaciones]);

  const itemsFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return items.filter((item) => {
      if (filtroEstado === "activos" && !item.activo) return false;
      if (filtroEstado === "inactivos" && item.activo) return false;
      if (filtroEstado === "principales" && !item.es_principal) return false;

      if (!q) return true;

      const parent = item.parent_id
        ? parentById.get(item.parent_id)?.nombre
        : "";

      return [
        item.nombre,
        item.codigo,
        item.descripcion,
        parent,
        obtenerNombreEmpresa(item.empresa_id),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [
    items,
    busqueda,
    filtroEstado,
    parentById,
    empresas,
    empresasSeleccionadas,
  ]);

  const cuenta = useMemo(
    () => ({
      total: items.length,
      activos: items.filter((item) => item.activo).length,
      inactivos: items.filter((item) => !item.activo).length,
    }),
    [items]
  );

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
              Configuración general
            </p>

            <h1 className="text-2xl font-black text-slate-950">
              Catálogos
            </h1>

            <p className="mt-1 text-xs font-semibold text-slate-500">
              Valores reutilizables por los módulos del ERP.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CatalogBadge tone={usuario?.id ? "emerald" : "rose"}>
              {usuario?.email || "Usuario no identificado"}
            </CatalogBadge>

            <CatalogBadge tone={modoMultiempresa ? "amber" : "cyan"}>
              {modoMultiempresa
                ? `${empresasVistaIds.length} empresas visibles`
                : empresaGuardarId
                  ? obtenerNombreEmpresa(empresaGuardarId)
                  : "Sin empresa"}
            </CatalogBadge>
          </div>
        </div>

        {modoMultiempresa && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
            Vista multiempresa activa: podés consultar valores combinados,
            pero para crear, editar, definir principales, cambiar estado o
            eliminar debés seleccionar una sola empresa.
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

      <section className="min-w-0">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4">
            {secciones.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMenuAccionesId(null);
                  setSeccionActiva(item.id);
                }}
                className={`relative h-11 whitespace-nowrap px-3 text-sm font-black transition ${
                  seccionActiva === item.id
                    ? "text-slate-950"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {item.label}

                {seccionActiva === item.id && (
                  <span className="absolute bottom-0 left-2 right-2 h-[3px] rounded-full bg-cyan-500" />
                )}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                setMenuAccionesId(null);
                setSeccionActiva("ubicaciones");
              }}
              className={`relative h-11 whitespace-nowrap px-3 text-sm font-black transition ${
                seccionActiva === "ubicaciones"
                  ? "text-slate-950"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Ubicaciones

              {seccionActiva === "ubicaciones" && (
                <span className="absolute bottom-0 left-2 right-2 h-[3px] rounded-full bg-cyan-500" />
              )}
            </button>
          </div>
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-lg font-black text-slate-950">
                {esUbicaciones ? "Ubicaciones" : seccion?.label}
              </h2>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                {esUbicaciones
                  ? "Países, departamentos, municipios y distritos relacionados mediante jerarquía."
                  : seccion?.description}
              </p>
            </div>

            {esUbicaciones && (
              <div className="flex gap-4 overflow-x-auto border-b border-slate-200 px-4">
                {UBICACIONES.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTabUbicacion(tab.id)}
                    className={`relative h-10 whitespace-nowrap text-sm font-black ${
                      tabUbicacion === tab.id
                        ? "text-slate-950"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}

                    {tabUbicacion === tab.id && (
                      <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-full bg-cyan-500" />
                    )}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <p className="text-sm font-black text-slate-800">
                  {seccion?.label || "Valores"}
                </p>
                <p className="text-xs font-semibold text-slate-500">
                  Administrá los valores propios de la empresa activa.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={crearValoresIniciales}
                  disabled={
                    !puedeEditar ||
                    !empresaGuardarId ||
                    creandoIniciales
                  }
                  className="h-10 rounded-xl border border-cyan-200 bg-cyan-50 px-4 text-xs font-black text-cyan-700 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creandoIniciales
                    ? "Creando valores..."
                    : "Crear valores iniciales"}
                </button>

                <button
                  type="button"
                  onClick={abrirNuevo}
                  disabled={!puedeEditar || !empresaGuardarId}
                  className="h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  + Agregar valor
                </button>
              </div>
            </div>

            <div className="border-b border-slate-200 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <div className="relative w-full max-w-md">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    >
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-3.5-3.5" />
                    </svg>

                    <input
                      value={busqueda}
                      onChange={(event) => setBusqueda(event.target.value)}
                      placeholder="Buscar valores..."
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-semibold outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                    />
                  </div>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setMenuFiltroAbierto((current) => !current)
                      }
                      className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-xs font-black transition ${
                        filtroEstado !== "todos"
                          ? "border-cyan-200 bg-cyan-50 text-cyan-700"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="h-4 w-4"
                      >
                        <path d="M4 6h16M7 12h10M10 18h4" />
                      </svg>

                      {filtroEstado === "todos" && "Estado"}
                      {filtroEstado === "activos" && "Activos"}
                      {filtroEstado === "inactivos" && "Inactivos"}
                      {filtroEstado === "principales" && "Principales"}

                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className={`h-3.5 w-3.5 transition ${
                          menuFiltroAbierto ? "rotate-180" : ""
                        }`}
                      >
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </button>

                    {menuFiltroAbierto && (
                      <>
                        <button
                          type="button"
                          aria-label="Cerrar filtro"
                          onClick={() => setMenuFiltroAbierto(false)}
                          className="fixed inset-0 z-30 cursor-default"
                        />

                        <div className="absolute left-0 top-12 z-40 min-w-[180px] overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                          {[
                            ["todos", "Todos los estados"],
                            ["activos", "Activos"],
                            ["inactivos", "Inactivos"],
                            ["principales", "Principales"],
                          ].map(([value, label]) => (
                            <button
                              key={value}
                              type="button"
                              onClick={() => {
                                setFiltroEstado(value);
                                setMenuFiltroAbierto(false);
                              }}
                              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-black transition ${
                                filtroEstado === value
                                  ? "bg-cyan-50 text-cyan-700"
                                  : "text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              <span>{label}</span>
                              {filtroEstado === value && (
                                <span className="text-cyan-600">✓</span>
                              )}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <CatalogBadge>{cuenta.total} valores</CatalogBadge>
                  <CatalogBadge tone="emerald">
                    {cuenta.activos} activos
                  </CatalogBadge>
                  <CatalogBadge tone="slate">
                    {cuenta.inactivos} inactivos
                  </CatalogBadge>
                </div>
              </div>
            </div>

            {cargando ? (
              <div className="px-4 py-12 text-center text-sm font-black text-slate-400">
                Cargando valores...
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {itemsFiltrados.map((item) => {
                  const parent = item.parent_id
                    ? parentById.get(item.parent_id)
                    : null;
                  const esDeEmpresa = Boolean(item.empresa_id);
                  const accionando = accionandoId === item.id;

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 px-4 py-3 hover:bg-slate-50 xl:flex-row xl:items-center xl:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-black text-slate-900">
                            {item.nombre}
                          </p>

                          {item.codigo && (
                            <CatalogBadge tone="violet">
                              MH: {item.codigo}
                            </CatalogBadge>
                          )}

                          {item.es_principal && (
                            <CatalogBadge tone="amber">
                              Principal
                            </CatalogBadge>
                          )}

                          <CatalogBadge tone="cyan">
                            {obtenerNombreEmpresa(item.empresa_id)}
                          </CatalogBadge>
                        </div>

                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-slate-400">
                          <span>
                            {item.activo ? "Disponible" : "No disponible"}
                          </span>

                          {parent && (
                            <span>
                              Relacionado con:{" "}
                              <strong className="text-slate-600">
                                {parent.nombre}
                              </strong>
                            </span>
                          )}

                          {item.descripcion && <span>{item.descripcion}</span>}
                        </div>
                      </div>

                      <div className="relative shrink-0">
                        <button
                          ref={(node) => {
                            if (node) {
                              botonesAccionesRef.current.set(item.id, node);
                            } else {
                              botonesAccionesRef.current.delete(item.id);
                            }
                          }}
                          type="button"
                          aria-label={`Acciones de ${item.nombre}`}
                          aria-expanded={menuAccionesId === item.id}
                          disabled={accionando || !esDeEmpresa}
                          onClick={() =>
                            setMenuAccionesId((current) =>
                              current === item.id ? null : item.id
                            )
                          }
                          className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-lg font-black leading-none text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          ⋮
                        </button>

                        {menuAccionesId === item.id &&
                          menuAccionesPosicion &&
                          typeof document !== "undefined" &&
                          createPortal(
                            <>
                              <button
                                type="button"
                                aria-label="Cerrar menú de acciones"
                                onClick={() => setMenuAccionesId(null)}
                                className="fixed inset-0 z-[9998] cursor-default bg-transparent"
                              />

                              <div
                                role="menu"
                                aria-label={`Acciones de ${item.nombre}`}
                                style={{
                                  position: "fixed",
                                  top: menuAccionesPosicion.top,
                                  left: menuAccionesPosicion.left,
                                  width: menuAccionesPosicion.width,
                                }}
                                className={`z-[9999] overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl transition duration-150 ${
                                  menuAccionesPosicion.abrirArriba
                                    ? "origin-bottom-right"
                                    : "origin-top-right"
                                }`}
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setMenuAccionesId(null);
                                    editar(item);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black text-slate-700 transition hover:bg-slate-50"
                                >
                                  <span className="grid h-6 w-6 place-items-center rounded-lg bg-slate-100 text-sm">
                                    ✎
                                  </span>
                                  Editar
                                </button>

                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={item.es_principal || !item.activo}
                                  onClick={() => {
                                    setMenuAccionesId(null);
                                    marcarPrincipal(item);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black text-amber-700 transition hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <span className="grid h-6 w-6 place-items-center rounded-lg bg-amber-50 text-sm">
                                    ★
                                  </span>
                                  {item.es_principal
                                    ? "Valor principal"
                                    : "Hacer principal"}
                                </button>

                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setMenuAccionesId(null);
                                    cambiarActivo(item);
                                  }}
                                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black transition ${
                                    item.activo
                                      ? "text-slate-700 hover:bg-slate-50"
                                      : "text-emerald-700 hover:bg-emerald-50"
                                  }`}
                                >
                                  <span
                                    className={`grid h-6 w-6 place-items-center rounded-lg text-sm ${
                                      item.activo
                                        ? "bg-slate-100"
                                        : "bg-emerald-50"
                                    }`}
                                  >
                                    {item.activo ? "○" : "✓"}
                                  </span>
                                  {item.activo ? "Desactivar" : "Activar"}
                                </button>

                                <div className="my-1 border-t border-slate-100" />

                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setMenuAccionesId(null);
                                    eliminar(item);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-black text-rose-700 transition hover:bg-rose-50"
                                >
                                  <span className="grid h-6 w-6 place-items-center rounded-lg bg-rose-50 text-sm">
                                    ×
                                  </span>
                                  Eliminar
                                </button>
                              </div>
                            </>,
                            document.body
                          )}
                      </div>
                    </div>
                  );
                })}

                {itemsFiltrados.length === 0 && (
                  <div className="px-4 py-12 text-center text-sm font-black text-slate-400">
                    No hay valores propios de la empresa. Podés crear los valores iniciales propuestos por el sistema o agregar uno manualmente.
                  </div>
                )}
              </div>
            )}
        </div>
      </section>

      {modalAbierto && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !guardando) {
              limpiarFormulario();
            }
          }}
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-cyan-600">
                  {editandoId ? "Editar valor" : "Nuevo valor"}
                </p>
                <h3 className="text-xl font-black text-slate-950">
                  {seccion?.label}
                </h3>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Empresa: {obtenerNombreEmpresa(empresaGuardarId)}
                </p>
              </div>

              <button
                type="button"
                onClick={limpiarFormulario}
                disabled={guardando}
                className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-lg font-black text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                aria-label="Cerrar modal"
              >
                ×
              </button>
            </div>

            <div className="grid max-h-[70vh] gap-4 overflow-y-auto p-5 md:grid-cols-2">
              {seccion?.usaCodigoMh && (
                <label className="block">
                  <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
                    Código MH *
                  </span>
                  <input
                    autoFocus
                    value={form.codigo}
                    onChange={(event) =>
                      actualizarForm("codigo", event.target.value)
                    }
                    placeholder="Ej. 86200"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-cyan-500"
                  />
                </label>
              )}

              <label className={`block ${!seccion?.usaCodigoMh ? "md:col-span-2" : ""}`}>
                <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
                  {seccion?.usaCodigoMh
                    ? "Actividad / giro económico *"
                    : `Nombre del ${seccion?.singular || "valor"} *`}
                </span>
                <input
                  autoFocus={!seccion?.usaCodigoMh}
                  value={form.nombre}
                  onChange={(event) =>
                    actualizarForm("nombre", event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !guardando) {
                      event.preventDefault();
                      guardar();
                    }
                  }}
                  placeholder={
                    seccion?.usaCodigoMh
                      ? "Ej. Actividades de médicos y odontólogos"
                      : `Escribí el ${seccion?.singular || "valor"}...`
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-cyan-500"
                />
              </label>

              {seccion?.parentType && (
                <label className="block md:col-span-2">
                  <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
                    {etiquetaTipoUbicacion(seccion.parentType)} relacionado *
                  </span>
                  <select
                    value={form.parent_id}
                    onChange={(event) =>
                      actualizarForm("parent_id", event.target.value)
                    }
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-cyan-500"
                  >
                    <option value="">Seleccionar...</option>
                    {parentOptions.map((parent) => (
                      <option key={parent.id} value={parent.id}>
                        {parent.nombre}
                        {` · ${obtenerNombreEmpresa(parent.empresa_id)}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block md:col-span-2">
                <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
                  Descripción
                </span>
                <textarea
                  value={form.descripcion}
                  onChange={(event) =>
                    actualizarForm("descripcion", event.target.value)
                  }
                  rows={3}
                  placeholder="Descripción opcional..."
                  className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-cyan-500"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
                  Orden
                </span>
                <input
                  type="number"
                  min="0"
                  value={form.orden}
                  onChange={(event) =>
                    actualizarForm("orden", event.target.value)
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-cyan-500"
                />
              </label>
            </div>

            {mensaje && tipoMensaje === "error" && (
              <div className="mx-5 mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
                {mensaje}
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4">
              <button
                type="button"
                onClick={limpiarFormulario}
                disabled={guardando}
                className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={guardar}
                disabled={guardando}
                className="h-10 rounded-xl bg-slate-950 px-5 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {guardando
                  ? "Guardando..."
                  : editandoId
                    ? "Guardar cambios"
                    : "Crear valor"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
