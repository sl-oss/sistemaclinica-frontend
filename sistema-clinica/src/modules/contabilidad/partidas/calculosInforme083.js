const centavos=v=>{const n=Number(v||0),c=Math.round(n*100);if(!Number.isFinite(n)||!Number.isSafeInteger(c))throw Error('Importe fuera del rango de visualización del reporte.');return c;};
export function reportesContables(balance=[]){
 const rows=balance.map(r=>({...r,_mov:centavos(r.debe)-centavos(r.haber),_saldo:centavos(r.saldo)}));
 const period=t=>rows.filter(r=>r.tipo===t).reduce((a,r)=>a+r._mov,0),saldo=t=>rows.filter(r=>r.tipo===t).reduce((a,r)=>a+r._saldo,0);
 const ingresos=-period('ingreso'),costos=period('costo'),gastos=period('gasto'),resultado=ingresos-costos-gastos;
 const activos=saldo('activo'),pasivos=-saldo('pasivo'),patrimonio=-saldo('patrimonio'),resultadoAcumulado=-saldo('ingreso')-saldo('costo')-saldo('gasto');
 const result={ingresos:ingresos/100,costos:costos/100,gastos:gastos/100,resultado:resultado/100,activos:activos/100,pasivos:pasivos/100,patrimonio:patrimonio/100,resultadoAcumulado:resultadoAcumulado/100,diferencia:(activos-pasivos-patrimonio-resultadoAcumulado)/100,cuentas:rows.filter(r=>r.tipo!=='orden')};
 for(const k of Object.keys(result))if(Object.is(result[k],-0))result[k]=0;
 return result;
}
