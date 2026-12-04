import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../../../../supabaseClient";

const EMPTY_FORM = {
  nombre: "", imagen_url: "", referencia: "", codigo_barras: "", tipo_producto: "bien_fisico",
  se_puede_vender: true, se_puede_comprar: true, se_puede_usar_como_gasto: false,
  precio_venta: "", impuesto_venta_id: "", impuesto_venta_ids: [], costo: "", impuesto_compra_id: "", impuesto_compra_ids: [],
  politica_facturacion: "cantidad_facturada", categoria_id: "", unidad_medida_id: "",
  bodega_predeterminada_id: "", cuenta_ingreso_id: "", cuenta_gasto_costo_id: "",
  cuenta_inventario_id: "", cuenta_costo_id: "", cuenta_gasto_id: "", precio_editable: false, activo: true,
};

function getEan13CheckDigit(firstTwelveDigits) {
  const digits = String(firstTwelveDigits).replace(/\D/g, "").slice(0, 12).padStart(12, "0");
  const sum = digits.split("").reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);
  return String((10 - (sum % 10)) % 10);
}
function createInternalEan13() {
  const base = `${Date.now()}${Math.floor(Math.random() * 1000)}`.replace(/\D/g, "").slice(-12).padStart(12, "0");
  return `${base}${getEan13CheckDigit(base)}`;
}
function nullable(value) { return value === "" || value === undefined ? null : value; }
function money(value) { const number = Number(value); return Number.isFinite(number) ? number : 0; }
function normalize(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function Field({ label, children, required = false, hint }) {
  return <label style={styles.field}><span style={styles.label}>{label}{required ? " *" : ""}</span>{children}{hint ? <span style={styles.hint}>{hint}</span> : null}</label>;
}

function UseCard({ title, description, checked, onChange }) {
  return (
    <button
      type="button"
      style={{ ...styles.useCard, ...(checked ? styles.useCardActive : {}) }}
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
    >
      <span style={{ ...styles.useIcon, ...(checked ? styles.useIconActive : {}) }}>{checked ? "✓" : ""}</span>
      <span style={styles.useTextWrap}>
        <strong style={styles.useTitle}>{title}</strong>
        <span style={styles.useDescription}>{description}</span>
      </span>
    </button>
  );
}

function RelationModal({ open, title, singular, options, value, onSelect, onClose, onCreate, creating }) {
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setNewName("");
    setShowCreate(false);
  }, [open]);

  const filtered = useMemo(() => {
    const term = normalize(query);
    if (!term) return options;
    return options.filter((item) => normalize(`${item.nombre || ""} ${item.codigo || item.codigo_mh || ""} ${item.simbolo || ""}`).includes(term));
  }, [options, query]);

  if (!open || typeof document === "undefined") return null;

  const create = async () => {
    const name = newName.trim();
    if (!name) return;
    const created = await onCreate(name);
    if (created) {
      onSelect(created.id);
      onClose();
    }
  };

  return createPortal(
    <div style={styles.modalBackdrop} onMouseDown={onClose}>
      <section style={styles.modal} onMouseDown={(event) => event.stopPropagation()}>
        <header style={styles.modalHeader}>
          <div>
            <p style={styles.modalEyebrow}>SELECCIONAR</p>
            <h2 style={styles.modalTitle}>{title}</h2>
          </div>
          <button type="button" style={styles.modalClose} onClick={onClose}>×</button>
        </header>

        <div style={styles.modalToolbar}>
          <div style={styles.modalSearchWrap}>
            <span style={styles.searchIcon}>⌕</span>
            <input autoFocus style={styles.modalSearch} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Buscar ${singular.toLowerCase()}...`} />
          </div>
          <button type="button" style={styles.quickCreateButton} onClick={() => setShowCreate((current) => !current)}>+ Crear {singular.toLowerCase()}</button>
        </div>

        {showCreate ? (
          <div style={styles.quickCreatePanel}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <span style={styles.label}>NOMBRE DE {singular.toUpperCase()}</span>
              <input style={{ ...styles.input, marginTop: 5 }} value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); create(); } }} placeholder={`Escribí el nombre de ${singular.toLowerCase()}`} />
            </div>
            <button type="button" style={styles.createConfirmButton} disabled={creating || !newName.trim()} onClick={create}>{creating ? "Creando..." : "Crear y seleccionar"}</button>
          </div>
        ) : null}

        <div style={styles.modalList}>
          {filtered.length ? filtered.map((item) => (
            <button key={item.id} type="button" style={{ ...styles.modalOption, ...(String(value || "") === String(item.id) ? styles.modalOptionSelected : {}) }} onClick={() => { onSelect(item.id); onClose(); }}>
              <span style={styles.optionAvatar}>{String(item.nombre || "?").charAt(0).toUpperCase()}</span>
              <span style={styles.optionMain}>
                <strong style={styles.optionName}>{item.nombre}</strong>
                <span style={styles.optionMeta}>{[item.codigo || item.codigo_mh, item.simbolo, item.tipo_ubicacion].filter(Boolean).join(" · ") || "Registro disponible"}</span>
              </span>
              {String(value || "") === String(item.id) ? <span style={styles.selectedMark}>✓</span> : null}
            </button>
          )) : <div style={styles.emptyState}>No se encontraron resultados.</div>}
        </div>
      </section>
    </div>,
    document.body,
  );
}

function RelationPicker({ label, value, onChange, options = [], placeholder, modalTitle, singular, onCreate }) {
  const [open, setOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const rootRef = useRef(null);

  const selected = options.find((item) => String(item.id) === String(value || ""));
  const filtered = useMemo(() => {
    const term = normalize(query);
    const source = term
      ? options.filter((item) => normalize(`${item.nombre || ""} ${item.codigo || item.codigo_mh || ""} ${item.simbolo || ""}`).includes(term))
      : options;
    return source.slice(0, 5);
  }, [options, query]);

  useEffect(() => {
    if (!open) return undefined;

    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };

    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  useEffect(() => {
    if (!open) setQuery(selected?.nombre || "");
  }, [open, selected?.nombre]);

  const create = async (name) => {
    setCreating(true);
    try { return await onCreate(name); }
    finally { setCreating(false); }
  };

  return (
    <Field label={label}>
      <div ref={rootRef} style={styles.relationRoot}>
        <div style={{ ...styles.relationInputWrap, ...(open ? styles.relationInputWrapOpen : {}) }}>
          <span style={styles.relationSearchIcon}>⌕</span>
          <input
            style={styles.relationInput}
            value={open ? query : (selected?.nombre || "")}
            placeholder={placeholder}
            onFocus={() => { setQuery(""); setOpen(true); }}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          />
          {value ? <button type="button" style={styles.clearRelation} onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(""); setQuery(""); }}>×</button> : null}
          <button type="button" style={styles.relationArrow} onMouseDown={(e) => e.preventDefault()} onClick={() => { setQuery(""); setOpen((current) => !current); }}>{open ? "⌃" : "⌄"}</button>
        </div>

        {open ? (
          <div style={styles.suggestionMenu}>
            <div style={styles.suggestionLabel}>SUGERENCIAS</div>
            {filtered.length ? filtered.map((item) => (
              <button key={item.id} type="button" style={{ ...styles.suggestionOption, ...(String(value || "") === String(item.id) ? styles.suggestionOptionSelected : {}) }} onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(item.id); setQuery(item.nombre); setOpen(false); }}>
                <span style={styles.suggestionAvatar}>{String(item.nombre || "?").charAt(0).toUpperCase()}</span>
                <span style={styles.suggestionText}>
                  <strong>{item.nombre}</strong>
                  <small>{[item.codigo || item.codigo_mh, item.simbolo].filter(Boolean).join(" · ") || "Disponible"}</small>
                </span>
                {String(value || "") === String(item.id) ? <span style={styles.selectedMark}>✓</span> : null}
              </button>
            )) : <div style={styles.suggestionEmpty}>No hay coincidencias.</div>}
            <div style={styles.suggestionFooter}>
              <button type="button" style={styles.viewMoreButton} onMouseDown={(e) => e.preventDefault()} onClick={() => { setOpen(false); setModalOpen(true); }}>Ver más</button>
              <button type="button" style={styles.createInlineButton} onMouseDown={(e) => e.preventDefault()} onClick={() => { setOpen(false); setModalOpen(true); }}>+ Crear</button>
            </div>
          </div>
        ) : null}
      </div>

      <RelationModal
        open={modalOpen}
        title={modalTitle}
        singular={singular}
        options={options}
        value={value}
        onSelect={onChange}
        onClose={() => setModalOpen(false)}
        onCreate={create}
        creating={creating}
      />
    </Field>
  );
}


const TAX_CALCULATIONS = [
  { value: "porcentaje", label: "Porcentaje" },
  { value: "fijo", label: "Impuesto fijo" },
];

const TAX_TYPES = [
  { value: "ventas", label: "Ventas" },
  { value: "compras", label: "Compras" },
  { value: "ninguno", label: "Ninguno" },
  { value: "ambos", label: "Ambos" },
];

const TAX_SCOPES = [
  { value: "todos", label: "Bienes y servicios" },
  { value: "servicios", label: "Solo para servicios" },
  { value: "bienes", label: "Solo para bienes" },
];

const TAX_PRICE_INCLUDED = [
  { value: "predeterminado", label: "Predeterminado" },
  { value: "incluido", label: "Incluido en el precio" },
  { value: "no_incluido", label: "No incluido en el precio" },
];

const TAX_COUNTRIES = [
  { value: "", label: "Todos los países", name: null },
  { value: "SV", label: "El Salvador", name: "El Salvador" },
  { value: "GT", label: "Guatemala", name: "Guatemala" },
  { value: "HN", label: "Honduras", name: "Honduras" },
  { value: "NI", label: "Nicaragua", name: "Nicaragua" },
  { value: "CR", label: "Costa Rica", name: "Costa Rica" },
  { value: "PA", label: "Panamá", name: "Panamá" },
  { value: "BZ", label: "Belice", name: "Belice" },
  { value: "MX", label: "México", name: "México" },
  { value: "US", label: "Estados Unidos", name: "Estados Unidos" },
  { value: "CO", label: "Colombia", name: "Colombia" },
  { value: "ES", label: "España", name: "España" },
  { value: "OTRO", label: "Otro país", name: "Otro país" },
];

function companyName(company) {
  return company?.nombre_comercial || company?.razon_social || company?.nombre || company?.empresa || "Empresa";
}

function taxAmountLabel(tax) {
  const amount = Number(tax?.importe || 0);
  return tax?.calculo === "porcentaje" ? `${amount.toFixed(2)}%` : `$${amount.toFixed(2)}`;
}

function DropdownButton({ label, value, onChange, options = [], placeholder = "Seleccionar" }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const selected = options.find((item) => String(item.value) === String(value ?? ""));

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <Field label={label}>
      <div ref={rootRef} style={styles.dropdownRoot}>
        <button
          type="button"
          style={{ ...styles.dropdownButton, ...(open ? styles.dropdownButtonOpen : {}) }}
          onClick={() => setOpen((current) => !current)}
        >
          <span style={{ color: selected ? "#15233a" : "#8a99ad" }}>
            {selected?.label || placeholder}
          </span>
          <span style={{ ...styles.dropdownChevron, transform: open ? "rotate(180deg)" : "rotate(0deg)" }}>⌄</span>
        </button>

        {open ? (
          <div style={styles.dropdownMenu}>
            {options.map((item) => (
              <button
                key={String(item.value)}
                type="button"
                style={{
                  ...styles.dropdownOption,
                  ...(String(item.value) === String(value ?? "") ? styles.dropdownOptionActive : {}),
                }}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
              >
                <span>{item.label}</span>
                {String(item.value) === String(value ?? "") ? <span>✓</span> : null}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </Field>
  );
}

function TaxCreateModal({
  open,
  purpose,
  companies,
  fiscalPositions,
  empresaId,
  onClose,
  onCreated,
}) {
  const [form, setForm] = useState({
    nombre: "",
    calculo: "porcentaje",
    importe: "",
    tipo_impuesto: purpose === "compra" ? "compras" : "ventas",
    posicion_fiscal_id: "",
    descripcion: "",
    ambito: "todos",
    pais_codigo: "",
    incluido_precio: "predeterminado",
    companias: empresaId ? [empresaId] : [],
  });
  const [savingTax, setSavingTax] = useState(false);
  const [taxError, setTaxError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({
      nombre: "",
      calculo: "porcentaje",
      importe: "",
      tipo_impuesto: purpose === "compra" ? "compras" : "ventas",
      posicion_fiscal_id: "",
      descripcion: "",
      ambito: "todos",
      pais_codigo: "",
      incluido_precio: "predeterminado",
      companias: empresaId ? [empresaId] : [],
    });
    setTaxError("");
  }, [open, purpose, empresaId]);

  if (!open || typeof document === "undefined") return null;

  const toggleCompany = (id) => {
    setForm((current) => ({
      ...current,
      companias: current.companias.includes(id)
        ? current.companias.filter((companyId) => companyId !== id)
        : [...current.companias, id],
    }));
  };

  const saveTax = async () => {
    const name = form.nombre.trim();
    const amount = Number(form.importe);

    if (!name) return setTaxError("Ingresá el nombre del impuesto.");
    if (!Number.isFinite(amount) || amount < 0) return setTaxError("Ingresá un importe válido.");
    if (!form.companias.length) return setTaxError("Seleccioná al menos una compañía.");

    setSavingTax(true);
    setTaxError("");

    try {
      const country = TAX_COUNTRIES.find((item) => item.value === form.pais_codigo);
      const { data: authData } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .schema("erp_core")
        .from("impuestos")
        .insert({
          nombre: name,
          calculo: form.calculo,
          importe: amount,
          tipo_impuesto: form.tipo_impuesto,
          posicion_fiscal_id: form.posicion_fiscal_id || null,
          descripcion: form.descripcion.trim() || null,
          ambito: form.ambito,
          pais_codigo: form.pais_codigo || null,
          pais_nombre: country?.name || null,
          incluido_precio: form.incluido_precio,
          activo: true,
          creado_por: authData?.user?.id || null,
        })
        .select("*")
        .single();

      if (error) throw error;

      const { error: relationError } = await supabase
        .schema("erp_core")
        .from("impuesto_empresas")
        .insert(
          form.companias.map((companyId) => ({
            impuesto_id: data.id,
            empresa_id: companyId,
          })),
        );

      if (relationError) throw relationError;

      await onCreated({
        ...data,
        impuesto_empresas: form.companias.map((companyId) => ({ empresa_id: companyId })),
      });
      onClose();
    } catch (error) {
      console.error(error);
      setTaxError(error.message || "No se pudo crear el impuesto.");
    } finally {
      setSavingTax(false);
    }
  };

  return createPortal(
    <div style={styles.modalBackdrop} onMouseDown={() => !savingTax && onClose()}>
      <section style={{ ...styles.modal, width: "min(850px, 96vw)" }} onMouseDown={(event) => event.stopPropagation()}>
        <header style={styles.modalHeader}>
          <div>
            <p style={styles.modalEyebrow}>CONTABILIDAD · IMPUESTOS</p>
            <h2 style={styles.modalTitle}>Crear impuesto rápidamente</h2>
          </div>
          <button type="button" style={styles.modalClose} onClick={onClose} disabled={savingTax}>×</button>
        </header>

        <div style={styles.taxModalBody}>
          {taxError ? <div style={styles.errorBox}>{taxError}</div> : null}

          <div className="ai096-taxGrid3" style={styles.taxGrid3}>
            <Field label="Nombre del impuesto" required>
              <input
                autoFocus
                style={styles.input}
                value={form.nombre}
                onChange={(event) => setForm((current) => ({ ...current, nombre: event.target.value }))}
                placeholder="Ej. IVA 13%"
              />
            </Field>

            <DropdownButton
              label="Cálculo de impuestos"
              value={form.calculo}
              onChange={(value) => setForm((current) => ({ ...current, calculo: value }))}
              options={TAX_CALCULATIONS}
            />

            <Field label="Importe" required>
              <div style={styles.amountInputWrap}>
                <input
                  type="number"
                  min="0"
                  step="0.0001"
                  style={{ ...styles.input, paddingRight: 34 }}
                  value={form.importe}
                  onChange={(event) => setForm((current) => ({ ...current, importe: event.target.value }))}
                />
                <span style={styles.amountSuffix}>{form.calculo === "porcentaje" ? "%" : "$"}</span>
              </div>
            </Field>

            <DropdownButton
              label="Tipo de impuesto"
              value={form.tipo_impuesto}
              onChange={(value) => setForm((current) => ({ ...current, tipo_impuesto: value }))}
              options={TAX_TYPES}
            />

            <DropdownButton
              label="Posición fiscal"
              value={form.posicion_fiscal_id}
              onChange={(value) => setForm((current) => ({ ...current, posicion_fiscal_id: value }))}
              options={[
                { value: "", label: "Sin posición fiscal" },
                ...fiscalPositions.map((item) => ({ value: item.id, label: item.nombre })),
              ]}
            />

            <DropdownButton
              label="Ámbito del impuesto"
              value={form.ambito}
              onChange={(value) => setForm((current) => ({ ...current, ambito: value }))}
              options={TAX_SCOPES}
            />

            <DropdownButton
              label="País"
              value={form.pais_codigo}
              onChange={(value) => setForm((current) => ({ ...current, pais_codigo: value }))}
              options={TAX_COUNTRIES}
            />

            <DropdownButton
              label="Incluido en el precio"
              value={form.incluido_precio}
              onChange={(value) => setForm((current) => ({ ...current, incluido_precio: value }))}
              options={TAX_PRICE_INCLUDED}
            />
          </div>

          <Field label="Descripción">
            <textarea
              rows="3"
              style={styles.textarea}
              value={form.descripcion}
              onChange={(event) => setForm((current) => ({ ...current, descripcion: event.target.value }))}
              placeholder="Descripción o indicaciones internas del impuesto"
            />
          </Field>

          <section style={styles.companySection}>
            <div>
              <strong style={styles.companyTitle}>Compañías</strong>
              <p style={styles.companyDescription}>Seleccioná una o varias compañías donde estará disponible.</p>
            </div>

            <div className="ai096-companyGrid" style={styles.companyGrid}>
              {companies.map((company) => {
                const checked = form.companias.includes(company.id);
                return (
                  <button
                    key={company.id}
                    type="button"
                    style={{ ...styles.companyOption, ...(checked ? styles.companyOptionActive : {}) }}
                    onClick={() => toggleCompany(company.id)}
                  >
                    <span style={{ ...styles.companyCheck, ...(checked ? styles.companyCheckActive : {}) }}>✓</span>
                    <span>{companyName(company)}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <footer style={styles.taxModalFooter}>
          <button type="button" style={styles.cancelButtonModal} onClick={onClose} disabled={savingTax}>Cancelar</button>
          <button type="button" style={styles.saveButtonModal} onClick={saveTax} disabled={savingTax}>
            {savingTax ? "Creando..." : "Crear y seleccionar"}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

function TaxPicker({
  label,
  values = [],
  onChange,
  options = [],
  placeholder,
  purpose,
  companies,
  fiscalPositions,
  empresaId,
  onTaxCreated,
}) {
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestionPosition, setSuggestionPosition] = useState(null);
  const rootRef = useRef(null);

  const selectedValues = Array.isArray(values) ? values : [];
  const selectedTaxes = options.filter((item) => selectedValues.some((id) => String(id) === String(item.id)));

  const filtered = useMemo(() => {
    const term = normalize(query);
    const available = options.filter((item) => !selectedValues.some((id) => String(id) === String(item.id)));
    return (term
      ? available.filter((item) =>
          normalize(`${item.nombre || ""} ${item.descripcion || ""} ${taxAmountLabel(item)}`).includes(term)
        )
      : available
    ).slice(0, 5);
  }, [options, query, selectedValues]);

  useEffect(() => {
    if (!open) {
      setSuggestionPosition(null);
      return undefined;
    }

    const updatePosition = () => {
      const root = rootRef.current;
      if (!root) return;

      const rect = root.getBoundingClientRect();
      const margin = 12;
      const visibleRows = Math.max(1, filtered.length);
      const estimatedHeight = 34 + Math.min(visibleRows, 5) * 44 + 48;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUp =
        spaceBelow < estimatedHeight + margin &&
        spaceAbove > spaceBelow;

      const width = Math.min(
        Math.max(rect.width, 300),
        window.innerWidth - margin * 2
      );

      setSuggestionPosition({
        position: "fixed",
        zIndex: 10001,
        width,
        left: Math.min(
          Math.max(margin, rect.left),
          window.innerWidth - width - margin
        ),
        top: openUp
          ? Math.max(margin, rect.top - estimatedHeight - 6)
          : Math.min(
              rect.bottom + 6,
              window.innerHeight - estimatedHeight - margin
            ),
      });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, filtered.length]);

  const toggleTax = (id) => {
    const exists = selectedValues.some((value) => String(value) === String(id));
    onChange(exists
      ? selectedValues.filter((value) => String(value) !== String(id))
      : [...selectedValues, id]
    );
  };

  return (
    <Field label={label}>
      <div ref={rootRef} style={styles.taxPickerRoot}>
        <div style={{ ...styles.taxPickerInput, ...(open ? styles.relationInputWrapOpen : {}) }}>
          <div style={styles.taxChips}>
            {selectedTaxes.map((tax) => (
              <span key={tax.id} style={styles.taxChip}>
                <span>{tax.nombre}</span>
                <small>{taxAmountLabel(tax)}</small>
                <button
                  type="button"
                  style={styles.taxChipRemove}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => toggleTax(tax.id)}
                >
                  ×
                </button>
              </span>
            ))}

            <input
              style={styles.taxSearchInput}
              value={query}
              placeholder={selectedTaxes.length ? "Añadir otro..." : placeholder}
              onFocus={() => setOpen(true)}
              onChange={(event) => {
                setQuery(event.target.value);
                setOpen(true);
              }}
            />
          </div>

          <button
            type="button"
            style={styles.relationArrow}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setOpen((current) => !current)}
          >
            {open ? "⌃" : "⌄"}
          </button>
        </div>

        {open &&
          suggestionPosition &&
          typeof document !== "undefined"
            ? createPortal(
                <>
                  <button
                    type="button"
                    aria-label="Cerrar sugerencias de impuestos"
                    onClick={() => setOpen(false)}
                    style={styles.suggestionBackdrop}
                  />

                  <div
                    style={{
                      ...styles.suggestionMenu,
                      ...suggestionPosition,
                      top: suggestionPosition.top,
                      left: suggestionPosition.left,
                      right: "auto",
                    }}
                  >
                    <div style={styles.suggestionLabel}>SUGERENCIAS</div>

                    {filtered.length ? filtered.map((tax) => (
                      <button
                        key={tax.id}
                        type="button"
                        style={styles.suggestionOption}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          toggleTax(tax.id);
                          setQuery("");
                        }}
                      >
                        <span style={styles.taxSuggestionIcon}>%</span>
                        <span style={styles.suggestionText}>
                          <strong>{tax.nombre}</strong>
                          <small>
                            {taxAmountLabel(tax)} ·{" "}
                            {tax.tipo_impuesto === "ambos"
                              ? "Ventas y compras"
                              : tax.tipo_impuesto}
                          </small>
                        </span>
                        <span style={styles.taxAddMark}>+</span>
                      </button>
                    )) : (
                      <div style={styles.suggestionEmpty}>
                        No hay impuestos disponibles.
                      </div>
                    )}

                    <div style={styles.suggestionFooter}>
                      <button
                        type="button"
                        style={styles.viewMoreButton}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          setOpen(false);
                          setMoreOpen(true);
                        }}
                      >
                        Ver más
                      </button>

                      <button
                        type="button"
                        style={styles.createInlineButton}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          setOpen(false);
                          setCreateOpen(true);
                        }}
                      >
                        + Añadir rápido
                      </button>
                    </div>
                  </div>
                </>,
                document.body,
              )
            : null}
      </div>

      {moreOpen && typeof document !== "undefined" ? createPortal(
        <div style={styles.modalBackdrop} onMouseDown={() => setMoreOpen(false)}>
          <section style={styles.modal} onMouseDown={(event) => event.stopPropagation()}>
            <header style={styles.modalHeader}>
              <div>
                <p style={styles.modalEyebrow}>SELECCIONAR</p>
                <h2 style={styles.modalTitle}>{label}</h2>
              </div>
              <button type="button" style={styles.modalClose} onClick={() => setMoreOpen(false)}>×</button>
            </header>

            <div style={styles.modalToolbar}>
              <div style={styles.modalSearchWrap}>
                <span style={styles.searchIcon}>⌕</span>
                <input
                  autoFocus
                  style={styles.modalSearch}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar impuestos..."
                />
              </div>
              <button type="button" style={styles.quickCreateButton} onClick={() => {
                setMoreOpen(false);
                setCreateOpen(true);
              }}>
                + Añadir rápido
              </button>
            </div>

            <div style={styles.modalList}>
              {options
                .filter((tax) => !query.trim() || normalize(`${tax.nombre} ${tax.descripcion || ""} ${taxAmountLabel(tax)}`).includes(normalize(query)))
                .map((tax) => {
                  const checked = selectedValues.some((id) => String(id) === String(tax.id));
                  return (
                    <button
                      key={tax.id}
                      type="button"
                      style={{ ...styles.modalOption, ...(checked ? styles.modalOptionSelected : {}) }}
                      onClick={() => toggleTax(tax.id)}
                    >
                      <span style={styles.taxSuggestionIcon}>%</span>
                      <span style={styles.optionMain}>
                        <strong style={styles.optionName}>{tax.nombre}</strong>
                        <span style={styles.optionMeta}>{taxAmountLabel(tax)} · {tax.tipo_impuesto}</span>
                      </span>
                      <span style={{ ...styles.multiCheck, ...(checked ? styles.multiCheckActive : {}) }}>✓</span>
                    </button>
                  );
                })}
            </div>

            <footer style={styles.taxModalFooter}>
              <button type="button" style={styles.saveButtonModal} onClick={() => setMoreOpen(false)}>
                Listo · {selectedValues.length} seleccionado{selectedValues.length === 1 ? "" : "s"}
              </button>
            </footer>
          </section>
        </div>,
        document.body,
      ) : null}

      <TaxCreateModal
        open={createOpen}
        purpose={purpose}
        companies={companies}
        fiscalPositions={fiscalPositions}
        empresaId={empresaId}
        onClose={() => setCreateOpen(false)}
        onCreated={async (tax) => {
          await onTaxCreated(tax);
          onChange([...selectedValues, tax.id]);
        }}
      />
    </Field>
  );
}

function PriceEditableControl({ checked, onChange }) {
  return (
    <Field label="Precio editable">
      <button
        type="button"
        aria-pressed={checked}
        style={{ ...styles.priceEditableCard, ...(checked ? styles.priceEditableCardActive : {}) }}
        onClick={() => onChange(!checked)}
      >
        <span style={{ ...styles.priceEditableSwitch, ...(checked ? styles.priceEditableSwitchActive : {}) }}>
          <span style={{ ...styles.priceEditableKnob, ...(checked ? styles.priceEditableKnobActive : {}) }} />
        </span>
        <span style={styles.priceEditableText}>
          <strong>{checked ? "Se puede modificar" : "Precio fijo"}</strong>
          <small>{checked ? "Permitirá cambiar el precio al vender." : "Se usará el precio configurado."}</small>
        </span>
      </button>
    </Field>
  );
}

function CuentaProductoPicker({title,hint,value,onChange,options}) {
 const [query,setQuery]=useState(''),[open,setOpen]=useState(false),[modal,setModal]=useState(false),[page,setPage]=useState(0);
 const root=useRef(null),trigger=useRef(null),dialog=useRef(null);
 const selected=options.find(c=>c.id===value);
 const filtered=useMemo(()=>options.filter(c=>normalize(`${c.codigo} ${c.nombre} ${c.tipo||''}`).includes(normalize(query))),[options,query]);
 const pages=Math.max(1,Math.ceil(filtered.length/50)),current=Math.min(page,pages-1);
 const eligible=c=>c.activo&&c.admite_movimientos;
 const pick=c=>{if(!eligible(c))return;onChange(c.id);setOpen(false);setModal(false);setQuery('');trigger.current?.focus();};
 const close=()=>{setModal(false);trigger.current?.focus();};
 useEffect(()=>{if(!open)return;const away=e=>{if(!root.current?.contains(e.target))setOpen(false);};document.addEventListener('pointerdown',away);return()=>document.removeEventListener('pointerdown',away);},[open]);
 useEffect(()=>{if(!modal)return;const old=document.body.style.overflow;document.body.style.overflow='hidden';dialog.current?.querySelector('input')?.focus();
 const keys=e=>{if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const els=[...dialog.current.querySelectorAll('button:not(:disabled),input')];const first=els[0],last=els[els.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};document.addEventListener('keydown',keys);return()=>{document.body.style.overflow=old;document.removeEventListener('keydown',keys);};},[modal]);
 const accountButton=c=><button type="button" key={c.id} disabled={!eligible(c)} onClick={()=>pick(c)} title={!c.activo?'Cuenta inactiva':!c.admite_movimientos?'Cuenta de agrupación: seleccioná una cuenta de movimiento':undefined} style={{display:'block',width:'100%',textAlign:'left',padding:'10px 12px',border:0,borderBottom:'1px solid #edf4f1',borderRadius:6,background:c.id===value?'#D1FAE5':'white',color:eligible(c)?'#052E2B':'#7b8790',cursor:eligible(c)?'pointer':'not-allowed'}}><strong>{c.codigo}</strong> · {c.nombre}<small style={{display:'block',marginTop:3}}>{c.tipo||'Sin tipo'}{!c.activo?' · Inactiva':!c.admite_movimientos?' · Agrupación':' · Movimiento'}</small></button>;
 const search=<input aria-label={`Buscar cuenta para ${title}`} autoFocus placeholder="Buscar código o nombre…" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}} style={{width:'100%',boxSizing:'border-box',padding:11,border:'1px solid #cde5dd',borderRadius:8}}/>;
 return <div ref={root} style={{position:'relative',padding:16,border:'1px solid #cde5dd',borderRadius:12,background:'#fff',alignSelf:'start'}}>
  <strong style={{display:'block',marginBottom:8}}>{title}</strong>
  <button ref={trigger} type="button" aria-label={`Seleccionar cuenta de ${title}`} aria-expanded={open} onClick={()=>{setOpen(!open);setQuery('');}} onKeyDown={e=>{if(e.key==='Escape')setOpen(false);}} style={{width:'100%',textAlign:'left',padding:12,border:'1px solid #cde5dd',borderRadius:8,background:'#f3faf7',color:'#052E2B'}}>{selected?`${selected.codigo} · ${selected.nombre}`:value?'Cuenta no disponible en este catálogo':'Seleccionar cuenta…'} ▾</button>
  <small style={{display:'block',marginTop:8}}>{hint}</small>
  {open&&<div style={{position:'absolute',top:'100%',left:0,right:0,zIndex:30,border:'1px solid #cde5dd',borderRadius:10,padding:10,background:'white',boxShadow:'0 10px 30px #052e2b22'}}>
   {search}<button type="button" onClick={()=>{onChange('');setOpen(false);}} style={{padding:8,border:0,background:'white',color:'#047857'}}>Sin configurar</button>
   {filtered.slice(0,5).map(accountButton)}{!filtered.length&&<p>No hay cuentas que coincidan.</p>}
   <button type="button" onClick={()=>{setOpen(false);setPage(0);setModal(true);}} style={{width:'100%',padding:11,border:0,borderRadius:8,background:'#D1FAE5',color:'#047857',fontWeight:700}}>Ver más · Catálogo completo ({filtered.length})</button>
  </div>}
  {modal&&createPortal(<div onMouseDown={e=>{if(e.target===e.currentTarget)close();}} style={{position:'fixed',inset:0,zIndex:10000,background:'#052e2b88',display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
   <section ref={dialog} role="dialog" aria-modal="true" aria-label={`Catálogo de cuentas · ${title}`} style={{width:'min(900px,100%)',maxHeight:'88vh',display:'flex',flexDirection:'column',background:'white',borderRadius:16,color:'#052E2B',overflow:'hidden'}}>
    <header style={{display:'flex',justifyContent:'space-between',gap:16,padding:20,background:'#f0faf6'}}><div><small>ATLAS · CATÁLOGO CONTABLE</small><h2 style={{margin:'6px 0',fontSize:20}}>{title}</h2></div><button type="button" onClick={close} style={{padding:10,border:0,borderRadius:8,background:'#D1FAE5'}}>Cerrar</button></header>
    <div style={{padding:'14px 20px'}}>{search}<p style={{fontSize:12,marginBottom:0}}>Todo el catálogo de esta empresa. Las cuentas inactivas o de agrupación se muestran como referencia; para las partidas se seleccionan cuentas activas de movimiento.</p></div>
    <div style={{overflowY:'auto',padding:'0 20px',flex:1,minHeight:120}}>{filtered.slice(current*50,current*50+50).map(accountButton)}{!filtered.length&&<p>No hay cuentas que coincidan.</p>}</div>
    <footer style={{display:'flex',gap:12,alignItems:'center',justifyContent:'space-between',padding:16,borderTop:'1px solid #cde5dd'}}><span>{filtered.length} cuentas · Página {current+1} de {pages}</span><div><button type="button" disabled={current===0} onClick={()=>setPage(current-1)}>Anterior</button><button type="button" disabled={current>=pages-1} onClick={()=>setPage(current+1)} style={{marginLeft:12}}>Siguiente</button></div></footer>
   </section>
  </div>,document.body)}
 </div>;
}

const TABS = [
  ["general", "Datos generales"],
  ["comercial", "Venta y compra"],
  ["contabilidad", "Contabilidad"],
];

export default function ProductoDetallePage({ product, catalogs = {}, empresaId, saving, onCancel, onSave }) {
  const [cuentas, setCuentas] = useState([]);
  const [cuentasError, setCuentasError] = useState("");
  const [activeTab, setActiveTab] = useState("general");
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [generatingBarcode, setGeneratingBarcode] = useState(false);
  const [localCatalogs, setLocalCatalogs] = useState({ categorias: [], unidades: [], bodegas: [], impuestosVenta: [], impuestosCompra: [], posicionesFiscales: [], empresas: [] });

  useEffect(() => {
    setForm(product ? {
      ...EMPTY_FORM,
      ...product,
      cuenta_costo_id: product.cuenta_costo_id || "",
      cuenta_gasto_id: product.cuenta_gasto_id || "",
      precio_venta: product.precio_venta ?? "",
      costo: product.costo ?? "",
      imagen_url: product.imagen_url || "",
      impuesto_venta_ids: Array.isArray(product.impuesto_venta_ids)
        ? product.impuesto_venta_ids
        : product.impuesto_venta_id ? [product.impuesto_venta_id] : [],
      impuesto_compra_ids: Array.isArray(product.impuesto_compra_ids)
        ? product.impuesto_compra_ids
        : product.impuesto_compra_id ? [product.impuesto_compra_id] : [],
    } : EMPTY_FORM);
    setImagePreview(product?.imagen_url || "");
    setImageFile(null);
    setActiveTab("general");
    setError("");
  }, [product]);

  useEffect(() => {
    let cancelled = false;

    const loadRelationCatalogs = async () => {
      if (!empresaId) {
        if (!cancelled) {
          setLocalCatalogs({
            categorias: Array.isArray(catalogs.categorias) ? catalogs.categorias : [],
            unidades: Array.isArray(catalogs.unidades) ? catalogs.unidades : [],
            bodegas: Array.isArray(catalogs.bodegas) ? catalogs.bodegas : [],
            impuestosVenta: Array.isArray(catalogs.impuestosVenta) ? catalogs.impuestosVenta : [],
            impuestosCompra: Array.isArray(catalogs.impuestosCompra) ? catalogs.impuestosCompra : [],
            posicionesFiscales: [],
            empresas: [],
          });
        }
        return;
      }

      const [categoriasResult, unidadesResult, bodegasResult, impuestosResult, posicionesResult, empresasResult] = await Promise.all([
        supabase
          .schema("erp_core")
          .from("categorias_productos")
          .select("id,nombre,activo")
          .eq("empresa_id", empresaId)
          .eq("activo", true)
          .order("nombre", { ascending: true }),
        supabase
          .schema("erp_core")
          .from("unidades_medida")
          .select("id,nombre,codigo_mh,simbolo,activo")
          .eq("empresa_id", empresaId)
          .eq("activo", true)
          .order("nombre", { ascending: true }),
        supabase
          .schema("erp_core")
          .from("bodegas")
          .select("id,nombre,tipo_ubicacion,activo")
          .eq("empresa_id", empresaId)
          .eq("activo", true)
          .order("nombre", { ascending: true }),
        supabase
          .schema("erp_core")
          .from("impuestos")
          .select("*, impuesto_empresas(empresa_id)")
          .eq("activo", true)
          .order("nombre", { ascending: true }),
        supabase
          .schema("erp_core")
          .from("posiciones_fiscales")
          .select("id,nombre,activo,posicion_fiscal_empresas(empresa_id)")
          .eq("activo", true)
          .order("nombre", { ascending: true }),
        supabase
          .from("empresas")
          .select("*"),
      ]);

      if (cancelled) return;

      const errors = [categoriasResult.error, unidadesResult.error, bodegasResult.error, impuestosResult.error, posicionesResult.error, empresasResult.error].filter(Boolean);
      if (errors.length) {
        setError(errors.map((item) => item.message).join(" · "));
      }

      const availableTaxes = (impuestosResult.data || []).filter((tax) =>
        (tax.impuesto_empresas || []).some((relation) => String(relation.empresa_id) === String(empresaId))
      );
      const availablePositions = (posicionesResult.data || []).filter((position) =>
        !(position.posicion_fiscal_empresas || []).length ||
        (position.posicion_fiscal_empresas || []).some((relation) => String(relation.empresa_id) === String(empresaId))
      );
      const availableCompanies = (empresasResult.data || [])
        .sort((a, b) => companyName(a).localeCompare(companyName(b), "es"));

      setLocalCatalogs({
        categorias: categoriasResult.data || [],
        unidades: unidadesResult.data || [],
        bodegas: bodegasResult.data || [],
        impuestosVenta: availableTaxes.filter((tax) => ["ventas", "ambos"].includes(tax.tipo_impuesto)),
        impuestosCompra: availableTaxes.filter((tax) => ["compras", "ambos"].includes(tax.tipo_impuesto)),
        posicionesFiscales: availablePositions,
        empresas: availableCompanies,
      });
    };

    loadRelationCatalogs();
    return () => { cancelled = true; };
  }, [empresaId, catalogs.categorias, catalogs.unidades, catalogs.bodegas]);

  useEffect(() => {
    let cancelled = false;
    setCuentas([]);setCuentasError("");
    if (!empresaId) return;
    (async () => {
      const rows=[];
      for(let from=0;;from+=500){
        const {data,error}=await supabase.schema("erp_core").from("contabilidad_cuentas")
          .select("id,codigo,nombre,tipo,activo,admite_movimientos").eq("empresa_id",empresaId)
          .order("codigo").order("id").range(from,from+499);
        if(cancelled)return;
        if(error){setCuentasError(error.message);return;}
        rows.push(...(data||[]));if((data||[]).length<500)break;
      }
      if(!cancelled)setCuentas(rows);
    })().catch(e=>{if(!cancelled)setCuentasError(e.message);});
    return()=>{cancelled=true;};
  },[empresaId]);

  const set = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const addLocalCatalog = (key, record) => {
    setLocalCatalogs((current) => ({
      ...current,
      [key]: [...current[key].filter((item) => item.id !== record.id), record].sort((a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es")),
    }));
    return record;
  };

  const createCategory = async (name) => {
    setError("");
    try {
      const { data, error: createError } = await supabase.schema("erp_core").from("categorias_productos").insert({
        empresa_id: empresaId,
        nombre: name.trim(),
        metodo_costo: "promedio",
        valoracion_inventario: "periodica",
        activo: true,
      }).select("id,nombre,activo").single();
      if (createError) throw createError;
      return addLocalCatalog("categorias", data);
    } catch (e) {
      setError(e.message || "No se pudo crear la categoría.");
      return null;
    }
  };

  const createUnit = async (name) => {
    setError("");
    try {
      const { data, error: createError } = await supabase.schema("erp_core").from("unidades_medida").insert({
        empresa_id: empresaId,
        nombre: name.trim(),
        magnitud_codigo: "9",
        magnitud_nombre: "Sin magnitud",
        es_oficial_mh: false,
        activo: true,
      }).select("id,nombre,codigo_mh,simbolo,activo").single();
      if (createError) throw createError;
      return addLocalCatalog("unidades", data);
    } catch (e) {
      setError(e.message || "No se pudo crear la unidad de medida.");
      return null;
    }
  };

  const createWarehouse = async (name) => {
    setError("");
    try {
      const { data, error: createError } = await supabase.schema("erp_core").from("bodegas").insert({
        empresa_id: empresaId,
        nombre: name.trim(),
        tipo_ubicacion: "interno",
        estrategia_salida: "psps",
        activo: true,
      }).select("id,nombre,tipo_ubicacion,activo").single();
      if (createError) throw createError;
      return addLocalCatalog("bodegas", data);
    } catch (e) {
      setError(e.message || "No se pudo crear la ubicación.");
      return null;
    }
  };

  const addCreatedTax = async (tax) => {
    setLocalCatalogs((current) => ({
      ...current,
      impuestosVenta: ["ventas", "ambos"].includes(tax.tipo_impuesto)
        ? [...current.impuestosVenta.filter((item) => item.id !== tax.id), tax].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es"))
        : current.impuestosVenta,
      impuestosCompra: ["compras", "ambos"].includes(tax.tipo_impuesto)
        ? [...current.impuestosCompra.filter((item) => item.id !== tax.id), tax].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es"))
        : current.impuestosCompra,
    }));
    return tax;
  };

  const generateBarcode = async () => {
    setGeneratingBarcode(true);
    setError("");
    try {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const code = createInternalEan13();
        const { data, error: lookupError } = await supabase.schema("erp_core").from("productos").select("id").eq("empresa_id", empresaId).eq("codigo_barras", code).limit(1);
        if (lookupError) throw lookupError;
        if (!data?.length) { set("codigo_barras", code); return; }
      }
      throw new Error("No fue posible generar un código único.");
    } catch (e) { setError(e.message || "No se pudo generar el código."); }
    finally { setGeneratingBarcode(false); }
  };

  const selectImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type?.startsWith("image/")) return setError("Seleccioná un archivo de imagen válido.");
    if (file.size > 5 * 1024 * 1024) return setError("La imagen no puede superar 5 MB.");
    setError("");
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };
  const removeImage = () => { setImageFile(null); setImagePreview(""); set("imagen_url", ""); };
  const uploadImage = async () => {
    if (!imageFile) return form.imagen_url || null;
    setUploadingImage(true);
    try {
      const extension = imageFile.name?.split(".")?.pop()?.toLowerCase() || "jpg";
      const path = `${empresaId}/productos/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("erp-productos").upload(path, imageFile, { cacheControl: "3600", upsert: false, contentType: imageFile.type || "image/jpeg" });
      if (uploadError) throw uploadError;
      return supabase.storage.from("erp-productos").getPublicUrl(path).data?.publicUrl || null;
    } finally { setUploadingImage(false); }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.nombre.trim()) { setActiveTab("general"); return setError("Ingresá el nombre del producto."); }
    if (!form.se_puede_vender && !form.se_puede_comprar && !form.se_puede_usar_como_gasto) { setActiveTab("general"); return setError("Seleccioná al menos un uso."); }
    try {
      const imagen_url = await uploadImage();
      await onSave({
        ...form,
        imagen_url,
        nombre: form.nombre.trim(),
        referencia: nullable(form.referencia?.trim()),
        codigo_barras: nullable(form.codigo_barras?.trim()),
        precio_venta: money(form.precio_venta),
        costo: money(form.costo),
        impuesto_venta_ids: Array.isArray(form.impuesto_venta_ids) ? form.impuesto_venta_ids : [],
        impuesto_compra_ids: Array.isArray(form.impuesto_compra_ids) ? form.impuesto_compra_ids : [],
        impuesto_venta_id: nullable(form.impuesto_venta_ids?.[0] || form.impuesto_venta_id),
        impuesto_compra_id: nullable(form.impuesto_compra_ids?.[0] || form.impuesto_compra_id),
        categoria_id: nullable(form.categoria_id),
        unidad_medida_id: nullable(form.unidad_medida_id),
        bodega_predeterminada_id: nullable(form.bodega_predeterminada_id),
        cuenta_ingreso_id: nullable(form.cuenta_ingreso_id),
        cuenta_costo_id: nullable(form.cuenta_costo_id),
        cuenta_gasto_id: nullable(form.cuenta_gasto_id),
        cuenta_gasto_costo_id: nullable(form.cuenta_gasto_costo_id),
        cuenta_inventario_id: nullable(form.cuenta_inventario_id),
      });
    } catch (e) { setError(e.message || "No se pudo guardar el producto."); }
  };

  return (
    <form className="ai096-product-form" style={styles.page} onSubmit={submit}>
      <section style={styles.card}>
        <header style={styles.header}>
          <div>
            <p style={styles.eyebrow}>PRODUCTOS</p>
            <h1 style={styles.title}>{product ? "Editar producto" : "Nuevo producto"}</h1>
          </div>
          <div style={styles.headerActions}>
            <button type="button" style={styles.cancelButton} onClick={onCancel} disabled={saving || uploadingImage}>Cancelar</button>
            <button type="submit" style={styles.saveButton} disabled={saving || uploadingImage}>{saving || uploadingImage ? "Guardando..." : "Guardar"}</button>
          </div>
        </header>

        <nav style={styles.tabs}>
          {TABS.map(([id, label]) => <button key={id} type="button" style={{ ...styles.tab, ...(activeTab === id ? styles.tabActive : {}) }} onClick={() => setActiveTab(id)}>{label}</button>)}
        </nav>

        {error ? <div style={styles.errorBox}>{error}</div> : null}

        <div style={styles.body}>
          {activeTab === "contabilidad" && <section style={{padding:20,color:'#052E2B'}}>
            <h2 style={{fontSize:20,margin:'0 0 8px'}}>Cuentas para las partidas automáticas</h2>
            <p>Se usan según el destino de cada operación. Consultá todo el catálogo de esta empresa y seleccioná una cuenta activa de movimiento.</p>
            {cuentasError && <p role="alert" style={{color:'#be123c'}}>No se pudieron cargar las cuentas: {cuentasError}</p>}
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(260px,100%),1fr))',gap:18,marginTop:20}}>
              {[
                ['cuenta_inventario_id','Inventario · activo','activo','Compras destinadas a inventario y salida del activo al vender.'],
                ['cuenta_costo_id','Costo de ventas','costo','Costo del inventario vendido.'],
                ['cuenta_gasto_id','Gastos','gasto','Compras destinadas a gasto y servicios.'],
                ['cuenta_ingreso_id','Ingresos','ingreso','Ingreso al contabilizar una venta.'],
              ].map(([key,title,type,hint])=><CuentaProductoPicker key={key} title={title} hint={hint} value={form[key]} onChange={v=>set(key,v)} options={cuentas}/>)}
            </div>
            <p style={{marginTop:20,padding:14,background:'#D1FAE5',borderRadius:10}}>Las cuentas faltantes dejan la operación en pendientes de clasificación. Cambiar estas cuentas no modifica partidas ya registradas.</p>
            {form.cuenta_gasto_costo_id && <p>Este producto conserva una cuenta anterior compartida de gasto/costo. Revisá y asigná las cuentas separadas antes de operar.</p>}
          </section>}
          {activeTab === "general" ? (
            <div className="ai096-generalLayout" style={styles.generalLayout}>
              <aside style={styles.photoPanel}>
                <div style={styles.photoBox}>
                  {imagePreview ? <img src={imagePreview} alt={form.nombre || "Producto"} style={styles.photo} /> : <div style={styles.photoPlaceholder}>{String(form.nombre || "P").charAt(0).toUpperCase()}</div>}
                </div>
                <label style={styles.uploadButton}><input type="file" accept="image/*" onChange={selectImage} style={{ display: "none" }} />{imagePreview ? "Cambiar foto" : "Subir foto"}</label>
                {imagePreview ? <button type="button" style={styles.removeButton} onClick={removeImage}>Quitar foto</button> : null}
              </aside>

              <div style={styles.formArea}>
                <div className="ai096-grid3" style={styles.grid3}>
                  <Field label="Nombre del producto" required><input style={styles.input} value={form.nombre} onChange={(e) => set("nombre", e.target.value)} /></Field>
                  <Field label="Referencia"><input style={styles.input} value={form.referencia || ""} onChange={(e) => set("referencia", e.target.value)} /></Field>
                  <Field label="Código de barras"><div style={styles.inline}><input style={styles.input} value={form.codigo_barras || ""} onChange={(e) => set("codigo_barras", e.target.value)} /><button type="button" style={styles.smallButton} onClick={generateBarcode} disabled={generatingBarcode}>{generatingBarcode ? "..." : "Generar"}</button></div></Field>
                </div>

                <div>
                  <p style={styles.groupTitle}>USOS DEL PRODUCTO</p>
                  <div className="ai096-useGrid" style={styles.useGrid}>
                    <UseCard title="Venta" description="Disponible para ventas y facturación." checked={form.se_puede_vender} onChange={(v) => set("se_puede_vender", v)} />
                    <UseCard title="Compra" description="Disponible en compras y recepciones." checked={form.se_puede_comprar} onChange={(v) => set("se_puede_comprar", v)} />
                    <UseCard title="Gasto" description="Puede registrarse como gasto interno." checked={form.se_puede_usar_como_gasto} onChange={(v) => set("se_puede_usar_como_gasto", v)} />
                  </div>
                </div>

                <div style={styles.sectionLine} />

                <div className="ai096-grid3" style={styles.grid3}>
                  <Field label="Tipo de producto" required><select style={styles.input} value={form.tipo_producto} onChange={(e) => set("tipo_producto", e.target.value)}><option value="bien_fisico">Bien físico</option><option value="servicio">Servicio</option><option value="ambos">Ambos</option></select></Field>
                  <RelationPicker label="Categoría" value={form.categoria_id} onChange={(v) => set("categoria_id", v)} options={localCatalogs.categorias} placeholder="Escribí para buscar categoría" modalTitle="Categorías de productos" singular="Categoría" onCreate={createCategory} />
                  <RelationPicker label="Unidad de medida" value={form.unidad_medida_id} onChange={(v) => set("unidad_medida_id", v)} options={localCatalogs.unidades} placeholder="Escribí para buscar unidad" modalTitle="Unidades de medida" singular="Unidad" onCreate={createUnit} />
                </div>

                <div className="ai096-grid3" style={styles.grid3}>
                  <RelationPicker label="Bodega predeterminada" value={form.bodega_predeterminada_id} onChange={(v) => set("bodega_predeterminada_id", v)} options={localCatalogs.bodegas} placeholder="Escribí para buscar ubicación" modalTitle="Ubicaciones / bodegas" singular="Ubicación" onCreate={createWarehouse} />
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === "comercial" ? (
            <div style={styles.commercialLayout}>
              <section style={styles.commercialSection}>
                <div style={styles.commercialSectionHeader}>
                  <div>
                    <p style={styles.commercialEyebrow}>VENTAS</p>
                    <h3 style={styles.commercialTitle}>Precio e impuestos de venta</h3>
                  </div>
                </div>

                <div className="ai096-grid3" style={styles.grid3}>
                  <Field label="Precio de venta">
                    <div style={styles.moneyInputWrap}>
                      <span style={styles.moneyPrefix}>$</span>
                      <input
                        type="number"
                        step="0.01"
                        style={{ ...styles.input, paddingLeft: 27 }}
                        value={form.precio_venta}
                        onChange={(event) => set("precio_venta", event.target.value)}
                      />
                    </div>
                  </Field>

                  <div style={{ gridColumn: "span 2" }}>
                    <TaxPicker
                      label="Impuestos de venta"
                      values={form.impuesto_venta_ids}
                      onChange={(values) => set("impuesto_venta_ids", values)}
                      options={localCatalogs.impuestosVenta}
                      placeholder="Escribí para buscar impuestos..."
                      purpose="venta"
                      companies={localCatalogs.empresas}
                      fiscalPositions={localCatalogs.posicionesFiscales}
                      empresaId={empresaId}
                      onTaxCreated={addCreatedTax}
                    />
                  </div>
                </div>

                <div className="ai096-grid3" style={styles.grid3}>
                  <PriceEditableControl
                    checked={form.precio_editable}
                    onChange={(value) => set("precio_editable", value)}
                  />

                  <DropdownButton
                    label="Política de facturación"
                    value={form.politica_facturacion}
                    onChange={(value) => set("politica_facturacion", value)}
                    options={[
                      { value: "cantidad_ordenada", label: "Cantidad ordenada" },
                      { value: "cantidad_facturada", label: "Cantidad facturada" },
                    ]}
                  />
                </div>
              </section>

              <section style={styles.commercialSection}>
                <div style={styles.commercialSectionHeader}>
                  <div>
                    <p style={styles.commercialEyebrow}>COMPRAS</p>
                    <h3 style={styles.commercialTitle}>Costo e impuestos de compra</h3>
                  </div>
                </div>

                <div className="ai096-grid3" style={styles.grid3}>
                  <Field label="Costo">
                    <div style={styles.moneyInputWrap}>
                      <span style={styles.moneyPrefix}>$</span>
                      <input
                        type="number"
                        step="0.01"
                        style={{ ...styles.input, paddingLeft: 27 }}
                        value={form.costo}
                        onChange={(event) => set("costo", event.target.value)}
                      />
                    </div>
                  </Field>

                  <div style={{ gridColumn: "span 2" }}>
                    <TaxPicker
                      label="Impuestos de compra"
                      values={form.impuesto_compra_ids}
                      onChange={(values) => set("impuesto_compra_ids", values)}
                      options={localCatalogs.impuestosCompra}
                      placeholder="Escribí para buscar impuestos..."
                      purpose="compra"
                      companies={localCatalogs.empresas}
                      fiscalPositions={localCatalogs.posicionesFiscales}
                      empresaId={empresaId}
                      onTaxCreated={addCreatedTax}
                    />
                  </div>
                </div>
              </section>
            </div>
          ) : null}
        </div>
      </section>
    </form>
  );
}

const styles = {
  page: { width: "100%", color: "#052e2b" },
  card: { overflow: "visible", border: "1px solid #d5e3db", borderRadius: 12, background: "#fff", boxShadow: "none" },
  header: { background: "linear-gradient(110deg,#f0faf5,#fff)", borderRadius: "12px 12px 0 0", flexWrap: "wrap", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 54, padding: "10px 13px", borderBottom: "1px solid #d5e3db" },
  eyebrow: { margin: "0 0 5px", color: "#047857", fontSize: 9, fontWeight: 900, letterSpacing: ".22em" },
  title: { margin: 0, color: "#052e2b", fontSize: 21, fontWeight: 700 },
  headerActions: { display: "flex", alignItems: "center", gap: 10 },
  cancelButton: { padding: "7px 10px", border: 0, background: "transparent", color: "#1c2b43", fontSize: 12, cursor: "pointer" },
  saveButton: { height: 31, padding: "0 14px", border: 0, borderRadius: 7, background: "#047857", color: "#fff", fontSize: 12, fontWeight: 800, cursor: "pointer" },
  tabs: { display: "flex", gap: 28, minHeight: 33, padding: "0 13px", borderBottom: "1px solid #d5e3db", overflowX: "auto" },
  tab: { position: "relative", padding: "10px 0 9px", border: 0, background: "transparent", color: "#425572", fontSize: 12, whiteSpace: "nowrap", cursor: "pointer" },
  tabActive: { color: "#052e2b", fontWeight: 700, boxShadow: "inset 0 -2px 0 #047857" },
  errorBox: { margin: "10px 13px 0", padding: "9px 11px", border: "1px solid #fecaca", borderRadius: 8, background: "#fff1f2", color: "#be123c", fontSize: 11, fontWeight: 700 },
  body: { minHeight: 305, padding: 13 },
  generalLayout: { display: "grid", gridTemplateColumns: "145px minmax(0, 1fr)", gap: 16, alignItems: "start" },
  photoPanel: { minHeight: 255, padding: 12, border: "1px solid #d5e3db", borderRadius: 13, background: "#f6faf7" },
  photoBox: { width: 80, height: 80, margin: "0 auto 12px", overflow: "hidden", border: "1px solid #d5e3db", borderRadius: 13, background: "#fff" },
  photo: { width: "100%", height: "100%", objectFit: "cover" },
  photoPlaceholder: { width: "100%", height: "100%", display: "grid", placeItems: "center", color: "#7a8aa2", fontSize: 26, fontWeight: 900 },
  uploadButton: { display: "grid", placeItems: "center", height: 29, borderRadius: 8, background: "#047857", color: "#fff", fontSize: 10, fontWeight: 800, cursor: "pointer" },
  removeButton: { width: "100%", marginTop: 7, padding: "5px", border: 0, background: "transparent", color: "#b42318", fontSize: 10, cursor: "pointer" },
  formArea: { display: "grid", gap: 15 },
  formAreaFull: { display: "grid", gap: 18, padding: "3px 0" },
  grid3: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 16 },
  field: { display: "grid", gap: 5, minWidth: 0 },
  label: { color: "#476b59", fontSize: 9, fontWeight: 900, textTransform: "uppercase" },
  hint: { color: "#8a99ad", fontSize: 9 },
  input: { width: "100%", height: 33, boxSizing: "border-box", padding: "0 10px", border: "1px solid #cbdcd1", borderRadius: 6, background: "#fff", color: "#052e2b", fontSize: 11, outline: "none" },
  inline: { display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 6 },
  smallButton: { height: 33, padding: "0 10px", border: "1px solid #cbdcd1", borderRadius: 6, background: "#f6faf7", color: "#1f334f", fontSize: 10, fontWeight: 800, cursor: "pointer" },
  switchField: { display: "grid", alignContent: "start", gap: 5 },
  compactToggle: { display: "inline-flex", alignItems: "center", gap: 8, minHeight: 33, padding: "0 10px", border: "1px solid #d5e3db", borderRadius: 7, background: "#fff", color: "#41546e", fontSize: 10, fontWeight: 700, cursor: "pointer" },
  compactToggleActive: { borderColor: "#9bcab0", background: "#f0faf5", color: "#047857" },
  sectionLine: { height: 1, background: "#e3e9f0" },
  groupTitle: { margin: "0 0 7px", color: "#476b59", fontSize: 9, fontWeight: 900, letterSpacing: ".05em" },
  useGrid: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 9 },
  useCard: { minWidth: 0, display: "flex", alignItems: "center", gap: 10, minHeight: 54, padding: "8px 10px", border: "1px solid #d5e3db", borderRadius: 10, background: "#fff", color: "#33465f", textAlign: "left", cursor: "pointer" },
  useCardActive: { borderColor: "#9bcab0", background: "#f0faf5", boxShadow: "0 0 0 1px rgba(4,120,87,.05)" },
  useIcon: { flex: "0 0 auto", width: 21, height: 21, display: "grid", placeItems: "center", border: "1px solid #c9d5e2", borderRadius: 6, background: "#fff", color: "#fff", fontSize: 12, fontWeight: 900 },
  useIconActive: { borderColor: "#047857", background: "#047857" },
  useTextWrap: { minWidth: 0, display: "grid", gap: 2 },
  useTitle: { color: "#052e2b", fontSize: 11, fontWeight: 900 },
  useDescription: { overflow: "hidden", color: "#7788a0", fontSize: 9, lineHeight: 1.25, textOverflow: "ellipsis", whiteSpace: "nowrap" },
  relationRoot: { position: "relative", minWidth: 0 },
  relationInputWrap: { height: 33, display: "flex", alignItems: "center", border: "1px solid #cbdcd1", borderRadius: 7, background: "#fff", transition: "border-color .15s, box-shadow .15s" },
  relationInputWrapOpen: { borderColor: "#047857", boxShadow: "0 0 0 2px rgba(4,120,87,.10)" },
  relationSearchIcon: { paddingLeft: 9, color: "#7f90a6", fontSize: 15, lineHeight: 1 },
  relationInput: { minWidth: 0, flex: 1, height: "100%", padding: "0 7px", border: 0, outline: 0, background: "transparent", color: "#052e2b", fontSize: 11 },
  clearRelation: { width: 24, height: 30, border: 0, background: "transparent", color: "#91a0b2", fontSize: 15, cursor: "pointer" },
  relationArrow: { width: 28, height: 30, border: 0, borderLeft: "1px solid #edf2ef", background: "transparent", color: "#5d7089", fontSize: 13, cursor: "pointer" },
  suggestionBackdrop: { position: "fixed", zIndex: 10000, inset: 0, padding: 0, border: 0, background: "transparent", cursor: "default" },
  suggestionMenu: { overflow: "hidden", border: "1px solid #d5e3db", borderRadius: 10, background: "#fff", boxShadow: "0 14px 35px rgba(15,23,42,.18)" },
  suggestionLabel: { padding: "8px 10px 5px", color: "#8493a7", fontSize: 8, fontWeight: 900, letterSpacing: ".08em" },
  suggestionOption: { width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "7px 9px", border: 0, background: "#fff", color: "#24364e", textAlign: "left", cursor: "pointer" },
  suggestionOptionSelected: { background: "#e8f6ed" },
  suggestionAvatar: { flex: "0 0 auto", width: 24, height: 24, display: "grid", placeItems: "center", border: "1px solid #cfe7d8", borderRadius: 7, background: "#f0faf5", color: "#047857", fontSize: 10, fontWeight: 900 },
  suggestionText: { minWidth: 0, flex: 1, display: "grid", gap: 1, fontSize: 10 },
  suggestionEmpty: { padding: "14px 10px", color: "#8291a5", fontSize: 10, textAlign: "center" },
  suggestionFooter: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 8px", borderTop: "1px solid #e7edf3", background: "#f6faf7" },
  viewMoreButton: { padding: "5px 8px", border: 0, background: "transparent", color: "#047857", fontSize: 10, fontWeight: 800, cursor: "pointer" },
  createInlineButton: { padding: "5px 8px", border: 0, borderRadius: 6, background: "#047857", color: "#fff", fontSize: 9, fontWeight: 800, cursor: "pointer" },
  selectedMark: { color: "#047857", fontSize: 12, fontWeight: 900 },
  modalBackdrop: { position: "fixed", zIndex: 9999, inset: 0, display: "grid", placeItems: "center", padding: 20, background: "rgba(3,9,30,.42)", backdropFilter: "blur(2px)" },
  modal: { width: "min(700px, 96vw)", maxHeight: "82vh", display: "grid", gridTemplateRows: "auto auto auto minmax(0,1fr)", overflow: "hidden", border: "1px solid #d5e3db", borderRadius: 12, background: "#fff", boxShadow: "0 24px 70px rgba(3,9,30,.28)" },
  modalHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 16px", borderBottom: "1px solid #e1e8f0" },
  modalEyebrow: { margin: "0 0 4px", color: "#047857", fontSize: 8, fontWeight: 900, letterSpacing: ".17em" },
  modalTitle: { margin: 0, color: "#081128", fontSize: 18, fontWeight: 900 },
  modalClose: { width: 30, height: 30, border: 0, borderRadius: 8, background: "#f1f5f9", color: "#475569", fontSize: 20, cursor: "pointer" },
  modalToolbar: { display: "flex", gap: 9, padding: "11px 14px", borderBottom: "1px solid #edf2ef" },
  modalSearchWrap: { minWidth: 0, flex: 1, height: 35, display: "flex", alignItems: "center", border: "1px solid #cbdcd1", borderRadius: 8, background: "#fff" },
  searchIcon: { paddingLeft: 10, color: "#8291a5", fontSize: 16 },
  modalSearch: { minWidth: 0, flex: 1, height: "100%", padding: "0 9px", border: 0, outline: 0, background: "transparent", color: "#052e2b", fontSize: 11 },
  quickCreateButton: { height: 35, padding: "0 12px", border: 0, borderRadius: 8, background: "#047857", color: "#fff", fontSize: 10, fontWeight: 800, cursor: "pointer" },
  quickCreatePanel: { display: "flex", alignItems: "end", gap: 10, padding: "11px 14px", borderBottom: "1px solid #d9edf1", background: "#f3fcfd" },
  createConfirmButton: { height: 33, padding: "0 12px", border: 0, borderRadius: 7, background: "#00a0bf", color: "#fff", fontSize: 10, fontWeight: 900, cursor: "pointer" },
  modalList: { minHeight: 180, overflowY: "auto", padding: 8 },
  modalOption: { width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", border: 0, borderRadius: 9, background: "#fff", color: "#24364e", textAlign: "left", cursor: "pointer" },
  modalOptionSelected: { background: "#e8f6ed" },
  optionAvatar: { flex: "0 0 auto", width: 31, height: 31, display: "grid", placeItems: "center", border: "1px solid #cfe7d8", borderRadius: 9, background: "#f0faf5", color: "#047857", fontSize: 12, fontWeight: 900 },
  optionMain: { minWidth: 0, flex: 1, display: "grid", gap: 2 },
  optionName: { overflow: "hidden", color: "#052e2b", fontSize: 11, textOverflow: "ellipsis", whiteSpace: "nowrap" },
  optionMeta: { overflow: "hidden", color: "#8493a7", fontSize: 9, textOverflow: "ellipsis", whiteSpace: "nowrap" },
  emptyState: { padding: 35, color: "#8291a5", fontSize: 11, textAlign: "center" },

  dropdownRoot: { position: "relative", minWidth: 0 },
  dropdownButton: { width: "100%", height: 33, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "0 10px", border: "1px solid #cbdcd1", borderRadius: 7, background: "#fff", color: "#052e2b", fontSize: 11, fontWeight: 700, textAlign: "left", cursor: "pointer" },
  dropdownButtonOpen: { borderColor: "#047857", boxShadow: "0 0 0 2px rgba(4,120,87,.10)" },
  dropdownChevron: { color: "#60738b", fontSize: 13, transition: "transform .15s" },
  dropdownMenu: { position: "absolute", zIndex: 120, top: "calc(100% + 5px)", left: 0, right: 0, overflow: "hidden", padding: 5, border: "1px solid #d5e3db", borderRadius: 10, background: "#fff", boxShadow: "0 14px 35px rgba(15,23,42,.18)" },
  dropdownOption: { width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 9px", border: 0, borderRadius: 7, background: "#fff", color: "#33465f", fontSize: 10, fontWeight: 700, textAlign: "left", cursor: "pointer" },
  dropdownOptionActive: { background: "#e8f6ed", color: "#047857" },
  commercialLayout: { display: "grid", gap: 14 },
  commercialSection: { display: "grid", gap: 14, padding: 14, border: "1px solid #d5e3db", borderRadius: 13, background: "#fff" },
  commercialSectionHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: 10, borderBottom: "1px solid #edf2ef" },
  commercialEyebrow: { margin: "0 0 3px", color: "#047857", fontSize: 8, fontWeight: 900, letterSpacing: ".14em" },
  commercialTitle: { margin: 0, color: "#052e2b", fontSize: 13, fontWeight: 900 },
  moneyInputWrap: { position: "relative" },
  moneyPrefix: { position: "absolute", zIndex: 1, left: 10, top: "50%", transform: "translateY(-50%)", color: "#7c8ca1", fontSize: 11, fontWeight: 900 },
  taxPickerRoot: { position: "relative", minWidth: 0 },
  taxPickerInput: { minHeight: 35, display: "flex", alignItems: "stretch", border: "1px solid #cbdcd1", borderRadius: 8, background: "#fff", transition: "border-color .15s, box-shadow .15s" },
  taxChips: { minWidth: 0, flex: 1, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5, padding: "4px 6px" },
  taxChip: { display: "inline-flex", alignItems: "center", gap: 5, minHeight: 25, padding: "2px 5px 2px 8px", border: "1px solid #cfe7d8", borderRadius: 999, background: "#e8f6ed", color: "#047857", fontSize: 9, fontWeight: 900 },
  taxChipRemove: { width: 18, height: 18, display: "grid", placeItems: "center", padding: 0, border: 0, borderRadius: "50%", background: "#d1fae5", color: "#047857", fontSize: 12, fontWeight: 900, cursor: "pointer" },
  taxSearchInput: { minWidth: 120, flex: 1, height: 25, padding: "0 3px", border: 0, outline: 0, background: "transparent", color: "#052e2b", fontSize: 10 },
  taxSuggestionIcon: { flex: "0 0 auto", width: 25, height: 25, display: "grid", placeItems: "center", border: "1px solid #cfe7d8", borderRadius: 7, background: "#e8f6ed", color: "#047857", fontSize: 10, fontWeight: 900 },
  taxAddMark: { color: "#047857", fontSize: 16, fontWeight: 900 },
  multiCheck: { width: 21, height: 21, display: "grid", placeItems: "center", border: "1px solid #cbd5e1", borderRadius: 6, background: "#fff", color: "transparent", fontSize: 11, fontWeight: 900 },
  multiCheckActive: { borderColor: "#047857", background: "#047857", color: "#fff" },
  priceEditableCard: { width: "100%", minHeight: 48, display: "flex", alignItems: "center", gap: 10, padding: "7px 10px", border: "1px solid #d5e3db", borderRadius: 9, background: "#fff", color: "#41546e", textAlign: "left", cursor: "pointer" },
  priceEditableCardActive: { borderColor: "#9bcab0", background: "#f0faf5", color: "#047857", boxShadow: "0 0 0 1px rgba(4,120,87,.05)" },
  priceEditableSwitch: { position: "relative", flex: "0 0 auto", width: 34, height: 19, borderRadius: 999, background: "#cbd5e1", transition: "background .15s" },
  priceEditableSwitchActive: { background: "#047857" },
  priceEditableKnob: { position: "absolute", top: 3, left: 3, width: 13, height: 13, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(15,23,42,.25)", transition: "transform .15s" },
  priceEditableKnobActive: { transform: "translateX(15px)" },
  priceEditableText: { minWidth: 0, display: "grid", gap: 2 },
  amountInputWrap: { position: "relative" },
  amountSuffix: { position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: "#7c8ca1", fontSize: 11, fontWeight: 900 },
  textarea: { width: "100%", minHeight: 74, boxSizing: "border-box", resize: "vertical", padding: "9px 10px", border: "1px solid #cbdcd1", borderRadius: 8, background: "#fff", color: "#052e2b", fontSize: 11, outline: "none" },
  taxModalBody: { display: "grid", gap: 14, overflowY: "auto", padding: 14 },
  taxGrid3: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 13 },
  companySection: { display: "grid", gap: 10, padding: 12, border: "1px solid #d5e3db", borderRadius: 11, background: "#f6faf7" },
  companyTitle: { color: "#052e2b", fontSize: 11, fontWeight: 900 },
  companyDescription: { margin: "3px 0 0", color: "#7c8ca1", fontSize: 9 },
  companyGrid: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 7 },
  companyOption: { minHeight: 39, display: "flex", alignItems: "center", gap: 8, padding: "6px 9px", border: "1px solid #d5e3db", borderRadius: 8, background: "#fff", color: "#41546e", fontSize: 10, fontWeight: 700, textAlign: "left", cursor: "pointer" },
  companyOptionActive: { borderColor: "#9bcab0", background: "#f0faf5", color: "#047857" },
  companyCheck: { width: 18, height: 18, display: "grid", placeItems: "center", border: "1px solid #cbd5e1", borderRadius: 5, background: "#fff", color: "transparent", fontSize: 9, fontWeight: 900 },
  companyCheckActive: { borderColor: "#047857", background: "#047857", color: "#fff" },
  taxModalFooter: { display: "flex", justifyContent: "flex-end", gap: 8, padding: "11px 14px", borderTop: "1px solid #e1e8f0", background: "#f6faf7" },
  cancelButtonModal: { height: 33, padding: "0 12px", border: "1px solid #cbdcd1", borderRadius: 7, background: "#fff", color: "#41546e", fontSize: 10, fontWeight: 800, cursor: "pointer" },
  saveButtonModal: { height: 33, padding: "0 13px", border: 0, borderRadius: 7, background: "#047857", color: "#fff", fontSize: 10, fontWeight: 900, cursor: "pointer" },
};
