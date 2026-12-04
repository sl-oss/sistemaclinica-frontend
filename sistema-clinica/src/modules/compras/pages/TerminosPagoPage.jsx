import { useEffect, useMemo, useState } from "react";
import {
  ErpActionsMenu,
  ErpListPage,
} from "../../../shared/ui/erp";
import ModalShell from "../components/ModalShell";
import {
  listPaymentTerms,
  savePaymentTerm,
  setPaymentTermActive,
} from "../services/terminosPagoService";

function empresaIdFrom(value) {
  return typeof value === "object" ? value?.id : value;
}

const EMPTY = { id: null, nombre: "", dias_credito: 0 };

const INITIAL_TERMS = [
  { nombre: "Contado", dias_credito: 0 },
  { nombre: "Crédito 15 días", dias_credito: 15 },
  { nombre: "Crédito 30 días", dias_credito: 30 },
  { nombre: "Crédito 45 días", dias_credito: 45 },
  { nombre: "Crédito 60 días", dias_credito: 60 },
  { nombre: "Crédito 90 días", dias_credito: 90 },
];

function normalizeName(value) {
  return String(value || "")
    .trim()
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export default function TerminosPagoPage({ empresaActiva }) {
  const empresaId = empresaIdFrom(empresaActiva);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("todos");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadingInitialValues, setLoadingInitialValues] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("error");

  const load = async () => {
    if (!empresaId) {
      setRows([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await listPaymentTerms(empresaId, { includeInactive: true });
      setRows(data);
    } catch (error) {
      setMessage(error.message || "No se pudieron cargar los términos de pago.");
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [empresaId]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();

    return rows.filter((row) => {
      if (status === "activos" && !row.activo) return false;
      if (status === "inactivos" && row.activo) return false;

      if (!q) return true;
      return `${row.nombre || ""} ${row.dias_credito ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, search, status]);

  const openNew = () => {
    setForm(EMPTY);
    setMessage("");
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setForm({
      id: row.id,
      nombre: row.nombre || "",
      dias_credito: Number(row.dias_credito || 0),
    });
    setMessage("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setForm(EMPTY);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      const editing = Boolean(form.id);
      await savePaymentTerm(empresaId, form);
      await load();
      setModalOpen(false);
      setForm(EMPTY);
      setMessage(editing ? "Término de pago actualizado." : "Término de pago creado.");
      setMessageType("success");
    } catch (error) {
      setMessage(error.message || "No se pudo guardar el término de pago.");
      setMessageType("error");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (row) => {
    setMessage("");
    try {
      await setPaymentTermActive(empresaId, row.id, !row.activo);
      await load();
      setMessage(row.activo ? "Término desactivado." : "Término activado.");
      setMessageType("success");
    } catch (error) {
      setMessage(error.message || "No se pudo cambiar el estado del término.");
      setMessageType("error");
    }
  };

  const createInitialValues = async () => {
    if (!empresaId || loadingInitialValues) return;

    setLoadingInitialValues(true);
    setMessage("");

    try {
      const existingNames = new Set(rows.map((row) => normalizeName(row.nombre)));
      const missingTerms = INITIAL_TERMS.filter(
        (term) => !existingNames.has(normalizeName(term.nombre))
      );

      if (missingTerms.length === 0) {
        setMessage("Los valores iniciales ya están configurados.");
        setMessageType("success");
        return;
      }

      for (const term of missingTerms) {
        await savePaymentTerm(empresaId, term);
      }

      await load();
      setMessage(
        `${missingTerms.length} ${
          missingTerms.length === 1 ? "término inicial creado" : "términos iniciales creados"
        }.`
      );
      setMessageType("success");
    } catch (error) {
      setMessage(error.message || "No se pudieron crear los valores iniciales.");
      setMessageType("error");
    } finally {
      setLoadingInitialValues(false);
    }
  };

  const columns = [
    {
      key: "nombre",
      header: "Nombre",
      render: (row) => (
        <button
          type="button"
          onClick={() => openEdit(row)}
          className="font-black text-slate-900 hover:text-cyan-700 hover:underline"
        >
          {row.nombre}
        </button>
      ),
    },
    {
      key: "dias_credito",
      header: "Días de crédito",
      render: (row) => {
        const days = Number(row.dias_credito || 0);
        return (
          <div>
            <p className="font-black text-slate-800">
              {days} {days === 1 ? "día" : "días"}
            </p>
            <p className="text-xs font-semibold text-slate-400">
              {days === 0 ? "Pago de contado" : `Vence ${days} días después de la emisión`}
            </p>
          </div>
        );
      },
    },
    {
      key: "estado",
      header: "Estado",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${
            row.activo
              ? "bg-emerald-50 text-emerald-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          {row.activo ? "Activo" : "Inactivo"}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "Acción",
      align: "right",
      render: (row) => (
        <ErpActionsMenu
          label={row.nombre}
          actions={[
            {
              key: "editar",
              label: "Ver / editar",
              icon: "✎",
              onClick: () => openEdit(row),
            },
            {
              key: "estado",
              label: row.activo ? "Desactivar" : "Activar",
              icon: row.activo ? "○" : "✓",
              variant: row.activo ? "default" : "emerald",
              onClick: () => toggle(row),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <ErpListPage
        toolbar={{
          eyebrow: "COMPRAS",
          title: "Términos de pago",
          searchValue: search,
          onSearchChange: setSearch,
          searchPlaceholder: "Buscar nombre o días de crédito...",
          filters: [
            {
              id: "estado",
              label: "Estado",
              value: status,
              defaultValue: "todos",
              onChange: setStatus,
              options: [
                { value: "todos", label: "Todos" },
                { value: "activos", label: "Activos" },
                { value: "inactivos", label: "Inactivos" },
              ],
            },
          ],
          countLabel: `${visible.length} ${visible.length === 1 ? "término" : "términos"}`,
          primaryLabel: "Nuevo término",
          onPrimary: openNew,
          primaryDisabled: !empresaId,
          message,
          messageType,
        }}
        table={{
          columns,
          rows: visible,
          rowKey: "id",
          loading,
          loadingText: "Cargando términos de pago...",
          emptyText: "No hay términos de pago registrados.",
          minWidth: 760,
          onRowDoubleClick: openEdit,
        }}
      >
        <div className="mt-3 flex justify-end border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={createInitialValues}
            disabled={!empresaId || loading || saving || loadingInitialValues}
            title="Crea los términos habituales: Contado y créditos de 15, 30, 45, 60 y 90 días. No duplica los que ya existen."
            className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700 shadow-sm transition hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loadingInitialValues ? "Creando valores..." : "Valores iniciales"}
          </button>
        </div>
      </ErpListPage>

      <ModalShell
        open={modalOpen}
        title={form.id ? "Editar término de pago" : "Nuevo término de pago"}
        subtitle="Definí cuántos días tiene la empresa para pagar una compra o factura de proveedor."
        onClose={closeModal}
        maxWidth="max-w-xl"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={closeModal}
              disabled={saving}
              className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="termino-pago-form"
              disabled={saving}
              className="h-10 rounded-xl bg-slate-950 px-5 text-xs font-black text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Guardando..." : form.id ? "Guardar cambios" : "Crear término"}
            </button>
          </div>
        }
      >
        <form id="termino-pago-form" onSubmit={submit} className="space-y-5">
          <label className="block">
            <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-500">
              Nombre del término
            </span>
            <input
              autoFocus
              value={form.nombre}
              onChange={(event) =>
                setForm((current) => ({ ...current, nombre: event.target.value }))
              }
              placeholder="Ej. Crédito 30 días"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-500">
              Días de crédito
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={form.dias_credito}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  dias_credito: event.target.value,
                }))
              }
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
            <p className="mt-2 text-xs font-semibold text-slate-400">
              Usá 0 días para contado. La fecha de vencimiento será igual a la fecha de emisión.
            </p>
          </label>
        </form>
      </ModalShell>
    </>
  );
}
