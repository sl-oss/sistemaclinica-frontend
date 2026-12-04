export default function ContactoDteFields({value={},onChange}){
 const set=(k,v)=>onChange({...value,[k]:v});
 return <><h4 className="fiscal-wide font-bold">Facturación electrónica · receptor</h4><p className="fiscal-wide small">El NIT, NRC, nombre, teléfono y correo se toman del contacto. La actividad y dirección se leen de sus catálogos. Completá aquí solamente equivalencias MH que no estén configuradas en esos catálogos; antes de transmitir se pueden revisar los datos.</p>
 <label>Documento para FCF<select value={value.tipoDocumento||''} onChange={e=>set('tipoDocumento',e.target.value)}><option value="">Según NIT o DUI del contacto</option><option value="36">NIT</option><option value="13">DUI</option><option value="02">Pasaporte</option><option value="03">Carné de residente</option><option value="37">Otro</option></select></label>
 {[["numDocumento","Número de documento si es otro"],["nombreComercial","Nombre comercial para DTE"],["codActividad","Código actividad MH alternativo"],["descActividad","Actividad económica alternativa"],["departamento","Código departamento MH alternativo"],["municipio","Código municipio MH alternativo"],["distrito","Código distrito MH alternativo"]].map(([k,l])=><label key={k}>{l}<input value={value[k]||''} onChange={e=>set(k,e.target.value)}/></label>)}
 </>;
}
