import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
export function ajustar087(source){
 if(source.includes('at-v087-editor'))return source;
 if(!source.includes('at-v086-editor'))throw Error('Este ajuste necesita la vista compacta 086. No se modificó ningún archivo.');
 let next=source;function extract(re,label){const m=next.match(re);if(!m)throw Error('No se reconoce '+label+'; se conserva el archivo.');return m[0];}
 const unit=extract(/<UnidadMedidaPicker[\s\S]*?\/>/,'unidad');const tax=extract(/<ImpuestosCompraPicker[\s\S]*?\/>/,'impuestos');const discount=extract(/<input aria-label="Descuento"[\s\S]*?\/>/,'descuento');
 for(const [label,jsx] of [['Unidad',unit],['Descuento',discount],['Impuestos',tax]]){const wrapper='<div><label>'+label+'</label>'+jsx+'</div>';if(!next.includes(wrapper))throw Error('El contenedor de '+label+' cambió; no se modificó.');next=next.replace(wrapper,'');}
 const price='<td data-label="Precio"';const total='<td data-label="Importe"';if(!next.includes(price)||!next.includes(total))throw Error('Columnas no reconocidas.');
 next=next.replace(price,'<td data-label="Unidad" className="atq-unit">'+unit+'</td>'+price);
 next=next.replace(total,'<td data-label="Impuestos" className="atq-tax">'+tax+'</td><td data-label="Descuento" className="atq-discount">'+discount+'</td>'+total);
 const old='[["Producto / servicio","w-[44%]"],["Cantidad","w-[20%]"],["Precio","w-[16%]"],["Importe","w-[16%]"],["","w-[4%]"]]';
 const columns='[["Producto / servicio",""],["Cantidad",""],["Unidad",""],["Precio",""],["Impuestos",""],["Descuento",""],["Importe",""],["",""]]';
 if(!next.includes(old))throw Error('El encabezado de las columnas cambió; se conserva el archivo.');next=next.replace(old,columns);
 next=next.replace('Ajustes · unidad, descuento e impuestos','Clasificación fiscal y destino');
 const root='className="at-page at-v084-editor at-v085-editor at-v086-editor';if(!next.includes(root))throw Error('Raíz del formulario no reconocida.');next=next.replace(root,root+' at-v087-editor');
 const css="import '../styles/atlasFactura086.css';";if(!next.includes(css))throw Error('Estilos base no reconocidos.');return next.replace(css,css+"\nimport '../styles/atlasFactura087.css';");
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const f=path.resolve('src/modules/ventas/components/FacturaBorradorEditor.jsx');if(!fs.existsSync(f)||!fs.existsSync('src/modules/ventas/styles/atlasFactura087.css'))throw Error('Copiá src y scripts y ejecutá desde la raíz de sistema-clinica.');const old=fs.readFileSync(f,'utf8'),next=ajustar087(old);if(old===next)console.log('Ajuste 087 ya instalado.');else if(process.argv.includes('--check'))console.log('Formulario compatible; no se modificó.');else{fs.writeFileSync(f+'.antes-087-'+Date.now()+'.bak',old,{flag:'wx'});fs.writeFileSync(f,next);console.log('Columnas y menú de clientes corregidos. Respaldo creado. Reiniciá Vite.');}}catch(e){console.error(e.message);process.exitCode=1;}
}
