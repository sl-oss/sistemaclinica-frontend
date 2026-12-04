import fs from 'node:fs';
const municipios=JSON.parse(fs.readFileSync(new URL('./catalogos/municipios.json',import.meta.url),'utf8'));
const distritos=JSON.parse(fs.readFileSync(new URL('./catalogos/distritos.json',import.meta.url),'utf8'));
const mun=new Set(municipios.map(x=>x.departmentCode+':'+x.code));
const dis=new Set(distritos.map(x=>x.departmentCode+':'+x.municipalityCode+':'+x.code));
export function erroresDireccionMh(d,parte='Dirección'){
 if(!d||typeof d!=='object'||Array.isArray(d))return [`${parte}: completá la dirección fiscal.`];
 const errors=[];for(const key of ['departamento','municipio','distrito'])if(typeof d[key]!=='string'||!/^\d{2}$/.test(d[key]))errors.push(`${parte}: el código MH de ${key} debe ser texto de dos dígitos, conservando ceros iniciales.`);
 if(errors.length)return errors;
 if(!mun.has(d.departamento+':'+d.municipio))errors.push(`${parte}: el municipio ${d.municipio} no corresponde al departamento ${d.departamento} del catálogo MH.`);
 else if(!dis.has(d.departamento+':'+d.municipio+':'+d.distrito))errors.push(`${parte}: el distrito ${d.distrito} no corresponde al municipio ${d.municipio} y departamento ${d.departamento} del catálogo MH.`);
 return errors;
}
export function validarDireccionMh(d,parte){const errors=erroresDireccionMh(d,parte);if(errors.length)throw Error('Estructura MH: '+errors.join(' '));return d;}
