// Las imágenes que enseñan la DEMO fuera de ella, y que por eso se versionan:
// las tres del README de la raíz, que dejan ver la aplicación sin instalarla
// (la portada con su duelo jugado, la sala de votación con una contribución
// elegida y el libro de Comparaciones de un comicio concluido), y la tarjeta
// que acompaña a un enlace compartido (`og:image`, en `index.html`).
//
//   node herramientas/imagenes.mjs
//
// Necesita la aplicación servida (`npm run dev`). Las saca `capturas.mjs` en
// carpetas de `capturas/`, que no se versiona, con su reloj, su azar y su
// lengua fijos, en tema claro y solo lo que cabe en la ventana (`--ventana`).
// Después las copia a su sitio: las del README, a `imagenes/`, fuera de
// `public/`, para que no viajen en el paquete que se publica; la tarjeta, que
// sí se publica, a `public/`. Si se quedan atrás, `compila` solo lo nota en sus
// medidas: conviene rehacerlas cuando cambia lo que fotografían.
//
// Al cargarse como módulo no hace nada: `compila` importa la lista para exigir
// que cada imagen exista y que el README y la página citen las que hay.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerArgumentos, parar } from './argumentos.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// Cada imagen: el escenario de `capturas.mjs`, el ancho con que se versiona y
// dónde, desde la carpeta del proyecto. Las del README son la ventana de
// 1400 × 900, tal cual, salvo la de la portada, que pide otra más alta
// (`ventana`), de 1400 × 1010: en ella cabe el duelo jugado con lo que deja su
// voto, hasta el final de su renglón. La tarjeta mide 1200 × 630 y sale de una
// ventana de 1640 × 861, reducida a su ancho: es la más estrecha de su
// proporción en la que cabe el duelo entero, hasta el pie de sus papeletas. En
// una menor, el borde las cortaría por la mitad.
export const IMAGENES = [
  { escenario: 'portada-jugada', ancho: 1400, ventana: { ancho: 1400, alto: 1010 }, destino: 'imagenes/portada.png' },
  { escenario: 'votar-elegida', ancho: 1400, destino: 'imagenes/votacion.png' },
  { escenario: 'auditoria-comparaciones', ancho: 1400, destino: 'imagenes/comparaciones.png' },
  { escenario: 'portada', ancho: 1200, ventana: { ancho: 1640, alto: 861 }, destino: 'public/tarjeta.png' }
];

if (import.meta.main) {
  // No admite argumentos: con cualquiera se detiene antes de empezar.
  leerArgumentos({});
  // El ancho de la ventana de la que sale cada imagen: el de la que pide
  // (`ventana`) o, si no pide ninguna, el suyo.
  const deVentana = (i) => i.ventana?.ancho ?? i.ancho;
  // Una tanda de `capturas.mjs` para las que salen de la ventana de siempre y
  // otra por cada una que pide la suya, con su alto y el ancho de su foto.
  const tandas = [
    { carpeta: 'capturas/imagenes', imagenes: IMAGENES.filter((i) => !i.ventana), medidas: [] },
    ...IMAGENES.filter((i) => i.ventana).map((i, n) => (
      { carpeta: `capturas/imagenes-${n + 1}`, imagenes: [i], medidas: ['--alto', String(i.ventana.alto), '--foto', String(i.ancho)] }))
  ];
  for (const t of tandas) {
    const capturas = spawnSync(process.execPath, [join(RAIZ, 'herramientas', 'capturas.mjs'),
      '--solo', [...new Set(t.imagenes.map((i) => i.escenario))].join(','),
      '--temas', 'claro',
      '--anchos', [...new Set(t.imagenes.map(deVentana))].join(','),
      '--ventana', ...t.medidas, '--salida', t.carpeta], { cwd: RAIZ, stdio: 'inherit' });
    if (capturas.status !== 0) parar(`\`capturas.mjs\` no acabó bien (${capturas.status ?? capturas.signal}): no se copia nada.`, 1);
  }
  const origen = (t, i) => join(RAIZ, t.carpeta, `${i.escenario}--claro--${deVentana(i)}.png`);
  const sacadas = tandas.flatMap((t) => t.imagenes.map((i) => ({ i, de: origen(t, i), carpeta: t.carpeta })));
  const faltan = sacadas.filter((s) => !existsSync(s.de));
  if (faltan.length) parar(`Faltan capturas: ${faltan.map((s) => `${s.i.escenario} a ${deVentana(s.i)}, en ${s.carpeta}/`).join('; ')}. No se copia nada.`, 1);
  for (const { i, de } of sacadas) {
    const destino = join(RAIZ, i.destino);
    mkdirSync(dirname(destino), { recursive: true });
    copyFileSync(de, destino);
    console.log(`${relative(RAIZ, destino)}: «${i.escenario}», a ${i.ancho} px${i.ventana ? `, de una ventana de ${i.ventana.ancho} × ${i.ventana.alto}` : ''}.`);
  }
}
