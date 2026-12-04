import {supabase} from '../../../supabaseClient';
const activos = p => ['aplicado','conciliado'].includes(String(p.estado || '').toLowerCase());
const meta = p => {if(typeof p?.metadata==='string'){try{return JSON.parse(p.metadata)||{};}catch{return {};}}return p?.metadata||{};};

async function todas(schema, table, empresa, columns='*') {
  const rows=[];
  for(let start=0;;start+=1000){
    const {data,error}=await supabase.schema(schema).from(table).select(columns).eq('empresa_id',empresa).order('id').range(start,start+999);
    if(error)throw error;
    rows.push(...(data||[]));if(!data||data.length<1000)return rows;
  }
}

export function unificarPagosRegistrados({pagos=[],cuentas=[],metodos=[],ventas=[],cobrosVentas=[],anulaciones=[]}, tipo='entrante', modulo=null){
  const accounts=new Map(cuentas.map(c=>[c.id,{...c}])), invoices=new Map(ventas.map(f=>[f.id,f]));
  const direction=p=>String(p.tipo_operacion||meta(p).tipo_operacion||'entrante').toLowerCase();
  const rows=pagos.map(p=>{const c=accounts.get(p.cuenta_por_cobrar_id);return {...p,fuente:'cxc',_factura_venta_id:c?.origen_modulo==='ventas'&&c?.origen_tabla==='facturas_venta'?c.origen_id:meta(p).factura_venta_id||null};});
  const byId=new Map(rows.map(p=>[p.id,p]));
  const byRequest=new Map(rows.filter(p=>meta(p).venta_request_id).map(p=>[meta(p).venta_request_id,p]));
  for(const b of cobrosVentas){
    const f=invoices.get(b.factura_id);if(!f)continue;
    const canon=byId.get(b.pago_cxc_id)||byId.get(b.id)||(b.request_id&&byRequest.get(b.request_id));
    if(canon){
      if(canon.empresa_id!==b.empresa_id||canon._factura_venta_id!==b.factura_id||Number(canon.monto)!==Number(b.monto))throw new Error('Hay un vínculo de cobro inconsistente. Revisá el pago '+b.id+'.');
      continue;
    }
    let c=[...accounts.values()].find(c=>c.empresa_id===b.empresa_id&&c.origen_modulo==='ventas'&&c.origen_tabla==='facturas_venta'&&c.origen_id===f.id);
    if(!c){
      c={id:`venta:${f.id}`,empresa_id:b.empresa_id,origen_modulo:'ventas',origen_tabla:'facturas_venta',origen_id:f.id,cliente_nombre:f.cliente_nombre,concepto:f.datos?.numero||f.numero,monto_total:f.total,saldo:f.total,estado:f.estado==='invalidada'?'anulado':'pendiente',fecha_emision:f.fecha,tipo_operacion:'entrante',metadata:{factura_venta_id:f.id}};
      accounts.set(c.id,c);
    }
    rows.push({...b,fecha_pago:b.fecha,cuenta_por_cobrar_id:c.id,tipo_operacion:'entrante',fuente:'venta_legacy',_factura_venta_id:f.id,
      metadata:{cliente_nombre:f.cliente_nombre,cuenta_concepto:c.concepto,factura_venta_id:f.id,venta_request_id:b.request_id}});
  }
  for(const c of accounts.values()){
    if(c.origen_modulo!=='ventas'||c.origen_tabla!=='facturas_venta'||['anulado','cancelado'].includes(c.estado))continue;
    const paid=rows.filter(p=>p.cuenta_por_cobrar_id===c.id&&activos(p)).reduce((s,p)=>s+Number(p.monto||0),0);
    c.saldo=Math.max(0,Number(c.monto_total||0)-paid);c.estado=c.saldo<=0?'pagado':paid>0?'parcial':'pendiente';
  }
  const filteredAccounts=[...accounts.values()].filter(c=>direction(c)===tipo&&(!modulo||(c.origen_modulo||meta(c).origen_modulo)===modulo));
  const ids=new Set(filteredAccounts.map(c=>c.id));
  const methods=new Map(metodos.map(m=>[m.id,m]));
  const audits=new Map();for(const a of anulaciones){audits.set(a.pago_id,a);if(a.pago_venta_id)audits.set(a.pago_venta_id,a);}
  return {cuentas:filteredAccounts,metodos,pagos:rows.filter(p=>direction(p)===tipo&&(p.cuenta_por_cobrar_id?ids.has(p.cuenta_por_cobrar_id):!modulo||(meta(p).origen_modulo===modulo))).map(p=>({...p,anulacion:audits.get(p.id)||null,estado_visible:p.estado==='anulado'?'anulado':p.estado==='conciliado'||String(methods.get(p.metodo_cobro_id)?.tipo||meta(p).metodo_tipo||'').toLowerCase()==='efectivo'?'conciliado':'aplicado'})).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))||String(a.id).localeCompare(String(b.id)))};
}

export async function cargarPagosRegistrados(empresa,{tipo='entrante',modulo=null}={}){
  if(!empresa)return {pagos:[],cuentas:[],metodos:[]};
  const incluirVentas=tipo==='entrante'&&(!modulo||modulo==='ventas');
  const [pagos,cuentas,metodos,ventas,cobrosVentas,anulaciones]=await Promise.all([
    todas('erp_core','pagos_cxc',empresa),todas('erp_core','cuentas_por_cobrar',empresa),
    todas('erp_core','metodos_cobro',empresa,'id,empresa_id,tipo,nombre,codigo'),
    incluirVentas?todas('erp_ventas','facturas_venta',empresa,'id,empresa_id,numero,cliente_nombre,total,fecha,estado,datos'):[],
    incluirVentas?todas('erp_ventas','cobros_factura',empresa):[],
    todas('erp_core','pagos_anulaciones',empresa,'id,empresa_id,pago_id,pago_venta_id,fuente,motivo,fecha,usuario_id,ajuste_cierre,fecha_efecto'),
  ]);
  return unificarPagosRegistrados({pagos,cuentas,metodos,ventas,cobrosVentas,anulaciones},tipo,modulo);
}

export async function anularPagoRegistrado(empresa,pago,motivo){
  const {data,error}=await supabase.schema('erp_core').rpc('anular_pago_registrado',{p_empresa:empresa,p_pago:pago.id,p_fuente:pago.fuente||'cxc',p_motivo:motivo});
  if(error)throw error;return data;
}
