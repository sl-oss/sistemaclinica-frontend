import {firmarRevision} from './documentos';
import {validarDocumento} from './anexos';
import {OPERACIONES,INGRESOS} from './catalogos';
export function ventasClasificables(documentos,declarados=[]){
 return documentos.filter(d=>d.origen==='venta'&&d.incluido&&!d.borrador&&!d.anulado&&['01','03','05','06'].includes(d.tipo)&&!declarados.some(x=>x.key===d.key||(x.origen==='venta'&&d.codigo&&String(x.codigo).toUpperCase()===String(d.codigo).toUpperCase())));
}
export function clasificarVentasLote(documentos,actuales,config,periodo){
 if(![...OPERACIONES.map(([k])=>k),'12','13'].includes(config.operacion))throw new Error('Seleccioná un tipo de operación válido.');
 if(!INGRESOS.some(([k])=>k===config.ingreso))throw new Error('Seleccioná un tipo de ingreso válido.');
 if(config.pac==='no'&&String(config.motivo_pac||'').trim().length<8)throw new Error('Justificá la exclusión de PAC con al menos 8 caracteres.');
 const clasificaciones={...(actuales||{})};let revisadas=0;
 for(const d of ventasClasificables(documentos)){
  const cfg={...d.config,operacion:config.operacion,ingreso:config.ingreso};
  if(config.pac==='si')cfg.pac_incluir=true;
  if(config.pac==='no'){cfg.pac_incluir=false;cfg.motivo_pac=config.motivo_pac.trim();}
  if(!validarDocumento({...d,config:cfg,revisado:true},periodo).length){clasificaciones[d.key]=firmarRevision(d,cfg);revisadas++;}
  else clasificaciones[d.key]={...cfg,revisado:false,firma:''};
 }
 const aplicadas=ventasClasificables(documentos).length;
 return {clasificaciones,aplicadas,revisadas,pendientes:aplicadas-revisadas};
}
