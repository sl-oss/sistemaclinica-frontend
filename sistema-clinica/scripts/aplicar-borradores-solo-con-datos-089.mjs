import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
function fnRange(s,name){const start=s.indexOf('export async function '+name+'(');if(start<0)throw Error('No se reconoce '+name+'. No se modificó ningún archivo.');const open=s.indexOf('{',start);let depth=1,quote='',comment='';for(let i=open+1;i<s.length;i++){const c=s[i],n=s[i+1];if(comment==='line'){if(c==='\n')comment='';continue;}if(comment==='block'){if(c==='*'&&n==='/'){comment='';i++;}continue;}if(quote){if(c==='\\'){i++;continue;}if(c===quote)quote='';continue;}if(c==='/'&&n==='/'){comment='line';i++;continue;}if(c==='/'&&n==='*'){comment='block';i++;continue;}if(c==='"'||c==="'"||c==='`'){quote=c;continue;}if(c==='{')depth++;if(c==='}'&&!--depth)return{start,open,end:i+1};}throw Error('Función incompleta: '+name);}
function editFn(s,name,change){const r=fnRange(s,name);return s.slice(0,r.start)+change(s.slice(r.start,r.end),r.open-r.start)+s.slice(r.end);}
export function adaptarServicio089(source){
 if(source.includes('borradoresVenta089'))return source;
 let out=source;
 const resolve="\n const guardado089=idGuardadoLocal089(empresaId,id);if(guardado089)id=guardado089;else if(esBorradorLocal089(id))";
 out=editFn(out,'getSalesInvoice',(s,open)=>s.slice(0,open+1)+resolve+'return leerBorradorLocal089(empresaId,id);\n'+s.slice(open+1));
 out=editFn(out,'listInvoicePayments',(s,open)=>s.slice(0,open+1)+resolve+'return [];\n'+s.slice(open+1));
 out=editFn(out,'createManualSalesInvoice',(s,open)=>s.slice(0,open+1)+'\n return crearBorradorLocal089(empresaId);\n}');
 out=editFn(out,'updateInvoiceDraft',s=>{if(/return\s+(?:await\s+)?saveCommercialInvoice/.test(s))return s;const next=s.replace(/await\s+saveCommercialInvoice\(/,'return await saveCommercialInvoice(');if(next===s)throw Error('Guardado de borrador diferente al esperado.');return next;});
 out=editFn(out,'saveCommercialInvoice',(s,open)=>{
  const marker=/const\s*\{\s*error\s*\}\s*=\s*await\s*db\(\)\.rpc\(["']guardar_factura_comercial["']/;
  const m=s.match(marker);if(!m||!s.includes('const datos=')&&!s.includes('const datos ='))throw Error('Guardado comercial no reconocido.');
  s=s.slice(0,m.index)+'if(esBorradorLocal089(invoice.id))return guardarBorradorLocal089(empresaId,invoice,datos,generar);\n '+s.slice(m.index);
  s=s.slice(0,open+1)+'\n validarContenidoBorrador089(invoice);const guardado089=idGuardadoLocal089(empresaId,invoice.id);if(guardado089)invoice={...invoice,id:guardado089};\n'+s.slice(open+1);
  return s.slice(0,-1)+'\n return invoice.id;\n}';
 });
 return "import {crearBorradorLocal089,leerBorradorLocal089,esBorradorLocal089,guardarBorradorLocal089,idGuardadoLocal089,validarContenidoBorrador089} from './borradoresVenta089';\n"+out;
}
export function adaptarDetalle089(source){
 if(source.includes('savedId089'))return source;
 if(!source.slice(0,source.indexOf('const empresaId')+1).includes('onCreated'))throw Error('La página no expone onCreated; compartí FacturaVentaDetallePage.jsx actual.');
 let out=source;
 for(const [call,args] of [['updateInvoiceDraft','empresaId,invoice'],['saveCommercialInvoice','empresaId,invoice,true']]){
  const rx=call==='updateInvoiceDraft'?/await\s+updateInvoiceDraft\(empresaId,\s*invoice\);\s*await\s+refresh\(\);/:/await\s+saveCommercialInvoice\(empresaId,\s*invoice,\s*true\);\s*await\s+refresh\(\);/;
  if(!rx.test(out))throw Error('No se reconoce la acción '+call+'; no se modificó ningún archivo.');
  out=out.replace(rx,'const savedId089=await '+call+'('+args+');if(savedId089&&savedId089!==facturaId){if(!onCreated)throw Error("La factura se guardó. Volvé al listado para abrirla.");onCreated(savedId089);return;}await refresh();');
 }
 const saveButton='<button disabled={busy} onClick={()=>act(async()=>{const savedId089=await updateInvoiceDraft';
 if(!out.includes(saveButton))throw Error('Botón Guardar borrador no reconocido; se conserva la página.');
 out=out.replace(saveButton,'<button disabled={busy||!tieneContenidoBorrador089(invoice)} title={tieneContenidoBorrador089(invoice)?"Guardar borrador":"Ingresá un cliente, producto, concepto u observación"} onClick={()=>act(async()=>{const savedId089=await updateInvoiceDraft');
 return "import {tieneContenidoBorrador089} from '../services/borradoresVenta089';\n"+out;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const root=process.cwd(),service=path.join(root,'src/modules/ventas/services/facturasVentaService.js'),page=path.join(root,'src/modules/ventas/pages/FacturaVentaDetallePage.jsx');if(!fs.existsSync(service)||!fs.existsSync(page)||!fs.existsSync(path.join(root,'src/modules/ventas/services/borradoresVenta089.js')))throw Error('Copiá src y scripts y ejecutá desde la raíz de sistema-clinica.');const changes=[[service,adaptarServicio089],[page,adaptarDetalle089]].map(([p,fn])=>{const old=fs.readFileSync(p,'utf8');return{p,old,next:fn(old)};}).filter(c=>c.old!==c.next);
 if(process.argv.includes('--check'))console.log('Estructura compatible. No se modificó ningún archivo.');else if(!changes.length)console.log('Cambio 089 ya instalado.');else{const stamp=Date.now();for(const c of changes)fs.writeFileSync(c.p+'.antes-089-'+stamp+'.bak',c.old,{flag:'wx'});for(const c of changes)fs.writeFileSync(c.p,c.next);console.log('Borradores locales y guardado con contenido instalados. Reiniciá Vite.');}
 }catch(e){console.error(e.message);process.exitCode=1;}
}
