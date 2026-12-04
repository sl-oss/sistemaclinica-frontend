import fs from 'node:fs';
const root=new URL('../src/',import.meta.url),changes=[];
for(const name of ['document.mjs','extra-document.mjs','invalidacion.mjs','retencion-document.mjs']){
 const url=new URL(name,root);if(!fs.existsSync(url))continue;
 const before=fs.readFileSync(url,'utf8');if(before.includes('crearAjvMh'))continue;
 const after=before.replace(/new Ajv\((\{[^\n;]*\})\)/g,'crearAjvMh($1)');
 if(after!==before)changes.push({name,url,before,after:"import {crearAjvMh} from './ajv-mh.mjs';\n"+after});
 else if(name==='document.mjs')throw Error('No se reconoció el constructor del validador principal. No se modificaron archivos.');
}
const url=new URL('mh.mjs',root),before=fs.readFileSync(url,'utf8');
if(!before.includes('validarCredencialesParaEmision')){
 const old="if(!c||c.nit!==job.snapshot.emisor.nit)throw Error('Configurar credenciales de pruebas para esta empresa en el backend');return c;";
 if(!before.includes(old))throw Error('No se reconoció la validación de credenciales. No se modificaron archivos.');
 changes.push({name:'mh.mjs',url,before,after:"import {validarCredencialesParaEmision} from './credenciales-emision.mjs';\n"+before.replace(old,'return validarCredencialesParaEmision(c,job);')});
}
for(const c of changes){const backup=new URL(c.name+'.antes-precision-068.bak',root);if(!fs.existsSync(backup))fs.writeFileSync(backup,c.before,{flag:'wx'});fs.writeFileSync(c.url,c.after);}
console.log(changes.length?'Correcciones instaladas. Aplicá el SQL 068 y reiniciá el backend.':'Las correcciones ya están instaladas. Reiniciá el backend.');
