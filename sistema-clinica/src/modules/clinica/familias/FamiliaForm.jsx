import { useEffect, useMemo, useRef, useState } from "react";

const EMPTY_FAMILIA = {
  nombre: "",
  domicilio: "",
  observaciones: "",
  activo: true,
  metadata: {},
};

function initials(value = "") {
  return (
    String(value)
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "F"
  );
}

function Avatar({ src, nombre }) {
  if (src) {
    return (
      <img
        src={src}
        alt={nombre}
        className="h-10 w-10 rounded-xl object-cover ring-1 ring-slate-200"
      />
    );
  }

  return (
    <div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-50 text-xs font-black text-cyan-700 ring-1 ring-cyan-100">
      {initials(nombre)}
    </div>
  );
}

function RoleToggle({ checked, onChange, label, tone = "cyan" }) {
  const tones = {
    cyan: checked
      ? "border-cyan-300 bg-cyan-50 text-cyan-700"
      : "border-slate-200 bg-white text-slate-500",
    emerald: checked
      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
      : "border-slate-200 bg-white text-slate-500",
    rose: checked
      ? "border-rose-300 bg-rose-50 text-rose-700"
      : "border-slate-200 bg-white text-slate-500",
    violet: checked
      ? "border-violet-300 bg-violet-50 text-violet-700"
      : "border-slate-200 bg-white text-slate-500",
  };

  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`rounded-full border px-2.5 py-1 text-[11px] font-black transition ${tones[tone]}`}
    >
      {checked ? "✓ " : ""}
      {label}
    </button>
  );
}

export default function FamiliaForm({
  familiaInicial,
  miembrosIniciales,
  pacientes,
  contactos,
  relaciones,
  guardando,
  error,
  onCancel,
  onSave,
}) {
  const [tab, setTab] = useState("datos");
  const [familia, setFamilia] = useState({
    ...EMPTY_FAMILIA,
    ...(familiaInicial || {}),
  });
  const [miembros, setMiembros] = useState(miembrosIniciales || []);
  const [tipoAgregar, setTipoAgregar] = useState("paciente");
  const [busqueda, setBusqueda] = useState("");
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [modalPersonasAbierto, setModalPersonasAbierto] = useState(false);
  const [busquedaModal, setBusquedaModal] = useState("");
  const selectorRef = useRef(null);

  const personasDisponibles = useMemo(() => {
    const source = tipoAgregar === "paciente" ? pacientes : contactos;
    const usados = new Set(
      miembros
        .filter((item) => item.tipo === tipoAgregar)
        .map((item) => String(item.persona_id))
    );

    return source.filter((item) => !usados.has(String(item.id)));
  }, [tipoAgregar, pacientes, contactos, miembros]);

  const normalizar = (valor) =>
    String(valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const textoPersona = (item) =>
    [
      item.razon_social,
      item.nombre,
      item.codigo,
      item.dui,
      item.nit,
      item.telefono,
      item.email,
    ]
      .filter(Boolean)
      .join(" ");

  const resultadosRapidos = useMemo(() => {
    const q = normalizar(busqueda);

    return personasDisponibles
      .filter((item) => !q || normalizar(textoPersona(item)).includes(q))
      .slice(0, 6);
  }, [personasDisponibles, busqueda]);

  const resultadosModal = useMemo(() => {
    const q = normalizar(busquedaModal);

    return personasDisponibles.filter(
      (item) => !q || normalizar(textoPersona(item)).includes(q)
    );
  }, [personasDisponibles, busquedaModal]);

  useEffect(() => {
    const cerrarAlHacerClickFuera = (event) => {
      if (
        selectorRef.current &&
        !selectorRef.current.contains(event.target)
      ) {
        setSelectorAbierto(false);
      }
    };

    document.addEventListener("mousedown", cerrarAlHacerClickFuera);
    return () =>
      document.removeEventListener("mousedown", cerrarAlHacerClickFuera);
  }, []);

  const resolverPersona = (miembro) => {
    const source = miembro.tipo === "paciente" ? pacientes : contactos;
    return source.find((item) => String(item.id) === String(miembro.persona_id));
  };

  const agregarMiembro = (personaId) => {
    if (!personaId) return;

    setMiembros((current) => [
      ...current,
      {
        key: `${tipoAgregar}:${personaId}`,
        tipo: tipoAgregar,
        persona_id: personaId,
        relacion_catalogo_id: "",
        relacion_texto: "",
        es_principal: false,
        es_responsable_pago: false,
        es_contacto_emergencia: false,
        puede_retirar: false,
        activo: true,
        metadata: {},
      },
    ]);

    setBusqueda("");
    setBusquedaModal("");
    setSelectorAbierto(false);
    setModalPersonasAbierto(false);
  };

  const actualizarMiembro = (key, patch) => {
    setMiembros((current) =>
      current.map((item) => (item.key === key ? { ...item, ...patch } : item))
    );
  };

  const eliminarMiembro = (key) => {
    setMiembros((current) => current.filter((item) => item.key !== key));
  };

  const submit = (event) => {
    event.preventDefault();
    if (!familia.nombre.trim()) return;
    onSave({ familia, miembros });
  };

  return (
    <form
      onSubmit={submit}
      className="relative overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <header className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
            Clínica
          </p>
          <h1 className="text-2xl font-black text-slate-950">
            {familiaInicial?.id ? "Editar familia" : "Nueva familia"}
          </h1>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            Agrupá pacientes y contactos sin duplicar sus datos.
          </p>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={guardando}
            className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando || !familia.nombre.trim()}
            className="h-10 rounded-xl bg-slate-950 px-5 text-xs font-black text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {guardando ? "Guardando…" : "Guardar familia"}
          </button>
        </div>
      </header>

      <nav className="flex gap-6 overflow-x-auto border-b border-slate-200 px-5">
        {[
          ["datos", "Datos generales"],
          ["miembros", `Miembros (${miembros.length})`],
          ["roles", "Responsables y roles"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`relative h-11 whitespace-nowrap text-sm font-black ${
              tab === id
                ? "text-slate-950"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            {label}
            {tab === id && (
              <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-full bg-cyan-500" />
            )}
          </button>
        ))}
      </nav>

      <div className="p-5">
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
            {error}
          </div>
        )}

        {tab === "datos" && (
          <div className="grid gap-5 md:grid-cols-2">
            <label className="block md:col-span-2">
              <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
                Nombre de la familia *
              </span>
              <input
                autoFocus
                value={familia.nombre}
                onChange={(event) =>
                  setFamilia((current) => ({
                    ...current,
                    nombre: event.target.value,
                  }))
                }
                placeholder="Ej. Familia Morales"
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-semibold outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
            </label>

            <label className="block md:col-span-2">
              <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
                Domicilio familiar
              </span>
              <input
                value={familia.domicilio || ""}
                onChange={(event) =>
                  setFamilia((current) => ({
                    ...current,
                    domicilio: event.target.value,
                  }))
                }
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-semibold outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
            </label>

            <label className="block md:col-span-2">
              <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
                Observaciones
              </span>
              <textarea
                rows={5}
                value={familia.observaciones || ""}
                onChange={(event) =>
                  setFamilia((current) => ({
                    ...current,
                    observaciones: event.target.value,
                  }))
                }
                className="w-full resize-y rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-semibold outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
            </label>
          </div>
        )}

        {tab === "miembros" && (
          <div className="space-y-4">
            <section className="relative z-20 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-black text-slate-900">Agregar miembro</h2>
                  <p className="text-xs font-semibold text-slate-500">
                    Seleccioná un paciente o un contacto existente.
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
                  {[
                    ["paciente", "Paciente"],
                    ["contacto", "Contacto"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        setTipoAgregar(value);
                        setBusqueda("");
                        setBusquedaModal("");
                        setSelectorAbierto(false);
                        setModalPersonasAbierto(false);
                      }}
                      className={`rounded-lg px-3 py-2 text-xs font-black ${
                        tipoAgregar === value
                          ? "bg-slate-950 text-white"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div ref={selectorRef} className="relative">
                <div className="relative">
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
                    onFocus={() => setSelectorAbierto(true)}
                    onClick={() => setSelectorAbierto(true)}
                    onChange={(event) => {
                      setBusqueda(event.target.value);
                      setSelectorAbierto(true);
                    }}
                    placeholder={`Buscar ${tipoAgregar} por nombre, código, documento…`}
                    autoComplete="off"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-semibold outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                  />
                </div>

                {selectorAbierto && (
                  <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
                    <div className="max-h-[320px] overflow-y-auto p-1.5">
                      {resultadosRapidos.map((item) => {
                        const nombre =
                          item.razon_social || item.nombre || "Sin nombre";

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => agregarMiembro(item.id)}
                            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-slate-50"
                          >
                            <Avatar src={item.foto_url} nombre={nombre} />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-black text-slate-900">
                                {nombre}
                              </p>
                              <p className="truncate text-xs font-semibold text-slate-400">
                                {tipoAgregar === "paciente"
                                  ? `Paciente${item.codigo ? ` · ${item.codigo}` : ""}`
                                  : `Contacto${item.telefono ? ` · ${item.telefono}` : ""}`}
                              </p>
                            </div>
                          </button>
                        );
                      })}

                      {resultadosRapidos.length === 0 && (
                        <div className="px-3 py-8 text-center text-xs font-bold text-slate-400">
                          No se encontraron {tipoAgregar}s disponibles.
                        </div>
                      )}
                    </div>

                    <div className="border-t border-slate-100 p-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setBusquedaModal(busqueda);
                          setModalPersonasAbierto(true);
                          setSelectorAbierto(false);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-black text-cyan-700 transition hover:bg-cyan-50"
                      >
                        <span>Ver más resultados</span>
                        <span>→</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <div className="relative z-0 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200">
              {miembros.map((miembro) => {
                const persona = resolverPersona(miembro);
                const nombre =
                  persona?.razon_social || persona?.nombre || "Sin nombre";

                return (
                  <div key={miembro.key} className="p-4">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <Avatar src={persona?.foto_url} nombre={nombre} />
                        <div className="min-w-0">
                          <p className="truncate font-black text-slate-900">
                            {nombre}
                          </p>
                          <p className="text-xs font-semibold text-slate-400">
                            {miembro.tipo === "paciente"
                              ? `Paciente${persona?.codigo ? ` · ${persona.codigo}` : ""}`
                              : "Contacto"}
                          </p>
                        </div>
                      </div>

                      <div className="grid min-w-0 flex-[2] gap-3 md:grid-cols-2">
                        <label>
                          <span className="mb-1 block text-[10px] font-black uppercase tracking-wide text-slate-400">
                            Relación familiar
                          </span>
                          <select
                            value={miembro.relacion_catalogo_id || ""}
                            onChange={(event) => {
                              const relacion = relaciones.find(
                                (item) => item.id === event.target.value
                              );
                              actualizarMiembro(miembro.key, {
                                relacion_catalogo_id: event.target.value,
                                relacion_texto: relacion?.nombre || "",
                              });
                            }}
                            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-cyan-500"
                          >
                            <option value="">Sin relación definida</option>
                            {relaciones.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.nombre}
                              </option>
                            ))}
                          </select>
                          {relaciones.length === 0 && (
                            <p className="mt-1 text-[11px] font-semibold text-amber-600">
                              Falta crear el catálogo “Tipos de relación”.
                            </p>
                          )}
                        </label>

                        <div>
                          <span className="mb-1 block text-[10px] font-black uppercase tracking-wide text-slate-400">
                            Roles
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            <RoleToggle
                              checked={miembro.es_principal}
                              onChange={(value) =>
                                actualizarMiembro(miembro.key, {
                                  es_principal: value,
                                })
                              }
                              label="Principal"
                            />
                            <RoleToggle
                              checked={miembro.es_responsable_pago}
                              onChange={(value) =>
                                actualizarMiembro(miembro.key, {
                                  es_responsable_pago: value,
                                })
                              }
                              label="Responsable de pago"
                              tone="emerald"
                            />
                            <RoleToggle
                              checked={miembro.es_contacto_emergencia}
                              onChange={(value) =>
                                actualizarMiembro(miembro.key, {
                                  es_contacto_emergencia: value,
                                })
                              }
                              label="Emergencia"
                              tone="rose"
                            />
                            <RoleToggle
                              checked={miembro.puede_retirar}
                              onChange={(value) =>
                                actualizarMiembro(miembro.key, {
                                  puede_retirar: value,
                                })
                              }
                              label="Puede retirar"
                              tone="violet"
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => eliminarMiembro(miembro.key)}
                        className="h-9 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-black text-rose-700 hover:bg-rose-100"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                );
              })}

              {miembros.length === 0 && (
                <div className="px-4 py-12 text-center text-sm font-black text-slate-400">
                  Todavía no agregaste miembros.
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "roles" && (
          <div className="grid gap-4 lg:grid-cols-2">
            {[
              ["Principales", "es_principal", "cyan"],
              ["Responsables de pago", "es_responsable_pago", "emerald"],
              ["Contactos de emergencia", "es_contacto_emergencia", "rose"],
              ["Autorizados para retirar", "puede_retirar", "violet"],
            ].map(([title, field]) => {
              const filtrados = miembros.filter((item) => item[field]);

              return (
                <section
                  key={field}
                  className="rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <h3 className="font-black text-slate-900">{title}</h3>
                  <div className="mt-3 space-y-2">
                    {filtrados.map((miembro) => {
                      const persona = resolverPersona(miembro);
                      const nombre =
                        persona?.razon_social || persona?.nombre || "Sin nombre";
                      return (
                        <div
                          key={miembro.key}
                          className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2"
                        >
                          <Avatar src={persona?.foto_url} nombre={nombre} />
                          <div>
                            <p className="text-sm font-black text-slate-800">
                              {nombre}
                            </p>
                            <p className="text-xs font-semibold text-slate-400">
                              {miembro.relacion_texto ||
                                (miembro.tipo === "paciente"
                                  ? "Paciente"
                                  : "Contacto")}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                    {filtrados.length === 0 && (
                      <p className="py-4 text-center text-xs font-bold text-slate-400">
                        Ningún miembro marcado.
                      </p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {modalPersonasAbierto && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setModalPersonasAbierto(false);
            }
          }}
        >
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-cyan-600">
                  Agregar miembro
                </p>
                <h3 className="text-xl font-black text-slate-950">
                  Seleccionar {tipoAgregar}
                </h3>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Buscá entre todos los registros disponibles de la empresa.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalPersonasAbierto(false)}
                className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-lg font-black text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
              <div className="relative">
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
                  autoFocus
                  value={busquedaModal}
                  onChange={(event) => setBusquedaModal(event.target.value)}
                  placeholder={`Buscar ${tipoAgregar} por nombre, código, documento…`}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-semibold outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="divide-y divide-slate-100">
                {resultadosModal.map((item) => {
                  const nombre =
                    item.razon_social || item.nombre || "Sin nombre";

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => agregarMiembro(item.id)}
                      className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-slate-50"
                    >
                      <Avatar src={item.foto_url} nombre={nombre} />

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-black text-slate-900">
                          {nombre}
                        </p>
                        <p className="truncate text-xs font-semibold text-slate-400">
                          {tipoAgregar === "paciente"
                            ? `Paciente${item.codigo ? ` · ${item.codigo}` : ""}`
                            : `Contacto${item.telefono ? ` · ${item.telefono}` : ""}`}
                        </p>
                      </div>

                      <span className="rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-black text-cyan-700">
                        Agregar
                      </span>
                    </button>
                  );
                })}

                {resultadosModal.length === 0 && (
                  <div className="px-5 py-16 text-center text-sm font-black text-slate-400">
                    No se encontraron resultados disponibles.
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <p className="text-xs font-bold text-slate-500">
                {resultadosModal.length} resultado
                {resultadosModal.length === 1 ? "" : "s"}
              </p>
              <button
                type="button"
                onClick={() => setModalPersonasAbierto(false)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700 hover:bg-slate-100"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
