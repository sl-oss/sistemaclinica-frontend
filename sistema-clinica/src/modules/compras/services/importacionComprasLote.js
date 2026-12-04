import {supabase} from '../../../supabaseClient';
import {leerArchivoDte,analizarDte,prepararBorradorDte,compararDclCcf} from './lectorDteCompras';
import {readInvoicePdf} from './pdfCompraReader';

export const MAX_ARCHIVOS_COMPRA=1000;
const db=()=>supabase.schema('erp_core');
async function findSupplierInvoiceByGenerationCode(empresa,code){
 const {data,error}=await db().from('facturas_proveedor').select('id,metadata,codigo_generacion,estado_documento').eq('empresa_id',empresa).ilike('codigo_generacion',code).limit(1).maybeSingle();
 if(error)throw error;return data||null;
}
export function emparejarArchivos(jsons,pdfs){
 const errores=[],filas=[],usados=new Set();
 const contador=new Map();for(const j of jsons){const code=j.parsed.header.codigo_generacion.toUpperCase();contador.set(code,(contador.get(code)||0)+1);}
 for(const j of jsons){
  const code=j.parsed.header.codigo_generacion.toUpperCase();
  if(contador.get(code)!==1){errores.push(`${j.file.name}: JSON duplicado en el lote.`);continue;}
  const matches=pdfs.filter(p=>p.codes.includes(code));
  if(matches.length!==1){errores.push(`${j.file.name}: ${matches.length?'hay varios PDF con ese código':'falta un PDF con ese código legible en su contenido'}.`);continue;}
  if(usados.has(matches[0].file)){errores.push(`${j.file.name}: el PDF ya está asociado a otro documento.`);continue;}
  usados.add(matches[0].file);
  if(matches[0].invalidada){errores.push(`${j.file.name}: el PDF indica invalidación. Revisá el documento antes de registrarlo.`);continue;}
  filas.push({...j,pdf:matches[0].file,status:'pendiente',error:'',request:crypto.randomUUID(),dclId:'',confirmado:false});
 }
 for(const p of pdfs)if(!usados.has(p.file))errores.push(`${p.file.name}: no tiene pareja única en este lote.`);
 return {filas,errores};
}
export async function prepararLote(files,empresa,{onProgress=()=>{},shouldStop=()=>false}={}){
 if(files.length>MAX_ARCHIVOS_COMPRA)throw new Error(`Máximo ${MAX_ARCHIVOS_COMPRA} archivos por lote (hasta 500 parejas JSON/PDF).`);
 let leidos=0,verificados=0;
 const detener=()=>{if(shouldStop())throw new Error('Preparación cancelada.');};
 onProgress({fase:'lectura',actual:0,total:files.length});
 const errores=[],jsons=[],pdfs=[];
 for(const file of files){detener();try{
  if(/\.json$/i.test(file.name)){
   if(file.size>10*1024*1024)throw new Error('JSON máximo 10 MB.');
   const r=analizarDte(await leerArchivoDte(file),empresa);jsons.push({...r,file});
  }else if(/\.pdf$/i.test(file.name)){pdfs.push({file,...await readInvoicePdf(file)});}
  else throw new Error('Formato no admitido.');
 }catch(e){errores.push(`${file.name}: ${e.message}`);}onProgress({fase:'lectura',actual:++leidos,total:files.length});if(leidos%10===0)await new Promise(r=>setTimeout(r,0));}
 detener();const pairs=emparejarArchivos(jsons,pdfs);
 const totalVerificar=pairs.filas.filter(r=>!r.parsed.soloLectura).length;
 onProgress({fase:'verificacion',actual:0,total:totalVerificar});
 for(const row of pairs.filas)if(!row.parsed.soloLectura){
  detener();const existing=await findSupplierInvoiceByGenerationCode(empresa.id,row.parsed.header.codigo_generacion);
  if(existing){row.status='existente';row.facturaId=existing.id;row.error='Ya registrada: se omitirá.';}
  onProgress({fase:'verificacion',actual:++verificados,total:totalVerificar});
 }
 return {filas:pairs.filas,errores:[...errores,...pairs.errores]};
}
export function candidatoDcl(row,dcl){
 try{const l=dcl.parsed.liquidacion;if(l.comision==null||l.ivaComision==null||!Number.isFinite(Number(l.comision))||!Number.isFinite(Number(l.ivaComision)))return false;compararDclCcf(dcl.parsed,row.parsed);return true;}catch{return false;}
}
export function construirImportacion(row,dcl,receptorRevisado){
 const draft=prepararBorradorDte(row.parsed);
 const lines=draft.lineas.map((l,i)=>({num_item:i+1,tipo_item:l.tipo_item,codigo:l.codigo,descripcion:l.descripcion,cantidad:l.cantidad,precio_unitario:l.precio_unitario,descuento:l.descuento,compra:l.compra,venta_gravada:l.venta_gravada,venta_exenta:l.venta_exenta,venta_no_sujeta:l.venta_no_sujeta,no_gravado:l.no_gravado,tributos:l.tributos,total_linea:l.total_linea,metadata:l.metadata}));
 const {lineas,id,adjuntos,json_original,...header}=draft;
 header.metadata={...header.metadata,receptor_revisado:!!receptorRevisado,import_request:row.request};
 if(dcl){
  if(!candidatoDcl(row,dcl))throw new Error('El DCL no corresponde a este CCF.');
  compararDclCcf(dcl.parsed,row.parsed);
  if(!row.confirmado)throw new Error('Confirmá la relación CCF/DCL.');
  header.metadata.dcl_relacionado={codigo_generacion:dcl.parsed.header.codigo_generacion,numero_control:dcl.parsed.header.numero_control,fecha_emision:dcl.parsed.header.fecha_emision,liquidacion:dcl.parsed.liquidacion,json_original:dcl.parsed.jsonOriginal,vinculo_confirmado:true,confirmado_at:new Date().toISOString()};
 }
 return {header,lines};
}
export async function importarPareja(empresa,row,dcl,revisado){
 const {header,lines}=construirImportacion(row,dcl,revisado);
 const adjuntos=[],rutas=[];
 const base=`${empresa}/importacion-facturas/${row.request}/${crypto.randomUUID()}`;
 const archivos=[['json',row.file,row.parsed],['pdf',row.pdf,row.parsed],...(dcl?[['json',dcl.file,dcl.parsed],['pdf',dcl.pdf,dcl.parsed]]:[])];
 let rpcIntentada=false;
 async function limpiar(){if(rutas.length)await supabase.storage.from('compras-documentos').remove(rutas);}
 try{
  for(let i=0;i<archivos.length;i++){
   const [tipo,file,parsed]=archivos[i],path=`${base}/${i}-${tipo}.${tipo}`;
   const {error}=await supabase.storage.from('compras-documentos').upload(path,file,{upsert:false,contentType:tipo==='pdf'?'application/pdf':file.type||'application/json'});
   if(error)throw error;
   rutas.push(path);adjuntos.push({tipo_archivo:tipo,nombre_archivo:file.name,storage_bucket:'compras-documentos',storage_path:path,mime_type:tipo==='pdf'?'application/pdf':'application/json',codigo_generacion:parsed.header.codigo_generacion,tipo_dte:parsed.header.tipo_dte});
  }
  header.metadata.adjuntos=adjuntos;
  rpcIntentada=true;
  const {data,error}=await db().rpc('importar_compra_json_pdf',{p_empresa:empresa,p_header:header,p_lineas:lines,p_request:row.request});
  if(error)throw error;
  // Una respuesta idempotente puede corresponder a un intento anterior cuyo resultado se perdió.
  const saved=await findSupplierInvoiceByGenerationCode(empresa,header.codigo_generacion);
  if(saved?.metadata?.adjuntos?.length&&saved.metadata.adjuntos[0].storage_path!==adjuntos[0].storage_path)await limpiar();
  return data;
 }catch(error){
  if(rpcIntentada){
   try{
    const saved=await findSupplierInvoiceByGenerationCode(empresa,header.codigo_generacion);
    if(saved?.metadata?.import_request===row.request){
     if(saved.metadata.adjuntos?.[0]?.storage_path!==adjuntos[0]?.storage_path)await limpiar();
     return saved.id;
    }
   }catch{
    throw new Error('No se pudo verificar el resultado. Actualizá el listado antes de reintentar; los adjuntos se conservaron.');
   }
  }
  await limpiar();throw error;
 }
}
