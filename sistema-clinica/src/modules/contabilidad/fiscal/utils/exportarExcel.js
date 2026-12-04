import {MONTOS_F14} from './rentaManual';
import * as XLSX from 'xlsx';
import {RENGLONES,AJUSTES} from './calculos';
import {TITULOS,HOJAS,nombreEmpresa,datosSeccion} from './reportesFiscales';
export function crearExcelFiscal({empresa,periodo,documentos=[],totales={},datos={},cerrado=false,tab='liquidacion',errores=[],filtros=''}){
 const wb=XLSX.utils.book_new();
 function hoja(nombre,titulo,headers,rows,monetarias=[],totalesFila=false){
  const ancho=headers.length;
  const matriz=[[titulo],[nombreEmpresa(empresa)],[`Período: ${periodo} · ${cerrado?'Cerrado':'Borrador'}${filtros?' · '+filtros:''}`],[],headers,...rows];
  const ws=XLSX.utils.aoa_to_sheet(matriz);
  ws['!merges']=[0,1,2].map(r=>({s:{r,c:0},e:{r,c:Math.max(ancho-1,1)}}));
  ws['!cols']=headers.map((h,i)=>({wch:monetarias.includes(i)?21:/control|generación|Documento|Soporte/i.test(h)?40:/Contacto|Descripción|Renglón/i.test(h)?48:22}));
  for(let r=5;r<matriz.length;r++)for(const c of monetarias){const celda=ws[XLSX.utils.encode_cell({r,c})];if(celda)celda.z='"$"#,##0.00;[Red]("$"#,##0.00)';}
  if(rows.length)ws['!autofilter']={ref:XLSX.utils.encode_range({s:{r:4,c:0},e:{r:4+rows.length,c:ancho-1}})};
  if(totalesFila&&rows.length){
   const r=matriz.length+1;XLSX.utils.sheet_add_aoa(ws,[['Totales incluidos en cálculo']],{origin:{r,c:0}});
   for(const c of monetarias){const col=XLSX.utils.encode_col(c);ws[XLSX.utils.encode_cell({r,c})]={t:'n',v:rows.reduce((s,row)=>s+(row[13]==='Sí'?Number(row[c]||0):0),0),f:`SUMIF(N6:N${5+rows.length},"Sí",${col}6:${col}${5+rows.length})`,z:'"$"#,##0.00;[Red]("$"#,##0.00)'};}
   ws['!ref']=XLSX.utils.encode_range({s:{r:0,c:0},e:{r,c:ancho-1}});
  }
  XLSX.utils.book_append_sheet(wb,ws,nombre);
 }
 function resumen(){hoja('Cálculo IVA PAC',TITULOS.liquidacion,['Renglón','Monto USD'],RENGLONES.map(([k,v])=>[v,Number(totales[k]||0)/100]),[1]);}
 function seccion(k){const s=datosSeccion(k,documentos,datos,errores);hoja(HOJAS[k]||'Control anexos',TITULOS[k],s.headers,s.rows,s.monetarias,['compras','ccf','fcf'].includes(k));}
 function ajustes(){hoja('Ajustes',TITULOS.ajustes,['Descripción','Monto USD','Soporte'],AJUSTES.map(([k,label])=>[label,Number(datos.ajustes?.[k]?.monto||0),datos.ajustes?.[k]?.soporte||'']),[1]);}
 if(tab==='liquidacion'){resumen();for(const k of ['compras','ccf','fcf','renta','complementos'])seccion(k);ajustes();}
 else{if(tab==='ajustes')ajustes();else seccion(tab);resumen();}
 if(['liquidacion','renta'].includes(tab))hoja('F14 manual detalle','Detalle manual F14',['Período','Nombre','NIT / NIF','DUI','Domicilio','País MH','Código ingreso',...MONTOS_F14.map(([,label])=>label),'Operación','Clasificación','Sector','Costo / gasto','Origen','Referencia','Estado'],(datos.renta_manuales||[]).map(r=>[r.periodo,r.nombre,r.nit,r.dui,r.domicilio,r.pais,r.codigo_renta,...MONTOS_F14.map(([k])=>r.anulado?0:r[k]/100),r.operacion,r.clasificacion,r.sector,r.costo,r.origen,r.referencia,r.anulado?'Anulado':'Vigente']),MONTOS_F14.map((_,i)=>i+7));
 wb.Props={Title:`${TITULOS[tab]||TITULOS.liquidacion} ${periodo}`,Company:nombreEmpresa(empresa),Subject:'Reporte fiscal de trabajo'};
 return wb;
}
export function exportarExcelFiscal(options){XLSX.writeFile(crearExcelFiscal(options),`Tributos_${options.tab||'liquidacion'}_${options.periodo}.xlsx`);}
