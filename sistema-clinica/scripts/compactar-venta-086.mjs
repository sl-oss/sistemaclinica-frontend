import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
export function compactar086(source){
 if(source.includes('at-v086-editor'))return source;
 if(!source.includes('at-v085-editor')||!source.includes('atq-line-options-body'))throw Error('Este ajuste necesita el formulario 085 que aparece en las capturas. No se modificó ningún archivo.');
 let next=source.replace('at-v085-editor','at-v085-editor at-v086-editor');
 const importAnchor="import '../styles/atlasFactura085.css';";
 if(!next.includes(importAnchor))throw Error('No se reconoce la importación de estilos del formulario.');
 next=next.replace(importAnchor,importAnchor+"\nimport '../styles/atlasFactura086.css';");
 next=next.replace('open={!!ivaError||!!d.iva_automatico?.observaciones?.length||undefined}','open={!!ivaError||undefined}');
 const marker='<div className="atq-line-options-body">';
 const header='<div className="atq-line-options-body" role="group" aria-label="Ajustes de la línea"><div className="atq-panel-heading"><strong>Ajustes del producto</strong><button type="button" onClick={e=>{e.currentTarget.closest("details").open=false;}}>Listo</button></div>';
 next=next.replace(marker,header);
 const typeBlock=next.match(/<div className="atq-document-type">(<div className="atq-segment"[\s\S]*?<\/div>)<\/div>/);
 if(!typeBlock)throw Error('No se reconoce el selector de documento; se conserva el formulario.');
 next=next.replace(typeBlock[0],'');
 const title=/(<span className="atlas-sale-count">[\s\S]*?<\/span>)(<\/div>)/;
 if(!title.test(next))throw Error('Cabecera de productos no reconocida.');
 next=next.replace(title,(_,count,close)=>count+typeBlock[0]+close);
 const hook=` useEffect(()=>{function closePanels(e){document.querySelectorAll('.at-v086-editor .atq-line-options[open]').forEach(panel=>{if(e.type==='keydown'?e.key==='Escape':!panel.contains(e.target))panel.open=false;});}document.addEventListener('pointerdown',closePanels);document.addEventListener('keydown',closePanels);return()=>{document.removeEventListener('pointerdown',closePanels);document.removeEventListener('keydown',closePanels);};},[]);\n`;
 const anchor=' return <div className="at-page';if(!next.includes(anchor))throw Error('Raíz del formulario no reconocida.');
 return next.replace(anchor,hook+anchor);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const f=path.resolve('src/modules/ventas/components/FacturaBorradorEditor.jsx');if(!fs.existsSync(f)||!fs.existsSync('src/modules/ventas/styles/atlasFactura086.css'))throw Error('Copiá src y scripts y ejecutá desde la raíz de sistema-clinica.');const old=fs.readFileSync(f,'utf8'),next=compactar086(old);if(old===next)console.log('Ajuste 086 ya aplicado.');else if(process.argv.includes('--check'))console.log('Formulario compatible; no se modificó.');else{fs.writeFileSync(f+'.antes-086-'+Date.now()+'.bak',old,{flag:'wx'});fs.writeFileSync(f,next);console.log('Vista compacta 086 aplicada; respaldo creado. Reiniciá Vite.');}}catch(e){console.error(e.message);process.exitCode=1;}
}
