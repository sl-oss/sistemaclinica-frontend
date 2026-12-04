import {useEffect,useRef,useState} from 'react';
import {listarCuentas} from '../services/cuentasService';
import CuentaContableSelector from './CuentaContableSelector';
import '../styles/cuentasContacto.css';
export default function CuentasContactoFields(props){return <CamposEmpresa key={props.empresaId||'sin-empresa'} {...props}/>;}
function CamposEmpresa({empresaId,cobrar,pagar,onCobrar,onPagar,disabled=false,legacyCobrar,legacyPagar}){
 const [cuentas,setCuentas]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState('');const gen=useRef(0);
 async function cargar(){if(!empresaId)return;const id=++gen.current;setLoading(true);setError('');setCuentas([]);try{const rows=await listarCuentas(empresaId);if(id===gen.current)setCuentas(rows.filter(c=>String(c.empresa_id)===String(empresaId)));}catch(e){if(id===gen.current)setError(e.message);}finally{if(id===gen.current)setLoading(false);}}
 useEffect(()=>{cargar();return()=>{gen.current++;};},[empresaId]);
 return <div className="cct-fields">{!empresaId&&<p className="cct-warning cct-wide">Seleccioná una sola empresa para configurar sus cuentas.</p>}{error&&<div role="alert" className="cct-error cct-wide">{error}<button type="button" onClick={cargar}>Reintentar</button></div>}
 <CuentaContableSelector label="Cuenta por cobrar" value={cobrar} onChange={onCobrar} cuentas={cuentas} loading={loading} disabled={disabled||!empresaId||!!error}/>
 <CuentaContableSelector label="Cuenta por pagar" value={pagar} onChange={onPagar} cuentas={cuentas} loading={loading} disabled={disabled||!empresaId||!!error}/>
 {(legacyCobrar&&!cobrar||legacyPagar&&!pagar)&&<p className="cct-warning cct-wide">Este contacto tiene referencias del catálogo anterior pendientes de vincular al nuevo catálogo contable. No se convertirán automáticamente.</p>}
 </div>;
}
