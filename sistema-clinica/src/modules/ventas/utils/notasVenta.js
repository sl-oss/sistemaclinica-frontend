export const esNota=t=>['05','06'].includes(t);
export function notaDesdeCcf(documento,origenId,tipo='05'){
 const r=documento.receptor,id=documento.identificacion;
 if(id?.tipoDte!=='03'||!r)throw Error('Seleccioná un CCF procesado.');
 const tax={id:'mh-iva-13',nombre:'IVA 13%',calculo:'porcentaje',importe:13,incluido_precio:false,incluido_precio_modo:'no_incluido',tributacion_dte:'gravada'};
 return {tipo_dte:tipo,origen_factura_id:origenId,fecha:new Date().toLocaleDateString('en-CA',{timeZone:'America/El_Salvador'}),datos:{cliente_nombre:r.nombre,cliente_documento:r.nit||r.numDocumento,cliente_nrc:r.nrc,cliente_direccion:r.direccion?.complemento||'',cliente_correo:r.correo||'',cliente_telefono:r.telefono||'',condicion_operacion:String(documento.resumen.condicionOperacion||1),observaciones:'',referencia:id.numeroControl,lineas:documento.cuerpoDocumento.map(l=>({producto_id:null,descripcion:l.descripcion,cantidad:l.cantidad,precio_unitario:l.precioUni,descuento:l.montoDescu,unidad_medida:String(l.uniMedida),codigo_unidad_mh:l.uniMedida,tipo_producto:({1:'bien_fisico',2:'servicio',3:'ambos'})[l.tipoItem],tributacion_dte:l.ventaGravada>0?'gravada':l.ventaExenta>0?'exenta':'no_sujeta',impuesto_ids:l.ventaGravada>0?[tax.id]:[],impuestos_snapshot:l.ventaGravada>0?[tax]:[]}))}};
}
