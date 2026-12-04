import {useId} from 'react';
import './DestinoBienesSelector.css';
const opciones=[
 {value:'sin_configurar',label:'Según contacto',detalle:'Usar su configuración'},
 {value:'reventa',label:'Para reventa',detalle:'Inventario del cliente'},
 {value:'consumo',label:'Consumo o activo fijo',detalle:'Para uso del cliente'},
];
export default function DestinoBienesSelector({value,onChange,disabled=false}){
 const id=useId();
 return <div className="atlas-destination-field"><div className="atlas-destination-heading"><span>DESTINO DE LOS BIENES</span><small>Elegí cómo los utilizará el cliente</small></div><div role="radiogroup" aria-label="Destino de los bienes" className="atlas-destination-options">{opciones.map(o=><label key={o.value} className={disabled?'is-disabled':''}><input type="radio" name={id} value={o.value} checked={(value||'sin_configurar')===o.value} onChange={()=>onChange(o.value)} disabled={disabled}/><span className="atlas-destination-option"><i aria-hidden="true"/><span><b>{o.label}</b><small>{o.detalle}</small></span></span></label>)}</div></div>;
}
