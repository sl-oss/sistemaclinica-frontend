// Cambio puntual para conservar las demás mejoras instaladas del backend.
import fs from 'node:fs';
const target=new URL('../src/document.mjs',import.meta.url);
const before=fs.readFileSync(target,'utf8');
const old="if(!/^\\d{14}$/.test(e?.nit||''))messages.push('NIT: debe contener 14 dígitos.');";
const replacement="if(!/^(?:\\d{9}|\\d{14})$/.test(e?.nit||''))messages.push('NIT: ingresá 9 dígitos para DUI homologado o 14 dígitos para NIT.');";
if(before.includes(replacement)){
 console.log('La validación NIT/DUI ya está actualizada.');
}else{
 if(before.split(old).length!==2)throw Error('No se encontró la validación esperada. No se modificó ningún archivo; compartí src/document.mjs para adaptar el cambio.');
 const backup=new URL('../src/document.mjs.antes-nit-dui.bak',import.meta.url);
 if(!fs.existsSync(backup))fs.writeFileSync(backup,before,{flag:'wx'});
 fs.writeFileSync(target,before.replace(old,replacement));
 console.log('Validación actualizada: NIT de 14 dígitos o DUI homologado de 9 dígitos. Reiniciá el backend.');
}
