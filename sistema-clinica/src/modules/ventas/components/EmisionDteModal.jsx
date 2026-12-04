import CorreoDteEstado from './CorreoDteEstado';
import {UNIDADES_DTE} from '../utils/unidadDte';
import EmisionDteDialog,{ResultadoEmision} from '../../../shared/documentos/EmisionDteDialog';
import {opcionesDteAutomaticas,pendientesAutomaticos} from '../utils/opcionesDteAutomaticas';
import {FORMAS_PAGO_MH} from '../utils/catalogosDte';
import {receptorDesdeContacto} from "../utils/receptorDte";
import {useEffect,useRef,useState} from 'react';
import {solicitarDte,descargarDte} from '../services/emisionDteService';
import './emisionDte.css';
const blank={nit:'',nrc:'',nombre:'',codActividad:'',descActividad:'',nombreComercial:null,direccion:{departamento:'',municipio:'',distrito:'',complemento:''},telefono:'',correo:'',codEstable:'',codPuntoVenta:''};
const fields=[['nit','NIT / DUI homologado sin guiones'],['nrc','NRC sin guiones'],['nombre','Nombre o razón social'],['codActividad','Código de actividad MH'],['descActividad','Actividad económica'],['nombreComercial','Nombre comercial'],['telefono','Teléfono'],['correo','Correo']];
export function DatosFiscales({value,onChange,emisor=false,ccf=false,disabled=false}){
 const set=(k,v)=>onChange({...value,[k]:v||null});
 return <div className="atlas-dte-grid">
 {!emisor&&!ccf&&<label>Tipo de identificación<select value={value.tipoDocumento||''} onChange={e=>set('tipoDocumento',e.target.value)} disabled={disabled}><option value="">Sin documento</option><option value="36">NIT</option><option value="13">DUI</option><option value="02">Pasaporte</option><option value="03">Carné de residente</option><option value="37">Otro</option></select></label>}
 {(emisor||ccf?fields:fields.filter(([k])=>!['nit','nombreComercial'].includes(k))).map(([k,l])=><label key={k}>{l}<input disabled={disabled} value={value[k]||''} onChange={e=>set(k,e.target.value)}/></label>)}
 {!emisor&&!ccf&&<label>Número de identificación<input disabled={disabled} value={value.numDocumento||''} onChange={e=>set('numDocumento',e.target.value)}/></label>}
 {['departamento','municipio','distrito','complemento'].map(k=><label key={k}>{k==='complemento'?'Dirección':`Código MH de ${k}`}<input disabled={disabled} value={value.direccion?.[k]||''} onChange={e=>onChange({...value,direccion:{...(value.direccion||{}),[k]:e.target.value}})}/></label>)}
 {emisor&&[['codEstable','Establecimiento (ej. M001)'],['codPuntoVenta','Punto de venta (ej. P001)']].map(([k,l])=><label key={k}>{l}<input disabled={disabled} value={value[k]||''} onChange={e=>set(k,e.target.value.toUpperCase())}/></label>)}
 </div>;
}
// Un registro compuesto sin fila puede venir como {id:null,estado:null,...}.
export function normalizarContextoEmision(r){
 if(!r?.factura?.id||!Array.isArray(r.factura.datos?.lineas))throw Error('No se pudieron leer la factura y sus líneas. Actualizá e intentá nuevamente.');
 const limpiar=(value,key,label)=>{if(value==null)return null;if(typeof value!=='object'||Array.isArray(value))throw Error('Respuesta inválida de '+label);if(value[key])return value;if(Object.values(value).every(v=>v==null))return null;throw Error('La respuesta de '+label+' está incompleta. Actualizá antes de continuar.');};
 const emision=limpiar(r.emision,'id','la emisión'),configuracion=limpiar(r.configuracion,'empresa_id','la configuración del emisor');
 return {...r,emision,configuracion};
}
export default function EmisionDteModal({empresaId,facturaId,onClose,onUpdated}){
 const notify=useRef(onUpdated);notify.current=onUpdated;
 const generation=useRef(0),working=useRef(false);
 const [ctx,setCtx]=useState(null),[profile,setProfile]=useState(blank),[opciones,setOpciones]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[tab,setTab]=useState('documento'),[vista,setVista]=useState(null),[revision,setRevision]=useState(0);
 useEffect(()=>{let vigente=true;setCtx(null);setOpciones(null);setError('');setVista(null);
 solicitarDte(empresaId,facturaId).then(data=>{if(!vigente)return;const r=normalizarContextoEmision(data);setCtx(r);setProfile(r.configuracion?.perfil||blank);const f=r.factura,c=r.contacto||{},ccf=f.tipo_dte==='03';
 setOpciones(r.emision?.opciones||opcionesDteAutomaticas(r,receptorDesdeContacto(c,r.catalogos||[],f)));
 }).catch(e=>{if(vigente)setError(e.message);});return()=>{vigente=false;generation.current++;};},[empresaId,facturaId,revision]);
 async function task(fn){if(working.current)return;working.current=true;const gen=generation.current;setBusy(true);setError('');try{await fn(()=>gen===generation.current);}catch(e){if(gen===generation.current)setError(e.message);}finally{working.current=false;if(gen===generation.current)setBusy(false);}}
 const job=ctx?.emision;
 const pendientes=ctx&&opciones&&!job?pendientesAutomaticos(ctx,opciones):[];
 function cambiarPago(key,value){setOpciones(o=>{const datos={...ctx.factura.datos,condicion_operacion:key==='condicionOperacion'?value:o.condicionOperacion,metodo_cobro_id:key==='metodoCobroId'?value:o.metodoCobroId};const defaults=opcionesDteAutomaticas({...ctx,factura:{...ctx.factura,datos}},o.receptor);return {...o,[key]:value,pagos:defaults.pagos,pagoCodigo:defaults.pagoCodigo};});}

 const updateJob=j=>{if(!j?.id||!j?.estado)throw Error('El servicio no confirmó el estado de la emisión. Actualizá antes de continuar.');setCtx(c=>({...c,emision:j}));notify.current?.(j);};
 async function archivo(tipo){await task(async vigente=>{const b=await descargarDte(empresaId,facturaId,tipo);if(!vigente())return;const url=URL.createObjectURL(b);const a=document.createElement('a');a.href=url;a.download=`${tipo==='pdf'?(job.numero_control||job.documento?.identificacion?.numeroControl||job.codigo_generacion).replace(/[^a-zA-Z0-9_-]/g,'_'):job.codigo_generacion.toUpperCase()}.${tipo}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});}
 return <EmisionDteDialog busy={busy} onClose={onClose}>

 {error&&<p role="alert" className="atlas-dte-error">{error} {!ctx&&<button type="button" disabled={busy} onClick={()=>setRevision(n=>n+1)}>Reintentar carga</button>}</p>}{!ctx?<p>{error?'No se pudieron cargar los datos de emisión.':'Cargando datos…'}</p>:<>
 <nav><button type="button" onClick={()=>setTab('documento')}>Documento y receptor</button><button type="button" onClick={()=>setTab('emisor')}>Datos del emisor</button></nav>
 {tab==='emisor'?<><p>Los datos se editan en Configuración de empresa → Datos generales y fiscales. El certificado y las claves se cargan en esa misma pantalla, en la sección exclusiva para owner y super owner.</p><DatosFiscales value={profile} onChange={setProfile} emisor disabled/></>:<>
 {job?<ResultadoEmision job={job} empresaId={empresaId} busy={busy}
 onTransmitir={()=>task(async vigente=>{const j=await solicitarDte(empresaId,facturaId,'emitir',{});if(vigente())updateJob(j);})}
 onConsultar={()=>task(async vigente=>{const j=await solicitarDte(empresaId,facturaId,'consultar',{});if(vigente())updateJob(j);})}
 onActualizar={()=>task(async vigente=>{const r=await solicitarDte(empresaId,facturaId);if(vigente()){setCtx(normalizarContextoEmision(r));notify.current?.(r.emision);}})}
 onJson={()=>archivo('json')}/>
 :opciones&&<><p role="status"><b>Estado: Sin preparar</b> · Completá los datos fiscales y validá el documento antes de transmitir.</p>{!ctx.configuracion?.perfil&&<p className="atlas-dte-warning">Primero guardá los datos fiscales del emisor en Configuración de empresa.</p>}<h3>Receptor</h3><DatosFiscales value={opciones.receptor} onChange={receptor=>setOpciones(o=>({...o,receptor}))} ccf={ctx.factura.tipo_dte==='03'} disabled={busy}/><h3>Clasificación fiscal de las líneas</h3><div className="atlas-dte-lines">{ctx.factura.datos.lineas.map((l,i)=><div className="atlas-dte-line" key={i}><b>{l.descripcion}</b><label>Tipo<select disabled={busy} value={opciones.items[i].tipoItem} onChange={e=>setOpciones(o=>({...o,items:o.items.map((x,j)=>j===i?{...x,tipoItem:e.target.value}:x)}))}><option value="">Elegir</option><option value="1">Bien</option><option value="2">Servicio</option><option value="3">Bien y servicio</option></select></label><label>Tributación<select disabled={busy} value={opciones.items[i].tributacion} onChange={e=>setOpciones(o=>({...o,items:o.items.map((x,j)=>j===i?{...x,tributacion:e.target.value}:x)}))}><option value="">Elegir</option><option value="gravada">Gravada IVA 13%</option><option value="exenta">Exenta</option><option value="no_sujeta">No sujeta</option></select></label><label>Unidad MH<select disabled={busy} value={opciones.items[i].uniMedida} onChange={e=>setOpciones(o=>({...o,items:o.items.map((x,j)=>j===i?{...x,uniMedida:e.target.value}:x)}))}><option value="">Elegir unidad</option>{UNIDADES_DTE.map(([codigo,nombre])=><option key={codigo} value={String(codigo)}>{codigo} · {nombre}</option>)}</select></label></div>)}</div>
 <p className="atlas-dte-warning">Clasificación tomada del producto, impuestos y términos de la factura. Las formas de pago se obtienen de sus cobros o de la forma prevista; esto no registra cobros nuevos.</p>
 <div className="atlas-dte-grid"><label>Condición de operación<select disabled={busy} value={opciones.condicionOperacion} onChange={e=>cambiarPago('condicionOperacion',e.target.value)}><option value="">Configurar términos de pago</option><option value="1">Contado</option><option value="2">Crédito</option><option value="3">Otra / mixta</option></select></label>
 {!(ctx.pagos_registrados||[]).length&&opciones.condicionOperacion==='1'&&<label>Forma de pago prevista<select disabled={busy} value={opciones.metodoCobroId||''} onChange={e=>cambiarPago('metodoCobroId',e.target.value)}><option value="">Elegir método de la factura</option>{(ctx.metodos||[]).filter(m=>m.activo&&!m.para_ingresos_pendientes).map(m=><option key={m.id} value={m.id}>{m.nombre} · {m.codigo_mh?'MH '+m.codigo_mh:'Configurar código MH'}</option>)}</select></label>}
 <label>Total en letras<input disabled={busy} value={opciones.totalLetras||''} onChange={e=>setOpciones(o=>({...o,totalLetras:e.target.value}))}/></label></div>
 {!!opciones.pagos?.length&&<div className="atlas-dte-lines">{opciones.pagos.map((p,i)=><div key={i} className="atlas-dte-line"><b>{p.codigo||'Sin código MH'} · {FORMAS_PAGO_MH.find(([code])=>code===p.codigo)?.[1]||'Revisar método'}</b><span>${Number(p.montoPago).toFixed(2)}</span>{p.referencia&&<span>Referencia: {p.referencia}</span>}{p.codigo==='13'&&<label>Plazo en días<input disabled={busy} type="number" min="1" step="1" value={p.periodo||''} onChange={e=>setOpciones(o=>({...o,pagos:o.pagos.map((x,j)=>i===j?{...x,plazo:'01',periodo:Number(e.target.value)||null}:x)}))}/></label>}</div>)}</div>}
 {!!pendientes.length&&<div role="alert" className="atlas-dte-error"><b>Falta configurar:</b><ul>{pendientes.map((p,i)=><li key={i}>{p}</li>)}</ul></div>}

 <p>El total fiscal debe coincidir con la factura comercial. Al preparar se reserva un número y se congela el documento para conservar su trazabilidad.</p><button className="atlas-dte-primary" type="button" disabled={busy||!ctx.configuracion?.perfil||pendientes.length>0} onClick={()=>task(async vigente=>{const j=await solicitarDte(empresaId,facturaId,'preparar',opciones);if(vigente()){updateJob(j);setVista(j.vista_previa);}})}>Validar y preparar DTE</button>
 </>}{job?.estado==='aceptado'&&job.sello&&<CorreoDteEstado empresaId={empresaId} facturaId={facturaId} initial={job.correo}/>}{vista&&<details><summary>Ver JSON preparado</summary><pre>{JSON.stringify(vista,null,2)}</pre></details>}
 </>}
 </>}
 </EmisionDteDialog>;
}
