import { numero, money } from "../utils/cajaChicaUtils";

export default function LiquidacionCajaChica({model}) {
 const {saldoInicial,observaciones,setObservaciones,elaboradoPor,setElaboradoPor,revisadoPor,setRevisadoPor,autorizadoPor,setAutorizadoPor,totalIngresos,totalEgresos,montoTotalDisponible,montoDeberiaQuedar,efectivoContadoCierre,diferencia}=model;
 return <section className="cc-panel cc-notes-panel">
  <div className="cc-panel-heading"><div><h2>Liquidación y responsables</h2><p>Observaciones y nombres para las firmas.</p></div></div>
  <label className="cc-notes-label">Observaciones / explicación de la diferencia<textarea rows={2} value={observaciones} onChange={e=>setObservaciones(e.target.value)} placeholder="Escribí aquí cualquier observación del período..."/></label>
  <div className="cc-responsibles">{[["Elabora",elaboradoPor,setElaboradoPor],["Revisa",revisadoPor,setRevisadoPor],["Autoriza",autorizadoPor,setAutorizadoPor]].map(([label,value,set])=><label key={label}>{label}<input value={value} onChange={e=>set(e.target.value)} placeholder="Nombre completo"/></label>)}</div>
  <details className="cc-breakdown"><summary>Ver desglose de la liquidación</summary>
   <dl>{[["Saldo inicial",numero(saldoInicial)],["Ingresos / reposiciones",totalIngresos],["Total disponible para gastos",montoTotalDisponible],["Gastos comprobados",totalEgresos],["Efectivo esperado",montoDeberiaQuedar],["Efectivo contado",efectivoContadoCierre],["Diferencia",diferencia]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{Number(value)<0?"− ":""}$ {money(Math.abs(value))}</dd></div>)}</dl>
  </details>
 </section>;
}
