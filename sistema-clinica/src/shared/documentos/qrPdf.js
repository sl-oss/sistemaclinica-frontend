import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {QRCodeSVG} from 'qrcode.react';

// Rasteriza los trazos del QR directamente: no carga imágenes SVG ni URLs blob.
export function qrPng(value){
 const svg=renderToStaticMarkup(createElement(QRCodeSVG,{
  value:String(value),size:320,level:'M',marginSize:4,
  bgColor:'#FFFFFF',fgColor:'#000000',
 }));
 const box=svg.match(/viewBox="0 0 ([0-9.]+) ([0-9.]+)"/);
 if(!box)throw Error('No se pudo obtener la geometría del QR.');
 const width=Number(box[1]),height=Number(box[2]);
 if(!(width>0&&height>0))throw Error('El tamaño del QR es inválido.');
 const canvas=document.createElement('canvas');
 // Módulos enteros para mantener los bordes nítidos y facilitar la lectura.
 const scale=Math.max(4,Math.ceil(320/Math.max(width,height)));
 canvas.width=width*scale;canvas.height=height*scale;
 const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('El navegador no permite generar la imagen del QR.');
 ctx.fillStyle='#FFFFFF';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.scale(scale,scale);
 const paths=[...svg.matchAll(/<path\b([^>]*)>/g)];
 let painted=0;
 for(const [,attributes] of paths){
  const d=attributes.match(/\bd="([^"]+)"/);
  if(!d)continue;
  const fill=attributes.match(/\bfill="([^"]+)"/)?.[1]||'#000000';
  if(fill==='none')continue;
  ctx.fillStyle=fill;ctx.fill(new Path2D(d[1]));painted++;
 }
 if(!painted)throw Error('No se encontraron los trazos del QR.');
 return canvas.toDataURL('image/png');
}
