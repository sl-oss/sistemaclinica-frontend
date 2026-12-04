import fs from 'node:fs';import path from 'node:path';import{fileURLToPath}from'node:url';
export function acabado090(source){
 if(!source.includes('atlas-listado088')||!source.includes('al-heading'))throw Error('Primero instalá el listado 088. No se modificó el archivo.');
 if(!/<div className="al-heading">\s*<p[^>]*>Ventas<\/p>/.test(source))throw Error('No se reconoce el rótulo del encabezado. No se modificó el archivo.');
 if(source.includes("import '../styles/atlasListado090.css';"))return source;
 const anchor="import '../styles/atlasListado088.css';";
 if(!source.includes(anchor))throw Error('No se encontró el estilo 088 esperado. No se modificó el archivo.');
 return source.replace(anchor,anchor+"\nimport '../styles/atlasListado090.css';");
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{
 const f=path.resolve('src/modules/ventas/pages/FacturasVentaPage.jsx');
 if(!fs.existsSync(f)||!fs.existsSync('src/modules/ventas/styles/atlasListado090.css'))throw Error('Copiá src y scripts y ejecutá desde la raíz de sistema-clinica.');
 const old=fs.readFileSync(f,'utf8'),next=acabado090(old);
 if(next===old)console.log('Acabado 090 ya instalado.');else if(process.argv.includes('--check'))console.log('Compatible. No se modificó el archivo.');else{fs.writeFileSync(f+'.antes-090-'+Date.now()+'.bak',old,{flag:'wx'});fs.writeFileSync(f,next);console.log('Acabado 090 aplicado. Respaldo creado. Reiniciá Vite.');}
}catch(e){console.error(e.message);process.exitCode=1;}
