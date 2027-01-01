// Un servidor estático: sirve una carpeta tal cual, como la serviría el sitio
// donde se publique, con las cabeceras de su `_headers` y, para lo que no
// existe, su `404.html`. A diferencia de `ng serve` (también con
// `--configuration=production`), no apaga la política de seguridad ni añade
// nada.
//
//   node herramientas/estatico.mjs                  `dist`, en su puerto (`PUERTO`)
//   node herramientas/estatico.mjs <carpeta> <puerto>
//
// `npm run preview` compila con `npm run build` y sirve `dist` con él. Lo usa
// también `paquete`, que recorre el paquete servido así.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parar } from './argumentos.mjs';

// El puerto de `npm run preview`, el que cuenta el README.
export const PUERTO = 4320;

// La carpeta que se sirve de una compilación: la del navegador (`browser/`),
// donde Angular deja todo cuando la salida se pide a mano, o la propia carpeta.
// `null` si ninguna lleva `index.html`. La piden `npm run preview` y la
// compilación de producción de las comprobaciones (`compilarProduccion`).
export const carpetaServible = (carpeta) =>
  [join(carpeta, 'browser'), carpeta].find(d => existsSync(join(d, 'index.html'))) ?? null;

// El tipo sale de la extensión.
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.woff2': 'font/woff2', '.woff': 'font/woff'
};

// Las cabeceras de cada ruta, del `_headers` de la carpeta: una ruta, o su
// principio si acaba en «*», y debajo, sangradas, las suyas.
function cabecerasDe(base) {
  const fichero = join(base, '_headers'), reglas = [];
  for (const renglon of existsSync(fichero) ? readFileSync(fichero, 'utf8').split('\n') : []) {
    const [, nombre, valor] = renglon.match(/^\s+([\w-]+):\s*(.+)$/) ?? [];
    if (nombre) reglas.at(-1).cabeceras[nombre] = valor;
    else if (renglon.startsWith('/')) reglas.push({ de: renglon.trim(), cabeceras: {} });
  }
  return (ruta) => Object.assign({}, ...reglas.filter(({ de }) => de.endsWith('*') ? ruta.startsWith(de.slice(0, -1)) : ruta === de).map((r) => r.cabeceras));
}

// Sirve `raiz` en `puerto` (0: el que dé el sistema) y devuelve el servidor ya
// escuchando. Lo que no existe, o queda fuera de la carpeta, es un 404.
export async function servirEstatico(raiz, puerto = 0, anfitrion = '127.0.0.1') {
  const base = resolve(raiz), cabeceras = cabecerasDe(base);
  const servidor = createServer((peticion, respuesta) => {
    let ruta;
    try { ruta = decodeURIComponent(new globalThis.URL(peticion.url, 'http://paquete').pathname); }
    catch { respuesta.writeHead(400).end(); return; }
    const fichero = normalize(join(base, ruta === '/' ? 'index.html' : ruta));
    if (!fichero.startsWith(base + sep) || !existsSync(fichero) || statSync(fichero).isDirectory()) {
      const pagina = join(base, '404.html');
      respuesta.writeHead(404, { 'Content-Type': TIPOS['.html'], ...cabeceras(ruta) });
      respuesta.end(existsSync(pagina) ? readFileSync(pagina) : '');
      return;
    }
    respuesta.writeHead(200, { 'Content-Type': TIPOS[extname(fichero)] ?? 'application/octet-stream', ...cabeceras(ruta) });
    respuesta.end(readFileSync(fichero));
  });
  await new Promise(listo => servidor.listen(puerto, anfitrion, listo));
  return servidor;
}

// Solo como orden, no al importarlo (`paquete` lo importa).
if (import.meta.main) {
  const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
  const carpeta = resolve(process.argv[2] ?? join(RAIZ, 'dist'));
  const puerto = Number(process.argv[3] ?? PUERTO);
  const raiz = carpetaServible(carpeta);
  if (!raiz) parar(`No hay un \`index.html\` en ${carpeta}: compila antes con \`npm run build\`.`, 1);
  const servidor = await servirEstatico(raiz, puerto, 'localhost');
  console.log(`Sirviendo ${raiz} en http://localhost:${servidor.address().port}/`);
}
