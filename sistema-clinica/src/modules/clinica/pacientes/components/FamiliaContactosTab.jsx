import { useEffect, useMemo, useRef, useState } from "react";
import SectionCard from "./SectionCard";
import {
  crearFamiliaRapida,
  fetchFamiliaDetalle,
} from "../services/clinicaPacientesService";

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100";

const EMPTY = (tipo) => ({
  tipo,
  contacto_id: "",
  nombre_manual: "",
  telefono_manual: "",
  celular_manual: "",
  correo_manual: "",
  relacion: "",
  es_principal: tipo === "emergencia",
  observaciones: "",
});

function normalizar(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function primero(...values) {
  return values.find((value) => value !== null && value !== undefined && String(value).trim() !== "") || "";
}

function nombreContacto(contacto) {
  return primero(
    contacto?.nombre,
    contacto?.nombres,
    contacto?.razon_social,
    contacto?.nombre_completo
  );
}

function mapearContacto(contacto, relacion = "") {
  if (!contacto) return null;

  return {
    contacto_id: contacto.id || "",
    nombre_manual: nombreContacto(contacto),
    telefono_manual: primero(
      contacto.telefono,
      contacto.telefono_fijo,
      contacto.phone
    ),
    celular_manual: primero(
      contacto.celular,
      contacto.telefono_movil,
      contacto.movil,
      contacto.mobile,
      contacto.whatsapp
    ),
    correo_manual: primero(
      contacto.correo,
      contacto.correo_electronico,
      contacto.email
    ),
    relacion: relacion || "",
  };
}

function PersonaSearch({
  label,
  contactos,
  value,
  onSelect,
  allowManual = true,
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };

    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const results = useMemo(() => {
    const q = normalizar(query);
    return contactos
      .filter((contacto) => {
        if (!q) return true;
        return normalizar(
          [
            nombreContacto(contacto),
            contacto.codigo,
            contacto.dui,
            contacto.nit,
            contacto.telefono,
            contacto.celular,
            contacto.telefono_movil,
            contacto.correo,
            contacto.correo_electronico,
            contacto.email,
          ]
            .filter(Boolean)
            .join(" ")
        ).includes(q);
      })
      .slice(0, 7);
  }, [contactos, query]);

  return (
    <div ref={ref} className="relative">
      <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">
        {label}
      </span>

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
          value={open ? query : value}
          onFocus={() => {
            setQuery("");
            setOpen(true);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          placeholder="Buscar contacto…"
          className={`${inputClass} pl-9`}
        />
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[68px] z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
          <div className="max-h-72 overflow-y-auto p-1.5">
            {allowManual && (
              <button
                type="button"
                onClick={() => {
                  onSelect(null);
                  setOpen(false);
                  setQuery("");
                }}
                className="w-full rounded-lg px-3 py-2.5 text-left text-xs font-black text-slate-600 hover:bg-slate-50"
              >
                Usar registro manual
              </button>
            )}

            {results.map((contacto) => (
              <button
                key={contacto.id}
                type="button"
                onClick={() => {
                  onSelect(contacto);
                  setOpen(false);
                  setQuery("");
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-slate-900">
                    {nombreContacto(contacto) || "Contacto sin nombre"}
                  </p>
                  <p className="truncate text-xs font-semibold text-slate-400">
                    {primero(
                      contacto.celular,
                      contacto.telefono_movil,
                      contacto.telefono,
                      contacto.correo_electronico,
                      contacto.email,
                      "Sin información de contacto"
                    )}
                  </p>
                </div>
                <span className="text-xs font-black text-cyan-700">Elegir</span>
              </button>
            ))}

            {results.length === 0 && (
              <div className="px-3 py-8 text-center text-xs font-bold text-slate-400">
                No se encontraron contactos.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ContactBlock({
  title,
  type,
  value,
  contacts,
  onChange,
  showRelation = true,
  relaciones = [],
}) {
  const current = value || EMPTY(type);
  const update = (key, val) => onChange({ ...current, [key]: val });

  const selectContact = (contacto) => {
    if (!contacto) {
      onChange({
        ...EMPTY(type),
        es_principal: current.es_principal,
      });
      return;
    }

    const mapped = mapearContacto(contacto, current.relacion);
    onChange({
      ...current,
      ...mapped,
    });
  };

  return (
    <SectionCard title={title}>
      <div className="grid gap-4 md:grid-cols-2">
        <PersonaSearch
          label="Seleccionar desde contactos"
          contactos={contacts}
          value={current.contacto_id ? current.nombre_manual : ""}
          onSelect={selectContact}
        />

        <label>
          <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">
            Nombre
          </span>
          <input
            className={inputClass}
            value={current.nombre_manual || ""}
            onChange={(event) => update("nombre_manual", event.target.value)}
          />
        </label>

        <label>
          <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">
            Teléfono
          </span>
          <input
            className={inputClass}
            value={current.telefono_manual || ""}
            onChange={(event) => update("telefono_manual", event.target.value)}
          />
        </label>

        <label>
          <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">
            Celular
          </span>
          <input
            className={inputClass}
            value={current.celular_manual || ""}
            onChange={(event) => update("celular_manual", event.target.value)}
          />
        </label>

        <label className={showRelation ? "" : "md:col-span-2"}>
          <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">
            Correo
          </span>
          <input
            type="email"
            className={inputClass}
            value={current.correo_manual || ""}
            onChange={(event) => update("correo_manual", event.target.value)}
          />
        </label>

        {showRelation && (
          <label>
            <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">
              Relación / tipo
            </span>
            <select
              className={inputClass}
              value={current.relacion || ""}
              onChange={(event) => update("relacion", event.target.value)}
            >
              <option value="">Seleccionar relación…</option>
              {relaciones.map((item) => (
                <option key={item.id} value={item.nombre}>
                  {item.nombre}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </SectionCard>
  );
}

function FamiliaSelector({
  familias,
  selectedId,
  onSelect,
  onCreate,
  relaciones,
  relacionIdActual,
  onRelacionChange,
  rolesActuales,
  onRolesChange,
  saving,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [modoCrear, setModoCrear] = useState(false);
  const [nombreFamilia, setNombreFamilia] = useState("");

  const selected = familias.find(
    (familia) => String(familia.id) === String(selectedId)
  );

  const [draftFamiliaId, setDraftFamiliaId] = useState(selectedId || "");
  const [draftRelacionId, setDraftRelacionId] = useState(relacionIdActual || "");
  const [draftRoles, setDraftRoles] = useState({
    es_principal: Boolean(rolesActuales?.es_principal),
    es_responsable_pago: Boolean(rolesActuales?.es_responsable_pago),
    es_contacto_emergencia: Boolean(rolesActuales?.es_contacto_emergencia),
    puede_retirar: Boolean(rolesActuales?.puede_retirar),
  });

  useEffect(() => {
    if (!modalOpen) return;
    setDraftFamiliaId(selectedId || "");
    setDraftRelacionId(relacionIdActual || "");
    setDraftRoles({
      es_principal: Boolean(rolesActuales?.es_principal),
      es_responsable_pago: Boolean(rolesActuales?.es_responsable_pago),
      es_contacto_emergencia: Boolean(rolesActuales?.es_contacto_emergencia),
      puede_retirar: Boolean(rolesActuales?.puede_retirar),
    });
    setModoCrear(false);
    setNombreFamilia("");
    setQuery("");
  }, [modalOpen, selectedId, relacionIdActual, rolesActuales]);

  const resultados = useMemo(() => {
    const q = normalizar(query);
    return familias.filter((familia) =>
      !q
        ? true
        : normalizar(
            [familia.nombre, familia.codigo, familia.domicilio]
              .filter(Boolean)
              .join(" ")
          ).includes(q)
    );
  }, [familias, query]);

  const guardarConfiguracion = () => {
    onSelect?.(draftFamiliaId);
    onRelacionChange?.(draftFamiliaId ? draftRelacionId : "");
    onRolesChange?.(
      draftFamiliaId
        ? draftRoles
        : {
            es_principal: false,
            es_responsable_pago: false,
            es_contacto_emergencia: false,
            puede_retirar: false,
          }
    );
    setModalOpen(false);
  };

  const crearYSeleccionar = async () => {
    if (!nombreFamilia.trim() || !draftRelacionId) return;
    const created = await onCreate?.({
      nombre: nombreFamilia.trim(),
      relacionCatalogoId: draftRelacionId,
      roles: draftRoles,
    });
    if (created) setModalOpen(false);
  };

  const rolesSeleccionados = [
    rolesActuales?.es_principal && "Principal",
    rolesActuales?.es_responsable_pago && "Responsable de pago",
    rolesActuales?.es_contacto_emergencia && "Contacto de emergencia",
    rolesActuales?.puede_retirar && "Puede retirar",
  ].filter(Boolean);

  return (
    <>
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-black text-slate-950">
            {selected?.nombre || "Sin familia asignada"}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            {selected
              ? [
                  relaciones.find(
                    (item) => String(item.id) === String(relacionIdActual)
                  )?.nombre,
                  ...rolesSeleccionados,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Falta configurar relación y roles"
              : "Seleccioná o creá una familia y configurá los roles del paciente."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="h-10 shrink-0 rounded-xl bg-slate-950 px-4 text-xs font-black text-white hover:bg-slate-800"
        >
          Gestionar familia
        </button>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setModalOpen(false);
            }
          }}
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-cyan-600">
                  Familia del paciente
                </p>
                <h3 className="text-xl font-black text-slate-950">
                  Seleccionar familia, relación y roles
                </h3>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-lg font-black text-slate-500"
              >
                ×
              </button>
            </div>

            <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div className="min-h-0 border-b border-slate-200 lg:border-b-0 lg:border-r">
                <div className="flex gap-2 border-b border-slate-200 p-4">
                  <button
                    type="button"
                    onClick={() => setModoCrear(false)}
                    className={`h-10 rounded-xl px-4 text-xs font-black ${
                      !modoCrear
                        ? "bg-slate-950 text-white"
                        : "border border-slate-200 text-slate-700"
                    }`}
                  >
                    Familia existente
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModoCrear(true);
                      setDraftFamiliaId("");
                    }}
                    className={`h-10 rounded-xl px-4 text-xs font-black ${
                      modoCrear
                        ? "bg-slate-950 text-white"
                        : "border border-slate-200 text-slate-700"
                    }`}
                  >
                    + Crear nueva
                  </button>
                </div>

                {!modoCrear ? (
                  <>
                    <div className="p-4">
                      <input
                        autoFocus
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Buscar familia por nombre, código o domicilio…"
                        className={inputClass}
                      />
                    </div>
                    <div className="max-h-[48vh] overflow-y-auto px-2 pb-3">
                      <button
                        type="button"
                        onClick={() => setDraftFamiliaId("")}
                        className={`mb-1 w-full rounded-xl px-3 py-3 text-left text-sm font-black ${
                          !draftFamiliaId
                            ? "bg-slate-950 text-white"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        Sin familia
                      </button>
                      {resultados.map((familia) => (
                        <button
                          key={familia.id}
                          type="button"
                          onClick={() => setDraftFamiliaId(familia.id)}
                          className={`mb-1 flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left ${
                            String(draftFamiliaId) === String(familia.id)
                              ? "bg-cyan-50 text-cyan-800 ring-1 ring-cyan-200"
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
                          {String(draftFamiliaId) === String(familia.id) && (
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
                        value={nombreFamilia}
                        onChange={(event) => setNombreFamilia(event.target.value)}
                        placeholder="Ej. Familia Hernández"
                        className={inputClass}
                      />
                    </label>
                    <p className="mt-2 text-xs font-semibold text-slate-500">
                      La familia se creará junto con la relación y los roles configurados.
                    </p>
                  </div>
                )}
              </div>

              <div className="overflow-y-auto p-5">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">
                    Relación / tipo *
                  </span>
                  <select
                    value={draftRelacionId}
                    disabled={!modoCrear && !draftFamiliaId}
                    onChange={(event) => setDraftRelacionId(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">Seleccionar desde catálogo…</option>
                    {relaciones.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nombre}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="mt-5">
                  <p className="text-xs font-black uppercase text-slate-500">
                    Roles que cumplirá
                  </p>
                  <div className="mt-2 grid gap-2">
                    {[
                      ["es_principal", "Miembro principal", "Referencia principal dentro del grupo familiar."],
                      ["es_responsable_pago", "Responsable de pago", "Puede asumir cobros y cuentas por cobrar de la familia."],
                      ["es_contacto_emergencia", "Contacto de emergencia", "Sus datos llenarán automáticamente el contacto de emergencia."],
                      ["puede_retirar", "Puede retirar", "Está autorizado para retirar al paciente."],
                    ].map(([key, label, description]) => (
                      <label
                        key={key}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                          draftRoles[key]
                            ? "border-cyan-300 bg-cyan-50"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={draftRoles[key]}
                          disabled={!modoCrear && !draftFamiliaId}
                          onChange={(event) =>
                            setDraftRoles((current) => ({
                              ...current,
                              [key]: event.target.checked,
                            }))
                          }
                          className="mt-1 h-4 w-4 accent-cyan-600"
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
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700"
              >
                Cancelar
              </button>

              {modoCrear ? (
                <button
                  type="button"
                  disabled={
                    saving || !nombreFamilia.trim() || !draftRelacionId
                  }
                  onClick={crearYSeleccionar}
                  className="h-10 rounded-xl bg-slate-950 px-5 text-xs font-black text-white disabled:opacity-40"
                >
                  {saving ? "Creando…" : "Crear y guardar vínculo"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={
                    saving ||
                    (draftFamiliaId && !draftRelacionId)
                  }
                  onClick={guardarConfiguracion}
                  className="h-10 rounded-xl bg-slate-950 px-5 text-xs font-black text-white disabled:opacity-40"
                >
                  Guardar configuración
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function FamiliaResumen({ detalle }) {
  const principales = (detalle?.miembros || []).filter((miembro) => {
    const relacion = normalizar(miembro.relacion_nombre || miembro.relacion_texto);
    return (
      relacion.includes("madre") ||
      relacion.includes("mama") ||
      relacion.includes("padre") ||
      relacion.includes("papa")
    );
  });

  if (!detalle?.familia) return null;

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-black text-slate-900">{detalle.familia.nombre}</p>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            {[detalle.familia.codigo, detalle.familia.domicilio].filter(Boolean).join(" · ") || "Sin domicilio registrado"}
          </p>
        </div>
        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-black text-slate-600">
          {detalle.miembros.length} miembro{detalle.miembros.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {principales.length > 0 ? (
          principales.map((miembro) => (
            <div key={miembro.id} className="rounded-xl border border-slate-200 bg-white px-3 py-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-cyan-700">
                {miembro.relacion_nombre || miembro.relacion_texto || "Familiar"}
              </p>
              <p className="mt-1 text-sm font-black text-slate-900">
                {miembro.nombre || "Sin nombre"}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                {primero(miembro.celular, miembro.telefono, miembro.correo, "Sin datos de contacto")}
              </p>
            </div>
          ))
        ) : (
          <div className="md:col-span-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-4 text-xs font-bold text-slate-500">
            Todavía no se han identificado mamá o papá dentro de esta familia.
          </div>
        )}
      </div>
    </div>
  );
}

export default function FamiliaContactosTab({
  contactosExpediente,
  setContactosExpediente,
  contactos,
  familias,
  setFamilias,
  expediente,
  setExpediente,
  empresaId,
  pacienteId,
  usuarioId,
  relaciones = [],
}) {
  const [familiaDetalle, setFamiliaDetalle] = useState(null);
  const [loadingFamilia, setLoadingFamilia] = useState(false);
  const [savingFamilia, setSavingFamilia] = useState(false);
  const [error, setError] = useState("");

  const get = (type) => contactosExpediente.find((item) => item.tipo === type);

  const setType = (type, next) =>
    setContactosExpediente((current) => [
      ...current.filter((item) => item.tipo !== type),
      { ...next, tipo: type },
    ]);

  const selectedFamiliaId = expediente.metadata?.familia_id || "";
  const selectedRelacionId = expediente.metadata?.familia_relacion_catalogo_id || "";
  const selectedRoles = {
    es_principal: Boolean(expediente.metadata?.familia_es_principal),
    es_responsable_pago: Boolean(expediente.metadata?.familia_es_responsable_pago),
    es_contacto_emergencia: Boolean(expediente.metadata?.familia_es_contacto_emergencia),
    puede_retirar: Boolean(expediente.metadata?.familia_puede_retirar),
  };

  useEffect(() => {
    let cancelled = false;

    if (!selectedFamiliaId) {
      setFamiliaDetalle(null);
      return;
    }

    setLoadingFamilia(true);
    setError("");

    fetchFamiliaDetalle(selectedFamiliaId)
      .then((data) => {
        if (cancelled) return;
        setFamiliaDetalle(data);

        const emergencia = data.miembros.find(
          (miembro) => miembro.es_contacto_emergencia
        );

        if (emergencia) {
          const current = get("emergencia") || EMPTY("emergencia");
          const mapped = {
            contacto_id: emergencia.contacto_id || "",
            nombre_manual: emergencia.nombre || "",
            telefono_manual: emergencia.telefono || "",
            celular_manual: emergencia.celular || "",
            correo_manual: emergencia.correo || "",
            relacion:
              emergencia.relacion_nombre ||
              emergencia.relacion_texto ||
              "",
          };

          setType("emergencia", {
            ...current,
            ...mapped,
            es_principal: true,
          });
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingFamilia(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedFamiliaId]);

  // Estas actualizaciones se ejecutan consecutivamente al confirmar el modal.
  // Usamos la forma funcional para que cada cambio parta del estado más reciente
  // y no restaure accidentalmente la familia anterior.
  const seleccionarFamilia = (familiaId) => {
    setExpediente((current) => ({
      ...current,
      metadata: {
        ...(current.metadata || {}),
        familia_id: familiaId || null,
        familia_relacion_catalogo_id: familiaId
          ? current.metadata?.familia_relacion_catalogo_id || null
          : null,
      },
    }));
  };

  const seleccionarRelacion = (relacionCatalogoId) => {
    setExpediente((current) => ({
      ...current,
      metadata: {
        ...(current.metadata || {}),
        familia_relacion_catalogo_id: relacionCatalogoId || null,
      },
    }));
  };

  const seleccionarRoles = (roles) => {
    setExpediente((current) => ({
      ...current,
      metadata: {
        ...(current.metadata || {}),
        familia_es_principal: Boolean(roles?.es_principal),
        familia_es_responsable_pago: Boolean(roles?.es_responsable_pago),
        familia_es_contacto_emergencia: Boolean(roles?.es_contacto_emergencia),
        familia_puede_retirar: Boolean(roles?.puede_retirar),
      },
    }));
  };

  const crearRapida = async ({ nombre, relacionCatalogoId, roles }) => {
    if (!empresaId) {
      setError("Seleccioná una empresa para crear la familia.");
      return null;
    }

    setSavingFamilia(true);
    setError("");

    try {
      const created = await crearFamiliaRapida({
        empresaId,
        pacienteId,
        usuarioId,
        nombre,
        relacionCatalogoId,
        roles,
      });

      setFamilias((current) =>
        [...current, created].sort((a, b) =>
          String(a.nombre || "").localeCompare(String(b.nombre || ""), "es")
        )
      );
      setExpediente((current) => ({
        ...current,
        metadata: {
          ...(current.metadata || {}),
          familia_id: created.id,
          familia_relacion_catalogo_id: relacionCatalogoId,
          familia_es_principal: Boolean(roles?.es_principal),
          familia_es_responsable_pago: Boolean(roles?.es_responsable_pago),
          familia_es_contacto_emergencia: Boolean(roles?.es_contacto_emergencia),
          familia_puede_retirar: Boolean(roles?.puede_retirar),
        },
      }));
      return created;
    } catch (createError) {
      setError(createError.message);
      return null;
    } finally {
      setSavingFamilia(false);
    }
  };

  return (
    <div className="grid gap-5">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
          {error}
        </div>
      )}

      <SectionCard
        title="Familia del paciente"
        description="Buscá una familia existente o creala sin salir del expediente."
      >
        <FamiliaSelector
          familias={familias}
          selectedId={selectedFamiliaId}
          onSelect={seleccionarFamilia}
          onCreate={crearRapida}
          relaciones={relaciones}
          relacionIdActual={selectedRelacionId}
          onRelacionChange={seleccionarRelacion}
          rolesActuales={selectedRoles}
          onRolesChange={seleccionarRoles}
          saving={savingFamilia}
        />

        {loadingFamilia ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs font-black text-slate-400">
            Cargando información familiar…
          </div>
        ) : (
          <FamiliaResumen detalle={familiaDetalle} />
        )}
      </SectionCard>

      <ContactBlock
        title="Contacto de emergencia"
        type="emergencia"
        value={get("emergencia")}
        contacts={contactos}
        onChange={(value) => setType("emergencia", value)}
        showRelation
        relaciones={relaciones}
      />

      <ContactBlock
        title="Datos del pediatra"
        type="pediatra"
        value={get("pediatra")}
        contacts={contactos}
        onChange={(value) => setType("pediatra", value)}
        showRelation={false}
      />

      <ContactBlock
        title="Referido por"
        type="referido_por"
        value={get("referido_por")}
        contacts={contactos}
        onChange={(value) => setType("referido_por", value)}
        showRelation={false}
      />
    </div>
  );
}
