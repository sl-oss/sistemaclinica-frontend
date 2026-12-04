import {build} from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const backend=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const shared=path.resolve(backend,'../src/shared/documentos');
const css=await fs.readFile(path.join(shared,'FacturaDTE.css'),'utf8');
await fs.mkdir(path.join(backend,'generated'),{recursive:true});
await build({
 absWorkingDir:backend,
 stdin:{resolveDir:backend,sourcefile:'documento-template.jsx',loader:'jsx',contents:`import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import FacturaDTE,{DocumentoPie} from ${JSON.stringify(path.join(shared,'FacturaDTE.jsx'))};export {normalizarDocumento} from ${JSON.stringify(path.join(shared,'normalizarDocumento.js'))};export const css=${JSON.stringify(css)};export const renderDocumento=modelo=>renderToStaticMarkup(React.createElement(FacturaDTE,{dte:modelo}));export const renderPie=modelo=>renderToStaticMarkup(React.createElement(DocumentoPie,{dte:modelo}));`},
 outfile:path.join(backend,'generated/documento-template.mjs'),bundle:true,platform:'node',format:'esm',jsx:'automatic',loader:{'.css':'empty'},
 // Resuelve las librerías instaladas en backend aunque el JSX esté en src/shared.
 nodePaths:[path.join(backend,'node_modules')],packages:'external',
});
console.log('Plantilla PDF compilada desde FacturaDTE.jsx y FacturaDTE.css.');
