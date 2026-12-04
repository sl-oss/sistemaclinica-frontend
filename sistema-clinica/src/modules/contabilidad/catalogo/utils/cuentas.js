export const tiposCompatibles=(a,b)=>a===b||(['costo','gasto'].includes(a)&&['costo','gasto'].includes(b));
export const TIPOS=[['activo','Activo'],['pasivo','Pasivo'],['patrimonio','Patrimonio'],['ingreso','Ingreso'],['costo','Costo'],['gasto','Gasto'],['orden','Cuentas de orden']];
export const NATURALEZAS=[['deudora','Deudora'],['acreedora','Acreedora']];
export const naturalezaInicial=tipo=>['pasivo','patrimonio','ingreso'].includes(tipo)?'acreedora':'deudora';
export const nombreEmpresa=e=>typeof e==='string'?'Empresa activa':e?.nombre_comercial||e?.razon_social||e?.nombre||'Empresa activa';
const normal=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function nuevaCuenta(padre){return {id:null,version:0,codigo:'',nombre:'',padre_id:padre?.id||null,tipo:padre?.tipo||'activo',naturaleza:padre?.naturaleza||'deudora',admite_movimientos:!!padre,activo:true,descripcion:''};}
export function descendientes(cuentas,id){const set=new Set([id]);let cambio=true;while(cambio){cambio=false;for(const c of cuentas)if(set.has(c.padre_id)&&!set.has(c.id)){set.add(c.id);cambio=true;}}return set;}
export function validarCuenta(form,cuentas){
 if(!/^[0-9]+([.-][0-9]+)*$/.test(form.codigo.trim())||form.codigo.trim().length>32)throw new Error('Ingresá un código numérico de hasta 32 caracteres; podés separar niveles con punto o guion.');
 if(!form.nombre.trim()||form.nombre.trim().length>160)throw new Error('Ingresá el nombre de la cuenta (máximo 160 caracteres).');
 if(cuentas.some(c=>c.id!==form.id&&c.codigo===form.codigo.trim()))throw new Error('Ya existe una cuenta con ese código.');
 if(form.padre_id){const p=cuentas.find(c=>c.id===form.padre_id);if(!p||p.admite_movimientos)throw new Error('Elegí una cuenta superior agrupadora.');if(form.activo&&!p.activo)throw new Error('La cuenta superior está inactiva.');if(form.id&&descendientes(cuentas,form.id).has(p.id))throw new Error('La cuenta superior no puede pertenecer a esta misma rama.');if(!tiposCompatibles(p.tipo,form.tipo))throw new Error('El tipo debe coincidir con el de la cuenta superior.');if(!form.codigo.trim().startsWith(p.codigo)||form.codigo.trim().length<=p.codigo.length)throw new Error(`El código debe extender ${p.codigo}.`);}
 const hijos=cuentas.filter(c=>c.padre_id===form.id&&form.id);
 if(hijos.length&&(form.admite_movimientos||hijos.some(c=>!tiposCompatibles(c.tipo,form.tipo)||!c.codigo.startsWith(form.codigo.trim())||c.codigo.length<=form.codigo.trim().length)))throw new Error('La cuenta tiene subcuentas: conservá su tipo, código compatible y condición de agrupadora.');
 if(!form.activo&&hijos.some(c=>c.activo))throw new Error('Primero desactivá las subcuentas activas.');
 return {...form,codigo:form.codigo.trim(),nombre:form.nombre.trim(),descripcion:form.descripcion.trim()};
}
export function vistaCuentas(cuentas,{query='',tipo='todos',estado='activos',vista='arbol',cerradas=new Set()}={}){
 const q=normal(query.trim()),porId=new Map(cuentas.map(c=>[c.id,c]));
 const matches=new Set(cuentas.filter(c=>(tipo==='todos'||c.tipo===tipo)&&(estado==='todos'||(estado==='activos'?c.activo:!c.activo))&&(!q||normal(`${c.codigo} ${c.nombre} ${c.descripcion}`).includes(q))).map(c=>c.id));
 const comparar=(a,b)=>a.codigo.localeCompare(b.codigo,'es',{numeric:true})||a.nombre.localeCompare(b.nombre,'es');
 if(vista==='lista')return cuentas.filter(c=>matches.has(c.id)).sort(comparar).map(c=>({...c,nivel:0,hijos:cuentas.filter(x=>x.padre_id===c.id).length,contexto:false}));
 const visibles=new Set(matches);for(const id of matches){let p=porId.get(id)?.padre_id;const seen=new Set();while(p&&porId.has(p)&&!seen.has(p)){seen.add(p);visibles.add(p);p=porId.get(p).padre_id;}}
 const hijos=new Map();for(const c of cuentas){const key=porId.has(c.padre_id)?c.padre_id:null;if(!hijos.has(key))hijos.set(key,[]);hijos.get(key).push(c);}for(const rows of hijos.values())rows.sort(comparar);
 const result=[],seen=new Set();const walk=(parent,nivel)=>{for(const c of hijos.get(parent)||[]){if(seen.has(c.id))continue;seen.add(c.id);if(!visibles.has(c.id))continue;result.push({...c,nivel,hijos:(hijos.get(c.id)||[]).length,contexto:!matches.has(c.id)});if(q||tipo!=='todos'||!cerradas.has(c.id))walk(c.id,nivel+1);}};walk(null,0);return result;
}
export function exportarCuentasCsv(cuentas,referencia=cuentas){
 const cols=['Código','Nombre','Código superior','Tipo','Naturaleza','Uso','Estado','Descripción'];const map=new Map(referencia.map(c=>[c.id,c.codigo]));
 // Neutraliza fórmulas al abrir el CSV en hojas de cálculo y conserva los códigos como texto.
 const esc=v=>'"'+String(/^[=+\-@\t\r]/.test(String(v))?"'"+v:v??'').replace(/"/g,'""')+'"';
 return '\uFEFF'+[cols,...cuentas.map(c=>["'"+c.codigo,c.nombre,map.has(c.padre_id)?"'"+map.get(c.padre_id):'',c.tipo,c.naturaleza,c.admite_movimientos?'Movimiento':'Agrupadora',c.activo?'Activa':'Inactiva',c.descripcion])].map(r=>r.map(esc).join(';')).join('\r\n');
}
