import {useEffect,useState} from 'react';
import DocumentoVistaModal from '../../../shared/documentos/DocumentoVistaModal';
import EmisionDteDialog from '../../../shared/documentos/EmisionDteDialog';
import {solicitarInvalidacionMh} from '../services/invalidacionMhService';
export default function PdfInvalidadoVentaModal({empresaId,facturaId,onClose}){
 const [ctx,setCtx]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;solicitarInvalidacionMh(empresaId,facturaId).then(c=>{if(c.invalidacion?.estado!=='aceptado'||!c.invalidacion.sello||!c.emision?.documento)throw Error('La invalidación todavía no está confirmada con sello de Hacienda.');if(live)setCtx(c);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[empresaId,facturaId]);
 return ctx?<DocumentoVistaModal empresaId={empresaId} documento={ctx.emision.documento} sello={ctx.emision.sello} invalidacion={ctx.invalidacion} onClose={onClose}/>:<EmisionDteDialog titulo="PDF invalidado" onClose={onClose}>{error?<p role="alert" className="atlas-dte-error">{error}</p>:<p>Cargando documento y confirmación de invalidación…</p>}</EmisionDteDialog>;
}
