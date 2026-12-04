import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
export function adaptarListado088(original){
 if(original.includes('atlas-listado088'))return original;
 const before='return <div className="space-y-3">';if(!original.includes(before)||!original.includes('<ErpDataTable columns={columns} rows={visible}'))throw Error('La estructura del listado cambió. No se modificó el archivo; compartí FacturasVentaPage.jsx actual.');
 let next=original.replace(before,'return <div className="atlas-listado088">');
 const section='<section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">',toolbar='<div className="flex flex-wrap items-center gap-3">',heading='<div className="shrink-0">',search='<div className="min-w-[min(100%,280px)] flex-1 lg:max-w-2xl">',actions='<div className="ml-auto flex flex-wrap items-center gap-2">';
 for(const [old,replacement] of [[section,'<section className="al-header">'],[toolbar,'<div className="al-toolbar">'],[heading,'<div className="al-heading">'],[search,'<div className="al-search">'],[actions,'<div className="al-actions">']]){if(!next.includes(old))throw Error('No se reconoce el encabezado del listado; se conserva el archivo.');next=next.replace(old,replacement);}
 const status=next.match(/<span role="status"[^>]*>\{loading\?[\s\S]*?<\/span>/);if(!status)throw Error('Contador del listado no reconocido.');
 next=next.replace(status[0],'');next=next.replace('</h1>',status[0]+'</h1>');
 next=next.replace('<ErpDataTable columns={columns} rows={visible}','<AtlasListadoTabla088 columns={columns} rows={visible}');
 // La búsqueda, servicios, estados fiscales, columnas y acciones se conservan.
 return "import '../styles/atlasListado088.css';\nimport AtlasListadoTabla088 from '../components/AtlasListadoTabla088';\n"+next;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const f=path.resolve('src/modules/ventas/pages/FacturasVentaPage.jsx');if(!fs.existsSync(f)||!fs.existsSync('src/modules/ventas/components/AtlasListadoTabla088.jsx')||!fs.existsSync('src/modules/ventas/styles/atlasListado088.css'))throw Error('Copiá src y scripts y ejecutá desde la raíz de sistema-clinica.');const old=fs.readFileSync(f,'utf8'),next=adaptarListado088(old);if(old===next)console.log('Listado 088 ya instalado.');else if(process.argv.includes('--check'))console.log('Listado compatible; no se modificó.');else{fs.writeFileSync(f+'.antes-088-'+Date.now()+'.bak',old,{flag:'wx'});fs.writeFileSync(f,next);console.log('Diseño del listado 088 aplicado. Respaldo creado. Reiniciá Vite.');}}catch(e){console.error(e.message);process.exitCode=1;}
}
