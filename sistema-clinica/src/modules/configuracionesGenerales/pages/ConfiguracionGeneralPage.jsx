import {useState} from 'react';
import ConfiguracionCorreoPage from './ConfiguracionCorreoPage';
import ConfiguracionEmpresaPage from './ConfiguracionEmpresaPage';
export default function ConfiguracionGeneralPage(props){
 const [tab,setTab]=useState('empresa'),[elegida,setElegida]=useState(''),[dirty,setDirty]=useState(false);
 const empresas=props.empresas?.length?props.empresas:props.empresaActiva?[props.empresaActiva]:[];
 const cambiar=next=>{if(!dirty||window.confirm('Hay cambios de empresa sin guardar. ¿Descartarlos?')){setDirty(false);setTab(next);}};
 const activa=empresas.find(e=>e.id===elegida)||props.empresaActiva||empresas[0];
 return <div className="space-y-3"><nav className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2"><button className={`rounded-lg px-4 py-2 text-sm font-bold ${tab==='empresa'?'bg-cyan-50 text-cyan-800':''}`} onClick={()=>cambiar('empresa')}>Empresa</button><button className={`rounded-lg px-4 py-2 text-sm font-bold ${tab==='correo'?'bg-cyan-50 text-cyan-800':''}`} onClick={()=>cambiar('correo')}>Correo</button>{tab==='empresa'&&empresas.length>1&&<select aria-label="Empresa a configurar" value={activa?.id||''} onChange={e=>{if(!dirty||window.confirm('Cambiar empresa descarta cambios sin guardar. ¿Continuar?')){setDirty(false);setElegida(e.target.value);}}} className="ml-auto rounded-lg border border-slate-200 p-2 text-sm">{empresas.map(e=><option key={e.id} value={e.id}>{e.nombre}</option>)}</select>}<button className="ml-auto px-3 text-xs text-slate-500" onClick={()=>{if(!dirty||window.confirm('Hay cambios sin guardar. ¿Volver?'))props.onVolver?.();}}>Volver</button></nav>{tab==='empresa'?<ConfiguracionEmpresaPage key={activa?.id||'ninguna'} empresaId={activa?.id} onUpdated={props.onEmpresaUpdated} onDirtyChange={setDirty}/>:<ConfiguracionCorreoPage {...props}/>}</div>;
}
