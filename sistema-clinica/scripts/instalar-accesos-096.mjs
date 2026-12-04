import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd(), plans=[];
function edit(file,fn){const p=path.join(root,file);if(!fs.existsSync(p))throw Error('Falta '+file+'. Ejecutá desde la raíz del frontend.');const old=fs.readFileSync(p,'utf8'),next=fn(old);if(next!==old)plans.push({p,old,next});}
// El script solo parchea puntos conocidos. No reemplaza módulos comerciales ni de contabilidad.
edit('src/routes/AppRouter.jsx',s=>{
 if(s.includes('ATLAS_ACCESOS_096'))return s;
 if(!s.includes('membresias?.some((m) => m.rol === "super_owner")'))throw Error('AppRouter no reconocido. No se modificó ningún archivo.');
 s='// ATLAS_ACCESOS_096\nimport { sesion096 } from "../modules/accesos096/accesosService";\n'+s;
 s=s.replace('if (membresias?.some((m) => m.rol === "super_owner")) {','const acceso096 = await sesion096().catch(() => null);\n    if (acceso096?.superowner === true) {');
 // El login ya no consulta las invitaciones antiguas. Las nuevas usan ?acceso= y email autenticado.
 s=s.replace('const invitacionPendiente = await cargarInvitacionPorEmail(usuario.email);','const invitacionPendiente = null; // Sustituido por Invitacion096');
 return s;
});
edit('src/App.jsx',s=>{
 if(s.includes('ATLAS_ACCESOS_096'))return s;
 if(!s.includes('<AppShell'))throw Error('App.jsx no reconocido. No se modificó ningún archivo.');
 s='// ATLAS_ACCESOS_096\nimport Invitacion096 from "./modules/accesos096/Invitacion096";\n'+s;
 const rx=/<AppShell\s*\/>/;if(!rx.test(s))throw Error('AppShell tiene props no previstas. No se modificó ningún archivo.');
 return s.replace(rx,'<Invitacion096><AppShell /></Invitacion096>');
});
edit('src/modules/dashboard/DashboardInicioPage.jsx',s=>{
 if(s.includes('ATLAS_ACCESOS_096'))return s;
 if(!s.includes('const renderPantalla = () => {')||!s.includes('setModulos([...new Set([...modulosPorEmpresa.flat(), "firma_electronica"])]);'))throw Error('DashboardInicioPage no reconocido. No se modificó ningún archivo.');
 s='// ATLAS_ACCESOS_096\n'+s;
 s=s.replace('localStorage.getItem("rol") || "owner"','localStorage.getItem("rol") || "colaborador"');
 s=s.replace('setModulos([...new Set([...modulosPorEmpresa.flat(), "firma_electronica"])]);','setModulos([...new Set(modulosPorEmpresa.flat())]);');
 s=s.replace('setModulos([...new Set([...resultados.flat(), "firma_electronica"])]);','setModulos([...new Set(resultados.flat())]);');
 s=s.replace('const renderPantalla = () => {',`const renderPantalla = () => {
    const modulo096 = pantallaActiva?.startsWith('contabilidad_') ? 'contabilidad' : pantallaActiva?.startsWith('montekido_') ? 'montekido' : pantallaActiva;
    if (modulo096 && modulo096 !== 'dashboard' && !modulos.includes(modulo096)) return <div role="alert" style={{padding:24}}>No tenés acceso a este módulo en las empresas seleccionadas.</div>;
`);
 return s;
});
edit('src/modules/auth/RegisterPage.jsx',s=>{
 if(s.includes('ATLAS_ACCESOS_REGISTRO_096'))return s;
 if(!s.includes('data: { nombre },'))throw Error('RegisterPage no reconocido. No se modificó ningún archivo.');
 s='// ATLAS_ACCESOS_REGISTRO_096\n'+s;
 s=s.replace('data: { nombre },',`data: { nombre },
        ...(new URLSearchParams(window.location.search).has('acceso') ? {emailRedirectTo: window.location.origin + window.location.pathname + window.location.search} : {}),`);
 s=s.replace('Después de registrarte podrás elegir un plan y crear tu empresa.','Confirmá tu correo y abrí el enlace de invitación para acceder a las empresas autorizadas.');
 return s;
});
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
for(const x of plans){const rel=path.relative(root,x.p);const bak=path.join(root,'respaldos-accesos096',stamp,rel);fs.mkdirSync(path.dirname(bak),{recursive:true});fs.writeFileSync(bak,x.old);}
for(const x of plans)fs.writeFileSync(x.p,x.next);
console.log(`Integración 096: ${plans.length} archivos adaptados. Reiniciá Vite después de instalar los SQL en orden.`);
