import {descendientes,tiposCompatibles} from './cuentas';
export function analizarCodigo(value,cuentas,cuenta={}){
 const codigo=String(value||'').trim(),valido=/^[0-9]+([.-][0-9]+)*$/.test(codigo)&&codigo.length<=32;
 const exacta=cuentas.find(c=>c.codigo===codigo&&c.id!==cuenta.id)||null;
 const prefijos=cuentas.filter(c=>c.id!==cuenta.id&&c.codigo.length<codigo.length&&codigo.startsWith(c.codigo)).sort((a,b)=>b.codigo.length-a.codigo.length);
 // Al editar sin renumerar se conserva la ubicación existente, incluso si es raíz.
 const conservar=!!cuenta.id&&codigo===cuenta.codigo;
 const padre=conservar?cuentas.find(c=>c.id===cuenta.padre_id)||null:prefijos[0]||null;
 let error='';
 if(codigo&&!valido)error='Usá números con puntos o guiones opcionales, hasta 32 caracteres.';
 else if(exacta)error=`El código ${codigo} ya está ocupado por ${exacta.nombre}.`;
 else if(padre&&cuenta.id&&descendientes(cuentas,cuenta.id).has(padre.id))error='La cuenta superior detectada pertenece a esta misma rama.';
 else if(padre?.admite_movimientos)error=`${padre.codigo} es una cuenta de movimiento y no admite subcuentas.`;
 else if(padre&&!padre.activo&&cuenta.activo!==false)error=`La cuenta superior ${padre.codigo} está inactiva.`;
 const coincidencias=cuentas.filter(c=>c.id!==cuenta.id&&c.codigo!==codigo&&(codigo?c.codigo.startsWith(codigo):!c.padre_id));
 const mismaRama=!coincidencias.length&&!!padre;
 const relacionadas=(mismaRama?cuentas.filter(c=>c.padre_id===padre.id&&c.codigo!==codigo&&c.id!==cuenta.id):coincidencias).sort((a,b)=>a.codigo.localeCompare(b.codigo,'es',{numeric:true}));
 let siguiente=null;
 if(exacta&&valido){const m=codigo.match(/^(.*?)(\d+)$/),ocupados=new Set(cuentas.map(c=>c.codigo));if(m){const ancho=m[2].length,base=BigInt(m[2]);for(let i=1;i<=5000;i++){const n=(base+BigInt(i)).toString().padStart(ancho,'0');if(n.length!==ancho)break;const c=m[1]+n;if(padre&&(!c.startsWith(padre.codigo)||c.length<=padre.codigo.length))break;if(!ocupados.has(c)){siguiente=c;break;}}}}
 return {codigo,valido,exacta,padre,error,relacionadas,mismaRama,siguiente,actual:conservar};
}
export function aplicarCodigo(form,codigo,cuentas,cuenta,usoManual=false,tipoManual=false){
 const a=analizarCodigo(codigo,cuentas,{...cuenta,activo:form.activo});
 const cambioPadre=form.padre_id!==(a.padre?.id||null);
 return {...form,codigo,padre_id:a.padre?.id||null,tipo:a.padre?(tiposCompatibles(a.padre.tipo,form.tipo)&&(tipoManual||!!cuenta.id||form.padre_id===a.padre.id)?form.tipo:a.padre.tipo):form.tipo,
 naturaleza:a.padre&&cambioPadre&&!cuenta.id?a.padre.naturaleza:form.naturaleza,
 admite_movimientos:!cuenta.id&&!usoManual?!!a.padre:form.admite_movimientos};
}
