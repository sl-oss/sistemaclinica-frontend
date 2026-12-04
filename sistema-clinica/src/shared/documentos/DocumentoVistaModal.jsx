import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {leerLogoEmpresa} from './logoEmpresa';
import FacturaDTE from './FacturaDTE';
import {normalizarDocumento} from './normalizarDocumento';
import {generarDocumentoPdf} from './documentoPdf';
export default function DocumentoVistaModal({documento,sello,tipo,empresa,empresaId,totals,invalidacion,onClose}){
 const dialog=useRef(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const idEmpresa=empresaId||empresa?.id||documento?.empresa_id;
 const [logo,setLogo]=useState(null),[logoLoading,setLogoLoading]=useState(true);
 useEffect(()=>{let active=true;setLogoLoading(true);leerLogoEmpresa(idEmpresa).then(url=>{if(active)setLogo(url);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLogoLoading(false);});return()=>{active=false;};},[idEmpresa]);
 const modelo={...normalizarDocumento({documento,sello,tipo,empresa:{...empresa,logo_url:logo},totals}),...(documento?.identificacion?.tipoOperacion===2&&!sello?{estado:'TRANSITORIO · CONTINGENCIA · SIN SELLO MH'}:{}),...(invalidacion?.estado==='aceptado'&&invalidacion.sello?{estado:'INVALIDADO POR MH',invalidacion:{codigo:invalidacion.codigo_generacion,sello:invalidacion.sello,fecha:invalidacion.respuesta?.fhProcesamiento}}:{})};
 useEffect(()=>{dialog.current.showModal();return()=>dialog.current?.close();},[]);
 async function download(){if(busy)return;setBusy(true);setError('');try{const f=await generarDocumentoPdf({modelo,empresaId:empresaId||empresa?.id||documento?.empresa_id});const url=URL.createObjectURL(f.file),a=document.createElement('a');a.href=url;a.download=f.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){setError(e.message);}finally{setBusy(false);}}
 return createPortal(<dialog ref={dialog} className="m-auto w-[calc(100%-1rem)] max-w-5xl rounded-xl border-0 bg-slate-100 p-0 shadow-2xl backdrop:bg-slate-950/50" onCancel={e=>{if(busy)e.preventDefault();else onClose();}}><header className="sticky top-0 z-10 flex justify-between gap-3 bg-white px-4 py-3"><b>{modelo.titulo}</b><div className="flex gap-3"><button disabled={busy||logoLoading} onClick={download}>{busy?'Generando…':'Descargar PDF'}</button><button disabled={busy} onClick={onClose}>Cerrar</button></div></header>{error&&<p role="alert" className="p-3 text-rose-700">{error}</p>}<div className="max-h-[80vh] overflow-auto p-3"><div className="mx-auto" style={{width:816,minWidth:816}}><FacturaDTE dte={modelo}/></div></div></dialog>,document.body);
}
