import { useMemo, useState } from "react";
import ModalShell from "./ModalShell";

function recordName(record) {
  return (
    record.nombre_completo ||
    record.nombre ||
    record.nombre_comercial ||
    [record.nombres, record.apellidos].filter(Boolean).join(" ") ||
    "Sin nombre"
  );
}

export default function ReservaParaPicker({
  value,
  contacts = [],
  patients = [],
  onChange,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [tipo, setTipo] = useState(value?.tipo || "paciente");
  const [query, setQuery] = useState("");

  const source = tipo === "paciente" ? patients : contacts;

  const matches = useMemo(() => {
    const q = query.toLowerCase().trim();

    return source.filter((item) => {
      if (!q) return true;
      return [
        recordName(item),
        item.codigo,
        item.correo_electronico,
        item.correo,
        item.dui,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [source, query]);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="min-w-[135px] border-b border-slate-200 bg-transparent px-0 py-2 text-left text-xs font-medium text-slate-700 hover:border-slate-400 disabled:text-slate-400"
      >
        {value?.nombre || "Sin reserva"}
      </button>

      <ModalShell
        open={open}
        title="Reservar producto para"
        subtitle="Podés reservarlo para un paciente o para un contacto."
        onClose={() => setOpen(false)}
        maxWidth="max-w-2xl"
      >
        <div className="mb-3 flex gap-2">
          {[
            ["paciente", "Paciente"],
            ["contacto", "Contacto"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTipo(id);
                setQuery("");
              }}
              className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                tipo === id
                  ? "bg-slate-950 text-white"
                  : "border border-slate-200 text-slate-600"
              }`}
            >
              {label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              onChange?.({
                tipo: null,
                id: null,
                nombre: "",
                origen: null,
              });
              setOpen(false);
            }}
            className="ml-auto px-2 py-2 text-xs font-semibold text-rose-500"
          >
            Quitar reserva
          </button>
        </div>

        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`Buscar ${tipo}...`}
          className="mb-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-cyan-400"
        />

        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {matches.map((record) => (
            <button
              key={record._key || `${record._origen || tipo}-${record.id}`}
              type="button"
              onClick={() => {
                onChange?.({
                  tipo,
                  id: record.id,
                  nombre: recordName(record),
                  origen: record._origen || null,
                });
                setOpen(false);
              }}
              className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-slate-50"
            >
              <span className="text-sm font-medium text-slate-700">
                {recordName(record)}
              </span>

              {tipo === "paciente" && record._origen && (
                <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-semibold uppercase text-slate-500">
                  {record._origen === "erp_clinica" ? "Clínica" : "Montekido"}
                </span>
              )}
            </button>
          ))}

          {!matches.length && (
            <p className="px-4 py-8 text-center text-sm text-slate-400">
              No hay resultados.
            </p>
          )}
        </div>
      </ModalShell>
    </>
  );
}
