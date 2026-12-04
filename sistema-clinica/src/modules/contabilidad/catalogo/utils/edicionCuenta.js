export function resolverCuentaFormulario(cuenta,cuentas=[],modo='editar'){
 if(modo!=='editar'&&modo!=='nueva')throw Error('Modo de formulario inválido.');
 if(modo==='nueva')return {...cuenta,id:null,version:0};
 if(!cuenta?.id)throw Error('No se recibió el identificador de la cuenta a editar. Cerrá y actualizá el catálogo.');
 const actual=cuentas.find(c=>c.id===cuenta.id);
 if(!actual||!actual.codigo||!actual.nombre)throw Error('No se encontraron los datos completos de la cuenta. Cerrá y actualizá el catálogo.');
 return {...actual};
}
export function validarIdentidadEdicion(modo,original,form){
 if(modo==='editar'&&(!original?.id||form?.id!==original.id))throw Error('Se perdió la identidad de la cuenta. No se guardó ni se creó otra cuenta. Cerrá y abrí Editar nuevamente.');
}
