import {supabase} from '../../../supabaseClient';
const PREFIX='local-venta-';
const saved=new Map(),pending=new Map();
const text=v=>String(v??'').trim();
export const esBorradorLocal089=id=>typeof id==='string'&&/^local-venta-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export function tieneContenidoBorrador089(invoice){
 let d=invoice?.datos||{};if(typeof d==='string'){try{d=JSON.parse(d)||{};}catch{return false;}}
 const fields=['cliente_id','cliente_nombre','cliente_documento','cliente_nrc','cliente_direccion','cliente_correo','cliente_telefono','referencia','observaciones'];
 return fields.some(k=>!!text(d[k]))||(Array.isArray(d.lineas)&&d.lineas.some(l=>l&&(text(l.producto_id)||text(l.descripcion)||Number(l.precio_unitario||0)!==0||Number(l.descuento||0)!==0)));
}
export function validarContenidoBorrador089(invoice){if(!tieneContenidoBorrador089(invoice))throw Error('El borrador está vacío. Agregá un cliente, producto, concepto u observación antes de guardarlo.');}
export function crearBorradorLocal089(empresaId){if(!empresaId)throw Error('Seleccioná una empresa.');return PREFIX+crypto.randomUUID();}
export function leerBorradorLocal089(empresaId,id){
 if(!empresaId||!esBorradorLocal089(id))throw Error('Borrador local inválido.');
 return {id,empresa_id:empresaId,numero:'Nueva factura',estado:'borrador',tipo_dte:'01',fecha:new Intl.DateTimeFormat('en-CA',{timeZone:'America/El_Salvador',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),total:0,datos:{cliente_id:null,cliente_nombre:'',cliente_documento:'',cliente_nrc:'',cliente_direccion:'',cliente_correo:'',cliente_telefono:'',referencia:'',observaciones:'',lineas:[]}};
}
export function idGuardadoLocal089(empresaId,id){return saved.get(empresaId+':'+id)?.id||null;}
export async function guardarBorradorLocal089(empresaId,invoice,datos,generar){
 validarContenidoBorrador089({...invoice,datos});
 if(!empresaId||invoice.empresa_id&&invoice.empresa_id!==empresaId||!esBorradorLocal089(invoice.id))throw Error('El borrador no corresponde a la empresa activa.');
 const key=empresaId+':'+invoice.id,signature=JSON.stringify([invoice.fecha,invoice.tipo_dte,datos,!!generar]);
 if(saved.has(key)){const s=saved.get(key);if(s.signature!==signature)throw Error('Esta factura ya se guardó. Abrila desde el listado para continuar editándola.');return s.id;}
 if(pending.has(key)){const p=pending.get(key);if(p.signature!==signature)throw Error('Ya se está guardando esta factura. Esperá su resultado.');return p.promise;}
 const promise=(async()=>{const {data,error}=await supabase.schema('erp_ventas').rpc('guardar_nueva_factura_089',{p_empresa:empresaId,p_request:invoice.id.slice(PREFIX.length),p_fecha:invoice.fecha,p_tipo:invoice.tipo_dte,p_datos:datos,p_generar:!!generar});if(error)throw error;if(typeof data!=='string'||!data)throw Error('No se confirmó el identificador de la factura guardada.');saved.set(key,{id:data,signature});return data;})();
 pending.set(key,{promise,signature});try{return await promise;}finally{pending.delete(key);}
}
