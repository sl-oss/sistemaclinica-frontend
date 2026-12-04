import ContactoDteFields from "../../../ventas/components/ContactoDteFields";
import {OPERACIONES,CLASIFICACIONES,INGRESOS,COSTOS} from '../utils/catalogos';
import {PAISES_F14,INGRESOS_F14} from '../utils/catalogosF14';
import {paisContactoMh} from '../utils/predeterminadosFiscal';
import CatalogoMhPicker from './CatalogoMhPicker';import {Selector,Campo} from './DocumentoFiscalModal';
import '../styles/fiscal.css';
export default function ContactoFiscalFields({value={},onChange,paisId,paises=[]}){
 const pais=paisContactoMh({pais_catalogo_id:paisId,metadata:{fiscal:value}},paises);
 const set=(grupo,k,v)=>onChange({...value,[grupo]:{...value[grupo],[k]:v}});
 const especiales=[['8','Operación informada en más de un anexo'],['9','No deducible / institución pública']];
 return <section className="fiscal fiscal-wide"><div className="fiscal-card"><h3 className="font-black text-base mb-3">Valores fiscales predeterminados</h3><p className="fiscal-info">Se utilizarán al preparar los anexos. Podés ajustar una operación particular desde el documento. El sector se toma de la empresa que declara.</p><div className="fiscal-grid mt-4">
 <Selector label="Categoría del contribuyente · IVA" value={value.iva?.categoria||'sin_configurar'} onChange={v=>set('iva','categoria',v)} options={[["sin_configurar","Sin configurar"],["grande","Gran contribuyente"],["mediano","Mediano contribuyente"],["pequeno","Pequeño contribuyente"],["no_contribuyente","No contribuyente"]]}/>
 <Selector label="Destino habitual de bienes comprados por el cliente" value={value.iva?.destino_bienes||'sin_configurar'} onChange={v=>set('iva','destino_bienes',v)} options={[["sin_configurar","Preguntar en la venta"],["reventa","Reventa / activo realizable"],["consumo","Consumo o activo fijo"]]}/>
 <ContactoDteFields value={value.dte||{}} onChange={dte=>onChange({...value,dte})}/>
 <h4 className="fiscal-wide font-bold">Cuando este contacto es proveedor</h4>
 <Selector label="Tipo de operación · compras" value={value.compra?.operacion} onChange={v=>set('compra','operacion',v)} options={[...OPERACIONES,...especiales]}/>
 <Selector label="Clasificación" value={value.compra?.clasificacion} onChange={v=>set('compra','clasificacion',v)} options={[...CLASIFICACIONES,...especiales]}/>
 <Selector label="Tipo de costo / gasto" value={value.compra?.costo} onChange={v=>set('compra','costo',v)} options={COSTOS}/>
 <Campo label="Sujeto excluido"><select value={value.sujeto_excluido?'si':'no'} onChange={e=>onChange({...value,sujeto_excluido:e.target.value==='si'})}><option value="no">No configurado como sujeto excluido</option><option value="si">Sí · proveedor sujeto excluido</option></select></Campo>
 <h4 className="fiscal-wide font-bold">Cuando este contacto es cliente</h4>
 <Selector label="Tipo de operación · ventas" value={value.venta?.operacion} onChange={v=>set('venta','operacion',v)} options={[...OPERACIONES,['12','Ingresos ya retenidos F14/F910'],['13','No hecho generador ISR']]}/>
 <Selector label="Tipo de ingreso · F07" value={value.venta?.ingreso} onChange={v=>set('venta','ingreso',v)} options={INGRESOS}/>
 <h4 className="fiscal-wide font-bold">Retenciones de renta · F14</h4>
 <Selector label="Domicilio fiscal" value={value.renta?.domicilio} onChange={v=>set('renta','domicilio',v)} options={[[1,'Domiciliado'],[2,'No domiciliado']]}/>
 <CatalogoMhPicker label="Código de ingreso MH · F14" value={value.renta?.codigo_ingreso} onChange={v=>set('renta','codigo_ingreso',v)} options={INGRESOS_F14}/>
 <Campo label="Nombre para F14 (apellidos, nombres / razón social)"><input value={value.renta?.nombre||''} placeholder="Usar nombre del contacto" onChange={e=>set('renta','nombre',e.target.value)}/></Campo>
 <div className="fiscal-info"><b>País desde Dirección</b><br/>{pais.nombre}{pais.codigo?` · código MH ${pais.codigo}`:' · sin equivalencia MH'}</div>
 {!pais.codigo&&paisId&&<CatalogoMhPicker label="Vincular país de Dirección con catálogo MH" value={value.pais_mh?.catalogo_id===paisId?value.pais_mh?.codigo:''} onChange={v=>onChange({...value,pais_mh:{catalogo_id:paisId,codigo:v}})} options={PAISES_F14}/>}
 <p className="fiscal-wide small">El indicador de sujeto excluido es una preferencia del contacto; no convierte documentos importados. La renta retenida sigue tomándose del importe real del JSON.</p>
 </div></div></section>;
}
