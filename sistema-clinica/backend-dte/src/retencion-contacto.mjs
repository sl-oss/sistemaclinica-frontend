const text=v=>String(v??'').trim();
const digits=v=>text(v).replace(/[ -]/g,'');
const complete=d=>d&&['departamento','municipio','distrito'].every(k=>/^\d{2}$/.test(text(d[k])))&&!!text(d.complemento);
export function direccionProveedorRetencion(ctx,proveedor){
 const c=ctx.contacto_proveedor,original=proveedor.direccion;
 if(!c){if(complete(original))return original;throw Error('Vinculá el proveedor de la compra a su contacto y completá departamento, municipio, distrito y dirección.');}
 const cats=ctx.catalogos_proveedor||[],m=c.metadata||{},f=m.fiscal?.dte||{};
 const ids={departamento:c.departamento_catalogo_id||m.departamento_catalogo_id,municipio:c.municipio_catalogo_id||m.municipio_catalogo_id,distrito:c.distrito_catalogo_id||m.distrito_catalogo_id};
 const hasAddress=Object.values(ids).some(Boolean)||['departamento','municipio','distrito'].some(k=>text(f[k]));
 if(!hasAddress){if(complete(original))return original;throw Error('Completá y guardá la dirección fiscal del proveedor en Contactos, incluido su distrito.');}
 const nit=digits(c.nit||c.dui||f.numDocumento);
 if(!nit||nit!==digits(proveedor.nit))throw Error('El NIT/DUI del contacto vinculado no coincide con el proveedor del CCF. Revisá el contacto antes de tomar su dirección.');
 const find=(id,tipo)=>{if(!id)return null;const row=cats.find(x=>String(x.id)===String(id)&&x.tipo===tipo);if(!row)throw Error(`El ${tipo} del contacto no está disponible. Revisá su catálogo y guardá el contacto.`);return row;};
 const dis=find(ids.distrito,'distrito'),mun=find(ids.municipio||dis?.parent_id,'municipio'),dep=find(ids.departamento||mun?.parent_id,'departamento');
 if(dis&&mun&&String(dis.parent_id)!==String(mun.id))throw Error('El distrito del contacto no pertenece al municipio seleccionado.');
 if(mun&&dep&&String(mun.parent_id)!==String(dep.id))throw Error('El municipio del contacto no pertenece al departamento seleccionado.');
 const code=(row,key)=>{
  if(row?.metadata?.mh_geografia_revisar===true)throw Error(`Revisá la equivalencia MH del ${key} del contacto.`);
  const value=text(row?(row.metadata?.codigo_mh||row.codigo):f[key]);
  if(!/^\d{2}$/.test(value))throw Error(`Falta un código MH válido de ${key} en el contacto del proveedor. Revisá y guardá sus catálogos.`);
  return value;
 };
 const direccion={departamento:code(dep,'departamento'),municipio:code(mun,'municipio'),distrito:code(dis,'distrito'),complemento:[c.calle,c.complemento_direccion].map(text).filter(Boolean).join(', ')||text(typeof c.direccion==='string'?c.direccion:c.direccion?.complemento)||text(original?.complemento)};
 if(!direccion.complemento)throw Error('Completá la calle o complemento de dirección del proveedor en Contactos.');
 if(direccion.complemento.length>200)throw Error('La dirección del proveedor supera los 200 caracteres permitidos.');
 return direccion;
}
