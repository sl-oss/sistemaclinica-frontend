import ClasificarVentasLoteModal from '../components/ClasificarVentasLoteModal';
import {ventasClasificables,clasificarVentasLote} from '../utils/clasificarVentasLote';
import RentaManualModal from '../components/RentaManualModal';
import {erroresManuales} from '../utils/rentaManual';
import useEmpresaActiva from '../../../../hooks/useEmpresaActiva';
import {useEffect,useMemo,useRef,useState} from 'react';
import {cargarFiscal,guardarFiscal,guardarFiscalContacto} from '../services/fiscalService';
import {construirDocumentos,soportesDcl,firmarRevision} from '../utils/documentos';
import {calcular,AJUSTES,RENGLONES} from '../utils/calculos';
import {generarAnexo,csvMH,descargar,anexoComplemento,validarDocumento,anexoRenta} from '../utils/anexos';
import {erroresPeriodo} from '../utils/validacion';
import {ANEXOS} from '../utils/catalogos';import {decimal,money,mes} from '../utils/numeros';
import LibroTabla from '../components/LibroTabla';import Liquidacion from '../components/Liquidacion';import DocumentoFiscalModal from '../components/DocumentoFiscalModal';import ComplementoModal from '../components/ComplementoModal';
import '../styles/fiscal.css';
const hoy=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/El_Salvador',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7);
const EMPTY={tasa_pac:1.75,ajustes:{},clasificaciones:{},complementos:[],renta_manuales:[]};
export default function LibrosIvaPage({empresaActiva:prop}){
 const {empresaActiva:local}=useEmpresaActiva();const activa=prop||local;const key=typeof activa==='string'?activa:activa?.id||activa?.empresa_id;
 return <FiscalEmpresa key={key||'sin-empresa'} empresaActiva={activa}/>;
}
function FiscalEmpresa({empresaActiva}){
 const empresa=typeof empresaActiva==='string'?empresaActiva:empresaActiva?.id||empresaActiva?.empresa_id;
 const [periodo,setPeriodo]=useState(hoy),[tab,setTab]=useState('liquidacion'),[bundle,setBundle]=useState(null),[datos,setDatos]=useState(EMPTY),[registro,setRegistro]=useState(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[exporting,setExporting]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[query,setQuery]=useState(''),[vista,setVista]=useState('periodo'),[edit,setEdit]=useState(null),[complemento,setComplemento]=useState(false),[rentaModal,setRentaModal]=useState(null);
 const [clasificarVentas,setClasificarVentas]=useState(false);
 const generation=useRef(0),saved=useRef(JSON.stringify(EMPTY)),op=useRef(false);const cerrado=registro?.estado==='cerrado';
 const dirty=JSON.stringify(datos)!==saved.current;
 async function load(){const gen=++generation.current;if(!empresa)return;setLoading(true);setError('');setEdit(null);setComplemento(false);setRentaModal(null);setClasificarVentas(false);setBundle(null);setRegistro(null);
 try{const b=await cargarFiscal(empresa,periodo);if(gen!==generation.current)return;
 const d={...EMPTY,...(b.registro?.datos||{}),tasa_pac:b.registro?.datos?.tasa_pac??b.config?.tasa_pac??1.75};
 if(!b.registro&&b.anterior?.estado==='cerrado'){
 const t=b.anterior.datos?.snapshot?.totales;
 if(t){d.ajustes={...d.ajustes};for(const [key,value] of [['remanente_iva',t.remanente_siguiente],['excedente_retenciones_iva',t.excedente_retenciones_siguiente],['excedente_pac',t.excedente_pac_siguiente]])if(value>0)d.ajustes[key]={monto:decimal(value),soporte:`Cierre ${b.anterior.periodo.slice(0,7)}`};}
 }
 setBundle(b);setRegistro(b.registro);setDatos(d);saved.current=JSON.stringify(d);
 }catch(e){if(gen===generation.current)setError(e.message||'No se pudo cargar');}finally{if(gen===generation.current)setLoading(false);}}
 useEffect(()=>{load();return()=>{generation.current++;};},[empresa,periodo]);
 useEffect(()=>{const f=e=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',f);return()=>window.removeEventListener('beforeunload',f);},[dirty]);
 const documentos=useMemo(()=>cerrado&&datos.snapshot?datos.snapshot.documentos:construirDocumentos(bundle?.fuentes||{},periodo,datos.clasificaciones,{...(bundle?.contexto||{}),declarados:bundle?.declarados||[],periodos_cerrados:bundle?.periodos_cerrados||[]}),[bundle,datos,periodo,cerrado]);
 const totales=useMemo(()=>cerrado&&datos.snapshot?datos.snapshot.totales:calcular(documentos,datos),[documentos,datos,cerrado]);
 const errores=useMemo(()=>erroresPeriodo(documentos,{...datos,sector_empresa_actual:bundle?.contexto?.empresa?.sector_fiscal},periodo,bundle?.declarados||[]),[documentos,datos,periodo,bundle]);
 const noGuardado=dirty?'Cambios sin guardar':'Guardado';
 const filtrados=documentos.filter(d=>{
 if(vista==='periodo'&&!d.incluido)return false;
 if(tab==='compras'&&d.origen!=='compra')return false;
 if(tab==='ccf'&&(d.origen!=='venta'||d.tipo==='01'))return false;
 if(tab==='fcf'&&(d.origen!=='venta'||d.tipo!=='01'))return false;
 if(tab==='renta'&&(d.origen!=='compra'||d.renta<=0))return false;
 return `${d.nombre} ${d.control} ${d.codigo} ${d.nit} ${d.dui}`.toLowerCase().includes(query.toLowerCase());});
 const ventasLote=ventasClasificables(documentos,bundle?.declarados||[]);
 const ventasFiltradasLote=ventasLote.filter(d=>filtrados.some(f=>f.key===d.key));
 function aplicarClasificacionVentas(config,scope){
 if(cerrado||loading||busy||op.current)throw new Error('El período no está disponible para editar.');
 const destino=scope==='filtradas'?ventasFiltradasLote:ventasLote;
 const r=clasificarVentasLote(destino,datos.clasificaciones,config,periodo);
 setDatos(d=>({...d,clasificaciones:r.clasificaciones}));setClasificarVentas(false);
 setNotice(`Clasificación aplicada a ${r.aplicadas} ventas: ${r.revisadas} revisadas y ${r.pendientes} con otros datos pendientes. Guardá el período para conservar los cambios.`);
 }
 async function guardarRevisionDocumento(v,opciones={}){
 if(op.current||cerrado)throw new Error('El período no está disponible para editar.');
 op.current=true;setBusy(true);const gen=generation.current;const documento=edit;
 try{
  if(opciones.guardarContacto){
   const id=documento.predeterminados?.contacto_id;if(!id)throw new Error('Vinculá un contacto único antes de guardar predeterminados.');
   const r=await guardarFiscalContacto(empresa,id,documento.origen,{...v,guardar_renta:documento.origen==='compra'&&documento.renta>0});
   if(gen!==generation.current)return;
   setBundle(b=>({...b,contexto:r.contexto}));
  }
  if(gen!==generation.current)return;
  setDatos(d=>({...d,clasificaciones:{...d.clasificaciones,[documento.key]:firmarRevision(documento,v)}}));setEdit(null);
  setNotice(opciones.guardarContacto?'Predeterminados guardados en Contactos. Guardá el período para conservar también la revisión del documento.':'Revisión actualizada. Guardá el período para conservarla.');
 }finally{op.current=false;if(gen===generation.current)setBusy(false);}
 }
 async function persist(accion='guardar',motivo=''){
 if(op.current)return;op.current=true;setBusy(true);setError('');setNotice('');
 try{if(accion==='cerrar'&&errores.length)throw new Error('Resolvé las observaciones antes de cerrar el período.');
 const next={...datos,revision_fuentes:bundle.fuentes.revision,revision_contexto:bundle.contexto?.revision,...(accion==='cerrar'?{snapshot:{documentos,totales,version_motor:'1.0',generado_at:new Date().toISOString()}}:{})};
 const r=await guardarFiscal(empresa,periodo,registro?.version||0,next,accion,motivo);setRegistro(r);setDatos(r.datos);saved.current=JSON.stringify(r.datos);setNotice(accion==='cerrar'?'Período cerrado. Se conservó el resumen y detalle revisado.':accion==='reabrir'?'Período reabierto con motivo. Actualizá fuentes y revisá cambios.':'Cambios guardados.');
 }catch(e){setError(e.message);}finally{op.current=false;setBusy(false);}}
 function exportar(tipo){setError('');try{if(dirty)throw new Error('Guardá los cambios antes de exportar');if(errores.length)throw new Error('Resolvé las observaciones antes de exportar: '+errores[0]);const rows=generarAnexo(tipo,documentos,datos,periodo);descargar(`F${tipo==='renta'?'14':'07'}_${tipo}_${periodo.replace('-','')}.csv`,csvMH(rows));}catch(e){setError(e.message);}}
 async function reporte(formato){
 if(exporting)return;setExporting(true);setError('');
 try{const libro=['compras','ccf','fcf','renta'].includes(tab);
 const libroCompleto=formato==='pdf'&&['compras','ccf','fcf'].includes(tab);
 const opciones={empresa:{...empresaActiva,...bundle?.contexto?.empresa},periodo,tab,documentos:libro&&!libroCompleto?filtrados:documentos,totales,datos,cerrado,errores,filtros:libro&&!libroCompleto?`${vista==='periodo'?'Incluidos en el período':'Todos los documentos cargados'}${query?' · Búsqueda: '+query:''}`:''};
 if(formato==='pdf'){const {exportarPdfFiscal}=await import('../utils/exportarPdf');exportarPdfFiscal(opciones);}
 else{const {exportarExcelFiscal}=await import('../utils/exportarExcel');exportarExcelFiscal(opciones);}
 }catch(e){setError(e.message||'No se pudo exportar el reporte');}finally{setExporting(false);}
 }

 function revisarConfigurados(){
 const next={...datos.clasificaciones};let count=0;
 for(const d of filtrados){if(!d.incluido||d.borrador||d.anulado)continue;
 try{if(validarDocumento({...d,revisado:true},periodo).length)continue;if(d.origen==='compra'&&d.renta>0)anexoRenta([d],periodo);
 next[d.key]=firmarRevision(d,d.config);count++;}catch{}}
 patch('clasificaciones',next);setNotice(`Se marcaron ${count} documentos configurados. Los incompletos siguen pendientes.`);
 }
 const patch=(k,v)=>setDatos(d=>({...d,[k]:v}));
 function exportLibro(){const headers=['Fecha','Documento','Tipo','Estado','Contacto','NIT','DUI','Gravada','Exenta','No sujeta','IVA','Renta','Incluido'];const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const lines=filtrados.map(d=>[d.fecha,d.control,d.tipo,d.estado,d.nombre,d.nit,d.dui,...['gravada','exenta','noSujeta','iva','renta'].map(k=>decimal(d.anulado?0:d[k])),d.incluido?'Sí':'No']);descargar(`Libro_${tab}_${periodo}.csv`,'\uFEFF'+[headers,...lines].map(r=>r.map(esc).join(';')).join('\r\n'));}
 return <section className="fiscal"><div className="fiscal-card fiscal-header"><div className="fiscal-header-top"><div className="fiscal-heading"><small>CONTABILIDAD · TRIBUTOS</small><h1>Libros de IVA y pago a cuenta</h1><p>{empresaActiva?.nombre||'Empresa activa'} · {periodo} · {cerrado?'Cerrado':noGuardado}</p></div><nav aria-label="Libros y reportes fiscales" className="fiscal-tabs no-print">{[['liquidacion','Cálculo IVA y PAC'],['compras','Libro de compras'],['ccf','Ventas contribuyentes'],['fcf','Consumidor final'],['renta','Retenciones renta'],['complementos','Complementos IVA'],['anexos','Anexos MH'],['ajustes','Ajustes y configuración']].map(([k,t])=><button key={k} onClick={()=>setTab(k)} aria-current={tab===k?'page':undefined} className={tab===k?'active':''}>{t}</button>)}</nav></div><div className="actions fiscal-header-actions no-print"><input aria-label="Período fiscal" type="month" min="2025-01" value={periodo} disabled={busy} onChange={e=>{if(e.target.value&&(!dirty||window.confirm('Hay cambios sin guardar. ¿Cambiar período?'))){setNotice('');setPeriodo(e.target.value);}}}/><button disabled={loading||busy} onClick={()=>{if(!dirty||window.confirm('Se descartarán los cambios sin guardar. ¿Actualizar?'))load();}}>Actualizar</button><button className="fiscal-export-excel" disabled={loading||busy||exporting||!bundle} onClick={()=>reporte('excel')}>Exportar Excel</button><button className="fiscal-export-pdf" disabled={loading||busy||exporting||!bundle} onClick={()=>reporte('pdf')}>Exportar PDF</button>{!cerrado?<><button className="cyan" disabled={loading||busy||!bundle} onClick={()=>persist()}>Guardar</button><button disabled={loading||busy||!bundle||!ventasLote.length} onClick={()=>setClasificarVentas(true)}>Clasificar ventas</button><button className="primary" disabled={loading||busy||!bundle||errores.length>0} onClick={()=>{if(window.confirm('¿Cerrar y conservar el detalle de este período?'))persist('cerrar');}}>Cerrar período</button></>:<button disabled={busy} onClick={()=>{const m=window.prompt('Motivo de reapertura (mínimo 8 caracteres)');if(m)persist('reabrir',m);}}>Reabrir con motivo</button>}</div></div>
 {!empresa&&<p className="fiscal-alert">Seleccioná una empresa.</p>}{error&&<div role="alert" className="fiscal-error">{error}</div>}{notice&&<p role="status" className="fiscal-info">{notice}</p>}{loading&&<p className="fiscal-card">Cargando documentos y período…</p>}
 {bundle&&!loading&&<>
 {cerrado&&(datos.revision_fuentes!==bundle.fuentes.revision||(datos.revision_contexto&&datos.revision_contexto!==bundle.contexto?.revision))&&<p className="fiscal-alert">Los documentos o la configuración fiscal cambiaron después del cierre. Se muestra el detalle conservado; reabrí con motivo para actualizarlo.</p>}
 {!cerrado&&documentos.some(d=>d.pendiente_anterior&&d.incluido)&&<p className="fiscal-info">{documentos.filter(d=>d.pendiente_anterior&&d.incluido).length} CCF / notas de débito pendientes de meses cerrados se incluyeron para revisión. Confirmá la recepción con retraso, su clasificación y el motivo antes de exportar. No se modifica el cierre original.</p>}
 {bundle.anterior?.estado!=='cerrado'&&<p className="fiscal-info">Sin cierre confirmado del mes anterior. Revisá e ingresá remanentes y excedentes iniciales con su referencia en Ajustes.</p>}
 <div className="fiscal-kpis">{[['debito','Débito fiscal'],['credito','Créditos y montos a favor'],['pac_renta','PAC y retenciones renta'],['total','Total a pagar']].map(([k,t])=><div className="fiscal-card" key={k}><small>{t}</small><strong>{money(totales[k])}</strong></div>)}</div>

 {errores.length>0&&<details className="fiscal-alert no-print"><summary>{errores.length} observaciones para revisar antes de exportar o cerrar</summary><ul>{errores.slice(0,100).map((e,i)=><li key={i}>{e}</li>)}</ul></details>}
 <div className="fiscal-card">
 {tab==='liquidacion'&&<><div className="fiscal-toolbar"><h2>Liquidación mensual · tasa PAC {datos.tasa_pac} %</h2><button onClick={()=>descargar(`Calculo_${periodo}.csv`,'\uFEFFRenglón;Monto\r\n'+RENGLONES.map(([k,v])=>`${v};${decimal(totales[k])}`).join('\r\n'))}>Exportar resumen</button></div><Liquidacion totales={totales}/><p className="small">Los ajustes y montos a favor se detallan en su pestaña. Resumen de trabajo; no transmite declaraciones al MH.</p></>}
 {['compras','ccf','fcf','renta'].includes(tab)&&<><div className="fiscal-toolbar"><input placeholder="Buscar contacto, documento, NIT…" value={query} onChange={e=>setQuery(e.target.value)}/><select value={vista} onChange={e=>setVista(e.target.value)}><option value="periodo">Incluidos en el período</option><option value="todos">Todos: actuales, borradores y 3 meses anteriores</option></select><button onClick={exportLibro}>Exportar libro</button>{!cerrado&&<button onClick={revisarConfigurados}>Revisar configurados</button>}<span className="small">{filtrados.length} documentos</span></div>{tab==='compras'&&<p className="fiscal-info">Las FCF de compras se muestran como costo sin crédito fiscal y no se exportan al anexo 3. El sujeto excluido se exporta al anexo 5. El libro conserva cada documento individual.</p>}{tab==='renta'&&<p className="small">Retenciones provenientes de compras. Los registros manuales aparecen en la sección de abajo.</p>}<LibroTabla documentos={filtrados} onEdit={setEdit}/></>}
 {tab==='renta'&&<>
 <div className="fiscal-toolbar"><h2>Registros manuales F14 · planilla y otras retenciones</h2>{!cerrado&&<button className="cyan" onClick={()=>setRentaModal({})}>Agregar registro manual F14</button>}<button onClick={()=>exportar('renta')}>Exportar F14 completo</button></div>
 <p className="small">Se combinan con las retenciones de compras al exportar. Agregá los montos de la planilla y guardá el período para conservarlos.</p>
 <div className="fiscal-table-wrap"><table className="fiscal-table"><thead><tr><th>Persona / identificación</th><th>Origen / referencia</th><th>Código MH</th><th>Devengado</th><th>Bonificaciones</th><th>Renta retenida</th><th>Estado / acciones</th></tr></thead><tbody>{(datos.renta_manuales||[]).map(r=><tr key={r.id} className={r.anulado?'muted':''}><td>{r.nombre}<small>{r.dui||r.nit}</small></td><td>{({manual_planilla:'Manual / Planilla',manual_ccf:'CCF de compra / Servicios',manual_factura:'Factura de compra / Servicios'})[r.origen]||'Manual / Otra retención'}<small>{r.referencia}</small></td><td>{r.codigo_renta}</td><td>{money(r.devengado)}</td><td>{money(r.bonificaciones)}</td><td>{money(r.retenido)}</td><td>{r.anulado?<>Anulado<small>{r.motivo_anulacion}</small></>:cerrado?'Cerrado':<><button onClick={()=>setRentaModal(r)}>Editar</button><button onClick={()=>{const motivo=window.prompt('Motivo de anulación del registro manual');if(motivo?.trim()){patch('renta_manuales',(datos.renta_manuales||[]).map(x=>x.id===r.id?{...x,anulado:true,motivo_anulacion:motivo.trim(),anulado_at:new Date().toISOString()}:x));setNotice('Registro anulado. Guardá el período para conservar el cambio.');}}}>Anular</button></>}</td></tr>)}</tbody></table>{!(datos.renta_manuales||[]).length&&<p className="small">Todavía no hay registros manuales en este período.</p>}</div>
 </>}
 {tab==='anexos'&&<><p className="fiscal-info">CSV sin encabezados, separado por punto y coma. Ventas FCF agrupadas por día y clasificación; CCF individuales. La descarga valida todo el período. No incluye anexos especiales de combustibles, terceros o Decreto 357.</p><div className="fiscal-anexos">{ANEXOS.map(([k,t])=><button key={k} disabled={busy} onClick={()=>exportar(k)}>{t} ↗</button>)}</div><p className="small">F14: detalle de retenciones presentes en compras. Incluye también los registros manuales de planilla y otras retenciones capturados en Retenciones renta. Los borradores no se exportan.</p></>}
 {tab==='complementos'&&<><div className="fiscal-toolbar"><h2>Anticipos, retenciones y percepciones IVA</h2>{!cerrado&&<button onClick={()=>{const rows=soportesDcl(documentos,datos.complementos||[]);if(rows.length){patch('complementos',[...(datos.complementos||[]),...rows]);setNotice(`Se agregaron ${rows.length} soportes DCL. Revisá sus datos antes de guardar.`);}else setNotice('No hay DCL pendientes de incorporar.');}}>Incorporar DCL vinculados</button>}{!cerrado&&<button className="cyan" onClick={()=>setComplemento(true)}>Agregar soporte</button>}</div><p className="small">Registrá únicamente soportes reales. Los DCL guardados en compras no se contabilizan como otra factura; su anticipo se respalda aquí.</p><div className="fiscal-table-wrap"><table className="fiscal-table"><thead><tr><th>Anexo / fecha</th><th>Agente / sujeto</th><th>Documento</th><th>Base</th><th>Importe</th><th>Soporte</th><th/></tr></thead><tbody>{(datos.complementos||[]).map(r=><tr key={r.id} className={r.anulado?'muted':''}><td>{r.anexo} · {r.fecha}</td><td>{r.nit||r.dui}</td><td>{r.documento}</td><td>{money(r.base)}</td><td>{money(r.importe)}</td><td>{r.soporte}{r.anulado&&<small>Anulado: {r.motivo_anulacion}</small>}</td><td>{!cerrado&&!r.anulado&&<button onClick={()=>{const m=window.prompt('Motivo de anulación del soporte');if(m?.trim())patch('complementos',datos.complementos.map(x=>x.id===r.id?{...x,anulado:true,motivo_anulacion:m}:x));}}>Anular</button>}</td></tr>)}</tbody></table></div></>}
 {tab==='ajustes'&&<><div className="fiscal-toolbar"><h2>Configuración por empresa y ajustes del mes</h2><span className="small">Sector actual de empresa: {bundle.contexto?.empresa?.sector_fiscal||'sin configurar'} · se edita en Configuración → Empresa</span><label>Tasa PAC <select disabled={cerrado} value={datos.tasa_pac} onChange={e=>patch('tasa_pac',Number(e.target.value))}><option value={1.75}>1.75 % · general</option><option value={.3}>0.3 % · supuesto especial</option><option value={.75}>0.75 % · supuesto especial</option></select></label></div><p className="fiscal-info">La tasa se conserva para esta empresa y como valor inicial de próximos períodos. Revisá su aplicación según actividad. Los ajustes se registran con monto positivo y soporte; el cálculo aplica su efecto.</p><fieldset disabled={cerrado} className="fiscal-adjustments">{AJUSTES.map(([k,label])=><div key={k}><label>{label}</label><input aria-label={label} type="number" step=".01" min="0" value={datos.ajustes?.[k]?.monto||''} onChange={e=>patch('ajustes',{...datos.ajustes,[k]:{...datos.ajustes?.[k],monto:e.target.value}})}/><input aria-label={'Soporte '+label} placeholder="Referencia / motivo / declaración de origen" value={datos.ajustes?.[k]?.soporte||''} onChange={e=>patch('ajustes',{...datos.ajustes,[k]:{...datos.ajustes?.[k],soporte:e.target.value}})}/></div>)}</fieldset><details><summary>Historial de cambios guardados</summary>{bundle.auditoria.map(a=><p key={a.id} className="small">{a.fecha} · {a.accion} · {a.motivo} · {a.usuario_id}</p>)}</details></>}
 </div></>}
 {clasificarVentas&&!cerrado&&<ClasificarVentasLoteModal key={`${empresa}-${periodo}`} periodo={periodo} total={ventasLote.length} filtradas={ventasFiltradasLote.length} onClose={()=>setClasificarVentas(false)} onApply={aplicarClasificacionVentas}/>}
 {edit&&<DocumentoFiscalModal documento={edit} periodo={periodo} disabled={cerrado||edit.borrador||edit.anulado} onClose={()=>setEdit(null)} onSave={guardarRevisionDocumento}/>}
 {rentaModal&&!cerrado&&bundle&&!loading&&<RentaManualModal documentos={documentos} registro={rentaModal.id?rentaModal:null} periodo={periodo} sector={bundle.contexto?.empresa?.sector_fiscal} onClose={()=>setRentaModal(null)} onSave={row=>{const next=[...(datos.renta_manuales||[]).filter(r=>r.id!==row.id),row];const errs=erroresManuales(next,periodo,documentos);if(errs.length)throw new Error(errs[0]);patch('renta_manuales',next);setRentaModal(null);setNotice('Registro F14 actualizado. Guardá el período para conservarlo.');}}/>}
 {complemento&&<ComplementoModal periodo={periodo} documentos={documentos} onClose={()=>setComplemento(false)} onSave={r=>{anexoComplemento(r,periodo);patch('complementos',[...(datos.complementos||[]),r]);setComplemento(false);}}/>}
 </section>;
}
