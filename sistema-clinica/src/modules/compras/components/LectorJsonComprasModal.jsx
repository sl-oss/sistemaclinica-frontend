import {useRef,useState,useMemo} from 'react';
import {supabase} from '../../../supabaseClient';
import ModalShell from './ModalShell';
import {leerArchivoDte,analizarDte,prepararBorradorDte,compararDclCcf} from '../services/lectorDteCompras';
import {findSupplierInvoiceByGenerationCode} from '../services/facturasProveedorService';
const money=v=>Number(v||0).toLocaleString('es-SV',{style:'currency',currency:'USD'});
export default function LectorJsonComprasModal({empresaId,onClose,onImport}){
 const [resultado,setResultado]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revisado,setRevisado]=useState(false);
 const [relacionado,setRelacionado]=useState(null),[confirmado,setConfirmado]=useState(false);
 const version=useRef(0);
 async function leer(file,esRelacionado=false){
   const current=++version.current;if(esRelacionado)setRelacionado(null);else {setResultado(null);setRelacionado(null);}
 setError('');setRevisado(false);setConfirmado(false);
   if(!file)return;
   setBusy(true);
   try{
    const json=await leerArchivoDte(file);
    const {data:empresa,error}=await supabase.from('empresas').select('id,nit,nombre').eq('id',empresaId).single();
    if(error)throw error;
    const r=analizarDte(json,empresa);
    const duplicado=r.parsed.soloLectura?null:await findSupplierInvoiceByGenerationCode(empresaId,r.parsed.header.codigo_generacion);
    if(duplicado)throw new Error('Ya existe una factura con ese código de generación.');
    if(current===version.current){if(esRelacionado)setRelacionado(r);else setResultado(r);}
   }catch(e){if(current===version.current)setError(e.message);}
   finally{if(current===version.current)setBusy(false);}
 }
 const p=resultado?.parsed,h=p?.header,l=p?.liquidacion;
 const q=relacionado?.parsed;
 const dcl=p?.soloLectura?p:q?.soloLectura?q:null;
 const ccf=p?.header.tipo_dte==='03'?p:q?.header.tipo_dte==='03'?q:null;
 const relacion=useMemo(()=>{
   if(!q)return {error:'',avisos:[]};
   if(!dcl||!ccf)return {error:'Seleccioná un CCF (03) y un DCL (09) para formar la pareja.',avisos:[]};
   try{return {error:'',avisos:compararDclCcf(dcl,ccf)};}catch(e){return {error:e.message,avisos:[]};}
 },[p,q]);
 const avisos=[...(resultado?.avisos||[]),...(relacionado?.avisos||[]),...relacion.avisos];
 const listo=p&&!error&&!relacion.error&&(!p.soloLectura||!!ccf)&&(!q||confirmado)&&(!avisos.length||revisado);
 function importar(){
  const factura=dcl?ccf:p;
  if(!listo||!factura)return;
  const draft=prepararBorradorDte(factura);
  if(dcl)draft.metadata={...draft.metadata,dcl_relacionado:{codigo_generacion:dcl.header.codigo_generacion,numero_control:dcl.header.numero_control,fecha_emision:dcl.header.fecha_emision,liquidacion:dcl.liquidacion,json_original:dcl.jsonOriginal,vinculo_confirmado:true,confirmado_at:new Date().toISOString()}};
  onImport(draft);
 }
 return <ModalShell open title="Leer JSON de compras" subtitle="Detección de documento y validación de empresa" onClose={busy?undefined:onClose}
 footer={<div className="flex justify-end gap-2"><button type="button" disabled={busy} onClick={onClose}>Cerrar</button>{p&&<button type="button" disabled={busy||!listo} className="rounded-xl bg-slate-950 px-4 py-2 text-white" onClick={importar}>Revisar factura</button>}</div>}>
 <label className="ac091-upload block text-sm font-bold">JSON principal<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>leer(e.target.files?.[0])}/></label>
 {p&&['03','09'].includes(p.header.tipo_dte)&&<label className="ac091-upload mt-3 block text-sm font-bold">{p.soloLectura?'CCF de la comisión (necesario para registrar la compra)':'DCL relacionado (opcional, solo para CCF de comisión)'}<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>leer(e.target.files?.[0],true)}/></label>}
 {q&&<div className="mt-3 rounded-xl bg-slate-50 p-3"><p>{q.tipoDocumento} · {q.header.proveedor_nombre}</p><p className="break-all">{q.header.codigo_generacion}</p><p>{q.soloLectura?`Operaciones: ${money(q.liquidacion.valorOperaciones)} · Comisión: ${money(q.liquidacion.comision)} · IVA comisión: ${money(q.liquidacion.ivaComision)} · IVA percibido: ${money(q.liquidacion.ivaPercibido)} · Líquido: ${money(q.liquidacion.liquidoApagar)}`:`CCF: ${money(q.header.total_pagar)}`}</p>{!relacion.error&&<label><input type="checkbox" checked={confirmado} onChange={e=>setConfirmado(e.target.checked)}/> Confirmo que el CCF y el DCL corresponden a la misma liquidación.</label>}</div>}
 {relacion.error&&<p role="alert" className="mt-2 text-rose-700">{relacion.error}</p>}
 {busy&&<p role="status">Leyendo y validando…</p>}{error&&<p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-rose-700">{error}</p>}
 {p&&<div className="mt-4 space-y-3"><h3 className="font-black">{p.tipoDocumento} · {h.tipo_dte_nombre}</h3><p>{h.proveedor_nombre}</p><p className="break-all">{h.codigo_generacion}</p><p>{h.fecha_emision} · NIT emisor/proveedor: {h.proveedor_nit}</p><p className="break-all">Sello: {h.sello_recepcion||'No informado'}</p>
 {avisos.length>0&&<div className="rounded-xl bg-amber-50 p-3">{avisos.map(a=><p key={a}>{a}</p>)}<label><input type="checkbox" checked={revisado} onChange={e=>setRevisado(e.target.checked)}/> Verifiqué que corresponde a la empresa activa.</label></div>}
 {l?<><div className="rounded-xl bg-cyan-50 p-3"><p>Valor de operaciones: {money(l.valorOperaciones)}</p><p>IVA de las operaciones: {money(l.iva)}</p><p>IVA percibido: {money(l.ivaPercibido)}</p><p>Comisión: {money(l.comision)}</p><p>IVA de comisión: {money(l.ivaComision)}</p><p className="font-black">Líquido a pagar: {money(l.liquidoApagar)}</p><p>Período: {l.periodoLiquidacionFechaInicio} — {l.periodoLiquidacionFechaFin}</p></div><p>Este DCL es una liquidación. Su valor de operaciones y su líquido no se registran automáticamente como gasto ni como deuda al proveedor.</p></>:<><p>Subtotal: {money(h.subtotal)} · IVA: {money(h.iva_total)} · Total: {money(h.total_pagar)}</p><div className="max-h-60 overflow-auto">{p.lines.map((line,i)=><p key={i}>{line.cantidad} × {line.descripcion} · {money(line.total_linea)}</p>)}</div></>}
 {h.observaciones&&<p>Observaciones: {h.observaciones}</p>}</div>}
 </ModalShell>;
}
