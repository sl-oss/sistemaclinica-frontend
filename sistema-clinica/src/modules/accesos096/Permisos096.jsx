import React from 'react';
const labels = {ver:'Lectura',crear:'Crear',editar:'Editar',eliminar:'Eliminar',confirmar:'Confirmar',transmitir:'Transmitir a MH',invalidar:'Invalidar',cobrar:'Registrar cobros',anular_cobro:'Anular cobros',pagar:'Registrar pagos',anular_pago:'Anular pagos',enviar:'Enviar',mayorizar:'Mayorizar',revertir:'Revertir',exportar:'Exportar',configurar:'Configurar',cerrar_periodo:'Cerrar período',importar:'Importar',cerrar:'Cerrar',reabrir:'Reabrir',anular:'Anular',conciliar:'Conciliar'};
export function perfil096(recursos, modo) {
  return Object.fromEntries(recursos.flatMap(r => r.acciones.map(a => [r.recurso+':'+a,modo==='completo'||(modo==='lectura'&&a==='ver')])));
}
export default function Permisos096({recursos,value={},onChange}) {
 const toggle=(r,a,on)=>{
  const next={...value,[r.recurso+':'+a]:on};
  if(a==='ver'&&!on)r.acciones.forEach(x=>next[r.recurso+':'+x]=false);
  if(a!=='ver'&&on)next[r.recurso+':ver']=true;
  onChange(next);
 };
 return <div className="ac96-permisos"><div className="ac96-tools"><span>Perfil inicial</span><button type="button" onClick={()=>onChange(perfil096(recursos,'lectura'))}>Solo lectura</button><button type="button" onClick={()=>onChange(perfil096(recursos,'completo'))}>Acceso completo</button><button type="button" onClick={()=>onChange({})}>Quitar todos</button></div>{recursos.map(r=><fieldset key={r.recurso}><legend>{r.nombre}</legend><div className="ac96-checks">{r.acciones.map(a=><label key={a}><input type="checkbox" checked={value[r.recurso+':'+a]===true} onChange={e=>toggle(r,a,e.target.checked)}/>{labels[a]||a}</label>)}</div></fieldset>)}</div>;
}
