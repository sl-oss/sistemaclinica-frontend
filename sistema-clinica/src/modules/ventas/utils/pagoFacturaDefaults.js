// La condición fiscal se deriva del plazo; el código MH permanece en el método.
export function completarPagoFactura(datos={},metodos=[],terminos=[],nuevoMetodo){
 const d={...datos};
 if(nuevoMetodo!==undefined)d.metodo_cobro_id=nuevoMetodo;
 const metodo=metodos.find(m=>String(m.id)===String(d.metodo_cobro_id));
 const termino=terminos.find(t=>String(t.id)===String(d.termino_pago_id));
 if(nuevoMetodo!==undefined&&String(metodo?.codigo_mh)==='13'&&!(Number(termino?.dias_credito)>0)&&d.condicion_operacion!=='3'){
  return {...d,condicion_operacion:'2',termino_pago_id:null,termino_pago_nombre:'',dias_credito:null};
 }
 if(termino){
  d.termino_pago_nombre=termino.nombre;
  d.dias_credito=Number(termino.dias_credito)||0;
  d.condicion_operacion=d.condicion_operacion==='3'?'3':d.dias_credito>0?'2':'1';
 }else if(!['2','3'].includes(String(d.condicion_operacion))&&!(Number(d.dias_credito)>0)&&metodo&&String(metodo.codigo_mh)!=='13'){
  const contado=terminos.find(t=>t.dias_credito!==null&&t.dias_credito!==undefined&&Number(t.dias_credito)===0);
  d.condicion_operacion='1';d.dias_credito=0;d.termino_pago_nombre=contado?.nombre||'Contado';
  if(contado)d.termino_pago_id=contado.id;
 }else if(Number(d.dias_credito)>0&&!['1','2','3'].includes(String(d.condicion_operacion))){
  d.condicion_operacion='2';
 }else if(metodo&&String(metodo.codigo_mh)==='13'&&!['2','3'].includes(String(d.condicion_operacion))){
  d.condicion_operacion='2';d.termino_pago_id=null;d.termino_pago_nombre='';d.dias_credito=null;
 }
 return d;
}
