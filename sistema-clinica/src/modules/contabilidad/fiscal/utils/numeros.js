export const centavos=v=>{const n=Number(v??0);if(!Number.isFinite(n))throw new Error('Importe no válido');return Math.round((n+Number.EPSILON)*100);};
export const decimal=c=>(c/100).toFixed(2);
export const money=c=>new Intl.NumberFormat('es-SV',{style:'currency',currency:'USD'}).format(c/100);
export const digits=v=>String(v??'').replace(/\D/g,'');
export const sinGuiones=v=>String(v??'').replace(/-/g,'').toUpperCase();
export const fecha=v=>{const a=String(v||'').slice(0,10).split('-');return a.length===3?`${a[2]}/${a[1]}/${a[0]}`:'';};
export const sum=(rows,key)=>rows.reduce((a,r)=>a+Number(r[key]||0),0);
export const mes=v=>String(v||'').slice(0,7);
