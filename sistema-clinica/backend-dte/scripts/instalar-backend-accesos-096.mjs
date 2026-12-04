import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd(), server=path.join(root,'src/server.mjs');
if(!fs.existsSync(server))throw Error('Ejecutá este instalador desde backend-dte.');
const old=fs.readFileSync(server,'utf8');
if(old.includes('ATLAS_BACKEND_ACCESOS_096')){console.log('Backend 096 ya instalado.');process.exit(0);}
const anchor="const path=new URL(req.url,'http://internal').pathname.split('/').filter(Boolean);";
if(!old.includes(anchor)||!old.includes('const user=await auth.json();')||!old.includes('if(!auth.ok||!user.id)'))throw Error('Backend no reconocido. No se modificó ningún archivo.');
let s="// ATLAS_BACKEND_ACCESOS_096\nimport {autorizarRuta096,exigirTipo096} from './autorizacion096.mjs';\n"+old;
s=s.replace(anchor,anchor+"\n   const accesoCtx096={base,anonKey,token,fetcher};\n   try{await autorizarRuta096(accesoCtx096,req,path);}catch(e){json(e.status||503,{error:e.message});return;}\n");
if(s.includes("path[2]==='adicionales'")){
 const type="if(!['05','06','14'].includes(tipo)";
 const job="if(!j)throw Error('Documento no encontrado en esta empresa');";
 if(!s.includes(type)||!s.includes(job))throw Error('El flujo FSE/NC/ND cambió. No se modificó ningún archivo.');
 s=s.replace(type,"await exigirTipo096(accesoCtx096,empresa,tipo,'transmitir');\n     "+type);
 s=s.replace(job,job+"\n     await exigirTipo096(accesoCtx096,empresa,j.tipo_dte,req.method==='GET'?'ver':'transmitir');");
 // El endpoint legacy lista con service_role: filtra por autorización del tipo antes de responder.
 const list="json(200,await rpc('dte_adicional_listar',{p_empresa:empresa}));return;";
 if(!s.includes(list))throw Error('Listado de adicionales no reconocido. No se modificó ningún archivo.');
 s=s.replace(list,"const todos096=await rpc('dte_adicional_listar',{p_empresa:empresa});if(!Array.isArray(todos096))throw Error('Listado de adicionales no reconocido');const visibles096=[];for(const fila096 of todos096){try{await exigirTipo096(accesoCtx096,empresa,fila096.tipo_dte,'ver');visibles096.push(fila096);}catch(e){if(e.status!==403)throw e;}}json(200,visibles096);return;");
}
// Se elimina la importación masiva de empresas de invitaciones antiguas desde el frontend; no toca los cálculos MH.
const helper=path.join(root,'src/autorizacion096.mjs');
if(!fs.existsSync(helper))throw Error('Copiá backend/autorizacion096.mjs a backend-dte/src/autorizacion096.mjs antes de ejecutar.');
fs.copyFileSync(server,server+'.antes-096.bak');fs.writeFileSync(server,s);console.log('Backend 096 conectado. Reiniciá el proceso Node.');
