import { ui } from "../styles/cajaChicaStyles";
import { soloEntero } from "../utils/cajaChicaUtils";

export default function CajaChicaHeader({model}) {
 const {empresa,fechaDesde,setFechaDesde,fechaHasta,setFechaHasta,prefijoEmpresa,correlativoNum,setCorrelativoNum,correlativo,idActual,abrirHistorial,prepararNuevaLiquidacion,guardarLiquidacion,exportarExcel,exportarPDF}=model;
 return <section className="cc-header-panel">
  <div className="cc-heading-row">
   <div className="cc-brand"><p className="cc-eyebrow">TESORERÍA</p><div className="cc-title-line"><h1>Caja chica</h1><span className="cc-edit-badge"><i/>En edición</span></div><p>{empresa?.nombre||""}{prefijoEmpresa&&<span className="cc-prefix"> · {prefijoEmpresa}</span>}</p></div>
   <div className="cc-toolbar no-print">
    <button style={ui.btnSecondary} onClick={()=>prepararNuevaLiquidacion()}>Nueva liquidación</button>
    <button style={ui.btnSecondary} onClick={abrirHistorial}>Historial</button>
    <button style={ui.btnSecondary} onClick={exportarPDF}>PDF</button>
    <button style={ui.btnSecondary} onClick={exportarExcel}>Excel</button>
    <button style={ui.btnPrimary} onClick={guardarLiquidacion}>{idActual?"Actualizar":"Guardar"}</button>
   </div>
  </div>
  <div className="cc-info-box">
   <label className="cc-info-item"><strong>Desde</strong><input type="date" value={fechaDesde} onChange={e=>setFechaDesde(e.target.value)}/></label>
   <label className="cc-info-item"><strong>Hasta</strong><input type="date" value={fechaHasta} onChange={e=>setFechaHasta(e.target.value)}/></label>
   <label className="cc-info-item"><strong>No. de liquidación</strong><input value={correlativoNum} onChange={e=>setCorrelativoNum(soloEntero(e.target.value))}/></label>
   <label className="cc-info-item"><strong>Correlativo</strong><input value={correlativo} readOnly/></label>
  </div>
 </section>;
}
