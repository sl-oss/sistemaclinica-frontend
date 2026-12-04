import '../styles/atlasListado088.css';
import '../styles/atlasListado090.css';
import AtlasListadoTabla088 from '../components/AtlasListadoTabla088';
import { useEffect, useMemo, useState } from "react";
import { ErpActionsMenu } from "../../../shared/ui/erp";
import { listQuotes } from "../services/ventasService";
import { ESTADOS_COTIZACION, money } from "../utils/ventasConstants";

const empresaIdOf = (value) => (typeof value === "object" ? value?.id : value);

export default function CotizacionesVentaPage({ empresaActiva, onOpen, onCreate }) {
  const empresaId = empresaIdOf(empresaActiva);
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("todos");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!empresaId) { setRows([]); setLoading(false); return; }
      setRows([]); setLoading(true); setMessage("");
      try { const data = await listQuotes(empresaId); if (mounted) setRows(data); }
      catch (e) { if (mounted) setMessage(e.message || "No se pudieron cargar las cotizaciones."); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [empresaId]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (status !== "todos" && row.estado !== status) return false;
      if (!q) return true;
      return [row.numero, row.cliente_nombre, row.referencia, row.estado, row.total].filter(Boolean).join(" ").toLowerCase().includes(q);
    });
  }, [rows, search, status]);

  const columns = [
    { key: "numero", header: "Cotización", render: (row) => <button type="button" onClick={() => onOpen(row.id)} className="font-black text-cyan-700 hover:underline">{row.numero}</button> },
    { key: "fecha", header: "Fecha" },
    { key: "cliente_nombre", header: "Cliente" },
    { key: "estado", header: "Estado", render: (row) => <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-black uppercase text-slate-700">{row.estado}</span> },
    { key: "total", header: "Total", align: "right", render: (row) => <span className="font-black">{money(row.total)}</span> },
    { key: "acciones", header: "", align: "right", render: (row) => <ErpActionsMenu label={row.numero} actions={[{ key: "open", label: "Ver / editar", icon: "✎", onClick: () => onOpen(row.id) }]} /> },
  ];

  return <div className="atlas-listado088 av091-quotes"><section className="al-header"><div className="al-toolbar">
   <div className="al-heading"><p>Ventas</p><h1>Cotizaciones de venta<span role="status">{loading?'Cargando…':`${visible.length} de ${rows.length}`}</span></h1></div>
   <div className="al-search av091-quote-search"><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar número, cliente o referencia…" aria-label="Buscar cotizaciones"/><select aria-label="Estado de cotización" value={status} onChange={e=>setStatus(e.target.value)}><option value="todos">Todos los estados</option>{ESTADOS_COTIZACION.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
   <div className="al-actions"><button type="button" disabled={!empresaId} onClick={onCreate}>Nueva cotización</button></div>
  </div>{message&&<p role="alert">{message}</p>}</section><AtlasListadoTabla088 columns={columns} rows={visible} loading={loading} loadingText="Cargando cotizaciones…" emptyText="No hay cotizaciones con esta búsqueda." onRowDoubleClick={row=>onOpen(row.id)}/></div>;
}
