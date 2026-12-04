export const REPORTES={balance:'Balanza de comprobación',resultados:'Estado de resultados',meses:'Estado de resultados por meses',situacion:'Balance general',auxiliar:'Auxiliar de cuenta',diario:'Libro diario'};
export const TIPOS={AP:'Apertura',I:'Ingreso',E:'Egreso',D:'Diario',AJ:'Ajuste',CI:'Cierre'};
export const GRUPOS={activo:[['activo_corriente','Activo corriente'],['activo_no_corriente','Activo no corriente']],pasivo:[['pasivo_corriente','Pasivo corriente'],['pasivo_no_corriente','Pasivo no corriente']],patrimonio:[['patrimonio','Patrimonio']],ingreso:[['ingreso_operativo','Ventas e ingresos de operación'],['otro_ingreso','Otros ingresos']],costo:[['costo_venta','Costo de ventas']],gasto:[['gasto_administracion','Gastos de administración'],['gasto_venta','Gastos de venta'],['gasto_financiero','Gastos financieros'],['otro_gasto','Otros gastos'],['impuesto_renta','Impuesto sobre la renta registrado']]};
export const cents=v=>{const n=Number(v??0),c=Math.round((n+Math.sign(n)*Number.EPSILON)*100);if(!Number.isFinite(n)||!Number.isSafeInteger(c))throw Error('Importe fuera de rango para generar el reporte.');return c;};
const money=c=>c/100;
export const fmt092=v=>{if(typeof v!=='number')return String(v??'');const c=cents(v);return !c?'–':(c<0?'(':'')+Math.abs(c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+(c<0?')':'');};
export function fecha092(s){if(!s)return '';const [y,m,d]=s.slice(0,10).split('-').map(Number);return new Date(Date.UTC(y,m-1,d)).toLocaleDateString('es-SV',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});}
export function anterior092(s){const[y,m,d]=s.split('-').map(Number);const day=Math.min(d,new Date(Date.UTC(y-1,m,0)).getUTCDate());return `${y-1}-${String(m).padStart(2,'0')}-${String(day).padStart(2,'0')}`;}
const sign=t=>['ingreso','pasivo','patrimonio'].includes(t)?-1:1;
function resultados(rows,value){
 const output=[],sum=(type,group)=>rows.filter(r=>r.tipo===type&&(group==null||r.grupo===group)).reduce((a,r)=>a+sign(type)*value(r),0);
 const detail=(type,group,title)=>{const list=rows.filter(r=>r.tipo===type&&(group==null||r.grupo===group)&&(value(r)!==0||r._mostrar092));if(!list.length)return 0;output.push({section:true,codigo:'',nombre:title,importe:0});for(const r of list)output.push({codigo:r.codigo,nombre:r.nombre,importe:sign(type)*value(r)});const total=sum(type,group);output.push({total:true,codigo:'',nombre:'Total '+title.toLowerCase(),importe:total});return total;};
 const income=detail('ingreso','ingreso_operativo','Ventas e ingresos de operación')+detail('ingreso','','Ingresos de operación sin clasificación');
 const cost=detail('costo',null,'Costo de ventas');output.push({total:true,codigo:'',nombre:'Utilidad / pérdida bruta',importe:income-cost});
 const admin=detail('gasto','gasto_administracion','Gastos de administración'),sales=detail('gasto','gasto_venta','Gastos de venta'),unclassified=detail('gasto','','Gastos de operación sin clasificación');
 const op=income-cost-admin-sales-unclassified;output.push({total:true,codigo:'',nombre:'Utilidad / pérdida de operación',importe:op});
 const other=detail('ingreso','otro_ingreso','Otros ingresos'),fin=detail('gasto','gasto_financiero','Gastos financieros'),otherExpense=detail('gasto','otro_gasto','Otros gastos');
 const before=op+other-fin-otherExpense;output.push({total:true,codigo:'',nombre:'Resultado antes del impuesto registrado',importe:before});
 const tax=detail('gasto','impuesto_renta','Impuesto sobre la renta registrado');output.push({total:true,codigo:'',nombre:'Resultado neto contable',importe:before-tax});return output;
}
export function informe092(data,anterior=null){
 const rows=data.balance||[],out=[],push=(cells,extra={})=>out.push({cells,...extra});let columns=[],numericFrom=2;const type=data.reporte;
 const totals=(rs,fields)=>fields.map(f=>money(rs.reduce((s,r)=>s+cents(f(r)),0)));
 if(type==='balance'){
  columns=['Código','Cuenta','Inicial deudor','Inicial acreedor','Debe','Haber','Final deudor','Final acreedor'];
  const fields=[r=>Math.max(Number(r.saldo_anterior),0),r=>Math.max(-Number(r.saldo_anterior),0),r=>r.debe,r=>r.haber,r=>Math.max(Number(r.saldo),0),r=>Math.max(-Number(r.saldo),0)];
  for(const r of rows)push([r.codigo,r.nombre,...fields.map(f=>money(cents(f(r))))]);const sum=totals(rows,fields);push(['','Totales',...sum],{total:true});
  return {columns,rows:out,numericFrom,cuadra:cents(sum[2])===cents(sum[3])&&cents(sum[0])===cents(sum[1])&&cents(sum[4])===cents(sum[5]),note:'Una fila por cuenta con movimientos. Saldos iniciales, movimientos y saldos finales sin duplicar cuentas superiores.'};
 }
 if(type==='auxiliar'){
  columns=['Fecha','Partida / tipo','Concepto / descripción','Debe','Haber','Saldo'];numericFrom=3;
  const s=data.cuenta?.naturaleza==='acreedora'?-1:1;let balance=cents(rows.find(r=>r.id===data.cuenta?.id)?.saldo_anterior),d=0,h=0;
  push(['','','Saldo inicial','','',money(s*balance)],{total:true});
  for(const r of data.movimientos||[]){d+=cents(r.debe);h+=cents(r.haber);balance+=cents(r.debe)-cents(r.haber);push([r.fecha,`${r.numero} · ${r.tipo}`,`${r.concepto}${r.descripcion?' · '+r.descripcion:''}`,money(cents(r.debe)),money(cents(r.haber)),money(s*balance)]);}
  push(['','','Totales / saldo final',money(d),money(h),money(s*balance)],{total:true});
  return {columns,rows:out,numericFrom,note:`${data.cuenta?.codigo||''} · ${data.cuenta?.nombre||''}. Saldo según naturaleza ${data.cuenta?.naturaleza||'deudora'}; un saldo negativo indica naturaleza contraria.`};
 }
 if(type==='diario'){
  columns=['Fecha / partida','Cuenta','Concepto / descripción','Debe','Haber'];numericFrom=3;let id=null,d=0,h=0,td=0,th=0;
  for(const r of data.movimientos||[]){if(id!==r.partida_id){if(id)push(['','','Total de la partida',money(d),money(h)],{total:true});id=r.partida_id;d=0;h=0;push([`${r.fecha} · ${r.numero} · ${r.tipo}`,'',r.concepto,'',''],{section:true});}d+=cents(r.debe);h+=cents(r.haber);td+=cents(r.debe);th+=cents(r.haber);push(['',r.cuenta_codigo,`${r.cuenta_nombre}${r.descripcion?' · '+r.descripcion:''}`,money(cents(r.debe)),money(cents(r.haber))]);}
  if(id)push(['','','Total de la partida',money(d),money(h)],{total:true});push(['','','Total del período',money(td),money(th)],{total:true});return{columns,rows:out,numericFrom,cuadra:td===th,note:'Diario cronológico con todas las líneas, originales y reversiones. Ninguna partida registrada se elimina del historial.'};
 }
 if(type==='resultados'||type==='meses'){
  const val=r=>cents(r.resultado_movimiento??Number(r.debe)-Number(r.haber));
  const historical=anterior?.balance||[];const activity=new Set((data.mensual||[]).filter(r=>cents(r.movimiento)!==0).map(r=>r.cuenta_id));const union=[...rows,...historical.filter(r=>!rows.some(x=>x.id===r.id)).map(r=>({...r,resultado_movimiento:0,debe:0,haber:0}))].map(r=>({...r,_mostrar092:activity.has(r.id)||val(historical.find(x=>x.id===r.id)||{resultado_movimiento:0})!==0}));const current=resultados(union,val);
  if(type==='meses'){
   const count=Number(data.hasta.slice(5,7)),months=Array.from({length:count},(_,i)=>new Date(Date.UTC(2000,i,1)).toLocaleDateString('es-SV',{month:'short',timeZone:'UTC'}));columns=['Código','Cuenta / concepto',...months,'Total'];
   // Se construye el mismo catálogo de filas en todos los meses, incluyendo las filas sin actividad de ese mes.
   const map=new Map((data.mensual||[]).map(r=>[`${r.cuenta_id}:${r.mes}`,cents(r.movimiento)]));
   for(const r of current){const cells=[r.codigo,r.nombre];for(let m=1;m<=count;m++){
    const monthRows=union.map(a=>({...a,resultado_movimiento:money(map.get(`${a.id}:${m}`)||0)}));
    const mr=resultados(monthRows,x=>cents(x.resultado_movimiento));const hit=mr.find(x=>x.codigo===r.codigo&&x.nombre===r.nombre&&!!x.total===!!r.total&&!!x.section===!!r.section);cells.push(r.section?'':money(hit?.importe||0));
   }cells.push(r.section?'':money(r.importe));push(cells,r);}
  }else{columns=['Código','Cuenta / concepto','Actual',...(anterior?['Año anterior','Variación']:[])];const prev=anterior?resultados(anterior.balance||[],val):[];const keys=new Set(current.map(r=>r.codigo+'|'+r.nombre));
   // Cuentas con actividad únicamente comparativa también deben aparecer.
   for(const r of prev)if(r.codigo&&!keys.has(r.codigo+'|'+r.nombre)){const idx=current.findIndex(x=>x.total&&x.nombre==='Resultado neto contable');current.splice(idx<0?current.length:idx,0,{...r,importe:0});}
   for(const r of current){const p=prev.find(x=>x.codigo===r.codigo&&x.nombre===r.nombre&&!!x.total===!!r.total&&!!x.section===!!r.section);push([r.codigo,r.nombre,r.section?'':money(r.importe),...(anterior?[r.section?'':money(p?.importe||0),r.section?'':money(r.importe-(p?.importe||0))]:[])],r);}
  }
  return {columns,rows:out,numericFrom,note:'Resultados de operaciones registradas; excluye movimientos de cierre CI y sus reversiones. No calcula ni descuenta tasas estimadas de ISR o reserva legal. La reserva es una distribución patrimonial; el impuesto se refleja cuando está contabilizado.'};
 }
 columns=['Código','Cuenta / concepto','Actual',...(anterior?['Año anterior','Variación']:[])];
 const prev=new Map((anterior?.balance||[]).map(r=>[r.id,r]));const all=[...rows,...(anterior?.balance||[]).filter(r=>!rows.some(x=>x.id===r.id)).map(r=>({...r,saldo:0}))];
 const add=(code,name,cur,old,opts={})=>push([code,name,opts.section?'':money(cur),...(anterior?[opts.section?'':money(old),opts.section?'':money(cur-old)]:[])],opts);
 const sums={};
 for(const t of['activo','pasivo','patrimonio']){add('',({activo:'ACTIVO',pasivo:'PASIVO',patrimonio:'PATRIMONIO'})[t],0,0,{section:true});let total=0,previous=0;
  const groups=[...(GRUPOS[t]||[]),['',t==='patrimonio'?'Patrimonio sin clasificación':`${t==='activo'?'Activo':'Pasivo'} sin clasificación corriente / no corriente`]];
  for(const[g,title]of groups){const list=all.filter(r=>r.tipo===t&&r.grupo===g&&(cents(r.saldo)!==0||cents(prev.get(r.id)?.saldo)!==0));if(!list.length)continue;add('',title,0,0,{section:true});let subtotal=0,psub=0;for(const r of list){const n=sign(t)*cents(r.saldo),p=sign(t)*cents(prev.get(r.id)?.saldo);subtotal+=n;psub+=p;add(r.codigo,r.nombre,n,p);}total+=subtotal;previous+=psub;add('','Total '+title.toLowerCase(),subtotal,psub,{total:true});}
  sums[t]=[total,previous];add('','Total '+t,total,previous,{total:true});
 }
 const residual=rs=>rs.filter(r=>['ingreso','costo','gasto'].includes(r.tipo)).reduce((s,r)=>s-cents(r.saldo),0),result=residual(rows),oldResult=residual(anterior?.balance||[]);
 add('','Resultados acumulados sin cierre',result,oldResult);const ph=sums.pasivo[0]+sums.patrimonio[0]+result,oldph=sums.pasivo[1]+sums.patrimonio[1]+oldResult;
 add('','Total pasivo y patrimonio',ph,oldph,{total:true});add('','Diferencia de la ecuación contable',sums.activo[0]-ph,sums.activo[1]-oldph,{total:true});
 return{columns,rows:out,numericFrom,cuadra:sums.activo[0]===ph,note:'Incluye originales, reversiones y transferencias CI al patrimonio. El resultado agregado es solo el saldo de resultados aún no cerrado; evita duplicar la utilidad después del cierre. Las cuentas sin clasificación se muestran expresamente.'};
}
