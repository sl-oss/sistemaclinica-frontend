import { money, numero, limpiarDecimalInput } from "../utils/cajaChicaUtils";

export default function MovimientosCajaChica({model}) {
 const {saldoInicial,setSaldoInicial,gastosConBalance,totalIngresos,totalEgresos,agregarFila,abrirModalGastoEditar,eliminarFila}=model;
 const docs=gastosConBalance.filter(g=>[g.tipoDoc,g.concepto,g.proveedor,g.comprobante].some(v=>String(v||" ").trim())||numero(g.ingreso)>0||numero(g.egreso)>0);
 return <section className="cc-panel cc-documents-panel">
  <div className="cc-panel-heading">
   <div><h2>Documentos y movimientos <span className="cc-count-badge">{docs.length}</span></h2><p>Gastos, ingresos y reposiciones del período.</p></div>
   <button type="button" className="cc-button-dark" onClick={agregarFila}>Agregar documento</button>
  </div>
  <div className="cc-documents-meta">
   <label><span>Saldo inicial</span><div className="cc-money-input"><span>$</span><input aria-label="Saldo inicial" type="text" inputMode="decimal" value={saldoInicial} onChange={e=>setSaldoInicial(limpiarDecimalInput(e.target.value))} placeholder="0.00"/></div></label>
   <p>Ingresos <b>$ {money(totalIngresos)}</b></p><p>Gastos <b>$ {money(totalEgresos)}</b></p>
  </div>
  <div className="cc-documents-scroll">
   <table className="cc-documents-table"><thead><tr><th>Documento</th><th>Concepto / proveedor</th><th>Ingreso</th><th>Egreso</th><th>Saldo</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>
    {docs.map(g=><tr key={g.id}>
     <td><b>{g.tipoDoc||"Documento"} {g.comprobante||""}</b><small>{g.fecha||"Sin fecha"} · #{g.index}</small></td>
     <td><span>{g.concepto||"—"}</span><small>{g.proveedor||"—"}</small></td>
     <td className="cc-amount cc-income">$ {money(g.ingresoNum)}</td><td className="cc-amount">$ {money(g.egresoNum)}</td><td className="cc-amount cc-balance">$ {money(g.balance)}</td>
     <td><div className="cc-row-actions"><button type="button" title="Editar documento" aria-label={"Editar documento "+g.index} onClick={()=>abrirModalGastoEditar(g)}>✎</button><button type="button" title="Eliminar documento" aria-label={"Eliminar documento "+g.index} onClick={()=>eliminarFila(g.id)} className="cc-delete">×</button></div></td>
    </tr>)}
    {!docs.length&&<tr><td colSpan={6}><div className="cc-empty-documents"><div className="cc-empty-icon" aria-hidden="true">▤</div><span>Agregá tu primer documento</span><p>Registrá gastos, ingresos o reposiciones de esta liquidación.</p><button type="button" className="cc-empty-add" onClick={agregarFila}>Agregar documento →</button></div></td></tr>}
   </tbody></table>
  </div>
  <div className="cc-documents-footer"><span>Saldo inicial <b>$ {money(numero(saldoInicial))}</b></span><span>Balance <b>$ {money(docs.length?docs[docs.length-1].balance:numero(saldoInicial))}</b></span></div>
 </section>;
}
