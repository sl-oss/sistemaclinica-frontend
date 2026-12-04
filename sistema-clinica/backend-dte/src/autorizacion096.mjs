// Se ejecuta DESPUÉS de validar /auth/v1/user y ANTES de cualquier llamada con service_role.
export async function permiso096({base,anonKey,token,fetcher=fetch},empresa,recurso,accion='ver'){
 const r=await fetcher(new URL('/rest/v1/rpc/accesos_puede_096',base),{method:'POST',headers:{apikey:anonKey,Authorization:'Bearer '+token,'Content-Profile':'erp_core','Content-Type':'application/json'},body:JSON.stringify({p_empresa:empresa,p_recurso:recurso,p_accion:accion}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('No se pudieron validar los permisos. Revisá la instalación SQL 096.');
 return (await r.json())===true;
}
export async function exigir096(ctx,empresa,recurso,accion='ver'){
 if(!await permiso096(ctx,empresa,recurso,accion)){const e=Error(`No tenés permiso para ${recurso} / ${accion} en esta empresa`);e.status=403;throw e;}
}
export async function exigirTipo096(ctx,empresa,tipo,accion){
 await exigir096(ctx,empresa,['05','06'].includes(String(tipo))?'ventas.notas':'compras.fse',accion);
}
export async function autorizarRuta096(ctx,req,path){
 if(path[0]!=='empresas'||!path[1])return;
 const e=path[1],family=path[2],action=path.at(-1),read=req.method==='GET';
 if(['credenciales','emisor'].includes(family)){
  if(!read)return exigir096(ctx,e,'configuracion','configurar');
  for(const r of ['configuracion','ventas.facturas','ventas.notas','compras.fse'])if(await permiso096(ctx,e,r,'ver'))return;
 }else if(family==='facturas')return exigir096(ctx,e,'ventas.facturas',path.some(x=>/invalid/.test(x))?'invalidar':read?'ver':'transmitir');
 else if(['retenciones','retencion','comprobantes-retencion'].includes(family))return exigir096(ctx,e,'compras.fse',read?'ver':'transmitir');
 else if(family==='eventos-mh')return exigir096(ctx,e,'configuracion',read?'ver':'configurar');
 else if(family==='adicionales'){
  const a=read?'ver':'transmitir';
  // La validación exacta por tipo se repite tras leer el borrador o la emisión.
  for(const r of ['ventas.notas','compras.fse'])if(await permiso096(ctx,e,r,a))return;
 }else if(family==='documentos'&&action==='pdf'){
  for(const r of ['ventas.facturas','ventas.notas','compras.fse'])if(await permiso096(ctx,e,r,'ver'))return;
 }
 const err=Error('Ruta sin permiso definido en ATLAS 096');err.status=403;throw err;
}
