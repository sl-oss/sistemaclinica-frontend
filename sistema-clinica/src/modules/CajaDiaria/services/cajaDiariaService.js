import { supabase } from '../../../supabaseClient';
const core=()=>supabase.schema('erp_core');
async function rpc(name,args){const {data,error}=await core().rpc(name,args);if(error)throw error;return data;}
export async function listarCajas(empresa,antes=null){let q=core().from('cajas_diarias').select('id,fecha,estado,saldo_inicial,saldo_cierre,cerrada_at').eq('empresa_id',empresa).order('fecha',{ascending:false}).limit(30);if(antes)q=q.lt('fecha',antes);const {data,error}=await q;if(error)throw error;return data||[];}
export const detalleCaja=(empresa,id)=>rpc('caja_diaria_detalle',{p_empresa:empresa,p_id:id});
export const abrirCaja=(empresa,fecha,inicial)=>rpc('caja_diaria_abrir',{p_empresa:empresa,p_fecha:fecha,p_inicial:inicial});
export const guardarArqueo=(empresa,id,conteo,notas)=>rpc('caja_diaria_guardar_arqueo',{p_empresa:empresa,p_id:id,p_conteo:conteo,p_notas:notas});
export const movimientoCaja=(empresa,id,m)=>rpc('caja_diaria_movimiento',{p_empresa:empresa,p_id:id,p_tipo:m.tipo,p_monto:Number(m.monto),p_concepto:m.concepto,p_referencia:m.referencia,p_request:m.request});
export const anularMovimiento=(empresa,id,motivo)=>rpc('caja_diaria_anular_movimiento',{p_empresa:empresa,p_id:id,p_motivo:motivo});
export const cerrarCaja=(empresa,id,conteo,notas,revision,numero,banco)=>rpc('caja_diaria_cerrar',{p_empresa:empresa,p_id:id,p_conteo:conteo,p_notas:notas,p_revision:revision,p_numero:numero||null,p_banco:banco||null});
export const confirmarRemesa=(empresa,id,numero,banco,fecha)=>rpc('caja_diaria_confirmar_remesa',{p_empresa:empresa,p_id:id,p_numero:numero,p_banco:banco,p_fecha:fecha});
export const reabrirCaja=(empresa,id,motivo)=>rpc('caja_diaria_reabrir',{p_empresa:empresa,p_id:id,p_motivo:motivo});

export const permisoIngresoPendiente=empresa=>rpc('puede_registrar_ingreso_caja',{p_empresa:empresa});
export const registrarIngresoPendiente=(empresa,id,m)=>rpc('registrar_fondo_tercero',{
 p_empresa:empresa,p_id:id,p_monto:m.monto,p_detalle:m.concepto,p_paciente:m.paciente,p_referencia:m.referencia,p_request:m.request,p_metodo:m.conceptoId,p_beneficiaria:m.beneficiaria,
});
export async function fechasPendientes(empresa){
 try{return await rpc('caja_diaria_fechas_pendientes',{p_empresa:empresa});}
 catch(error){if(error.code==='PGRST202')return [];throw error;}
}

export const listarConceptosIngreso=empresa=>rpc('listar_metodos_ingreso_caja',{p_empresa:empresa});

export const detalleFondos=(empresa,caja)=>rpc('detalle_fondos_terceros',{p_empresa:empresa,p_caja:caja});
export const entregarFondo=(empresa,m)=>rpc('entregar_fondo_tercero',{p_empresa:empresa,p_movimiento:m.id,p_monto:m.monto,p_recibido_por:m.recibido,p_referencia:m.referencia,p_request:m.request});
export const clasificarFondo=(empresa,m)=>rpc('clasificar_fondo_tercero',{p_empresa:empresa,p_movimiento:m.id,p_beneficiaria:m.beneficiaria,p_motivo:m.motivo});
