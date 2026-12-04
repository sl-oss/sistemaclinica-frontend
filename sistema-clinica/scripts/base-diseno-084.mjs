import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export function adaptarFactura084(original){
 if(original.includes('at-v084-editor'))return original;
 function pos(text,from=0){const i=original.indexOf(text,from);if(i<0)throw Error('No se reconoce el formulario actual ('+text.slice(0,65)+'). No se modificó ningún archivo.');return i;}
 const begin=pos(' <section className="atlas-sale-party-grid');
 const client=pos('<div><p className="text-xs text-slate-500">Cliente</p>',begin);
 const payment=pos('<div className="space-y-2"><FacturaDropdown label="Forma de pago prevista"',client);
 const extra=pos('{extraOpen&&<div',payment);
 const date=pos('<label className="text-xs text-slate-500">Fecha<input',extra);
 const identity=pos('<div className="atlas-sale-identity',date);
 const fiscal=pos('{!clienteBloqueado&&<details className="atlas-sale-fiscal-options">',identity);
 const partyEnd=pos('\n </section>',fiscal);
 const lines=pos(' <section className="atlas-sale-lines',partyEnd);
 const closing=pos(' <section className="atlas-sale-closing">',lines);
 const summary=pos('<div className="atlas-sale-summary"',closing);
 const notesStart=pos('<div className="atlas-sale-notes">',closing);
 const closingEnd=pos('</div></section>',summary)+('</div></section>').length;
 const documentBody=original.slice(payment,extra).replace('className="space-y-2"','className="at-v084-document-fields"')+original.slice(date,identity)+original.slice(identity,fiscal)+original.slice(fiscal,partyEnd);
 const customerBody=original.slice(client,payment)+original.slice(extra,date);
 const heading=(n,title,help='')=>`<div className="at-card-h"><span className="at-step" aria-hidden="true">${n}</span><h2>${title}</h2>${help?`<small>${help}</small>`:''}</div>`;
 const document=` <div className="at-v084-layout"><div className="at-v084-stack"><section className="at-card at-v084-document">${heading(1,'Documento')}<div className="at-card-b">${documentBody}</div></section>\n`;
 const customer=` <section className="at-card at-v084-client">${heading(2,'Cliente','Seleccioná un contacto existente')}<div className="at-card-b">${customerBody}</div></section>\n`;
 let details=original.slice(lines,closing).replace('className="atlas-sale-lines ', 'className="at-card atlas-sale-lines ').replace('<div className="atlas-sale-section-title">','<div className="atlas-sale-section-title at-card-h"><span className="at-step" aria-hidden="true">3</span>');
 const notes=original.slice(notesStart,summary);
 const summaryContent=original.slice(summary,closingEnd-('</section>').length);
 const nextBody=document+customer+details+'<section className="at-card at-v084-observations">'+heading(4,'Observaciones')+'<div className="at-card-b">'+notes+'</div></section></div><aside className="at-sticky">'+summaryContent+'</aside></div>';
 let out=original.slice(0,begin)+nextBody+original.slice(closingEnd);
 const oldRoot='className="atlas-sale-editor space-y-3 [&_input]:!border-0 [&_input]:!shadow-none [&_select]:!border-0 [&_textarea]:!border-0 [&_button]:!border-0"';
 if(!out.includes(oldRoot))throw Error('La estructura del editor cambió; se conserva intacto. Compartí FacturaBorradorEditor.jsx para adaptar esa versión.');
 out=out.replace(oldRoot,'className="at-page at-v084-editor atlas-sale-editor"');
 // El controlador, servicios, cálculos y eventos permanecen en sus bloques originales.
 out="import '../styles/atlasFactura084.css';\n"+out;
 return out;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const target=path.resolve('src/modules/ventas/components/FacturaBorradorEditor.jsx');
  const css=path.resolve('src/modules/ventas/styles/atlasFactura084.css');
  if(!fs.existsSync(target)||!fs.existsSync(css))throw Error('Ejecutá desde la raíz de sistema-clinica después de copiar las carpetas src y scripts de este paquete.');
  const old=fs.readFileSync(target,'utf8'),next=adaptarFactura084(old);
  if(next===old){console.log('Diseño 084 ya aplicado. No se modificó el formulario.');}
  else if(process.argv.includes('--check'))console.log('Formulario compatible: listo para aplicar el diseño 084. No se modificó ningún archivo.');
  else{const backup=target+'.antes-diseno-084-'+Date.now()+'.bak';fs.writeFileSync(backup,old,{flag:'wx'});fs.writeFileSync(target,next);console.log('Diseño 084 aplicado. Copia de respaldo: '+path.basename(backup)+'. Reiniciá Vite.');}
 }catch(e){console.error(e.message);process.exitCode=1;}
}
