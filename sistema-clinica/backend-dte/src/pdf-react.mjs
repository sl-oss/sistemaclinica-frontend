let browserPromise,active=0;
export function validarModeloPdf(modelo){
 if(!modelo||typeof modelo!=='object'||Array.isArray(modelo)||!['01','03','05','06','14','cotizacion','pedido'].includes(modelo.tipo))throw Error('Tipo de documento PDF inválido.');
 if(!modelo.id||!modelo.emisor||!modelo.receptor||!Array.isArray(modelo.items)||modelo.items.length>1000||!Array.isArray(modelo.sums))throw Error('Los datos de la vista previa están incompletos.');
 for(const k of ['pagos','relacionados'])if(!Array.isArray(modelo[k]))throw Error('Datos de '+k+' inválidos.');
 if(typeof modelo.titulo!=='string'||modelo.titulo.length>100||!Number.isFinite(Number(modelo.total)))throw Error('Resumen PDF inválido.');
 if(JSON.stringify(modelo).length>2000000)throw Error('El documento supera el tamaño permitido.');
 return modelo;
}
async function getBrowser(){
 if(!browserPromise){browserPromise=import('puppeteer').then(({default:puppeteer})=>puppeteer.launch({headless:true,...(process.env.PUPPETEER_EXECUTABLE_PATH?{executablePath:process.env.PUPPETEER_EXECUTABLE_PATH}:{}),args:process.env.PDF_CHROME_NO_SANDBOX==='true'?['--no-sandbox','--disable-setuid-sandbox']:[]})).then(b=>{b.once('disconnected',()=>{browserPromise=null;});return b;}).catch(e=>{browserPromise=null;throw Error('No se pudo iniciar Chromium para el PDF. Instalá Puppeteer y su navegador en backend-dte. '+e.message);});}
 return browserPromise;
}
export async function generarPdfFactura(modelo,{supabaseUrl}={}){
 validarModeloPdf(modelo);
 if(active>=2)throw Error('Hay otras descargas PDF en proceso. Intentá de nuevo en unos segundos.');
 active++;let page;
 try{
  let template;try{template=await import('../generated/documento-template.mjs');}catch{throw Error('Falta compilar el formato PDF: ejecutá node scripts/build-document-pdf.mjs en backend-dte y reiniciá el backend.');}
  const browser=await getBrowser();page=await browser.newPage();await page.setViewport({width:816,height:1056,deviceScaleFactor:1});await page.setJavaScriptEnabled(false);
  // No se abre una URL enviada por el cliente ni se navega usando su sesión.
  // Solo permite imágenes públicas del almacenamiento configurado y datos embebidos.
  const storage=supabaseUrl?new URL(supabaseUrl):null;
  await page.setRequestInterception(true);page.on('request',req=>{
   const raw=req.url();let allowed=raw.startsWith('data:')||raw==='about:blank';
   try{const u=new URL(raw);allowed ||= !!storage&&req.resourceType()==='image'&&u.origin===storage.origin&&u.pathname.startsWith('/storage/v1/object/public/');}catch{}
   allowed?req.continue():req.abort();
  });
  const html='<!doctype html><html><head><meta charset="utf-8"><style>'+template.css+'</style></head><body>'+template.renderDocumento(modelo)+'</body></html>';
  await page.setContent(html,{waitUntil:'networkidle0',timeout:30000});
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(async img=>{if(!img.complete)await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;});if(!img.naturalWidth)throw Error('No se pudo cargar el logo o la firma.');}));window.__FACTURA_LISTA=true;});
  await page.waitForFunction('window.__FACTURA_LISTA === true',{timeout:15000});
  if(!template.renderPie)throw Error('Recompilá la plantilla PDF con node scripts/build-document-pdf.mjs y reiniciá el backend.');
  // El pie tiene su propia zona reservada y no participa del flujo del documento.
  const footerStyle=`
   .dte.pdf-footer{width:100%!important;max-width:none!important;min-height:0!important;height:95px!important;padding:0 48px!important;margin:0!important;display:flex!important;flex-direction:column;justify-content:flex-end;font-family:Arial,sans-serif;font-size:10px;line-height:1.35;box-sizing:border-box;background:#fff;color:#0f172a}
   .pdf-footer *{box-sizing:border-box}.pdf-footer .dte-page-footer{width:100%}
   .pdf-footer .dte-foot{position:static!important;display:flex;align-items:center;justify-content:space-between;gap:24px;border-top:1px solid #e2e8f0;padding:10px 0 14px;margin:0!important;font-size:10px;color:#475569}
   .pdf-footer .dte-foot p{margin:0;max-width:540px;line-height:1.45}
   .pdf-footer .dte-atlas-brand{display:flex;align-items:center;gap:8px;flex-shrink:0;white-space:nowrap;color:#052e2b;font-size:13px}.pdf-footer .dte-atlas-brand svg{flex-shrink:0}
   .pdf-footer .dte-footer-stripe{height:10px;margin:0 -48px;background:#047857}.pdf-footer .dte-footer-stripe span{display:block;width:15%;height:10px;background:#f59e0b}
  `;
  const footerTemplate='<style>'+footerStyle+'</style><div class="dte pdf-footer">'+template.renderPie(modelo)+'</div>';
  const pdf=await page.pdf({format:'Letter',printBackground:true,preferCSSPageSize:true,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate,margin:{top:0,right:0,bottom:'95px',left:0},timeout:30000});
  return Buffer.from(pdf);
 }finally{try{await page?.close();}finally{active--;}}
}
export async function cerrarNavegadorPdf(){if(browserPromise){const b=await browserPromise;await b.close();browserPromise=null;}}

// Same fiscal model and React template used by the ERP's download preview.
export async function generarPdfDteEmitido(job,{leerLogo,pdfRenderer=generarPdfFactura,supabaseUrl,loadTemplate=()=>import('../generated/documento-template.mjs')}={}){
 if(!job?.documento?.identificacion?.tipoDte)throw Error('No hay documento fiscal para generar el PDF.');
 const template=await loadTemplate();
 if(typeof template.normalizarDocumento!=='function')throw Error('Recompilá la plantilla PDF: node scripts/build-document-pdf.mjs y reiniciá el backend.');
 const logo=await leerLogo();
 const modelo=template.normalizarDocumento({documento:job.documento,sello:job.sello||'',empresa:{logo_url:logo}});
 if(job.documento.identificacion.tipoOperacion===2&&!job.sello)modelo.estado='TRANSITORIO · CONTINGENCIA · SIN SELLO MH';
 return pdfRenderer(modelo,{supabaseUrl});
}
