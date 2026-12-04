const normalizar=v=>String(v??'').trim().replace(/[ -]/g,'');
export function validarCredencialesParaEmision(c,job){
 if(!c)throw Error('No hay credenciales de pruebas guardadas para esta empresa. Revisá Configuración de empresa → Certificado y acceso a Hacienda.');
 const nit=normalizar(c.nit),emisor=normalizar(job?.snapshot?.emisor?.nit);
 if(!/^(?:\d{9}|\d{14})$/.test(nit))throw Error('Las credenciales guardadas no tienen un NIT/DUI válido. Guardalas nuevamente con el documento de su certificado.');
 if(nit!==emisor)throw Error(`Las credenciales están guardadas para un documento de ${nit.length} dígitos y el comprobante conserva otro documento de ${emisor.length} dígitos. Revisá el NIT principal del emisor y su certificado. Las credenciales existen; una emisión ya firmada o enviada no se puede cambiar a otra identidad.`);
 return {...c,nit};
}
