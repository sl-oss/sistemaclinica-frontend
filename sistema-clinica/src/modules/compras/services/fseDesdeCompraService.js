import {esRetencionRenta,calcularCompraConRetenciones} from '../utils/retencionesCompra';
import {supabase} from '../../../supabaseClient';
import {receptorDesdeContacto} from '../../ventas/utils/receptorDte';

export function opcionesFseDesdeCompra(form,contacto,catalogos,productos,unidades){
 const receptor=receptorDesdeContacto(contacto,catalogos,{tipo_dte:'14',datos:{cliente_documento:contacto.nit||contacto.dui,cliente_direccion:form.proveedor_direccion}});
 const items=(form.lineas||[]).filter(l=>l.tipo_linea==='producto').map((l,i)=>{
  const p=productos.find(x=>x.id===l.producto_id),u=unidades.find(x=>x.id===(l.unidad_medida_id||p?.unidad_medida_id));
  const tipoItem=({bien_fisico:1,servicio:2,ambos:3})[l.tipo_producto||p?.tipo_producto];
  if(!tipoItem)throw Error(`Configurá Bien o Servicio en el producto de la línea ${i+1}.`);
  if(!u?.codigo_mh&&!l.codigo_unidad_mh)throw Error(`Seleccioná una unidad MH en la línea ${i+1}.`);
  // FSE no carga IVA de compra como si el proveedor fuera contribuyente.
  if((l.impuestos_snapshot||[]).some(t=>!esRetencionRenta(t)&&Number(t.importe??t.porcentaje??t.tasa??0)!==0))throw Error(`La línea ${i+1} solo puede llevar retención de renta para emitir FSE.`);
  const cantidad=Number(l.cantidad),precioUni=Number(l.precio_unitario);
  const montoDescu=Math.round((cantidad*precioUni*Number(l.descuento_porcentaje||0)/100+Number.EPSILON)*100)/100;
  return {tipoItem,uniMedida:Number(l.codigo_unidad_mh||u.codigo_mh),descripcion:l.descripcion||l.producto_nombre||p?.nombre||'',cantidad,precioUni,montoDescu};
 });
 if(!items.length)throw Error('Agregá al menos un producto o servicio.');
 return {receptor,items,condicionOperacion:Number(form.condicion_operacion||1),pagoCodigo:form.metadata?.fse_pago_codigo||'01',pagoReferencia:form.metadata?.fse_pago_referencia||null,reteRenta:calcularCompraConRetenciones(form.lineas).totals.retencionRenta,observaciones:form.observaciones||''};
}

export async function prepararDatosFseCompra(empresaId,form,productos,unidades){
 if(!form.id)throw Error('Guardá primero el borrador de la compra.');
 if(!form.proveedor_id)throw Error('Seleccioná un proveedor.');
 const {data:c,error}=await supabase.schema('erp_core').from('contactos').select('*').eq('empresa_id',empresaId).eq('id',form.proveedor_id).single();if(error)throw error;
 const ids=[c.actividad_economica_catalogo_id,c.departamento_catalogo_id,c.distrito_catalogo_id,c.metadata?.municipio_catalogo_id].filter(Boolean);
 let catalogos=[];
 if(ids.length){const {data,error}=await supabase.schema('erp_core').from('catalogos').select('id,codigo,nombre,metadata').eq('empresa_id',empresaId).in('id',ids);if(error)throw error;catalogos=(data||[]).map(x=>({...x,codigo_mh:x.metadata?.codigo_mh,mh_geografia_revisar:x.metadata?.mh_geografia_revisar}));}
 return opcionesFseDesdeCompra(form,c,catalogos,productos,unidades);
}

export async function vincularFsePruebaCompra(empresaId,form,job){
 const metadata={...(form.metadata||{}),fse_prueba:{id:job.id,estado:job.estado,numero_control:job.numero_control,codigo_generacion:job.codigo_generacion,sello:job.sello||null}};
 const {error}=await supabase.schema('erp_core').from('facturas_proveedor').update({metadata}).eq('empresa_id',empresaId).eq('id',form.id);if(error)throw error;
 return metadata;
}
