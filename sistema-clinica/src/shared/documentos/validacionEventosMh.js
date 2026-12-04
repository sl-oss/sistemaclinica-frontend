export function horaEvento(v){const s=String(v||'').trim();return /^\d{2}:\d{2}$/.test(s)?s+':00':s;}
export function validarInicioEvento(f){
 if(!f.fInicio)throw Error('Completá la fecha de inicio de la contingencia.');
 if(!f.hInicio)throw Error('Completá la hora de inicio de la contingencia.');
 if(![1,2,3,4,5].includes(Number(f.tipoContingencia)))throw Error('Seleccioná el motivo MH de la contingencia.');
 if(Number(f.tipoContingencia)===5&&String(f.motivoContingencia||'').trim().length<5)throw Error('Describí el otro motivo de contingencia (al menos 5 caracteres).');
 return {...f,hInicio:horaEvento(f.hInicio),hFin:horaEvento(f.hFin)};
}
export function validarPreparacionEvento(modo,f){
 if(modo==='fse'){
  for(const [k,label]of [['motivoAnulacion','el motivo de invalidación'],['nombreResponsable','el nombre del responsable'],['numDocResponsable','el documento del responsable'],['nombreSolicita','el nombre del solicitante'],['numDocSolicita','el documento del solicitante']])if(!String(f[k]||'').trim())throw Error('Completá '+label+'.');
  if(Number(f.tipoAnulacion)!==2&&!f.reemplazoId)throw Error('Seleccioná el FSE procesado que reemplaza al original.');return f;
 }
 const out=validarInicioEvento(f);
 for(const [k,label]of [['fFin','la fecha de finalización'],['hFin','la hora de finalización'],['nombreResponsable','el nombre del responsable'],['numeroDocResponsable','el documento personal del responsable']])if(!String(f[k]||'').trim())throw Error('Completá '+label+'.');
 return out;
}
