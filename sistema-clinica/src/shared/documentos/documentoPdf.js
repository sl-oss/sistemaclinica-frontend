import {supabase} from '../../supabaseClient';
import {leerLogoEmpresa} from './logoEmpresa';
import {normalizarDocumento} from './normalizarDocumento';
export async function generarDocumentoPdf(input){
 const empresaId=input.empresaId||input.empresa?.id||input.documento?.empresa_id;
 if(!empresaId)throw Error('No se pudo identificar la empresa del documento. Cerrá y volvé a abrir su vista previa.');
 const base=import.meta.env.VITE_DTE_API_URL;
 if(!base)throw Error('Configurá VITE_DTE_API_URL para descargar el PDF.');
 const {data,error}=await supabase.auth.getSession();
 if(error||!data.session?.access_token)throw Error('Iniciá sesión nuevamente para descargar el PDF.');
 const source=input.modelo||normalizarDocumento(input);
 const logo=await leerLogoEmpresa(empresaId);
 const modelo={...source,emisor:{...source.emisor,logoUrl:logo}};
 const response=await fetch(`${base.replace(/\/$/,'')}/empresas/${encodeURIComponent(empresaId)}/documentos/pdf`,{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify({modelo}),signal:AbortSignal.timeout(60000)});
 if(!response.ok){let message='No se pudo generar el PDF.';try{message=(await response.json()).error||message;}catch{}throw Error(message);}
 const blob=await response.blob(),bytes=new Uint8Array(await blob.arrayBuffer());
 const filename=String(modelo.id.numeroControl||modelo.titulo).replace(/[^a-zA-Z0-9_-]/g,'_')+'.pdf';
 return {bytes,filename,file:new File([bytes],filename,{type:'application/pdf'})};
}
