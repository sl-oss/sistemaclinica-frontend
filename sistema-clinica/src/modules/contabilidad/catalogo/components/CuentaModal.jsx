import ClasificacionBalance095 from './ClasificacionBalance095';
import {resolverCuentaFormulario,validarIdentidadEdicion} from '../utils/edicionCuenta';
import {useEffect,useMemo,useRef,useState} from 'react';
import CodigoCuentaPicker from './CodigoCuentaPicker';
import {analizarCodigo,aplicarCodigo} from '../utils/codigoCuenta';
import {TIPOS,NATURALEZAS,naturalezaInicial,validarCuenta} from '../utils/cuentas';
export default function CuentaModal({cuenta,cuentas=[],modo=cuenta?.id?'editar':'nueva',onSave,onClose}){
 let registro;try{registro=resolverCuentaFormulario(cuenta,cuentas,modo);}catch(e){return <CuentaCargaError key={modo} message={e.message} onClose={onClose}/>;}
 return <CuentaFormulario key={modo+':'+(registro.id||registro.padre_id||'raiz')} cuenta={registro} cuentas={cuentas} modo={modo} onSave={onSave} onClose={onClose}/>;
}
function CuentaCargaError({message,onClose}){
 const dialog=useRef(null);useEffect(()=>{const d=dialog.current;d?.showModal();return()=>d?.close();},[]);
 return <dialog className="cc-dialog" ref={dialog} onCancel={e=>{e.preventDefault();onClose();}}><header><h2>No se pudo cargar la cuenta</h2></header><p role="alert" className="cc-error">{message}</p><footer><button type="button" onClick={onClose}>Cerrar</button></footer></dialog>;
}
function CuentaFormulario({cuenta,cuentas,modo,onSave,onClose}){
 const [form,setForm]=useState(()=>({...cuenta})),[error,setError]=useState(''),[saving,setSaving]=useState(false);const dialog=useRef(null),pending=useRef(false);
 const usoManual=useRef(false),tipoManual=useRef(false);
 const analisis=useMemo(()=>analizarCodigo(form.codigo,cuentas,{...cuenta,activo:form.activo}),[form.codigo,form.activo,cuentas,cuenta]);
 const cambiarCodigo=codigo=>{setError('');setForm(f=>aplicarCodigo(f,codigo,cuentas,cuenta,usoManual.current,tipoManual.current));};
 const patch=(k,v)=>setForm(f=>({...f,[k]:v}));const dirty=JSON.stringify(form)!==JSON.stringify(cuenta);
 const cerrar=()=>{if(!pending.current&&(!dirty||window.confirm('Hay cambios sin guardar. ¿Cerrar el formulario?')))onClose();};
 useEffect(()=>{const d=dialog.current;d?.showModal();return()=>d?.close();},[]);
 useEffect(()=>{const handler=e=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);},[dirty]);
 const parent=cuentas.find(c=>c.id===form.padre_id);
 const resultado=parent&&['costo','gasto'].includes(parent.tipo);
 const tiposPermitidos=parent?TIPOS.filter(([k])=>resultado?['costo','gasto'].includes(k):k===parent.tipo):TIPOS;
 return <dialog className="cc-dialog" ref={dialog} onCancel={e=>{e.preventDefault();cerrar();}}><form onSubmit={async e=>{e.preventDefault();if(pending.current)return;setError('');try{validarIdentidadEdicion(modo,cuenta,form);if(analisis.error)throw new Error(analisis.error);const next=validarCuenta(form,cuentas);pending.current=true;setSaving(true);await onSave({...next,clasificacion_balance:form.clasificacion_balance||''});}catch(e){setError(e.message);}finally{pending.current=false;setSaving(false);}}}>
 <header><div><small>CONTABILIDAD</small><h2>{modo==='editar'?'Editar cuenta':'Nueva cuenta contable'}</h2></div><button type="button" aria-label="Cerrar formulario" disabled={saving} onClick={cerrar}>✕</button></header>
 <div className="cc-dialog-body">{error&&<p role="alert" className="cc-error">{error}</p>}<fieldset disabled={saving} className="cc-form-grid">
 <div className="cc-wide"><CodigoCuentaPicker value={form.codigo} analisis={analisis} onChange={cambiarCodigo} disabled={saving}/></div>
 <label className="cc-wide">Nombre<input required maxLength={160} placeholder="Nombre de la cuenta" value={form.nombre} onChange={e=>patch('nombre',e.target.value)}/></label>
 <label>Tipo<select value={form.tipo} disabled={!!parent&&!resultado} onChange={e=>{tipoManual.current=true;const tipo=e.target.value;setForm(f=>({...f,tipo,naturaleza:naturalezaInicial(tipo)}));}}>{tiposPermitidos.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><small>{resultado?"Podés elegir Costo o Gasto dentro de este grupo. El tipo determina su ubicación en los estados financieros.":parent?"Esta cuenta conserva el tipo de su cuenta superior.":"Seleccioná el tipo de cuenta para los reportes."}</small></label>
 <ClasificacionBalance095 tipo={form.tipo} value={form.clasificacion_balance} onChange={v=>patch('clasificacion_balance',v)}/><label>Naturaleza<select value={form.naturaleza} onChange={e=>patch('naturaleza',e.target.value)}>{NATURALEZAS.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><small>Podés elegir naturaleza contraria para cuentas correctoras.</small></label>
 <label>Uso<select value={form.admite_movimientos?'movimiento':'grupo'} onChange={e=>{usoManual.current=true;patch('admite_movimientos',e.target.value==='movimiento');}}><option value="grupo">Agrupadora · contiene subcuentas</option><option value="movimiento">Movimiento · para registrar partidas</option></select></label>
 <label>Estado<select value={form.activo?'activa':'inactiva'} onChange={e=>patch('activo',e.target.value==='activa')}><option value="activa">Activa</option><option value="inactiva">Inactiva</option></select></label>
 <label className="cc-wide">Descripción / notas<textarea rows={2} maxLength={1000} placeholder="Uso previsto o indicaciones de la cuenta" value={form.descripcion} onChange={e=>patch('descripcion',e.target.value)}/></label>
 </fieldset></div><footer><button type="button" disabled={saving} onClick={cerrar}>Cancelar</button><button type="submit" className="cc-primary" disabled={saving||!!analisis.error||!analisis.valido}>{saving?'Guardando…':'Guardar cuenta'}</button></footer>
 </form></dialog>;
}
