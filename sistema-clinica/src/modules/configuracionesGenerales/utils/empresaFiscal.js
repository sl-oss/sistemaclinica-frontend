export const codigoMh=c=>c?.metadata?.mh_geografia_revisar===true?'':String(c?.metadata?.codigo_mh||c?.codigo||'').trim();
const digits=v=>String(v||'').replace(/\D/g,'');
const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export function hidratarEmpresa(ctx,catalogos){
 const empresa={dui:null,...ctx.empresa},p=ctx.emisor?.perfil||{},f={...(empresa.configuracion_fiscal||{})};
 for(const [k,v]of Object.entries({nit:p.nit,nrc:p.nrc,nombre:p.nombre,nombre_corto:p.nombreComercial,codigo_actividad:p.codActividad,giro:p.descActividad,telefono:p.telefono,gmail:p.correo,direccion:p.direccion?.complemento}))if(!empresa[k]&&v)empresa[k]=v;
 for(const k of ['codEstable','codPuntoVenta','codEstableMH','codPuntoVentaMH'])if(!Object.hasOwn(f,k)&&p[k])f[k]=p[k];
 const find=(tipo,test,parent)=>{let a=catalogos.filter(c=>c.tipo===tipo&&c.activo!==false&&(!parent||String(c.parent_id)===String(parent))&&test(c));const own=a.filter(c=>String(c.empresa_id)===String(empresa.id));if(own.length)a=own;return a.length===1?a[0]:null;};
 const infer=(key,tipo,test,parent)=>{if(Object.hasOwn(f,key))return;const c=find(tipo,test,parent);if(c)f[key]=c.id;};
 infer('actividad_economica_catalogo_id','actividad_economica',c=>codigoMh(c)===String(empresa.codigo_actividad||p.codActividad||''));
 infer('pais_catalogo_id','pais',c=>normalize(c.nombre)===normalize(empresa.pais));
 infer('departamento_catalogo_id','departamento',c=>codigoMh(c)===p.direccion?.departamento,f.pais_catalogo_id);
 infer('municipio_catalogo_id','municipio',c=>codigoMh(c)===p.direccion?.municipio,f.departamento_catalogo_id);
 infer('distrito_catalogo_id','distrito',c=>codigoMh(c)===p.direccion?.distrito,f.municipio_catalogo_id);
 for(const [child,parent,tipo]of [['distrito_catalogo_id','municipio_catalogo_id','municipio'],['municipio_catalogo_id','departamento_catalogo_id','departamento'],['departamento_catalogo_id','pais_catalogo_id','pais']]){if(!Object.hasOwn(f,parent)&&f[child]){const c=catalogos.find(c=>String(c.id)===String(f[child])),p=catalogos.find(p=>String(p.id)===String(c?.parent_id)&&p.tipo===tipo);if(p)f[parent]=p.id;}}
 return {...empresa,configuracion_fiscal:f};
}
export function perfilDesdeEmpresa(e,catalogos,anterior={}){
 const f=e.configuracion_fiscal||{},find=key=>catalogos.find(c=>String(c.id)===String(f[key])),act=find('actividad_economica_catalogo_id');
 const geo=tipo=>{const key=tipo+'_catalogo_id',c=find(key);return c?codigoMh(c):Object.hasOwn(f,key)?'':anterior.direccion?.[tipo]||'';};
 return {nit:digits(e.nit),nrc:digits(e.nrc),nombre:e.nombre||'',nombreComercial:e.nombre_corto||null,codActividad:act?codigoMh(act):e.codigo_actividad||'',descActividad:act?.nombre||e.giro||'',telefono:e.telefono||e.telefono_fijo||'',correo:e.gmail||'',codEstable:f.codEstable||'',codPuntoVenta:f.codPuntoVenta||'',direccion:{departamento:geo('departamento'),municipio:geo('municipio'),distrito:geo('distrito'),complemento:e.direccion||''}};
}
export function observacionesEmisor(p){
 const a=[],add=(field,message)=>a.push({field,message});
 if(!/^(?:\d{9}|\d{14})$/.test(p.nit||''))add('nit','Ingresá 9 dígitos para DUI homologado como NIT, o 14 dígitos para NIT.');
 if(!/^\d{2,8}$/.test(p.nrc||''))add('nrc','Completá un NRC válido (de 2 a 8 dígitos).');
 if(!(p.nombre||'').trim()||p.nombre.length>250)add('nombre','Completá la razón social (máximo 250 caracteres).');
 if(!/^\d{5,6}$/.test(p.codActividad||''))add('actividad_economica_catalogo_id','Seleccioná la actividad económica con su código MH válido (5 o 6 dígitos).');
 if((p.descActividad||'').trim().length<5||p.descActividad.length>150)add('actividad_economica_catalogo_id','La descripción del giro debe tener entre 5 y 150 caracteres. Revisá la actividad del catálogo.');
 for(const field of ['departamento','municipio','distrito'])if(!String(p.direccion?.[field]||'').trim())add(field+'_catalogo_id',`Seleccioná ${field} en la dirección fiscal.`);
 if(!p.direccion?.complemento?.trim()||p.direccion.complemento.length>200)add('direccion','Completá la dirección fiscal (máximo 200 caracteres).');
 if((p.telefono||'').trim().length<8||p.telefono.length>30)add('telefono','Completá un teléfono de entre 8 y 30 caracteres.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.correo||'')||p.correo.length>100)add('gmail','Completá un correo electrónico válido.');
 if(p.nombreComercial&&p.nombreComercial.length>150)add('nombre_corto','El nombre comercial admite hasta 150 caracteres.');
 if(!/^[MBSP]\d{3}$/.test(p.codEstable||''))add('codEstable','Revisá el establecimiento: una letra M, B, S o P y 3 dígitos.');
 if(!/^P\d{3}$/.test(p.codPuntoVenta||''))add('codPuntoVenta','Revisá el punto de venta: letra P y 3 dígitos.');return a;
}
export function mensajeEmpresa(error){const raw=String(error?.message||error||'No se pudieron guardar los datos');if(/empresa_configuracion_unificada.*schema cache|Could not find the function.*empresa_configuracion_unificada/.test(raw))return 'Falta aplicar el SQL 045 de configuración unificada en Supabase.';if(/fetch failed|Failed to fetch/.test(raw))return 'No se pudo conectar con el servicio. Revisá la conexión y volvé a intentar.';return raw;}
