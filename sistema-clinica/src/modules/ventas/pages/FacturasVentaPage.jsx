import {tipoDocumento091,filasNotas091} from '../utils/documentosVenta091';
import {contextoNotas} from '../services/notasVentaService';
import '../styles/atlasListado088.css';
import '../styles/atlasListado090.css';
import AtlasListadoTabla088 from '../components/AtlasListadoTabla088';
import '../styles/estadosMh.css';
import {estadoFiscalVenta} from '../utils/estadoFiscalVenta';
import ImportarFacturasLoteModal from "../components/ImportarFacturasLoteModal";
import FacturasVentaBuscador,{FILTROS_VENTAS_INICIALES} from "../components/FacturasVentaBuscador";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {ErpActionsMenu} from "../../../shared/ui/erp";
import {listSalesInvoices,createManualSalesInvoice} from "../services/facturasVentaService";
import {indexarFacturas,filtrarFacturas,datosFactura} from "../utils/busquedaFacturas";
import {money} from "../utils/ventasConstants";
export default function FacturasVentaPage({empresaActiva,onOpen,onImport,onOpenNota,onNuevaNota}){
 const empresaId=typeof empresaActiva==='object'?empresaActiva?.id:empresaActiva;
 const [creating,setCreating]=useState(false),[importOpen,setImportOpen]=useState(false);
 const [rows,setRows]=useState([]),[filters,setFilters]=useState({...FILTROS_VENTAS_INICIALES}),[loading,setLoading]=useState(true),[message,setMessage]=useState('');
 const scope=useRef(empresaId),request=useRef(0);scope.current=empresaId;
 const load=useCallback(async()=>{
  if(scope.current!==empresaId)return;
  const version=++request.current;setLoading(true);setMessage('');
  if(!empresaId){setRows([]);setLoading(false);return;}
  try{const [facturas,contexto]=await Promise.all([listSalesInvoices(empresaId),contextoNotas(empresaId)]);const data=[...facturas.map(f=>({...f,_fila091:`factura:${f.id}`})),...filasNotas091(contexto?.notas||[])].sort((a,b)=>String(b.fecha||b.created_at||'').localeCompare(String(a.fecha||a.created_at||''))||String(a._fila091).localeCompare(String(b._fila091)));if(scope.current===empresaId&&version===request.current)setRows(data);}
  catch(e){if(scope.current===empresaId&&version===request.current)setMessage(e.message||'No se pudieron cargar las facturas.');}
  finally{if(scope.current===empresaId&&version===request.current)setLoading(false);}
 },[empresaId]);
 useEffect(()=>{setRows([]);setFilters({...FILTROS_VENTAS_INICIALES});setImportOpen(false);load();return()=>{request.current++;};},[load]);
 const createManual=async()=>{
  if(creating||!empresaId)return;setCreating(true);setMessage('');
  try{const id=await createManualSalesInvoice(empresaId);if(scope.current===empresaId)onOpen(id);}
  catch(e){if(scope.current===empresaId)setMessage(e.message);}
  finally{setCreating(false);}
 };
 const index=useMemo(()=>indexarFacturas(rows),[rows]);
 const visible=useMemo(()=>filtrarFacturas(index,filters),[index,filters]);
 const abrir091=(row,pay=false)=>row._nota091?onOpenNota?.(row._nota091):onOpen(row.id,pay);
  const columns=[{key:"numero",header:"Documento",render:(row)=><button onClick={()=>abrir091(row)} className="font-bold text-cyan-700">{datosFactura(row).numero||row.numero}</button>},{key:"cliente_nombre",header:"Cliente"},{key:"fecha",header:"Fecha"},{key:"tipo_dte",header:"Tipo",render:(row)=>tipoDocumento091(row.tipo_dte)},{key:"estado",header:"Estado",render:(row)=><span className="atlas-mh-state" data-mh={row.emision_mh?.estado}>{row._nota091?(row.estado==='borrador'?'Borrador de nota':row.estado||'Estado por consultar'):estadoFiscalVenta(row)}</span>},{key:"total",header:"Total",align:"right",render:(row)=>row.total==null?'—':money(row.total)},{key:"acciones",header:"Acción",align:"right",render:(row)=><ErpActionsMenu label={datosFactura(row).numero||row.numero||"factura"} actions={[
    {key:"open",label:row.estado==="borrador"?"Ver / editar":"Ver detalle",icon:row.estado==="borrador"?"✎":"◉",onClick:()=>abrir091(row)},
    ...(!row._nota091&&["generada","importada"].includes(row.estado)&&Number(row.total)>0?[{key:"pay",label:"Pagar factura",icon:"$",onClick:()=>abrir091(row,true)}]:[])
  ]}/>}];
 return <div className="atlas-listado088">
  <section className="al-header">
   <div className="al-toolbar">
    <div className="al-heading"><p className="text-[10px] font-black uppercase tracking-[0.25em] text-cyan-600">Ventas</p><h1 className="text-xl font-black text-slate-950">Documentos de venta<span role="status" className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500">{loading?'Cargando…':`${visible.length} de ${rows.length}`}</span></h1></div>
    <div className="al-search"><FacturasVentaBuscador value={filters} onChange={setFilters}/></div>
    <div className="al-actions">
     <details className="av091-new-note"><summary>Nueva nota ▾</summary><div><button type="button" disabled={!empresaId||creating} onClick={()=>onNuevaNota?.('05')}>Nota de crédito · NC</button><button type="button" disabled={!empresaId||creating} onClick={()=>onNuevaNota?.('06')}>Nota de débito · ND</button></div></details>
     
     <button type="button" disabled={loading||creating||!empresaId} onClick={load} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40">Actualizar</button>
     <button type="button" disabled={!empresaId||creating} onClick={()=>setImportOpen(true)} className="rounded-lg px-3 py-2 text-xs font-bold text-cyan-700 hover:bg-cyan-50 disabled:opacity-40">Importar JSON y PDF</button>
     <button type="button" disabled={!empresaId||creating} onClick={createManual} className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{creating?'Creando…':'Nueva factura manual'}</button>
    </div>
   </div>
   {message&&<p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{message}</p>}
   {filters.desde&&filters.hasta&&filters.desde>filters.hasta&&<p role="alert" className="mt-2 text-xs text-amber-700">La fecha Desde debe ser anterior o igual a Hasta.</p>}
  </section>
  <AtlasListadoTabla088 columns={columns} rows={visible} rowKey="_fila091" loading={loading} emptyText={rows.length?'No hay documentos con esta búsqueda. Revisá el texto o limpiá los filtros.':'No hay documentos. Creá una factura o una nota, o importá un DTE.'} onRowDoubleClick={row=>abrir091(row)}/>
  {importOpen&&empresaId&&<ImportarFacturasLoteModal key={empresaId} empresaId={empresaId} onClose={()=>setImportOpen(false)} onDone={load}/>}
 </div>;
}
