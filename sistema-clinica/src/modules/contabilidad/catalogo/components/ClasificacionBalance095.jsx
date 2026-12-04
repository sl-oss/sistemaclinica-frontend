export default function ClasificacionBalance095({tipo,value,onChange}){
 if(!['activo','pasivo'].includes(tipo))return null;
 return <label>Clasificación en balance<select aria-label="Clasificación en balance" value={value||''} onChange={e=>onChange(e.target.value)}><option value="">Sin clasificar</option><option value="corriente">Corriente</option><option value="no_corriente">No corriente</option></select><small>Determina el subtotal corriente / no corriente del balance general.</small></label>;
}
