import {calculateLine} from '../../compras/utils/calculosCompra';
export const tipoDocumento091=tipo=>({'01':'FCF','03':'CCF','05':'NC','06':'ND'})[tipo]||tipo||'—';
export function filasNotas091(notas){
 return notas.map(n=>{
  const d=typeof n.datos==='string'?JSON.parse(n.datos):n.datos||{};
  // Misma función comercial del editor; no se aplica un IVA fijo al listado.
  const declarado=n.total??d.total??d.resumen?.totalPagar??d.resumen?.montoTotalOperacion;
  const calculado=Array.isArray(d.lineas)?d.lineas.reduce((sum,l)=>{
   const base=Number(l.cantidad||0)*Number(l.precio_unitario||0);
   return sum+Number(calculateLine({...l,tipo_linea:'producto',descuento_porcentaje:base>0?Number(l.descuento||0)/base*100:0}).total||0);
  },0):null;
  return {...n,_fila091:`nota:${n.id}`,_nota091:n,datos:d,numero:n.numero_control||d.numero_control||`Borrador ${tipoDocumento091(n.tipo_dte)} · ${String(n.id).slice(0,8)}`,cliente_nombre:d.cliente_nombre||n.cliente_nombre||'',fecha:d.fecha||n.fecha||String(n.created_at||'').slice(0,10),total:declarado!=null?Number(declarado):calculado,estado:n.estado||'borrador'};
 });
}
