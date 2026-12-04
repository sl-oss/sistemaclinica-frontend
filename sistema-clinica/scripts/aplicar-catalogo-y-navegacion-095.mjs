import fs from 'node:fs';import path from 'node:path';import{fileURLToPath}from'node:url';
const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Estructura no reconocida: '+a.slice(0,80)+'. Se conservaron los archivos.');return s.replace(a,b);};
export function modal095(s){if(s.includes('ClasificacionBalance095'))return s;
 s=replace(s,'<label>Naturaleza','<ClasificacionBalance095 tipo={form.tipo} value={form.clasificacion_balance} onChange={v=>patch(\'clasificacion_balance\',v)}/><label>Naturaleza');
 s=replace(s,'await onSave(next)','await onSave({...next,clasificacion_balance:form.clasificacion_balance||\'\'})');
 return "import ClasificacionBalance095 from './ClasificacionBalance095';\n"+s;
}
export function servicio095(s){if(s.includes('contabilidad_cuenta_guardar_095'))return s;
 for(const name of ['contabilidad_cuentas_listar','contabilidad_cuenta_guardar']){const q=s.includes("'"+name+"'")?"'":'"';s=replace(s,q+name+q,q+name+'_095'+q);}
 s=s.replace('Falta instalar el SQL 026 del catálogo de cuentas.','Falta ejecutar el SQL 095 de clasificación del catálogo.');
 return replace(s,"descripcion:cuenta.descripcion||''","descripcion:cuenta.descripcion||'',...('clasificacion_balance' in cuenta?{clasificacion_balance:cuenta.clasificacion_balance||''}:{})");
}
export function pagina095(s){if(s.includes('<th>Clasificación</th>'))return s;s=replace(s,'<th>Tipo</th>','<th>Tipo</th><th>Clasificación</th>');return replace(s,'{tipos[c.tipo]||c.tipo}</td>','{tipos[c.tipo]||c.tipo}</td><td>{[\'activo\',\'pasivo\'].includes(c.tipo)?({corriente:\'Corriente\',no_corriente:\'No corriente\'}[c.clasificacion_balance]||\'Sin clasificar\'):\'—\'}</td>');}
export function router095(s){if(s.includes('/* ATLAS095 */'))return s;
 s=replace(s,'MENU_CONTABILIDAD.map((grupo)',"MENU_CONTABILIDAD.filter(grupo=>!(tabActiva==='contabilidad_partidas'&&grupo.items.length===1&&grupo.items[0].key==='contabilidad_partidas')).map((grupo)");
 const tag=/<div className="ml-auto hidden text-xs font-black text-slate-500 sm:block">\s*\{tabActual\?\.label \|\| "Contabilidad"\}\s*<\/div>/;
 if(!tag.test(s))throw Error('No se reconoce la etiqueta derecha de Contabilidad. Se conservaron los archivos.');s=s.replace(tag,'{/* ATLAS095: se elimina la etiqueta repetida del módulo */}').replaceAll('Partidas, pendientes y auxiliares','Partidas contables').replace('<nav className=', '<nav style={{zIndex:70}} className=');return '/* ATLAS095 */\n'+s;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{
 const base='src/modules/contabilidad/';const files=[['catalogo/components/CuentaModal.jsx',modal095],['catalogo/services/cuentasService.js',servicio095],['catalogo/pages/CatalogoCuentasPage.jsx',pagina095],['ContabilidadModuleRouter.jsx',router095]];
 if(!fs.existsSync(base+'catalogo/components/ClasificacionBalance095.jsx'))throw Error('Copiá primero src y scripts del paquete, y ejecutá desde la raíz del proyecto.');
 const changes=files.map(([rel,fn])=>{const f=path.resolve(base+rel);const old=fs.readFileSync(f,'utf8');return{f,old,next:fn(old)};});
 if(process.argv.includes('--check')){console.log('Catálogo y router compatibles; no se modificaron archivos.');}else{const stamp=Date.now();for(const c of changes)if(c.old!==c.next){fs.writeFileSync(c.f+'.antes-095-'+stamp+'.bak',c.old,{flag:'wx'});fs.writeFileSync(c.f,c.next);}console.log('Clasificación y navegación 095 aplicadas. Respaldos creados. Reiniciá Vite.');}
}catch(e){console.error(e.message);process.exitCode=1;}
