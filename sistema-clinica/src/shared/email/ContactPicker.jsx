import { useEffect, useRef, useState } from "react";
import { contactoCorreoService } from "./services/contactoCorreoService";
import ContactQuickCreateModal from "./ContactQuickCreateModal";

export default function ContactPicker({
  label,
  value = [],
  onAdd,
  onRemove,
  empresaId,
  supabase,
  searchUsers,
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const timer = useRef(null);
  const rootRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    clearTimeout(timer.current);
    if (!open) return undefined;

    timer.current = setTimeout(async () => {
      try {
        const contactsPromise = contactoCorreoService.search(
          supabase,
          empresaId,
          query
        );

        const usersPromise =
          typeof searchUsers === "function"
            ? Promise.resolve(searchUsers(query, empresaId))
            : Promise.resolve([]);

        const [contacts, users] = await Promise.all([
          contactsPromise,
          usersPromise,
        ]);

        const normalizedUsers = (users || []).map((user) => ({
          id: `usuario:${user.id || user.email}`,
          nombre: user.nombre || user.name || user.email,
          email: user.email || user.correo_electronico || user.correo,
          correo_electronico:
            user.email || user.correo_electronico || user.correo,
          tipo_origen: "usuario",
        }));

        const normalizedContacts = (contacts || []).map((contact) => ({
          ...contact,
          email: contact.correo_electronico,
          tipo_origen: "contacto",
        }));

        // No se eliminan resultados por correo repetido. En el ERP puede haber
        // varios contactos diferentes que comparten una misma dirección (por
        // ejemplo, una familia, una empresa o una recepción administrativa).
        const merged = [...normalizedUsers, ...normalizedContacts]
          .filter((item) => item.email);

        setResults(merged);
      } catch (error) {
        console.error("No se pudieron buscar destinatarios:", error);
        setResults([]);
      }
    }, 180);

    return () => clearTimeout(timer.current);
  }, [query, open, empresaId, supabase, searchUsers, value]);

  const select = (row) => {
    onAdd?.({
      id: row.id,
      nombre: row.nombre || row.razon_social || row.email,
      email: row.email || row.correo_electronico,
      tipo_origen: row.tipo_origen || "contacto",
    });
    setQuery("");
    setOpen(false);
  };

  const grouped = {
    usuario: results.filter((row) => row.tipo_origen === "usuario"),
    contacto: results.filter((row) => row.tipo_origen !== "usuario"),
  };

  const renderGroup = (title, rows) => {
    if (!rows.length) return null;

    return (
      <div className="ec-result-group">
        <div className="ec-result-group-title">{title}</div>
        {rows.map((row) => (
          <button
            type="button"
            key={`${row.tipo_origen}:${row.id}:${row.email}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => select(row)}
          >
            <strong>{row.nombre || row.razon_social || "Sin nombre"}</strong>
            <span>{row.email || row.correo_electronico}</span>
          </button>
        ))}
      </div>
    );
  };

  return (
    <>
      <div className="ec-recipient-row" ref={rootRef}>
        <span className="ec-recipient-label">{label}</span>

        <div
          className="ec-token-input"
          onClick={() => {
            setOpen(true);
            inputRef.current?.focus();
          }}
        >
          {value.map((item) => (
            <span className="ec-token" key={`${item.tipo_origen || "destinatario"}:${item.id || item.email}`}>
              {item.nombre}
              <small>{item.email}</small>
              <button
                type="button"
                aria-label={`Quitar ${item.nombre || item.email}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onRemove?.(item);
                }}
              >
                ×
              </button>
            </span>
          ))}

          <input
            ref={inputRef}
            value={query}
            placeholder={value.length ? "" : "Escribí un nombre o correo"}
            onFocus={() => setOpen(true)}
            onChange={(event) => setQuery(event.target.value)}
          />

          {open && (
            <div
              className="ec-dropdown"
              onPointerDown={(event) => event.stopPropagation()}
            >
              {renderGroup("Usuarios", grouped.usuario)}
              {renderGroup("Contactos", grouped.contacto)}

              {!results.length && query.trim() && (
                <div className="ec-empty-results">
                  No se encontraron destinatarios.
                </div>
              )}

              <button
                type="button"
                className="ec-create"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setOpen(false);
                  setCreating(true);
                }}
              >
                ＋ Crear contacto rápido
              </button>
            </div>
          )}
        </div>
      </div>

      <ContactQuickCreateModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={select}
        supabase={supabase}
        empresaId={empresaId}
      />
    </>
  );
}
