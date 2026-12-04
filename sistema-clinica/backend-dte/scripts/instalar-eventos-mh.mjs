import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const backend=fileURLToPath(new URL('../',import.meta.url)),root=path.dirname(backend.replace(/\/$/,''));
const changes=[],avisos=[];
function edit(file,fn){const p=path.join(root,file);if(!fs.existsSync(p))throw Error('No se encontró '+file);const old=fs.readFileSync(p,'utf8'),next=fn(old);if(next!==old)changes.push({p,old,next});}
function editOpcional(file,fn){try{edit(file,fn);}catch(e){avisos.push(file+': '+e.message);}}
edit('backend-dte/src/server.mjs',s=>{if(s.includes("from './eventos-069.mjs'"))return s;const anchor="const path=new URL(req.url,'http://internal').pathname.split('/').filter(Boolean);";if(!s.includes(anchor))throw Error('Servidor no reconocido: no se modificó ningún archivo');return "import {atenderEventos069} from './eventos-069.mjs';\n"+s.replace(anchor,anchor+"\n   if(await atenderEventos069({req,res,path,user,token,rpc,mh,json}))return;");});
edit('src/modules/compras/pages/FacturaProveedorFormPage.jsx',s=>{if(s.includes('EventosMhAcciones'))return s;const a='<div className="ml-auto flex flex-wrap gap-2">';if(!s.includes(a))throw Error('Cabecera de compras no reconocida: no se modificó ningún archivo');return "import EventosMhAcciones from '../../../shared/documentos/EventosMhAcciones';\n"+s.replace(a,a+'\n              <EventosMhAcciones key={`${empresaId}:${form.id}`} empresaId={empresaId} fseId={form.metadata?.fse_prueba?.id} fseEstado={form.metadata?.fse_prueba?.estado}/>');});
edit('src/modules/ventas/pages/FacturaVentaDetallePage.jsx',s=>{if(s.includes('EventosMhAcciones'))return s;const a=/<div className="atlas-sale-header-actions[^>]*>/;if(!a.test(s))throw Error('Cabecera de ventas no reconocida: no se modificó ningún archivo');return "import EventosMhAcciones from '../../../shared/documentos/EventosMhAcciones';\n"+s.replace(a,m=>m+'\n   <EventosMhAcciones key={empresaId} empresaId={empresaId}/>');});
editOpcional('src/modules/compras/components/TransmitirFseModal.jsx',s=>{
 if(s.includes('prepararContingencia069'))return s;
 const anchor=s.match(/\bconst\s+options\s*=\s*job\?\.opciones\s*\|\|\s*opciones\s*;/)?.[0];
 if(!anchor||!s.includes('{!final&&<button')||!['lock.current','reserva.current','const solicitar=','function record(','live.current'].every(x=>s.includes(x)))throw Error('La reserva opcional de FSE para contingencia requiere adaptar este modal; se conserva sin modificar. Esto no bloquea los botones principales.');
 const fn=` async function prepararContingencia069(){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{
 let actual=job;if(reserva.current.jobId)actual=await solicitar(reserva.current.jobId);
 if(!actual)actual=await solicitar('preparar','',{tipo_dte:'14',origen_factura_id:null,idempotencia:reserva.current.idempotencia,opciones});
 if(actual?.tipo_dte!=='14'||!actual.id)throw Error('No se confirmó la reserva del FSE');record(actual);await onPrepared?.(actual);onClose();
 }catch(e){if(live.current)setError(e.message);}finally{lock.current=false;if(live.current)setBusy(false);}}\n`;
 return s.replace(anchor,fn+anchor).replace('{!final&&<button','{!job&&!reserva.current.jobId&&<button type="button" disabled={busy||loading} onClick={prepararContingencia069} className="rounded-lg border border-amber-300 px-4 py-2 text-xs font-bold text-amber-900">Preparar sin transmitir · contingencia</button>}{!final&&<button');
});
editOpcional('src/shared/documentos/DocumentoVistaModal.jsx',s=>{
 if(s.includes('TRANSITORIO · CONTINGENCIA'))return s;
 const a='...(invalidacion?.estado';if(!s.includes(a))throw Error('La etiqueta adicional del PDF transitorio requiere adaptar esta vista; se conserva sin modificar');
 return s.replace(a,"...(documento?.identificacion?.tipoOperacion===2&&!sello?{estado:'TRANSITORIO · CONTINGENCIA · SIN SELLO MH'}:{}),"+a);
});
for(const c of changes){if(!fs.existsSync(c.p+'.antes-eventos-069.bak'))fs.writeFileSync(c.p+'.antes-eventos-069.bak',c.old);fs.writeFileSync(c.p,c.next);}
console.log('Conexiones principales listas: backend, Compras y Ventas.');
console.log(changes.length?'Se actualizaron '+changes.length+' archivos. Reiniciá backend y Vite.':'Las conexiones ya estaban instaladas. No se duplicaron cambios.');
for(const a of avisos)console.warn('AVISO OPCIONAL: '+a);
if(avisos.length)console.log('Los avisos opcionales NO cancelan la instalación de Contingencia MH e Invalidar FSE ante MH.');
