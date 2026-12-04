import {useEffect,useRef,useState} from 'react';
import {OPERACIONES,INGRESOS} from '../utils/catalogos';
import {Selector,Campo} from './DocumentoFiscalModal';
export default function ClasificarVentasLoteModal({periodo,total,filtradas,onClose,onApply}){
 const [scope,setScope]=useState('todas'),[operacion,setOperacion]=useState(''),[ingreso,setIngreso]=useState(''),[pac,setPac]=useState('conservar'),[motivo,setMotivo]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const ref=useRef(null),lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;ref.current?.showModal();return()=>{alive.current=false;ref.current?.close();};},[]);
 const count=scope==='todas'?total:filtradas;
 async function aplicar(e){e.preventDefault();if(lock.current||!count)return;lock.current=true;setBusy(true);setError('');try{await onApply({operacion,ingreso,pac,motivo_pac:motivo},scope);}catch(e){if(alive.current)setError(e.message);}finally{lock.current=false;if(alive.current)setBusy(false);}}
 return <dialog ref={ref} className="fiscal-dialog" onCancel={e=>{if(lock.current)e.preventDefault();else onClose();}}><form onSubmit={aplicar}>
 <header><div><small>CONTABILIDAD · VENTAS · {periodo}</small><h2>Clasificar ventas en lote</h2><p>Una configuración para varias ventas.</p></div><button type="button" disabled={busy} aria-label="Cerrar" onClick={onClose}>✕</button></header>
 <div className="fiscal-modal-body"><p className="fiscal-info">Se reemplazarán operación e ingreso de <b>{count} ventas</b> del período abierto. Las facturas anuladas, borradores, excluidas y ya declaradas en otros cierres quedan fuera de la selección. Esta acción configura los documentos del período; los predeterminados de Contactos se conservan.</p>
 <fieldset className="fiscal-grid" disabled={busy}>
 <Campo label="Aplicar a"><select value={scope} onChange={e=>setScope(e.target.value)}><option value="todas">Todas las ventas incluidas · {total}</option><option value="filtradas" disabled={!filtradas}>Ventas del filtro actual · {filtradas}</option></select></Campo>
 <Selector label="Tipo de operación (renta)" value={operacion} onChange={setOperacion} options={[...OPERACIONES,['12','Ingresos ya retenidos F14/F910'],['13','No hecho generador ISR']]}/>
 <Selector label="Tipo de ingreso (renta)" value={ingreso} onChange={setIngreso} options={INGRESOS}/>
 <Campo label="Base de pago a cuenta"><select value={pac} onChange={e=>setPac(e.target.value)}><option value="conservar">Conservar decisión actual de cada venta</option><option value="si">Incluir base sin IVA</option><option value="no">Excluir de PAC con justificación</option></select></Campo>
 {pac==='no'&&<Campo label="Motivo de exclusión PAC"><input required minLength={8} value={motivo} onChange={e=>setMotivo(e.target.value)}/></Campo>}
 </fieldset><p className="small">Los documentos completos quedarán revisados automáticamente. Los que tengan otros datos faltantes conservarán sus observaciones para corregirlos.</p>{error&&<p role="alert" className="fiscal-error">{error}</p>}</div>
 <footer><button type="button" onClick={onClose} disabled={busy}>Cancelar</button><button className="primary" disabled={busy||!count||!operacion||!ingreso}>{busy?'Aplicando…':`Aplicar a ${count} ventas`}</button></footer>
 </form></dialog>;
}
