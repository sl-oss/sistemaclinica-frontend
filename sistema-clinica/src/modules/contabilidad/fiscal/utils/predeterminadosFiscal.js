import {PAISES_F14,paisF14Valido} from './catalogosF14';
import {digits} from './numeros';
const normal=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]/g,'').toUpperCase();
const ALIAS={SV:'9300',SLV:'9300',ELSALVADOR:'9300',US:'9450',USA:'9450',ESTADOSUNIDOS:'9450',ESTADOSUNIDOSDEAMERICA:'9450',UNITEDSTATES:'9450',GT:'9483',GTM:'9483',HN:'9501',HND:'9501',NI:'9615',NIC:'9615',CR:'9411',CRI:'9411',PA:'9642',PAN:'9642',MX:'9600',MEX:'9600',ES:'9447',ESP:'9447'};
export function paisContactoMh(contacto,paises=[]){
 const p=paises.find(p=>String(p.id)===String(contacto?.pais_catalogo_id));
 if(!p)return {codigo:'',nombre:'Sin país en Dirección',catalogo_id:contacto?.pais_catalogo_id||''};
 let codigo=p.metadata?.codigo_mh_f14||p.metadata?.codigo_mh||'';
 if(!paisF14Valido(codigo))codigo=paisF14Valido(p.codigo)?String(p.codigo):ALIAS[normal(p.codigo)]||ALIAS[normal(p.nombre)]||'';
 if(!codigo){const matches=PAISES_F14.filter(([,n])=>normal(n)===normal(p.nombre));if(matches.length===1)codigo=matches[0][0];}
 const puente=contacto?.metadata?.fiscal?.pais_mh;
 if(!codigo&&String(puente?.catalogo_id)===String(p.id)&&paisF14Valido(puente?.codigo))codigo=puente.codigo;
 return {codigo:paisF14Valido(codigo)?String(codigo):'',nombre:p.nombre||'',catalogo_id:p.id};
}
export function contactoDocumento(row,origen,contactos=[]){
 const parse=v=>{if(typeof v==='string'){try{return JSON.parse(v);}catch{return {};}}return v||{};};const data=parse(row.datos),j=parse(origen==='venta'?row.json_fiscal:parse(row.metadata).json_original),parte=origen==='venta'?j?.receptor:j?.identificacion?.tipoDte==='14'?j?.sujetoExcluido:j?.emisor;
 const id=origen==='compra'?row.proveedor_id:row.cliente_id||data.cliente_id||data.contacto_id||data.cliente_contacto_id;
 if(id){const found=contactos.find(c=>String(c.id)===String(id));if(found)return {contacto:found,error:''};}
 const nit=digits(parte?.nit||(parte?.tipoDocumento==='36'?parte.numDocumento:'')||row.proveedor_nit||data.cliente_documento||'');
 const dui=digits(parte?.tipoDocumento==='13'?parte.numDocumento:'');const nrc=digits(parte?.nrc||row.proveedor_nrc||data.cliente_nrc||'');
 const matches=contactos.filter(c=>(nit&&[digits(c.nit),digits(c.dui)].includes(nit))||(dui&&[digits(c.dui),digits(c.nit)].includes(dui))||(nrc&&digits(c.nrc)===nrc));
 if(matches.length===1)return {contacto:matches[0],error:''};
 return {contacto:null,error:matches.length>1?'Varios contactos coinciden con el documento fiscal; revisá duplicados.':'Sin contacto vinculado por documento fiscal.'};
}
export function predeterminadosDocumento(row,origen,contexto={}){
 const {contacto,error}=contactoDocumento(row,origen,contexto.contactos||[]),f=contacto?.metadata?.fiscal||{},pais=paisContactoMh(contacto,contexto.paises||[]);
 const cfg=origen==='compra'?{...(f.compra||{})}:{...(f.venta||{})};
 if(origen==='compra')Object.assign(cfg,{codigo_renta:f.renta?.codigo_ingreso||'',domicilio:f.renta?.domicilio||'',pais:pais.codigo,nif:contacto?.nif||'',nombre_renta:f.renta?.nombre||''});
 return {config:cfg,contacto_id:contacto?.id||null,contacto_nombre:contacto?.razon_social||contacto?.nombre||'',pais_nombre:pais.nombre,sector_empresa:String(contexto.empresa?.sector_fiscal||''),error_contacto:error,sujeto_excluido:!!f.sujeto_excluido};
}
