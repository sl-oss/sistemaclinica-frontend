import {useEffect,useState} from "react";
import './facturasProveedorTabla.css';
export default function FacturasProveedorTabla({columns=[],rows=[],loading=false,onOpen,seleccionadas=[],onSeleccion,onSeleccionTodos}){
 const [page,setPage]=useState(1),[size,setSize]=useState(25);
 useEffect(()=>setPage(1),[rows,size]);
 const pages=Math.max(1,Math.ceil(rows.length/size)),current=Math.min(page,pages),offset=(current-1)*size;
 const cell=(key,row)=>columns.find(c=>c.key===key)?.render?.(row);
 const cols=[['seleccion','Seleccionar'],['fecha','Fecha'],['documento','Documento'],['proveedor','Proveedor'],['total','Total'],['saldo','Saldo'],['estado','Estado'],['acciones','Acciones']];
 const borradores=rows.filter(r=>r.estado_documento==='borrador'),marcadas=borradores.filter(r=>seleccionadas.includes(r.id)).length;
 function contenido(key,row){
  if(key==='seleccion')return <input type="checkbox" aria-label={`Seleccionar ${row.numero_control||row.numero_factura_fisica||row.id}`} disabled={row.estado_documento!=='borrador'} checked={seleccionadas.includes(row.id)} onChange={e=>onSeleccion?.(row.id,e.target.checked)}/>;
  if(key==='documento')return <div title={row.codigo_generacion||row.numero_control}>{cell(key,row)}</div>;
  if(key==='total')return <>{cell(key,row)}<details className="fp-breakdown"><summary>Desglose</summary><div><span>Subtotal</span>{cell('subtotal',row)}</div><div><span>Impuestos</span>{cell('impuestos',row)}</div><div><span>Origen</span>{cell('origen',row)}</div></details></>;
  if(key==='estado')return <div className="fp-table-status">{cell('estado_documento',row)}{row.estado_documento!=='borrador'&&cell('estado_pago',row)}</div>;
  return cell(key,row);
 }
 return <section className="fp-responsive-table" aria-label="Facturas de proveedor">
  {loading?<p className="fp-table-empty" role="status">Cargando facturas…</p>:!rows.length?<p className="fp-table-empty">No hay facturas de proveedor registradas.</p>:<table>
   <colgroup>{cols.map(([key])=><col key={key} className={`fp-col-${key}`}/>)}</colgroup>
   <thead><tr>{cols.map(([key,label])=><th key={key} scope="col">{key==='seleccion'?<input type="checkbox" aria-label="Seleccionar todos los borradores del filtro" disabled={!borradores.length} checked={!!borradores.length&&marcadas===borradores.length} ref={el=>{if(el)el.indeterminate=marcadas>0&&marcadas<borradores.length;}} onChange={e=>onSeleccionTodos?.(e.target.checked)}/>:label}</th>)}</tr></thead>
   <tbody>{rows.slice(offset,offset+size).map(row=><tr key={row.id} className={seleccionadas.includes(row.id)?'fp-row-selected':''} onDoubleClick={()=>onOpen?.(row)}>{cols.map(([key,label])=><td key={key} data-label={label} className={`fp-cell-${key}`}>{contenido(key,row)}{key==='documento'&&<button type="button" className="fp-table-open" onClick={()=>onOpen?.(row)}>Ver documento</button>}</td>)}</tr>)}</tbody>
  </table>}
 <footer className="ac091-pager"><span role="status">{loading?"Cargando…":rows.length?`Mostrando ${offset+1}–${Math.min(offset+size,rows.length)} de ${rows.length} resultados`:"0 resultados"}</span><div><label>Por página <select aria-label="Facturas por página" value={size} disabled={loading} onChange={e=>setSize(Number(e.target.value))}>{[25,50,100].map(n=><option key={n} value={n}>{n}</option>)}</select></label><button type="button" disabled={loading||current<=1} onClick={()=>setPage(current-1)}>Anterior</button><span>{current} / {pages}</span><button type="button" disabled={loading||current>=pages} onClick={()=>setPage(current+1)}>Siguiente</button></div></footer>
 </section>;
}
