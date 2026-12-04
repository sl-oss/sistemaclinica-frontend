import { useEffect, useMemo, useState } from "react";
import {
  ErpActionsMenu,
  ErpListPage,
} from "../../../ui/erp";
import {
  cancelInventoryOperation,
  listInventoryOperations,
} from "../services/recepcionesInventarioService";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

function dateLabel(value) {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-SV").format(date);
}

function numberLabel(value) {
  return new Intl.NumberFormat("es-SV", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function statusBadge(status) {
  const styles = {
    borrador: "bg-amber-50 text-amber-700",
    preparado: "bg-emerald-50 text-emerald-700",
    completado: "bg-emerald-50 text-emerald-700",
    cancelado: "bg-rose-50 text-rose-700",
  };

  const labels = {
    borrador: "Borrador",
    preparado: "Preparado",
    completado: "Completado",
    cancelado: "Cancelado",
  };

  return (
    <span
      className={`inline-flex rounded-lg px-2.5 py-1 text-[11px] font-black ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {labels[status] || status || "Borrador"}
    </span>
  );
}

function operationLabel(value) {
  if (value === "entrega") return "Entrega";
  return "Recepción";
}

function originLabel(row) {
  const type = row.documento_origen_tipo;
  const number = row.documento_origen_numero || "Sin número";

  if (type === "orden_compra") return `ODC ${number}`;
  if (type === "presupuesto_venta") return `Presupuesto ${number}`;
  return number;
}

export default function RecepcionesPage({
  empresaActiva,
  onOpen,
}) {
  const empresaId = getEmpresaId(empresaActiva);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("todos");
  const [operationType, setOperationType] = useState("recepcion");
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
      const data = await listInventoryOperations(empresaId, {
        tipoOperacion: operationType,
        estado: "todos",
      });
      setRows(data);
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudieron cargar las recepciones.");
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [empresaId, operationType]); // eslint-disable-line react-hooks/exhaustive-deps

  const visibleRows = useMemo(() => {
    const query = search.trim().toLowerCase();

    return rows.filter((row) => {
      if (status !== "todos" && row.estado !== status) return false;
      if (!query) return true;

      return [
        row.codigo,
        row.recibir_de_nombre,
        row.documento_origen_numero,
        row.documento_origen_tipo,
        row.estado,
        operationLabel(row.tipo_operacion),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [rows, search, status]);

  const cancelDraft = async (row) => {
    const accepted = window.confirm(
      `¿Cancelar la recepción ${row.codigo || "seleccionada"}?`
    );
    if (!accepted) return;

    setWorkingId(row.id);
    setMessage("");
    try {
      await cancelInventoryOperation(empresaId, row.id);
      await load();
      setMessage(`Recepción ${row.codigo} cancelada.`);
      setMessageType("success");
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo cancelar la recepción.");
      setMessageType("error");
    } finally {
      setWorkingId(null);
    }
  };

  const columns = [
    {
      key: "codigo",
      header: "Código",
      render: (row) => (
        <button
          type="button"
          onClick={() => onOpen?.(row.id)}
          className="font-black text-slate-950 transition hover:text-emerald-700 hover:underline"
        >
          {row.codigo || "Sin código"}
        </button>
      ),
    },
    {
      key: "recibir_de",
      header: operationType === "entrega" ? "Entregar a" : "Recibir de",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-black text-slate-800">
            {row.recibir_de_nombre || "Sin tercero"}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
            {operationLabel(row.tipo_operacion)}
          </p>
        </div>
      ),
    },
    {
      key: "fecha",
      header: "Fecha",
      render: (row) => (
        <div>
          <p className="font-black text-slate-800">
            {dateLabel(row.fecha_efectiva || row.fecha_programada)}
          </p>
          {row.fecha_programada && row.fecha_efectiva !== row.fecha_programada && (
            <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
              Programada: {dateLabel(row.fecha_programada)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "origen",
      header: "Documento origen",
      render: (row) => (
        <span className="font-bold text-slate-700">{originLabel(row)}</span>
      ),
    },
    {
      key: "detalle",
      header: "Detalle",
      render: (row) => (
        <div>
          <p className="font-black text-slate-800">
            {row.productos_count || row.lineas_count || 0}{" "}
            {(row.productos_count || row.lineas_count || 0) === 1
              ? "producto"
              : "productos"}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
            Recibido: {numberLabel(row.cantidad_recibida_total)} /{" "}
            {numberLabel(row.cantidad_demandada_total)}
          </p>
        </div>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      render: (row) => statusBadge(row.estado),
    },
    {
      key: "acciones",
      header: "Acción",
      align: "right",
      render: (row) => (
        <ErpActionsMenu
          label={row.codigo || "Recepción"}
          disabled={workingId === row.id}
          actions={[
            {
              key: "abrir",
              label: row.estado === "borrador" ? "Ver / editar" : "Ver detalle",
              icon: "↗",
              onClick: () => onOpen?.(row.id),
            },
            ...(row.estado === "borrador"
              ? [
                  {
                    key: "cancelar",
                    label: "Cancelar recepción",
                    icon: "×",
                    variant: "danger",
                    onClick: () => cancelDraft(row),
                  },
                ]
              : []),
          ]}
        />
      ),
    },
  ];

  return (
    <ErpListPage
      toolbar={{
        eyebrow: "INVENTARIO",
        title: operationType === "entrega" ? "Órdenes de entrega" : "Recepciones",
        searchValue: search,
        onSearchChange: setSearch,
        searchPlaceholder: "Buscar código, proveedor o documento origen...",
        filters: [
          {
            id: "tipo-operacion",
            label: "Tipo de operación",
            value: operationType,
            defaultValue: "recepcion",
            onChange: setOperationType,
            options: [
              { value: "recepcion", label: "Recepciones" },
              { value: "entrega", label: "Órdenes de entrega" },
            ],
          },
          {
            id: "estado",
            label: "Estado",
            value: status,
            defaultValue: "todos",
            onChange: setStatus,
            options: [
              { value: "todos", label: "Todos" },
              { value: "borrador", label: "Borrador" },
              { value: "preparado", label: "Preparado" },
              { value: "completado", label: "Completado" },
              { value: "cancelado", label: "Cancelado" },
            ],
          },
        ],
        countLabel: `${visibleRows.length} ${
          visibleRows.length === 1 ? "operación" : "operaciones"
        }`,
        message,
        messageType,
      }}
      table={{
        columns,
        rows: visibleRows,
        rowKey: "id",
        loading,
        loadingText: "Cargando operaciones de inventario...",
        emptyText:
          operationType === "entrega"
            ? "Todavía no hay órdenes de entrega registradas."
            : "Todavía no hay recepciones registradas.",
        minWidth: 1080,
        onRowDoubleClick: (row) => onOpen?.(row.id),
      }}
    />
  );
}
