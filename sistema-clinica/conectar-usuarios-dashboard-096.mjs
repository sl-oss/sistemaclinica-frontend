import fs from 'node:fs';
import path from 'node:path';
const target=path.resolve('src/modules/dashboard/DashboardInicioPage.jsx');
if(!fs.existsSync(target))throw Error('Ejecutá desde sistema-clinica, donde están src y package.json.');
const old=fs.readFileSync(target,'utf8');
if(old.includes('ATLAS_USUARIOS_DASHBOARD_096')){console.log('Usuarios y permisos ya está conectado al dashboard.');process.exit(0);}
const anchor='if (pantallaActiva === "dashboard") {';
if(!old.includes(anchor)||!old.includes('const renderPantalla = () => {'))throw Error('Dashboard no reconocido: no se modificó ningún archivo.');
if(!fs.existsSync(path.resolve('src/UsuariosAccesos.jsx')))throw Error('Copiá primero los componentes del paquete 096.');
let next='// ATLAS_USUARIOS_DASHBOARD_096\nimport UsuariosDashboard096 from "../../UsuariosAccesos";\n'+old;
next=next.replace(anchor,'if (pantallaActiva === "usuarios") {\n      return <UsuariosDashboard096 />;\n    }\n\n    '+anchor);
const backup=target+'.antes-conexion-usuarios-'+Date.now()+'.bak';
fs.copyFileSync(target,backup);fs.writeFileSync(target,next);
console.log('Usuarios y permisos conectado al dashboard. Reiniciá Vite y volvé a entrar.');
