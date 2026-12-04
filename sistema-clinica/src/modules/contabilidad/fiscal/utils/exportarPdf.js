import {crearLibroPdf} from './librosPdf';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {AJUSTES,RENGLONES} from './calculos';
import {money} from './numeros';
import {TITULOS,nombreEmpresa,datosSeccion} from './reportesFiscales';
export function crearPdfFiscal({empresa,periodo,documentos=[],totales={},datos={},cerrado=false,tab='liquidacion',errores=[],filtros=''}){
 if(['compras','ccf','fcf'].includes(tab))return crearLibroPdf({empresa,periodo,documentos,datos,cerrado,tab});
 const libro=['compras','ccf','fcf'].includes(tab),horizontal=libro||tab==='complementos'||tab==='renta';
 const doc=new jsPDF({orientation:horizontal?'landscape':'portrait',unit:'mm',format:'a4'});
 const width=doc.internal.pageSize.getWidth(),height=doc.internal.pageSize.getHeight(),margin=12;
 const titulo=TITULOS[tab]||TITULOS.liquidacion;const estado=cerrado?'PERÍODO CERRADO':'BORRADOR DE TRABAJO';
 function encabezado(){doc.setFillColor(15,23,42);doc.rect(0,0,width,5,'F');doc.setTextColor(8,145,178);doc.setFont('helvetica','bold');doc.setFontSize(9);doc.text('CONTABILIDAD / TRIBUTOS',margin,13);doc.setTextColor(15,23,42);doc.setFontSize(16);doc.text(titulo,margin,22);doc.setFontSize(10);const lines=doc.splitTextToSize(nombreEmpresa(empresa),width-2*margin);doc.text(lines.slice(0,2),margin,29);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(100,116,139);doc.text(`Período: ${periodo}  |  ${estado}`,margin,40);if(empresa?.nit)doc.text(`NIT: ${empresa.nit}`,width-margin,40,{align:'right'});}
 const base={margin:{top:47,bottom:18,left:margin,right:margin},startY:47,theme:'grid',styles:{font:'helvetica',fontSize:8,cellPadding:2.3,lineColor:[226,232,240],lineWidth:0.1,overflow:'linebreak'},headStyles:{fillColor:[15,23,42],textColor:255,fontStyle:'bold'},alternateRowStyles:{fillColor:[248,250,252]},didDrawPage:encabezado};
 if(tab==='liquidacion'){
 autoTable(doc,{...base,head:[['Concepto','US$']],body:RENGLONES.map(([k,v])=>[v,money(totales[k]||0)]),columnStyles:{0:{cellWidth:148},1:{cellWidth:38,halign:'right'}},didParseCell:ctx=>{if(ctx.section!=='body')return;const k=RENGLONES[ctx.row.index][0];if(['compras_totales','ventas_totales','debito','credito','pac_renta'].includes(k)){ctx.cell.styles.fillColor=[236,254,255];ctx.cell.styles.fontStyle='bold';}if(['iva_determinado','iva_total','total'].includes(k)){ctx.cell.styles.fillColor=[15,23,42];ctx.cell.styles.textColor=[255,255,255];ctx.cell.styles.fontStyle='bold';}}});
 const ajustes=AJUSTES.filter(([k])=>Number(datos.ajustes?.[k]?.monto||0)!==0).map(([k,label])=>[label,money(Math.round(Number(datos.ajustes[k].monto)*100)),datos.ajustes[k].soporte||'']);
 if(ajustes.length)autoTable(doc,{...base,startY:doc.lastAutoTable.finalY+7,head:[['Ajustes aplicados','US$','Referencia / soporte']],body:ajustes,columnStyles:{1:{halign:'right'}}});
 }else if(tab==='ajustes'){
 autoTable(doc,{...base,head:[['Ajuste','US$','Soporte']],body:AJUSTES.map(([k,v])=>[v,money(Math.round(Number(datos.ajustes?.[k]?.monto||0)*100)),datos.ajustes?.[k]?.soporte||'']),columnStyles:{1:{halign:'right'}}});
 }else if(libro){
 const ds=documentos.filter(d=>tab==='compras'?d.origen==='compra':tab==='renta'?d.origen==='compra'&&d.renta>0:d.origen==='venta'&&(tab==='fcf'?d.tipo==='01':d.tipo!=='01'));
 const rows=ds.map(d=>{const sign=d.tipo==='05'?-1:1,n=k=>money(d.anulado?0:sign*Number(d[k]||0));return [d.fecha,`${d.control}\n${d.codigo||''}`,`${d.nombre}\n${d.nit||d.dui||d.nrc||''}`,d.tipo,n('gravada'),money(d.anulado?0:sign*(Number(d.exenta||0)+Number(d.noSujeta||0))),n('iva'),n('renta'),d.anulado?'Invalidado':d.borrador?'Borrador':!d.incluido?'No incluido':d.revisado?'Revisado':'Pendiente'];});
 autoTable(doc,{...base,head:[['Fecha','Documento','Contacto','Tipo','Gravada','Exenta / no sujeta','IVA','Renta','Estado fiscal']],body:rows.length?rows:[['Sin documentos','','','','','','','','']],styles:{...base.styles,fontSize:7.5},columnStyles:{0:{cellWidth:18},1:{cellWidth:62},2:{cellWidth:65},3:{cellWidth:10},4:{cellWidth:25,halign:'right'},5:{cellWidth:25,halign:'right'},6:{cellWidth:23,halign:'right'},7:{cellWidth:23,halign:'right'},8:{cellWidth:22}}});
 }else{const section=datosSeccion(tab,documentos,datos,errores);autoTable(doc,{...base,head:[section.headers.map(v=>tab==='renta'&&v==='Bonificaciones'?'Bonific.':v)],body:section.rows.map(r=>r.map((v,i)=>section.monetarias.includes(i)?money(Math.round(Number(v)*100)):String(v??''))),columnStyles:tab==='complementos'?{4:{halign:'right'},5:{halign:'right'}}:tab==='renta'?{0:{cellWidth:43},1:{cellWidth:51},2:{cellWidth:15},3:{cellWidth:30},4:{cellWidth:22,halign:'right'},5:{cellWidth:22,halign:'right'},6:{cellWidth:22,halign:'right'},7:{cellWidth:22,halign:'right'},8:{cellWidth:46}}:{}});}
 const total=doc.getNumberOfPages();for(let i=1;i<=total;i++){doc.setPage(i);doc.setDrawColor(226,232,240);doc.line(margin,height-14,width-margin,height-14);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(100,116,139);const nota=libro?`Alcance: vista y filtros actuales. ${filtros||''} NC con signo negativo.`:tab==='anexos'?'Control de trabajo. Los anexos para carga MH se exportan por separado en CSV.':`Reporte de trabajo - tasa PAC ${datos.tasa_pac??1.75} %. No constituye declaración presentada.`;doc.text(doc.splitTextToSize(nota,width-2*margin-25).slice(0,2),margin,height-10);doc.text(`${i} / ${total}`,width-margin,height-8,{align:'right'});}
 return doc;
}
export function exportarPdfFiscal(options){const doc=crearPdfFiscal(options);doc.save(`Fiscal_${options.tab||'liquidacion'}_${options.periodo}.pdf`);}
