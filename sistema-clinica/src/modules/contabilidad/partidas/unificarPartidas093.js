export const FILTROS093={tipo:'',estado:'',origen:''};
const manual=p=>p.clase?.includes('manual');
const tipoPendiente=q=>q.tipo||({apertura:'AP',cierre:'CI',ajuste:'AJ',depreciacion:'AJ',provision:'AJ',cobro:'I',pago:q.fuente?.cabecera?.tipo_operacion==='entrante'?'I':q.fuente?.cabecera?.tipo_operacion==='saliente'?'E':'D'})[q.clase]||'D';
export function unificarPartidas093(entries=[],borradores=[],pendientes=[]){
 const linked=new Set();const posted=entries.map(p=>{const q=pendientes.find(q=>q.partida_id===p.id&&['pendiente','pendiente_reversion'].includes(q.estado));if(q)linked.add(q.id);return {...p,_fila093:'partida:'+p.id,_registrada093:true,...(q?{_pendiente:q}:{}),estado092:q?'pendiente':p.reversa_de?'reversion':p.reversion_id?'neutralizada':'mayorizada'};});
 const drafts=borradores.map(b=>({...b,...b.datos,id:b.id,_fila093:'borrador:'+b.id,estado092:'borrador',clase:'manual',_draft:b,debe:(b.datos.lineas||[]).reduce((s,l)=>s+Number(l.debe||0),0),haber:(b.datos.lineas||[]).reduce((s,l)=>s+Number(l.haber||0),0)}));
 const queue=pendientes.filter(q=>!linked.has(q.id)).map(q=>({...q,id:q.id,_fila093:'pendiente:'+q.id,_pendiente:q,estado092:q.estado==='omitido'?'excluida':'pendiente',tipo:tipoPendiente(q),concepto:q.concepto||q.origen_id||'Operación sin referencia',debe:null,haber:null,prueba:q.fuente?.ambiente==='00'}));
 return [...posted,...drafts,...queue];
}
export function filtrarPartidas093(rows,f={},search=''){
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase(),q=norm(search).trim();
 return rows.filter(p=>(!f.tipo||p.tipo===f.tipo)&&(!f.estado||p.estado092===f.estado)&&(!f.origen||(f.origen==='manual')===!!manual(p))&&(!q||norm([p.numero,p.folio,p.concepto,p.clase,p.tipo,p.busqueda_cuentas,p._pendiente?.error,p._pendiente?.origen_id].join(' ')).includes(q))).sort((a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||''))||String(b.numero||b.id).localeCompare(String(a.numero||a.id)));
}
