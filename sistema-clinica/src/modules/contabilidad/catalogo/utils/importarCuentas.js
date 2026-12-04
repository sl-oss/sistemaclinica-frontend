import {naturalezaInicial} from './cuentas';
const limpio=v=>String(v??'').trim().replace(/^'/,'');
const normal=v=>limpio(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const codigoValido=c=>/^[0-9]+([.-][0-9]+)*$/.test(c)&&c.length<=32;
export async function leerLibroCuentas(file){
 if(!/\.(xlsx|xls|csv)$/i.test(file.name))throw new Error('Elegí un archivo Excel (.xlsx, .xls) o CSV.');
 if(file.size>5*1024*1024)throw new Error('El archivo supera 5 MB.');
 const XLSX=await import('xlsx');return XLSX.read(await file.arrayBuffer(),{type:'array',raw:true,cellText:true,cellDates:false,sheetRows:5003});
}
export function opcionesHoja(hoja,XLSX){
 const range=XLSX.utils.decode_range(hoja['!ref']||'A1:B1');const start=range.s.r;
 const nombres=Array.from({length:Math.min(range.e.c+1,50)},(_,c)=>({indice:c,label:`${XLSX.utils.encode_col(c)} · ${limpio(hoja[XLSX.utils.encode_cell({r:start,c})]?.w??hoja[XLSX.utils.encode_cell({r:start,c})]?.v)||'Sin encabezado'}`}));
 const first=nombres.map(o=>normal(hoja[XLSX.utils.encode_cell({r:start,c:o.indice})]?.v));
 const cod=first.findIndex(v=>/^(cod\.?|codigo|codigo de cuenta|cod cuenta|codigo cuenta)$/.test(v));
 let nom=first.findIndex(v=>/^(nombre|nombre cuenta|nombre de cuenta|nombre de la cuenta|descripcion)$/.test(v));if(nom<0)nom=first.findIndex(v=>v==='cuenta');
 return {columnas:nombres,colCodigo:cod>=0?cod:0,colNombre:nom>=0?nom:1,encabezado:cod>=0||nom>=0};
}
export function extraerFilas(hoja,{colCodigo=0,colNombre=1,encabezado=true},XLSX){
 if(colCodigo===colNombre)throw new Error('Código y nombre deben usar columnas distintas.');
 const ref=hoja['!fullref']||hoja['!ref'];if(!ref)return [];
 const range=XLSX.utils.decode_range(ref);if(range.e.r-range.s.r+1>5001)throw new Error('Máximo 5000 cuentas por importación. Dividí el archivo por ramas.');
 const rows=[];
 for(let r=range.s.r+(encabezado?1:0);r<=range.e.r;r++){
 const code=hoja[XLSX.utils.encode_cell({r,c:colCodigo})],name=hoja[XLSX.utils.encode_cell({r,c:colNombre})];
 const codigo=limpio(code?.w??code?.v),nombre=limpio(name?.w??name?.v);if(!codigo&&!nombre)continue;
 let error='';if(code?.f||name?.f)error='Reemplazá las fórmulas por valores antes de importar.';
 if(code?.t==='n'&&(!Number.isFinite(code.v)||Math.abs(code.v)>=1e15))error='Código numérico demasiado largo: debe estar guardado como texto en Excel.';
 rows.push({fila:r+1,codigo,nombre,error});
 }if(rows.length>5000)throw new Error('Máximo 5000 cuentas por importación.');return rows;
}
function sugerirTipo(nombre){const n=normal(nombre);return /^activos?(\s|$)/.test(n)?'activo':/^pasivos?(\s|$)/.test(n)?'pasivo':/^(patrimonio|capital)(\s|$)/.test(n)?'patrimonio':/^ingresos?(\s|$)/.test(n)?'ingreso':/^costos?(\s|$)/.test(n)?'costo':/^gastos?(\s|$)/.test(n)?'gasto':/^(cuentas de orden|orden)(\s|$)/.test(n)?'orden':'';}
export function prepararImportacion(filas,existentes,cambios={}){
 const actuales=new Map(existentes.map(c=>[c.codigo,c])),seen=new Set(),errors=[],warnings=[];
 const fuente=new Map();for(const r of filas){if(seen.has(r.codigo))errors.push(`Fila ${r.fila}: código duplicado ${r.codigo}.`);seen.add(r.codigo);if(r.error)errors.push(`Fila ${r.fila}: ${r.error}`);if(!codigoValido(r.codigo))errors.push(`Fila ${r.fila}: código inválido ${r.codigo||'(vacío)'}.`);if(!r.nombre||r.nombre.length>160)errors.push(`Fila ${r.fila}: nombre requerido, hasta 160 caracteres.`);fuente.set(r.codigo,r);}
 const todos=[...new Set([...actuales.keys(),...fuente.keys()])];
 const propuesto=new Map();for(const r of filas){
  if(actuales.has(r.codigo)){const c=actuales.get(r.codigo);if(normal(c.nombre)!==normal(r.nombre))warnings.push(`${r.codigo}: ya existe como “${c.nombre}”; no se reemplazará con “${r.nombre}”.`);continue;}
  const prefijos=todos.filter(c=>codigoValido(c)&&c.length<r.codigo.length&&r.codigo.startsWith(c)).sort((a,b)=>b.length-a.length);
  propuesto.set(r.codigo,{...r,...cambios[r.codigo],padre_codigo:cambios[r.codigo]?.padre_codigo??prefijos[0]??''});
 }
 const byId=new Map(existentes.map(c=>[c.id,c]));
 const resolved=new Map();function resolver(codigo,pila=[]){
  if(resolved.has(codigo))return resolved.get(codigo);
  if(pila.includes(codigo)||pila.length>=20){errors.push(`${codigo}: jerarquía circular o superior a 20 niveles.`);return {tipo:'',naturaleza:'deudora'};}
  const r=propuesto.get(codigo);if(!r)return actuales.get(codigo);
  const p=r.padre_codigo?(propuesto.has(r.padre_codigo)?resolver(r.padre_codigo,[...pila,codigo]):actuales.get(r.padre_codigo)):null;
  if(r.padre_codigo&&(!p||!codigo.startsWith(r.padre_codigo)||codigo.length<=r.padre_codigo.length))errors.push(`${codigo}: la cuenta superior debe existir y su código ser un prefijo más corto.`);
  if(p&&actuales.has(r.padre_codigo)&&(p.admite_movimientos||!p.activo))errors.push(`${codigo}: la cuenta superior existente ${r.padre_codigo} debe estar activa y ser agrupadora.`);
  const tipo=p?.tipo||r.tipo||sugerirTipo(r.nombre),naturaleza=r.naturaleza||p?.naturaleza||naturalezaInicial(tipo);
  const row={...r,tipo,naturaleza};resolved.set(codigo,row);if(!tipo)errors.push(`${codigo}: elegí el tipo de la cuenta principal.`);return row;
 }
 for(const c of propuesto.keys())resolver(c);
 for(const row of resolved.values()){let p=row.padre_codigo,nivel=1;const vistos=new Set([row.codigo]);while(p){nivel++;if(vistos.has(p)||nivel>20){errors.push(`${row.codigo}: la rama supera 20 niveles o es circular.`);break;}vistos.add(p);const superior=resolved.get(p)||actuales.get(p);p=superior?.padre_codigo??byId.get(superior?.padre_id)?.codigo??'';}}
 const result=filas.map(r=>{const old=actuales.get(r.codigo);if(old)return {...r,tipo:old.tipo,naturaleza:old.naturaleza,padre_codigo:byId.get(old.padre_id)?.codigo||'',admite_movimientos:old.admite_movimientos,existente:true,nombreActual:old.nombre};const row=resolved.get(r.codigo);return {...row,existente:false,admite_movimientos:![...resolved.values()].some(x=>x.padre_codigo===r.codigo)};});
 const nuevos=result.filter(r=>!r.existente).sort((a,b)=>a.codigo.length-b.codigo.length||a.codigo.localeCompare(b.codigo,'es',{numeric:true}));
 return {rows:result,nuevos,errores:[...new Set(errors)],avisos:[...new Set(warnings)],estado:Object.fromEntries(existentes.map(c=>[c.id,c.version])),payload:nuevos.map(r=>({codigo:r.codigo,nombre:r.nombre,padre_codigo:r.padre_codigo||'',tipo:r.tipo,naturaleza:r.naturaleza,admite_movimientos:r.admite_movimientos}))};
}
