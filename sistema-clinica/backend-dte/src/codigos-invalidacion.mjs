const text=v=>String(v??'').trim().toUpperCase();
const nit=v=>String(v??'').replace(/[^0-9]/g,'');
const first=(...values)=>values.map(text).find(Boolean)||'';
export function codigosInvalidacion(original,actual={}){
 const e=original?.documento?.emisor||{},s=original?.snapshot?.emisor||{},empresa=actual.empresa||{},p=actual.configuracion?.perfil||actual.emisor?.perfil||{},f=empresa.configuracion_fiscal||{};
 const control=String(original?.documento?.identificacion?.numeroControl||original?.numero_control||'').match(/^DTE-\d{2}-([MBSP]\d{3})(P\d{3})-\d{15}$/i);
 const nitOriginal=nit(e.nit||s.nit),nitActual=nit(empresa.nit||p.nit);
 const estOriginal=first(e.codEstable,s.codEstable,control?.[1]),puntoOriginal=first(e.codPuntoVenta,s.codPuntoVenta,control?.[2]);
 const estActual=first(f.codEstable,p.codEstable),puntoActual=first(f.codPuntoVenta,p.codPuntoVenta);
 const motivos=[];
 if(!nitOriginal||!nitActual)motivos.push('No se pudo comprobar el NIT de la empresa y del documento original.');
 else if(nitOriginal!==nitActual)motivos.push('El NIT actual de la empresa no coincide con el del DTE original.');
 const out={},fuentes={};
 for(const [key,origin,current,label]of [['codEstableMH',estOriginal,estActual,'establecimiento'],['codPuntoVentaMH',puntoOriginal,puntoActual,'punto de venta']]){
  // Los códigos guardados en el documento/snapshot tienen prioridad histórica.
  let value=first(e[key],s[key]);fuentes[key]=value?'documento original':'configuración de empresa';
  if(!value){
   const saved=first(f[key],p[key]);
   if(!saved)motivos.push(`La lectura del backend no devolvió el código MH de ${label} guardado en la empresa.`);
   else if(!origin||!current)motivos.push(`No se pudo comprobar el ${label} interno del documento y de la empresa.`);
   else if(origin!==current)motivos.push(`El ${label} interno no coincide: documento ${origin}, empresa ${current}.`);
   else value=saved;
  }
  if(value&&value.length!==4)motivos.push(`El código MH de ${label} recibido tiene ${value.length} caracteres; se requieren 4.`);
  out[key]=value;
 }
 const faltantes=Object.keys(out).filter(k=>out[k].length!==4);
 return {...out,faltantes,bloqueado:motivos.length>0||faltantes.length>0,motivos,fuentes,revision:'MH-CODIGOS-2'};
}
