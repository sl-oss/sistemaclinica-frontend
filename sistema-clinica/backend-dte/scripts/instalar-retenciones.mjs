import fs from 'node:fs';
const target=new URL('../src/server.mjs',import.meta.url),old=fs.readFileSync(target,'utf8');
const processSource=fs.readFileSync(new URL('../src/process.mjs',import.meta.url),'utf8');
if(!processSource.includes('names.take'))throw Error('Falta el procesador de DTE adicionales instalado con FSE/NC/ND. No se modificó el servidor.');
const marker='// ATLAS DTE 07: comprobantes de retención';
if(old.includes(marker)){console.log('La ruta de retenciones ya está instalada. Reiniciá el backend.');process.exit(0);}
const anchor="   const path=new URL(req.url,'http://internal').pathname.split('/').filter(Boolean);";
if(!old.includes(anchor))throw Error('No se encontró el punto de integración del servidor. No se modificó ningún archivo.');
const next="import {atenderRetenciones} from './retencion-routes.mjs';\n"+old.replace(anchor,anchor+`\n   ${marker}\n   if(path[0]==='empresas'&&uuid.test(path[1]||'')&&path[2]==='retenciones'){await atenderRetenciones({req,res,path,json,rpc,mh,token,user});return;}`);
const backup=new URL('../src/server.mjs.antes-retenciones.bak',import.meta.url);if(!fs.existsSync(backup))fs.writeFileSync(backup,old,{flag:'wx'});
fs.writeFileSync(target,next);console.log('Rutas DTE 07 instaladas. Aplicá SQL 064 y reiniciá el backend.');
