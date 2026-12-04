import { useMemo, useState } from "react";
import ModalShell from "./ModalShell";

function contactName(contact) {
  return (
    contact?.nombre_comercial ||
    contact?.razon_social ||
    contact?.nombre ||
    [contact?.nombres, contact?.apellidos].filter(Boolean).join(" ") ||
    "Contacto sin nombre"
  );
}

function contactEmail(contact) {
  return contact?.correo || contact?.email || contact?.email_principal || "";
}

export default function ProveedorPicker({
  contacts = [],
  value,
  onChange,
  onCreateContact,
  disabled = false,
}) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalQuery, setModalQuery] = useState("");

  const selected =
    contacts.find((item) => String(item.id) === String(value)) || null;

  const filterContacts = (searchValue) => {
    const q = searchValue.trim().toLowerCase();

    return contacts.filter((contact) => {
      if (!q) return true;

      return [
        contactName(contact),
        contactEmail(contact),
        contact?.nit,
        contact?.dui,
        contact?.telefono,
        contact?.celular,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  };

  const matches = useMemo(
    () => filterContacts(query).slice(0, 6),
    [contacts, query]
  );

  const modalMatches = useMemo(
    () => filterContacts(modalQuery),
    [contacts, modalQuery]
  );

  const choose = (contact) => {
    onChange?.({
      id: contact.id,
      nombre: contactName(contact),
      correo: contactEmail(contact),
      raw: contact,
    });

    setQuery("");
    setFocused(false);
    setModalOpen(false);
  };

  return (
    <>
      <div className="relative">
        <label className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
          Proveedor / vendedor
        </label>

        <div className="relative">
          <span className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-xs text-slate-400">
            ⌕
          </span>

          <input
            disabled={disabled}
            value={focused ? query : selected ? contactName(selected) : query}
            onFocus={() => {
              setFocused(true);
              setQuery("");
            }}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar proveedor..."
            className="h-9 w-full border-0 bg-transparent pl-4 pr-7 text-sm font-medium text-slate-800 outline-none shadow-none transition placeholder:text-slate-400 focus:border-0 focus:ring-0 disabled:text-slate-400" 
            style={{ border: "none", borderRadius: 0, boxShadow: "none" }}
          />

          {selected && !disabled && (
            <button
              type="button"
              onClick={() =>
                onChange?.({ id: null, nombre: "", correo: "", raw: null })
              }
              className="absolute right-0 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400 hover:text-rose-500"
              aria-label="Quitar proveedor"
            >
              ×
            </button>
          )}
        </div>

        {focused && !disabled && (
          <>
            <button
              type="button"
              className="fixed inset-0 z-30 cursor-default"
              onClick={() => setFocused(false)}
              aria-label="Cerrar sugerencias"
            />

            <div className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
              <div className="max-h-52 overflow-y-auto py-1">
                {matches.map((contact) => (
                  <button
                    key={contact.id}
                    type="button"
                    onClick={() => choose(contact)}
                    className="block w-full px-3 py-2 text-left transition hover:bg-slate-50"
                  >
                    <span className="block truncate text-[13px] font-medium leading-5 text-slate-800">
                      {contactName(contact)}
                    </span>
                    <span className="block truncate text-[11px] font-normal leading-4 text-slate-400">
                      {contactEmail(contact) || "Sin correo registrado"}
                    </span>
                  </button>
                ))}

                {!matches.length && (
                  <p className="px-3 py-4 text-center text-xs font-medium text-slate-400">
                    No se encontraron contactos.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setFocused(false);
                    setModalOpen(true);
                  }}
                  className="rounded-md px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-white hover:text-slate-900"
                >
                  Ver todos
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFocused(false);
                    onCreateContact?.();
                  }}
                  className="rounded-md px-2.5 py-1.5 text-[11px] font-semibold text-cyan-700 transition hover:bg-cyan-50"
                >
                  + Crear contacto
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <ModalShell
        open={modalOpen}
        title="Seleccionar proveedor"
        subtitle="Buscá por nombre, correo, NIT, DUI o teléfono."
        onClose={() => setModalOpen(false)}
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                onCreateContact?.();
              }}
              className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white"
            >
              + Crear contacto
            </button>
          </div>
        }
      >
        <input
          autoFocus
          value={modalQuery}
          onChange={(event) => setModalQuery(event.target.value)}
          placeholder="Buscar contactos..."
          className="mb-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100"
        />

        <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
          {modalMatches.map((contact) => (
            <button
              key={contact.id}
              type="button"
              onClick={() => choose(contact)}
              className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition hover:bg-slate-50"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-800">
                  {contactName(contact)}
                </span>
                <span className="block truncate text-xs font-normal text-slate-400">
                  {contactEmail(contact) || "Sin correo registrado"}
                </span>
              </span>

              <span className="shrink-0 text-[11px] font-semibold text-cyan-700">
                Seleccionar
              </span>
            </button>
          ))}

          {!modalMatches.length && (
            <p className="px-4 py-8 text-center text-sm font-medium text-slate-400">
              No se encontraron contactos.
            </p>
          )}
        </div>
      </ModalShell>
    </>
  );
}
