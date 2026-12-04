import { useEffect, useMemo, useState } from "react";
import {
  ErpActionsMenu,
} from "../../../shared/ui/erp";
import AtlasComprasTabla from "../components/AtlasComprasTabla";
import EstadoPedidoBadge from "../components/EstadoPedidoBadge";
import { listPurchaseOrders } from "../services/comprasService";
import { money } from "../utils/calculosCompra";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

export default function PedidosCompraPage({
  empresaActiva,
  onOpen,
  onCreate,
}) {
  const empresaId = getEmpresaId(empresaActiva);
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("todos");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      if (!empresaId) {
        setOrders([]);
        setLoading(false);
        return;
      }

      setOrders([]);
      setLoading(true);
      setMessage("");
      try {
        const data = await listPurchaseOrders(empresaId);
        if (mounted) setOrders(data);
      } catch (error) {
        console.error(error);
        if (mounted) setMessage(error.message || "No se pudieron cargar los pedidos.");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [empresaId]);

  const visible = useMemo(() => {
    const q = search.toLowerCase().trim();
    return orders.filter((order) => {
      if (status !== "todos" && order.estado !== status) return false;
      if (!q) return true;
      return [
        order.numero,
        order.proveedor_nombre,
        order.referencia_proveedor,
        order.estado,
        order.total,
      ].filter(Boolean).join(" ").toLowerCase().includes(q);
    });
  }, [orders, search, status]);

  const columns = [
    {
      key: "numero",
      header: "Pedido",
      render: (row) => (
        <button
          type="button"
          onClick={() => onOpen(row.id)}
          className="font-black text-cyan-700 hover:underline"
        >
          {row.numero}
        </button>
      ),
    },
    {
      key: "proveedor",
      header: "Proveedor",
      render: (row) => (
        <div>
          <p className="font-black text-slate-900">{row.proveedor_nombre || "Sin proveedor"}</p>
          <p className="text-xs font-semibold text-slate-400">{row.referencia_proveedor || "Sin referencia"}</p>
        </div>
      ),
    },
    {
      key: "fecha_pedido",
      header: "Fecha de pedido",
      render: (row) => row.fecha_pedido || "—",
    },
    {
      key: "fecha_entrega",
      header: "Entrega esperada",
      render: (row) => row.fecha_entrega_esperada || "—",
    },
    {
      key: "estado",
      header: "Estado",
      render: (row) => <EstadoPedidoBadge estado={row.estado} />,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (row) => <span className="font-black text-slate-900">{money(row.total)}</span>,
    },
    {
      key: "acciones",
      header: "Acción",
      align: "right",
      render: (row) => (
        <ErpActionsMenu
          label={row.numero}
          actions={[
            {
              key: "open",
              label: "Ver / editar",
              icon: "✎",
              onClick: () => onOpen(row.id),
            },
            {
              key: "print",
              label: "Imprimir",
              icon: "⎙",
              variant: "violet",
              onClick: () => onOpen(row.id, { print: true }),
            },
          ]}
        />
      ),
    },
  ];

  return <div className="atlas-listado088 ac091-orders"><section className="al-header"><div className="al-toolbar">
    <div className="al-heading"><p>Compras</p><h1>Solicitudes / Pedidos<span role="status">{loading?'Cargando…':`${visible.length} de ${orders.length}`}</span></h1></div>
    <div className="al-search ac091-quote-search"><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar número, proveedor o referencia…" aria-label="Buscar pedidos"/><select aria-label="Estado de pedido" value={status} onChange={e=>setStatus(e.target.value)}>{[["todos","Todos los estados"],["borrador","Borrador"],["presupuesto_enviado","Presupuesto enviado"],["confirmado","Orden confirmada"],["recepcion_parcial","Recepción parcial"],["recibido","Recibido"],["cancelado","Cancelado"]].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div>
    <div className="al-actions"><button type="button" disabled={!empresaId} onClick={onCreate}>Nuevo pedido</button></div>
    </div>{message&&<p role="alert">{message}</p>}</section><AtlasComprasTabla columns={columns} rows={visible} loading={loading} loadingText="Cargando pedidos…" emptyText="No hay pedidos de compra con esta búsqueda." onRowDoubleClick={row=>onOpen(row.id)}/></div>;
}
