// El icono de la pantalla de inicio de iOS, `public/icono-180.png`, pintado
// desde `public/icono.svg`.
//
// Hasta iOS 18, Safari no pone un SVG en la pantalla de inicio: pide el PNG
// del `apple-touch-icon` de `index.html`. Se pinta a 180 px, el tamaño del que
// iOS saca los demás, en un lienzo de Chromium, como hace `ajustes` al
// compararlo con el SVG. Si cambia el dibujo, `ajustes` falla y esta
// herramienta rehace el PNG.
//
//   node herramientas/icono.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromiumDeLaMaquina } from '../pruebas/comun.mjs';
import { leerArgumentos } from './argumentos.mjs';

// No admite argumentos: con cualquiera se detiene antes de empezar.
leerArgumentos({});

const PUBLICO = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const LADO = 180;

const { chromium } = await import('playwright');
const navegador = await chromium.launch({ executablePath: chromiumDeLaMaquina(chromium) });
const pagina = await navegador.newPage();
const png = await pagina.evaluate(async ([svg, lado]) => {
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  await img.decode();
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = lado;
  lienzo.getContext('2d').drawImage(img, 0, 0, lado, lado);
  return lienzo.toDataURL('image/png');
}, [readFileSync(join(PUBLICO, 'icono.svg'), 'utf8'), LADO]);
await navegador.close();

writeFileSync(join(PUBLICO, 'icono-180.png'), Buffer.from(png.split(',')[1], 'base64'));
console.log(`public/icono-180.png: ${LADO} px, pintado desde public/icono.svg.`);
