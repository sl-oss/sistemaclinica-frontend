import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {money,fecha,centavos} from './numeros';
import {nombreEmpresa} from './reportesFiscales';
const sum=(rs,k)=>rs.reduce((s,r)=>s+Number(r[k]||0),0);
const vigente=d=>d.incluido&&!d.borrador;
const num=(d,k)=>d.anulado?0:(Number(d[k]||0)===0?0:(d.tipo==='05'?-1:1)*Number(d[k]||0));
const numero=d=>[d.control,d.codigo].filter(Boolean).join('\n');
const identidad=d=>[d.nrc&&`NRC: ${d.nrc}`,d.nit&&`NIT: ${d.nit}`,d.dui&&`DUI: ${d.dui}`].filter(Boolean).join('\n');
const estado=d=>d.anulado?'INVALIDADO · ':d.tipo==='05'?'NC · ':d.tipo==='06'?'ND · ':'';
export function datosLibros(documentos,periodo){
 const ds=documentos.filter(vigente).slice().sort((a,b)=>`${a.fecha}|${a.hora||''}|${a.control}|${a.codigo}`.localeCompare(`${b.fecha}|${b.hora||''}|${b.control}|${b.codigo}`));
 const compras=ds.filter(d=>d.origen==='compra'&&d.tipo!=='14'&&d.tipo!=='09');
 const excluidos=ds.filter(d=>d.origen==='compra'&&d.tipo==='14');
 const ccf=ds.filter(d=>d.origen==='venta'&&d.tipo!=='01');
 const fcf=ds.filter(d=>d.origen==='venta'&&d.tipo==='01');
 // Los DCL son soportes de liquidación, no nuevas compras. Se deduplican por UUID.
 const vistos=new Set(),dcl=[];
 for(const d of documentos.filter(d=>d.origen==='compra'&&!d.borrador)){
  const j=d.tipo==='09'?d.json:d.metadata?.dcl_relacionado?.json_original;
  const i=j?.identificacion;if(!i||i.tipoDte!=='09'||!String(i.fecEmi||'').startsWith(periodo))continue;
  const key=String(i.codigoGeneracion||i.numeroControl||'').toUpperCase();if(!key||vistos.has(key))continue;vistos.add(key);
  const b=j.cuerpoDocumento||{};dcl.push({fecha:i.fecEmi,control:i.numeroControl,codigo:i.codigoGeneracion,nombre:j.emisor?.nombre||d.nombre,nit:j.emisor?.nit||d.nit,ccf:d.tipo==='09'?'':d.control,
   operaciones:centavos(b.valorOperaciones??b.subTotal??0),base:centavos(b.montoSujetoPercepcion??0),anticipo:centavos(b.ivaPercibido??0),comision:centavos(b.comision??0),ivaComision:centavos(b.ivaComision??0),liquido:centavos(b.liquidoApagar??0)});
 }
 return {compras,excluidos,ccf,fcf,dcl};
}
export function crearLibroPdf({empresa,periodo,documentos=[],datos={},cerrado=false,tab}){
 const activos=documentos.filter(d=>vigente(d)&&!d.anulado);
 if(activos.some(d=>!['01','03','05','06','14','09'].includes(d.tipo)))throw new Error('Este período contiene tipos de documento que requieren un libro especializado.');
 if(activos.some(d=>d.origen==='venta'&&(d.json?.ventaTercero||d.json?.cuerpoDocumento?.some?.(l=>l.ventaTercero))))throw new Error('Las ventas por cuenta de terceros requieren su desglose antes de generar el libro.');
 if(tab==='compras'&&activos.some(d=>d.origen==='compra'&&String(d.config?.costo)==='4'))throw new Error('Hay compras clasificadas como importadas o internadas. Falta el desglose de origen para colocarlas en las columnas correctas.');
 const libros=datosLibros(documentos,periodo),doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
 const W=297,H=210,M=12,inner=W-M*2;
 const titles={compras:'Libro de IVA - Compras',ccf:'Libro de IVA - Ventas a contribuyentes',fcf:'Libro de IVA - Ventas a consumidor final'};
 const [anio,mes]=periodo.split('-').map(Number),ultimo=new Date(Date.UTC(anio,mes,0)).getUTCDate();
 const rango=`Del 01/${String(mes).padStart(2,'0')}/${anio} al ${ultimo}/${String(mes).padStart(2,'0')}/${anio}`;
 const encabezados=new Set();
 function header(){
  const pagina=doc.internal.getCurrentPageInfo().pageNumber;if(encabezados.has(pagina))return;encabezados.add(pagina);
  doc.setFillColor(15,23,42);doc.rect(0,0,W,3,'F');doc.setFont('helvetica','bold');doc.setTextColor(15,23,42);doc.setFontSize(14);
  doc.text(doc.splitTextToSize(nombreEmpresa(empresa),inner-55).slice(0,2),M,13);
  doc.setFontSize(8);doc.setFont('helvetica','normal');doc.text(`NRC: ${empresa?.nrc||'Sin configurar'}`,W-M,13,{align:'right'});
  if(empresa?.nit)doc.text(`NIT: ${empresa.nit}`,W-M,18,{align:'right'});
  doc.setFontSize(10);doc.setFont('helvetica','bold');doc.text(titles[tab],M,29);
  doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text(rango,M,35);doc.text(cerrado?'PERÍODO CERRADO':'BORRADOR',W-M,35,{align:'right'});
  doc.setDrawColor(203,213,225);doc.line(M,39,W-M,39);
 }
 let y=45;
 function espacio(alto=15){if(y+alto>H-22){doc.addPage();y=45;}}
 function titulo(t){espacio(32);doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(15,23,42);doc.text(t,M,y);y+=4;}
 function tabla(head,body,widths,numeric=[],foot){
  const columnStyles={};widths.forEach((w,i)=>columnStyles[i]={cellWidth:w,...(numeric.includes(i)?{halign:'right'}:{})});
  autoTable(doc,{startY:y,margin:{left:M,right:M,top:45,bottom:22},theme:'plain',head,body:body.length?body:[[{content:'Sin operaciones en el período.',colSpan:widths.length}]],foot:foot?[foot]:undefined,showFoot:'lastPage',
   styles:{font:'helvetica',fontSize:7.1,cellPadding:2,overflow:'linebreak',textColor:[30,41,59],lineWidth:0},headStyles:{fillColor:[15,23,42],textColor:255,fontStyle:'bold',fontSize:7},alternateRowStyles:{fillColor:[247,249,252]},footStyles:{fillColor:[232,245,248],textColor:[15,23,42],fontStyle:'bold'},columnStyles,rowPageBreak:'avoid',didDrawPage:header});
  y=doc.lastAutoTable.finalY+9;
 }
 const detalle=d=>`${estado(d)}${numero(d)}`;
 const totalBruto=d=>num(d,'gravada')+num(d,'exenta')+num(d,'noSujeta')+num(d,'iva');
 if(tab==='compras'){
  titulo('Compras');
  const rows=libros.compras;
  const values=d=>[num(d,'gravada'),num(d,'exenta')+num(d,'noSujeta'),0,0,0,0,num(d,'iva'),totalBruto(d)];
  const sums=Array.from({length:8},(_,i)=>rows.reduce((a,d)=>a+values(d)[i],0));
  tabla([[{content:'No.',rowSpan:2},{content:'Fecha / NRC / NIT',rowSpan:2},{content:'Documento / proveedor',rowSpan:2},{content:'Locales',colSpan:2},{content:'Internaciones',colSpan:2},{content:'Importaciones',colSpan:2},{content:'IVA documento',rowSpan:2},{content:'Total',rowSpan:2}],['Gravadas','Exentas / no sujetas','Gravadas','Exentas','Gravadas','Exentas']],
   rows.map((d,i)=>[i+1,`${fecha(d.fecha)}\n${identidad(d)}`,`${detalle(d)}\n${d.nombre}${d.tipo==='01'?'\nFCF · sin crédito fiscal':''}`,...values(d).map(money)]),[8,31,74,20,20,20,20,20,20,20,20],[3,4,5,6,7,8,9,10],[{content:'Totales compras',colSpan:3},...sums.map(money)]);
  titulo('Compras a sujetos excluidos');
  const se=libros.excluidos;
  const seValues=d=>{const monto=num(d,'base'),renta=num(d,'renta'),iva=num(d,'ivaRet');return [monto,renta,iva,monto-renta-iva];};
  tabla([['No.','Fecha / NRC / NIT / DUI','Documento / nombre','Monto','Renta retenida','IVA retenido','Neto a pagar']],se.map((d,i)=>[i+1,`${fecha(d.fecha)}\n${identidad(d)}`,`${detalle(d)}\n${d.nombre}`,...seValues(d).map(money)]),[8,40,109,29,29,29,29],[3,4,5,6],[{content:'Totales sujetos excluidos',colSpan:3},...Array.from({length:4},(_,i)=>money(se.reduce((a,d)=>a+seValues(d)[i],0)))]);
  titulo('DCL vinculados - Documentos contables de liquidación');
  tabla([['Fecha','DCL / CCF relacionado','Agente / NIT','Operaciones','Base sujeta','Anticipo IVA','Comisión','IVA comisión','Líquido']],libros.dcl.map(d=>[fecha(d.fecha),`${d.control}\n${d.codigo}\nCCF: ${d.ccf||'Sin vínculo'}`,`${d.nombre}\n${d.nit}`,...['operaciones','base','anticipo','comision','ivaComision','liquido'].map(k=>money(d[k]))]),[20,72,49,22,22,22,22,22,22],[3,4,5,6,7,8],[{content:'Totales DCL (separados de compras)',colSpan:3},...['operaciones','base','anticipo','comision','ivaComision','liquido'].map(k=>money(sum(libros.dcl,k)))]);
  espacio(12);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.text('La comisión y su IVA se registran mediante el CCF vinculado. El DCL se presenta como soporte, sin sumarlo otra vez a compras.',M,y);y+=6;
 }else if(tab==='ccf'){
  titulo('Ventas a contribuyentes - operaciones propias');
  const rows=libros.ccf,keys=['noSujeta','exenta','gravada','iva'];
  tabla([[{content:'No.',rowSpan:2},{content:'Fecha',rowSpan:2},{content:'Documento',rowSpan:2},{content:'NRC / NIT',rowSpan:2},{content:'Nombre',rowSpan:2},{content:'Propias',colSpan:4},{content:'Total',rowSpan:2}],['No sujetas','Exentas','Gravadas','IVA']],rows.map((d,i)=>[i+1,fecha(d.fecha),detalle(d),identidad(d),d.nombre,...keys.map(k=>money(num(d,k))),money(totalBruto(d))]),[8,19,65,31,50,20,20,20,20,20],[5,6,7,8,9],[{content:'Totales contribuyentes',colSpan:5},...keys.map(k=>money(rows.reduce((a,d)=>a+num(d,k),0))),money(rows.reduce((a,d)=>a+totalBruto(d),0))]);
  titulo('Resumen de operaciones del período');
  const resumen=rs=>[...keys.map(k=>money(rs.reduce((a,d)=>a+num(d,k),0))),money(0),money(0),money(rs.reduce((a,d)=>a+totalBruto(d),0))];
  tabla([['Concepto','No sujetas','Exentas','Gravadas netas','IVA','Terceros','IVA terceros','Total']], [['Ventas a contribuyentes',...resumen(rows)],['Ventas a consumidores',...resumen(libros.fcf)],['Total ventas locales',...resumen([...rows,...libros.fcf])]], [70,29,29,29,29,29,29,29],[1,2,3,4,5,6,7]);
  tabla([['Exportaciones','Dentro de CA','Fuera de CA','Servicios','Zona franca','Total']],[['Total',money(0),money(0),money(0),money(0),money(0)]],[98,35,35,35,35,35],[1,2,3,4,5]);
 }else{
  titulo('Ventas a consumidor final');
  const rows=libros.fcf;
  // Un rango por documento conserva UUID, sucursales y documentos invalidados sin inventar continuidad.
  const values=d=>[num(d,'exenta'),num(d,'noSujeta'),0,num(d,'gravada')+num(d,'iva'),0,0,0,0,totalBruto(d)];
  tabla([[{content:'Fecha',rowSpan:2},{content:'Documentos del / al',rowSpan:2},{content:'Locales',colSpan:4},{content:'Exportaciones',colSpan:4},{content:'Total',rowSpan:2}], ['Exentas',{content:'No sujetas (total)',colSpan:2},'Gravadas (IVA incluido)','Dentro CA','Fuera CA','Servicios','Zona franca']],
   rows.map(d=>[fecha(d.fecha),`${estado(d)}Del: ${d.codigo||d.control}\nAl: ${d.codigo||d.control}\n${d.control}`,money(values(d)[0]),{content:money(values(d)[1]),colSpan:2},...values(d).slice(3).map(money)]),[20,73,...Array(9).fill(20)],[2,3,4,5,6,7,8,9,10],[{content:'Totales consumidor final',colSpan:2},money(rows.reduce((a,d)=>a+values(d)[0],0)),{content:money(rows.reduce((a,d)=>a+values(d)[1],0)),colSpan:2},...Array.from({length:6},(_,i)=>money(rows.reduce((a,d)=>a+values(d)[i+3],0)))]);
  titulo('Resumen de operaciones');
  const suma=k=>rows.reduce((a,d)=>a+num(d,k),0);
  tabla([['Concepto','Monto USD']], [['Ventas netas gravadas',money(suma('gravada'))],['IVA (débito fiscal)',money(suma('iva'))],['IVA retenido (informativo)',money(suma('ivaRet'))],['Ventas locales gravadas, IVA incluido',money(suma('gravada')+suma('iva'))],['Ventas exentas',money(suma('exenta'))],['Ventas al exterior',money(0)],['Ventas no sujetas',money(suma('noSujeta'))],['Total general ventas',money(rows.reduce((a,d)=>a+totalBruto(d),0))]], [inner-45,45],[1]);
 }
 espacio(15);y+=8;doc.setDrawColor(100,116,139);doc.line(W-M-65,y,W-M,y);doc.setFontSize(8);doc.setFont('helvetica','normal');doc.text('Encargado de libros / Contador',W-M-32.5,y+5,{align:'center'});
 const pages=doc.getNumberOfPages();for(let p=1;p<=pages;p++){doc.setPage(p);header();doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(100,116,139);doc.line(M,H-15,W-M,H-15);doc.text('USD · Período completo · NC restan; invalidados se conservan con valor cero.',M,H-10);doc.text(`${p} / ${pages}`,W-M,H-10,{align:'right'});}
 return doc;
}
