const clean=v=>String(v||'').replace(/\D/g,'');
const txt=v=>String(v||'').trim()||null;
export function receptorDesdeContacto(c={},catalogos=[],f={}){
 const o=c.metadata?.fiscal?.dte||{},datos=f.datos||{},find=id=>catalogos.find(x=>String(x.id)===String(id)),code=id=>txt(find(id)?.codigo_mh||find(id)?.codigo);
 const activity=find(c.actividad_economica_catalogo_id);
 const geo=(key,id)=>{const cat=find(id);if(cat?.mh_geografia_revisar===true)return null;const normal=v=>{const raw=txt(v);return raw&&/^\d{1,2}$/.test(raw)?raw.padStart(2,'0'):null;};
  // Las equivalencias corregidas tienen prioridad sobre códigos alternativos antiguos.
  return normal(cat?.codigo_mh)||normal(o[key])||normal(cat?.codigo);
 };
 const address={departamento:geo('departamento',c.departamento_catalogo_id),municipio:geo('municipio',c.metadata?.municipio_catalogo_id),distrito:geo('distrito',c.distrito_catalogo_id),complemento:txt([c.calle,c.complemento_direccion].filter(Boolean).join(', '))||txt(datos.cliente_direccion)};
 const common={nombre:txt(c.razon_social||c.nombre||f.cliente_nombre),nrc:txt(clean(c.nrc||datos.cliente_nrc)),codActividad:txt(o.codActividad)||txt(activity?.codigo_mh||activity?.codigo),descActividad:txt(o.descActividad)||txt(activity?.nombre),direccion:Object.values(address).some(Boolean)?address:null,telefono:txt(c.telefono||datos.cliente_telefono),correo:txt(c.correo_electronico||datos.cliente_correo)};
 if(f.tipo_dte==='03')return {...common,nit:txt(clean(c.nit||datos.cliente_documento)),nombreComercial:txt(o.nombreComercial)};
 const tipo=o.tipoDocumento||(c.nit?'36':c.dui?'13':null);const num=o.numDocumento||(tipo==='36'?clean(c.nit):tipo==='13'?clean(c.dui):tipo==='02'?c.pasaporte:datos.cliente_documento||null);
 return {...common,tipoDocumento:txt(tipo),numDocumento:txt(num)};
}
