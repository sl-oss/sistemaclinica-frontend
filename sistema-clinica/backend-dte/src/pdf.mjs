import PDFDocument from 'pdfkit';
import {fileURLToPath} from 'node:url';
import QRCode from 'qrcode';
const INK='#052E2B',GREEN='#047857',SOFT='#D1FAE5',MUTED='#64748B',LINE='#E2E8F0';
const titles={'01':'Factura de consumidor final','03':'Comprobante de crédito fiscal','05':'Nota de crédito','06':'Nota de débito','14':'Factura de sujeto excluido'};
const text=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
const amount=v=>Number(v||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const price=v=>Number(v||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:8});
const number=v=>Number(v||0).toLocaleString('en-US',{maximumFractionDigits:8});
export async function renderPdf(job){
 const d=job?.documento,id=d?.identificacion,r=d?.resumen;
 if(job?.estado!=='aceptado'||!String(job.sello||'').trim())throw Error('El PDF requiere un documento aceptado con sello MH.');
 if(!id||!titles[id.tipoDte]||!r||!Array.isArray(d.cuerpoDocumento))throw Error('Documento fiscal incompleto o tipo no compatible.');
 if(id.ambiente!=='00')throw Error('Este formato de emisión está habilitado para el ambiente de pruebas 00.');
 if(text(id.codigoGeneracion).toUpperCase()!==text(job.codigo_generacion).toUpperCase()||id.numeroControl!==job.numero_control)throw Error('El PDF no coincide con la emisión reservada.');
 const pdf=new PDFDocument({size:'LETTER',margin:36,bufferPages:true,info:{Title:`${titles[id.tipoDte]} · ${job.numero_control}`,Author:text(d.emisor.nombre),Subject:'Representación gráfica DTE de pruebas'}});
 pdf.font(fileURLToPath(new URL('../fonts/DejaVuSans.ttf',import.meta.url)));
 const chunks=[];pdf.on('data',c=>chunks.push(c));const done=new Promise((resolve,reject)=>{pdf.on('end',()=>resolve(Buffer.concat(chunks)));pdf.on('error',reject);});
 const X=36,W=540,BOTTOM=714;let y=36;
 function write(value,x,top,width,size=8,color=INK,extra={}){pdf.fontSize(size).fillColor(color).text(text(value),x,top,{width,lineGap:1,...extra});}
 function lines(value,width,size=8){pdf.fontSize(size);const out=[];for(const paragraph of text(value).split('\n')){let line='';for(const word of paragraph.split(/\s+/).filter(Boolean)){
  if(pdf.widthOfString(word)>width){if(line){out.push(line);line='';}let fragment='';for(const ch of word){if(pdf.widthOfString(fragment+ch)>width){out.push(fragment);fragment='';}fragment+=ch;}line=fragment;}
  else if(line&&pdf.widthOfString(line+' '+word)>width){out.push(line);line=word;}else line+=(line?' ':'')+word;
 }out.push(line);}return out;}
 function nextPage(){pdf.addPage();write('ATLAS',X,26,75,12,GREEN);write(job.numero_control,130,29,446,8,MUTED,{align:'right'});pdf.strokeColor(LINE).moveTo(X,49).lineTo(X+W,49).stroke();y=63;}
 function need(h){if(y+h>BOTTOM)nextPage();}
 function flow(value,size=8,color=INK,width=W,x=X){for(const line of lines(value,width,size)){need(size+5);write(line,x,y,width,size,color,{lineBreak:false});y+=size+5;}}
 function section(title){need(30);write(title.toUpperCase(),X,y,W,8,GREEN);y+=19;}
 pdf.roundedRect(X,32,5,40,2).fill(GREEN);write('ATLAS',X+16,31,100,20,INK);write('REPRESENTACIÓN GRÁFICA · DTE',X+17,57,240,7,MUTED);
 write(titles[id.tipoDte],260,34,316,13,INK,{align:'right'});write(`DTE ${id.tipoDte} · USD · ${id.fecEmi} ${id.horEmi}`,260,59,316,8,MUTED,{align:'right'});
 pdf.roundedRect(X,84,W,23,5).fill('#FFFBEB');write('AMBIENTE 00 · DOCUMENTO DE PRUEBAS · SIN VALOR TRIBUTARIO',X+10,91,W-20,7,'#92400E');y=120;
 for(const [label,value]of [['NÚMERO DE CONTROL',id.numeroControl],['CÓDIGO DE GENERACIÓN',id.codigoGeneracion],['SELLO DE RECEPCIÓN MH',job.sello]]){write(label,X,y,150,6.5,MUTED);const wrapped=lines(value,380,7.5);wrapped.forEach((line,i)=>write(line,X+155,y+i*11,385,7.5));y+=Math.max(20,wrapped.length*11+6);}
 const rec=d.receptor||d.sujetoExcluido||{};
 function partyFields(p,isIssuer){return [p.nombre,p.nombreComercial&&p.nombreComercial!==p.nombre?p.nombreComercial:null,[p.nit?'NIT '+p.nit:p.numDocumento?'Documento '+p.numDocumento:null,p.nrc?'NRC '+p.nrc:null].filter(Boolean).join(' · '),p.descActividad,p.direccion?.complemento,[p.telefono,p.correo].filter(Boolean).join(' · ')].filter(Boolean);}
 const a=partyFields(d.emisor,true),b=partyFields(rec,false),half=264;
 const aa=a.flatMap(t=>lines(t,half-22,8)),bb=b.flatMap(t=>lines(t,half-22,8)),h=Math.max(aa.length,bb.length)*12+35;
 need(h+12);for(const [index,data,label]of [[0,aa,'EMISOR'],[1,bb,id.tipoDte==='14'?'PROVEEDOR · SUJETO EXCLUIDO':'RECEPTOR']]){const x=X+index*276;pdf.roundedRect(x,y,half,h,7).fill('#F8FAFC');write(label,x+11,y+11,half-22,7,GREEN);data.forEach((line,i)=>write(line,x+11,y+29+i*12,half-22,8));}y+=h+19;
 const widths=[22,198,36,45,75,74,90],headers=['#','Producto / servicio','Unidad','Cant.','Precio unit.','Descuento','Importe'];
 function tableHeader(){need(27);pdf.roundedRect(X,y,W,25,4).fill(INK);let x=X;headers.forEach((v,i)=>{write(v,x+5,y+8,widths[i]-10,6.8,'#FFFFFF',{align:i>2?'right':'left'});x+=widths[i];});y+=29;}
 tableHeader();
 for(const [index,l]of d.cuerpoDocumento.entries()){
  const description=lines(l.descripcion,188,8);const unit=text(l.uniMedida);const net=l.compra??Number(l.ventaGravada||0)+Number(l.ventaExenta||0)+Number(l.ventaNoSuj||0)+Number(l.noGravado||0);
  // Split exceptionally long descriptions without truncating fiscal text.
  let offset=0;
  do{
   if(y+35>BOTTOM){nextPage();tableHeader();}
   const fit=Math.max(1,Math.floor((BOTTOM-y-16)/12));const batch=description.slice(offset,offset+fit),height=Math.max(32,batch.length*12+12);
   if(index%2===0)pdf.rect(X,y,W,height).fill('#F8FAFC');
   let x=X;const values=[offset?'↳':l.numItem??index+1,'',unit,number(l.cantidad),price(l.precioUni),amount(l.montoDescu),amount(net)];
   values.forEach((v,i)=>{if(i!==1&&offset===0)write(v,x+5,y+9,widths[i]-10,i===4?7:7.5,INK,{align:i>2?'right':'left'});x+=widths[i];});
   batch.forEach((line,i)=>write(line,X+27,y+8+i*12,188,8));pdf.strokeColor(LINE).lineWidth(.4).moveTo(X,y+height).lineTo(X+W,y+height).stroke();y+=height;offset+=batch.length;
   if(offset<description.length){nextPage();tableHeader();}
  }while(offset<description.length);
 }
 y+=17;
 const sum=[];
 if(id.tipoDte==='14')sum.push(['Compras netas',r.subTotal??r.totalCompra]);
 else{for(const [label,key]of [['Ventas gravadas','totalGravada'],['Ventas exentas','totalExenta'],['Ventas no sujetas','totalNoSuj']])if(Number(r[key]))sum.push([label,r[key]]);}
 if(Number(r.totalDescu))sum.push(['Descuentos aplicados (informativo)',r.totalDescu]);
 for(const t of r.tributos||[])if(Number(t.valor))sum.push([t.descripcion||`Tributo ${t.codigo}`,t.valor]);
 if(id.tipoDte==='01'&&Number(r.totalIva))sum.push(['IVA incluido (informativo)',r.totalIva]);
 for(const [label,key]of [['IVA percibido','ivaPerci'],['IVA retenido','ivaRete'],['Retención de renta','reteRenta']])if(Number(r[key]))sum.push([label,(key==='ivaPerci'?1:-1)*Number(r[key])]);
 const totalHeight=sum.reduce((height,[label])=>height+Math.max(20,lines(label,173,7.5).length*11+5),0)+43;
 need(totalHeight);const top=y;let ty=y;
 for(const [label,value]of sum){const parts=lines(label,173,7.5);parts.forEach((line,i)=>write(line,326,ty+i*11,173,7.5,MUTED));write((Number(value)<0?'− ':'')+'$ '+amount(Math.abs(Number(value))),503,ty,66,8,INK,{align:'right'});ty+=Math.max(20,parts.length*11+5);}
 pdf.roundedRect(318,ty,258,34,5).fill(GREEN);write('TOTAL A PAGAR',328,ty+11,130,8,'#FFFFFF');write('$ '+amount(r.totalPagar),452,ty+9,114,12,'#FFFFFF',{align:'right'});
 const words=lines(r.totalLetras||'',260,8);if(top+words.length*13<ty+34){write('TOTAL EN LETRAS',X,top,255,7,GREEN);words.forEach((line,i)=>write(line,X,top+18+i*13,260,8));}y=ty+49;
 if(!(top+words.length*13<ty+34)){section('Total en letras');flow(r.totalLetras||'');y+=10;}
 if(d.documentoRelacionado?.length){section('Documentos relacionados');for(const related of d.documentoRelacionado)flow(`${related.tipoDocumento} · ${related.numeroDocumento} · ${related.fechaEmision}`);y+=10;}
 if(r.observaciones){section('Observaciones');flow(r.observaciones);y+=10;}
 if(r.pagos?.length){section('Condición y forma de pago');flow(({1:'Contado',2:'Crédito',3:'Otra / mixta'})[r.condicionOperacion]||'Según documento');const payments={'01':'Efectivo','02':'Tarjeta de débito','03':'Tarjeta de crédito','04':'Cheque','05':'Transferencia','13':'Crédito','99':'Otros'};for(const p of r.pagos)flow(`${payments[p.codigo]||'MH '+p.codigo}: $ ${amount(p.montoPago)}${p.referencia?' · Ref. '+p.referencia:''}${p.plazo?' · Plazo '+p.periodo+' ('+p.plazo+')':''}`);y+=10;}
 need(104);const query='https://admin.factura.gob.sv/consultaPublica?'+new URLSearchParams({ambiente:id.ambiente,codGen:id.codigoGeneracion,fechaEmi:id.fecEmi});const qr=await QRCode.toBuffer(query,{margin:1,width:240});pdf.image(qr,X,y,{width:86,height:86});write('CONSULTA PÚBLICA MH',X+100,y+12,350,8,GREEN);write('Escaneá para consultar el documento en el ambiente de pruebas.',X+100,y+31,350,8,MUTED);write('El sello mostrado es el conservado en la respuesta de Hacienda.',X+100,y+49,350,7,MUTED);
 const range=pdf.bufferedPageRange();for(let i=range.start;i<range.start+range.count;i++){pdf.switchToPage(i);pdf.strokeColor(LINE).moveTo(X,740).lineTo(X+W,740).stroke();write('ATLAS · Emisión electrónica · Pruebas 00',X,745,400,7,MUTED,{lineBreak:false});write(`${i+1} / ${range.count}`,486,745,90,7,MUTED,{align:'right',lineBreak:false});}
 pdf.end();return done;
}
