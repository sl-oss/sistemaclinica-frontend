import {unidadDesdeLinea} from './unidadDte';
import {FORMAS_PAGO_MH} from './catalogosDte';
const cents=n=>Math.round((Number(n)+Number.EPSILON)*100),txt=v=>String(v??'').trim();
function numero(n){const u=['CERO','UNO','DOS','TRES','CUATRO','CINCO','SEIS','SIETE','OCHO','NUEVE','DIEZ','ONCE','DOCE','TRECE','CATORCE','QUINCE','DIECISÉIS','DIECISIETE','DIECIOCHO','DIECINUEVE','VEINTE','VEINTIUNO','VEINTIDÓS','VEINTITRÉS','VEINTICUATRO','VEINTICINCO','VEINTISÉIS','VEINTISIETE','VEINTIOCHO','VEINTINUEVE'];if(n<30)return u[n];if(n<100)return ['','','','TREINTA','CUARENTA','CINCUENTA','SESENTA','SETENTA','OCHENTA','NOVENTA'][Math.floor(n/10)]+(n%10?' Y '+numero(n%10):'');if(n===100)return 'CIEN';if(n<1000)return ['','CIENTO','DOSCIENTOS','TRESCIENTOS','CUATROCIENTOS','QUINIENTOS','SEISCIENTOS','SETECIENTOS','OCHOCIENTOS','NOVECIENTOS'][Math.floor(n/100)]+(n%100?' '+numero(n%100):'');if(n<1e6)return (n<2000?'MIL':apocopar(numero(Math.floor(n/1000)))+' MIL')+(n%1000?' '+numero(n%1000):'');return (n<2e6?'UN MILLÓN':apocopar(numero(Math.floor(n/1e6)))+' MILLONES')+(n%1e6?' '+numero(n%1e6):'');}
const apocopar=s=>s.replace(/VEINTIUNO$/,'VEINTIÚN').replace(/UNO$/,'UN');
export function totalEnLetras(valor){const c=cents(valor);if(!Number.isSafeInteger(c)||c<0||c>=1e14)return '';return `${apocopar(numero(Math.floor(c/100)))} ${Math.floor(c/100)===1?'DÓLAR':'DÓLARES'} CON ${String(c%100).padStart(2,'0')}/100 USD`;}
export function clasificarTributacion(linea,impuestos=[]){
 if(['gravada','exenta','no_sujeta'].includes(linea.tributacion_dte))return linea.tributacion_dte;
 const snapshots=linea.impuestos_snapshot||linea.metadata?.impuestos_snapshot||[],ids=linea.impuesto_ids||linea.metadata?.impuesto_ids||snapshots.map(t=>t.id),taxes=snapshots.length?snapshots:ids.map(id=>impuestos.find(t=>t.id===id)).filter(Boolean);
 const classified=taxes.map(t=>{const actual=impuestos.find(a=>a.id===t.id);return t.tributacion_dte||t.metadata?.dte?.tributacion||actual?.tributacion_dte||(Number(t.importe??t.porcentaje??t.tasa)===13&&['porcentaje',undefined].includes(t.calculo)?'gravada':'');});
 if(classified.length&&classified.every(c=>c&&c===classified[0]))return classified[0];
 // Sin impuesto no significa automáticamente exenta: requiere clasificación explícita.
 return taxes.length?'':linea.tributacion_dte||linea.metadata?.dte?.tributacion||'';
}
export function tipoItemDesdeProducto(linea,productos=[]){
 const id=linea.producto_id||linea.metadata?.producto_id,p=id?productos.find(p=>String(p.id)===String(id)):null;
 // Inventario manda antes de preparar. Una emisión reservada conserva sus opciones.
 const tipo=p?.tipo_producto||linea.tipo_producto||linea.metadata?.tipo_producto;
 return ({bien_fisico:'1',servicio:'2',ambos:'3'})[String(tipo||'').trim().toLowerCase()]||'';
}
export function condicionPagoFactura(datos={},termino){
 const explicit=txt(datos.condicion_operacion||datos.condicionOperacion||datos.resumen_dte?.condicionOperacion);
 if(['1','2','3'].includes(explicit))return explicit;
 const dias=termino?.dias_credito??datos.dias_credito;
 return dias!==null&&dias!==undefined&&txt(dias)!==''&&Number.isFinite(Number(dias))?(Number(dias)>0?'2':'1'):'';
}
export function opcionesDteAutomaticas(ctx,receptor){
 const f=ctx.factura,d=f.datos||{},metodos=ctx.metodos||[],productos=ctx.productos||[],impuestos=ctx.impuestos||[],units=ctx.unidades||[];
 const items=(d.lineas||[]).map(l=>({tipoItem:tipoItemDesdeProducto(l,productos),tributacion:clasificarTributacion(l,impuestos),uniMedida:unidadDesdeLinea(l,units,productos)}));
 const registrados=(ctx.pagos_registrados||[]).filter(p=>['aplicado','conciliado'].includes(p.estado)&&Number(p.monto)>0),paid=registrados.reduce((s,p)=>s+cents(p.monto),0),total=cents(f.total),days=Number(ctx.termino?.dias_credito??d.dias_credito),knownDays=ctx.termino!=null||d.termino_pago_id||Object.hasOwn(d,'dias_credito');
 const explicit=txt(d.condicion_operacion||d.condicionOperacion);
 const condicionOperacion=['1','2','3'].includes(explicit)?explicit:paid>=total&&total>0?'1':knownDays&&Number.isFinite(days)?days>0?(paid>0?'3':'2'):'1':'';
 const metodoId=d.metodo_cobro_id||d.metodo_pago_id||d.metodo_id||d.metodo_pago?.id||'',metodo=metodos.find(m=>m.id===metodoId);
 const pago=(m,monto,ref)=>({codigo:txt(m?.codigo_mh),montoPago:monto/100,referencia:m?.codigo_mh==='01'?null:txt(ref|| (m?.codigo_mh==='99'?m?.nombre:''))||null,plazo:null,periodo:null});
 let pagos=registrados.map(p=>pago(metodos.find(m=>m.id===p.metodo_cobro_id),cents(p.monto),p.referencia));
 if(!pagos.length&&condicionOperacion==='1'&&metodo)pagos=[pago(metodo,total,d.pago_referencia||d.referencia_pago)];
 if(['2','3'].includes(condicionOperacion)&&total>paid)pagos.push({codigo:'13',montoPago:(total-paid)/100,referencia:null,plazo:'01',periodo:Number.isFinite(days)&&days>0?days:null});
 return {receptor,condicionOperacion,pagoCodigo:pagos.length===1?pagos[0].codigo:'',pagos,metodoCobroId:metodoId,totalLetras:totalEnLetras(f.total),items};
}
export function pendientesAutomaticos(ctx,o){const a=[];(o.items||[]).forEach((i,n)=>{if(!i.tipoItem)a.push(`Línea ${n+1}: configurá Bien, Servicio o Ambos en el producto.`);if(!i.tributacion)a.push(`Línea ${n+1}: configurá la tributación DTE en el impuesto (si no tiene impuesto, clasificá esta línea).`);if(!i.uniMedida)a.push(`Línea ${n+1}: falta el código MH de la unidad.`);});if(!o.condicionOperacion)a.push('Falta seleccionar los términos de pago en la factura.');const pagos=o.pagos||[];if(!pagos.length)a.push('Falta la forma de pago: seleccioná el método en la factura o aplicá su cobro.');if(pagos.some(p=>!FORMAS_PAGO_MH.some(([c])=>c===p.codigo)))a.push('Configurá el código MH de los métodos de pago utilizados.');if(pagos.some(p=>p.codigo==='13'&&(!p.periodo||!p.plazo)))a.push('El crédito necesita plazo: configurá los días en los términos de pago.');if(pagos.reduce((s,p)=>s+cents(p.montoPago),0)!==cents(ctx.factura.total))a.push('Los pagos y el saldo a crédito deben cubrir exactamente el total de la factura.');return a;}
