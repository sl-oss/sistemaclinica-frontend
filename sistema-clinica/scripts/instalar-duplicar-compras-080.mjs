import fs from 'node:fs';import path from 'node:path';
const root=process.cwd();const candidates=[path.join(root,'src/modules/compras/pages/FacturasProveedorPage.jsx'),path.join(root,'../src/modules/compras/pages/FacturasProveedorPage.jsx')];const target=candidates.find(p=>fs.existsSync(p));
if(!target)throw Error('Ejecutá este instalador desde la raíz sistema-clinica o desde backend-dte.');
let s=fs.readFileSync(target,'utf8');
if(s.includes('ATLAS_DUPLICAR_COMPRA_080')){console.log('Duplicar factura ya está instalado.');process.exit(0);}
const action='const actions = [',anchor='  const openInvoice =';
if(s.split(action).length!==2||s.split(anchor).length!==2||!s.includes('setEditing')||!s.includes('setWorkingId'))throw Error('La página de compras no coincide con el formato esperado. No se modificó ningún archivo.');
const imports="import {useRef as useDuplicarCompraRef} from 'react';\nimport {prepararDuplicadoCompra} from '../services/duplicarFacturaProveedorService';\n";
const handler=`  // ATLAS_DUPLICAR_COMPRA_080: preparar copia comercial sin datos fiscales ni pagos.
  const duplicandoCompraRef=useDuplicarCompraRef(false),empresaDuplicadoRef=useDuplicarCompraRef(empresaId);
  empresaDuplicadoRef.current=empresaId;
  const duplicarCompra=async row=>{
    if(duplicandoCompraRef.current||!empresaId)return;
    const empresaSolicitud=empresaId;duplicandoCompraRef.current=true;setWorkingId(row.id);setMessage('');
    try{const copia=await prepararDuplicadoCompra(empresaSolicitud,row.id);
      if(empresaDuplicadoRef.current!==empresaSolicitud)return;
      setEditing(copia);setView('form');
      setMessage('Copia preparada en borrador. Revisá los datos y guardá para crear la nueva factura.');
    }catch(e){if(empresaDuplicadoRef.current===empresaSolicitud)setMessage(e.message||'No se pudo duplicar la factura.');}
    finally{duplicandoCompraRef.current=false;if(empresaDuplicadoRef.current===empresaSolicitud)setWorkingId(null);}
  };
`;
s=imports+s.replace(anchor,handler+anchor).replace(action,action+`\n          {key:'duplicate_080',label:'Duplicar factura',icon:'⧉',disabled:busy,onClick:()=>duplicarCompra(row)},`);
const backup=target+'.antes-080.bak';if(fs.existsSync(backup))throw Error('Ya existe el respaldo antes-080. Revisá la instalación previa; no se sobrescribió.');
fs.writeFileSync(backup,fs.readFileSync(target));fs.writeFileSync(target,s);console.log('Duplicar factura agregado a las acciones de Compras. Reiniciá Vite.');
