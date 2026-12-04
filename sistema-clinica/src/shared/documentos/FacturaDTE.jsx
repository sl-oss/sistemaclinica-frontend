import {montoEnLetras} from './montoEnLetras';
export {montoEnLetras} from './montoEnLetras';
import { QRCodeSVG } from "qrcode.react"; // npm i qrcode.react
import "./FacturaDTE.css";

/* ───────── Utilidades ───────── */
const money = (n) =>
  Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/* ───────── Componente ─────────
 * Props:
 *  - dte: ver el ejemplo en ejemploDTE.js
 * Si no envías `resumen`, los totales se calculan (Factura tipo 01: precios con IVA incluido).
 */
export default function FacturaDTE({dte}) {
 const {emisor={},receptor={},id={},items:lineas=[],sums=[],total:totalPagar=0}=dte;
 const fechaVista=String(id.fechaEmision||'');
 const qrUrl=`https://admin.factura.gob.sv/consultaPublica?${new URLSearchParams({ambiente:id.ambiente||'00',codGen:id.codigoGeneracion||'',fechaEmi:id.fechaEmision||''})}`;
 const fiscal=dte.fiscal,certificado=fiscal&&id.codigoGeneracion&&id.selloRecepcion;
 return <article className="dte" aria-label={dte.titulo}>
 <header className="dte-head"><div className="dte-logo">{emisor.logoUrl?<img src={emisor.logoUrl} alt="Logo"/>:<span style={{color:'#64748b',fontSize:10}}>Sin logo</span>}</div><div className="dte-company"><h1>{emisor.nombre}</h1><p className="dte-sub">{emisor.actividad}</p><p>NIT {emisor.nit||'—'} · NRC {emisor.nrc||'—'}</p><p>{emisor.direccion} · {emisor.telefono}</p></div><div className="dte-title"><h2>{dte.titulo}</h2><i/><p className="dte-sub">{fiscal?'Documento Tributario Electrónico':'Documento comercial'}</p>{fiscal&&<p>Tipo {dte.tipo}</p>}</div></header><div className="dte-stripe"><span/></div>
 {fiscal&&id.ambiente==='00'&&<p className="dte-warning">AMBIENTE 00 · PRUEBAS · SIN VALOR TRIBUTARIO</p>}
 {dte.invalidacion&&<section style={{border:'2px solid #be123c',background:'#fff1f2',color:'#9f1239',padding:'14px 18px',margin:'16px 0',breakInside:'avoid'}}><strong style={{display:'block',fontSize:22,letterSpacing:2}}>DOCUMENTO INVALIDADO</strong><p style={{fontSize:10,overflowWrap:'anywhere'}}>Invalidación procesada por MH · {dte.invalidacion.fecha||''}<br/>Evento: {dte.invalidacion.codigo}<br/>Sello de invalidación: {dte.invalidacion.sello}</p></section>}
 <section className="dte-card dte-control"><dl>{[[fiscal?'Número de control':'Número',id.numeroControl],...(fiscal?[["Código de generación",id.codigoGeneracion||'Pendiente'],['Sello de recepción',id.selloRecepcion||'Pendiente']]:[]),['Fecha de emisión',fechaVista+' '+(id.horaEmision||'')],...(id.fechaVencimiento?[['Vencimiento',id.fechaVencimiento]]:[]),...(dte.fechaEntrega?[['Entrega esperada',dte.fechaEntrega]]:[]),['Moneda',id.moneda],...(dte.estado?[['Estado',dte.estado]]:[])] .map(([k,v])=><div key={k}><dt>{k}</dt><dd className="mono">{v}</dd></div>)}</dl><div className="dte-qr">{certificado?<><QRCodeSVG value={qrUrl} size={86} level="M"/><small>Consulta MH</small></>:<small className="dte-no-qr">{fiscal?'Pendiente de recepción MH':'Documento comercial · sin QR fiscal'}</small>}</div></section>
 <section className="dte-parties"><Party titulo="Emisor" filas={[["Nombre",emisor.nombre],["NIT",emisor.nit],["NRC",emisor.nrc],["Actividad",emisor.actividad],["Dirección",emisor.direccion],["Contacto",[emisor.telefono,emisor.correo].filter(Boolean).join(' · ')]]}/><Party titulo={dte.tipo==='14'?'Sujeto excluido':dte.tipo==='pedido'?'Proveedor':'Receptor'} filas={[["Nombre",receptor.nombre],["Documento",receptor.documento],["NRC",receptor.nrc],["Actividad",receptor.actividad],["Dirección",receptor.direccion],["Contacto",[receptor.telefono,receptor.correo].filter(Boolean).join(' · ')]]}/></section>
 <table className="dte-table"><thead><tr><th className="c">#</th><th className="c">Cant.</th><th className="l">Descripción / unidad</th><th>Precio unit.</th><th>Descuento</th>{dte.tipo==='14'?<th>Compra</th>:fiscal?<><th>No sujeta</th><th>Exenta</th><th>Gravada</th></>:<th>Importe</th>}</tr></thead><tbody>{lineas.map(l=><tr key={l.n}><td className="c">{l.n}</td><td className="c">{Number(l.cantidad).toLocaleString('en-US',{maximumFractionDigits:8})}</td><td className="l">{l.descripcion}<br/><small>{l.codigo?l.codigo+' · ':''}{l.unidad}</small></td><td>{Number(l.precioUnitario).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:8})}</td><td>{money(l.descuento)}</td>{dte.tipo==='14'?<td>{money(l.compra)}</td>:fiscal?<><td>{money(l.ventaNoSujeta)}</td><td>{money(l.ventaExenta)}</td><td>{money(l.ventaGravada)}</td></>:<td>{money(l.importe)}</td>}</tr>)}</tbody></table>
 <section className="dte-bottom"><div className="dte-left"><div className="dte-card dte-letras"><small>Valor en letras</small><b>{dte.totalLetras||montoEnLetras(totalPagar)}</b></div><div className="dte-card dte-cond"><small>Condición de la operación</small><b>{dte.condicionOperacion}</b>{dte.referencia&&<p>Referencia: {dte.referencia}</p>}{dte.pagos.map((p,i)=><p key={i}>Pago MH {p.codigo}: ${money(p.montoPago)} {p.referencia||''}</p>)}</div></div><div className="dte-right"><div className="dte-card dte-totals">{sums.map(([l,v],i)=><Linea key={i} l={l} v={v}/>)}</div><div className="dte-pay"><span><small>{dte.invalidacion?'TOTAL ORIGINAL DEL DOCUMENTO':'TOTAL A PAGAR'}</small><small>{id.moneda}</small></span><strong>${money(totalPagar)}</strong></div></div></section>
 {dte.relacionados.length>0&&<section className="dte-card dte-note"><h3>Documentos relacionados</h3>{dte.relacionados.map((r,i)=><p key={i}>Tipo {r.tipoDocumento} · {r.numeroDocumento} · {r.fechaEmision}</p>)}</section>}
 {dte.entrega&&<section className="dte-card dte-note"><h3>Dirección de entrega</h3><p>{dte.entrega}</p></section>}
 {dte.observaciones&&<section className="dte-card dte-note"><h3>{['05','06'].includes(dte.tipo)?'Motivo del ajuste':'Observaciones'}</h3><p>{dte.observaciones}</p></section>}{dte.terminos&&<section className="dte-card dte-note"><h3>Términos y condiciones</h3><p>{dte.terminos}</p></section>}
 {dte.firma&&<section className="dte-card dte-note"><h3>Confirmación de cotización</h3><p>{dte.firma.nombre_firmante} · {dte.firma.referencia||''}</p>{/^data:image\/png;base64,/.test(dte.firma.firma_png||'')&&<img src={dte.firma.firma_png} alt="Firma de confirmación" style={{maxWidth:240,maxHeight:80}}/>}</section>}
 <DocumentoPie dte={dte}/></article>;
}
function Party({titulo,filas}){return <div className="dte-card dte-party"><h3><i/>{titulo}</h3><dl>{filas.filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>;}
function Linea({l,v}){return <div className="dte-line"><span>{l}</span><b>{money(v)}</b></div>;}

export function DocumentoPie({dte}){const fiscal=dte.fiscal;return <div className="dte-page-footer"><footer className="dte-foot"><p>{fiscal?'Representación gráfica de un Documento Tributario Electrónico (DTE). Su validez se verifica con el código QR o en la consulta pública del Ministerio de Hacienda.':'Documento comercial. No sustituye un DTE.'}{dte.elaborado?' · Elaborado por: '+dte.elaborado:''}</p><div className="dte-atlas-brand" aria-label="Atlas ERP"><svg width="30" height="34" viewBox="0 0 30 34" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M4 29 15 12 26 29M9 22h12" fill="none" stroke="#052E2B" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/><circle cx="15" cy="6" r="5" fill="#F59E0B"/></svg><b>Atlas ERP</b></div></footer><div className="dte-footer-stripe"><span/></div></div>;}
