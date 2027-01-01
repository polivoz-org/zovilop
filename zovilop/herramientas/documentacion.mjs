// Los bloques que se escriben solos, entre sus marcas:
//
// - en `pruebas/README.md`, la tabla de todas las comprobaciones («Todas, una
//   por una»), con la primera frase de la cabecera de cada una, y las que pide
//   un PR según lo que toca (`herramientas/seleccion.mjs`);
// - el índice de los documentos que lo llevan (`CON_INDICE`);
// - en el README de la raíz y en el del proyecto, qué es Zovilop: el epígrafe y
//   la descripción de `index.html`, que `concordancia` ata a la portada, al
//   manifiesto web y a lo que enseña un enlace compartido;
// - en el README de la raíz, las órdenes de arranque del README del proyecto;
// - en el del proyecto, qué decide cada módulo del servicio («Dónde está cada
//   regla»), como lo dice la cabecera de `src/services/polivoz.service.ts`;
// - en `index.html`, los valores del aparato que aplica su guion de arranque;
// - en `diseno/estilo.md`, las bandas de cada género y los documentos que lo
//   forman (`herramientas/estilo.mjs`).
//
// `compila` los calcula con estas mismas funciones y exige que coincidan. Esta
// orden los reescribe:
//
//   npm run documentacion
//
// Solo toca lo que va entre las marcas, y dice qué documentos reescribió. Al
// cargarse como módulo no hace nada: lo importa `compila`.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { comprobacionesDe } from '../pruebas/comun.mjs';
import { anclaDeGitHub } from '../src/components/manuales.ts';
import { leidoDelTitulo } from '../src/components/secciones-del-manual.ts';
import { enumeracion } from '../src/services/nucleo.ts';
import { APAGADO, CLAVES_DEL_APARATO, COLOR_BARRA, FUNDIDO_DEL_TEMA_MS, LETRAS, TEMA_GUARDADO } from '../src/components/ui/aparato.ts';
import { leerArgumentos, parar } from './argumentos.mjs';
import { CRITICAS, REGLAS } from './seleccion.mjs';
import { documentosDeCadaGenero, enRenglones, tablaDeBandas } from './estilo.mjs';
export { enRenglones };

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PRUEBAS = join(RAIZ, 'pruebas');

// Los documentos con índice, desde la raíz del proyecto: los README del
// repositorio, del proyecto, de las comprobaciones y de los manuales,
// `funcionamiento.md` y la guía de auditoría. El de los manuales, para
// GitHub: la aplicación lo salta y pinta el suyo desde los títulos
// (`documentoDelManual`).
export const CON_INDICE = ['../README.md', 'README.md', 'funcionamiento.md', 'pruebas/README.md', 'manuales/README.md', 'auditoria.md'];

// La primera frase del bloque de comentario que encabeza un fichero, cortada en
// el primer punto y no en el primer salto: hay cabeceras de dos renglones.
export function primeraFrase(texto) {
  const bloque = [];
  for (const l of texto.split('\n')) {
    if (/^\s*$/.test(l) && !bloque.length) continue;
    if (!/^\s*\/\//.test(l)) break;
    bloque.push(l.replace(/^\s*\/\/\s?/, ''));
  }
  const parrafo = bloque.join(' ').trim();
  return (parrafo.match(/^(.+?\.)(\s|$)/) || [, parrafo])[1];
}

// La tabla de todas las comprobaciones, una por renglón y por orden alfabético.
export function tablaDeComprobaciones(carpeta = PRUEBAS) {
  const filas = comprobacionesDe(carpeta)
    .map(f => `| \`${f.replace('.mjs', '')}\` | ${primeraFrase(readFileSync(join(carpeta, f), 'utf8'))} |`);
  return ['| Comprobación | De qué va |', '|---|---|', ...filas].join('\n');
}

// El ancla de GitHub de un título: la regla del manual (`anclaDeGitHub`, en
// `manuales.ts`) sobre el texto que se lee de él (`leidoDelTitulo`), sin el
// destino de un enlace, el texto de una imagen ni lo que una entidad escribe en
// bruto. Las tildes se conservan: `#ejecución-local`.
export const rotulo = (titulo) => anclaDeGitHub(leidoDelTitulo(titulo));

// El índice de un README: sus apartados de segundo y tercer nivel, sin contar
// los que estén dentro del propio índice.
export function indiceDe(texto) {
  const sinIndice = texto.replace(/<!-- indice:inicio -->[\s\S]*?<!-- indice:fin -->/, '');
  return [...sinIndice.matchAll(/^(#{2,3}) (.+)$/gm)]
    .map(m => `${'  '.repeat(m[1].length - 2)}- [${m[2]}](#${rotulo(m[2])})`).join('\n');
}

// Las órdenes de arranque, para empezar sin abrir otro fichero: las de
// «Ejecución local», del README del proyecto, tras entrar en su carpeta, en tres
// tramos: su primer bloque, que sirve la aplicación y basta para verla; el
// bloque de `npm run rapidas`, que la comprueba deprisa, sin navegador ni
// servidor; y, del bloque de `npm run pruebas`, las órdenes hasta esa, que
// piden un navegador y otra terminal. Lo demás se lee allí. `undefined` si no
// las encuentra. La primera frase dice de dónde sale el código y en qué carpeta
// se está: la del repositorio y la de la aplicación se llaman igual.
export const VERLA = enRenglones('Para ver la DEMO en tu ordenador, con el código ya descargado (`git clone` o el ZIP que da GitHub) y desde la carpeta de este README:');
export const SIN_NAVEGADOR = 'Para comprobarla deprisa, sin navegador ni servidor:';
export const COMPROBARLA = 'Y con un navegador, en otra terminal y con la aplicación servida:';
// La orden que entra en la carpeta, con su comentario encima, como las de
// «Ejecución local».
export const ENTRAR = '# la carpeta de la aplicación\ncd zovilop';
export function arranqueDe(readme) {
  const seccion = readme.split(/^## /m).find((t) => t.startsWith('Ejecución local')) ?? '';
  const bloques = [...seccion.matchAll(/```bash\n([\s\S]*?)\n```/g)].map((m) => m[1].split('\n'));
  const [ver] = bloques;
  const rapidas = bloques.filter((b) => b.some((l) => /^npm run rapidas\b/.test(l)));
  const comprobar = bloques.find((b) => b.some((l) => /^npm run pruebas\b/.test(l)));
  const hasta = comprobar?.findIndex((l) => /^npm run pruebas\b/.test(l)) ?? -1;
  if (!ver?.some((l) => /^npm run dev\b/.test(l)) || rapidas.length !== 1 || hasta < 0) return undefined;
  const bloque = (ordenes) => ['```bash', ENTRAR, ...ordenes, '```'];
  return [VERLA, '', ...bloque(ver), '', SIN_NAVEGADOR, '', ...bloque(rapidas[0]), '',
    COMPROBARLA, '', ...bloque(comprobar.slice(0, hasta + 1))].join('\n');
}

// Los módulos del servicio y lo que decide cada uno, como los enumera la
// cabecera de la fachada (`polivoz.service.ts`): un renglón por módulo, con su
// nombre tras tres espacios, y los que siguen, más sangrados, continúan su
// descripción. `compila` exige que la cabecera nombre todos los módulos que
// hay; la tabla del README da su descripción con mayúscula inicial y punto.
export const SERVICIO = join(RAIZ, 'src', 'services', 'polivoz.service.ts');
export function modulosDe(fuente) {
  const cabecera = fuente.slice(0, Math.max(0, fuente.search(/^import /m)));
  const modulos = [];
  for (const l of cabecera.split('\n')) {
    const nuevo = l.match(/^\/\/ {3}([\w-]+\.ts)\s+(\S.*)$/);
    const sigue = l.match(/^\/\/ {4,}(\S.*)$/);
    if (nuevo) modulos.push([nuevo[1], nuevo[2].trim()]);
    else if (sigue && modulos.length) modulos.at(-1)[1] += ' ' + sigue[1].trim();
    else if (modulos.length) break;
  }
  return modulos;
}
export function tablaDeModulos(servicio = readFileSync(SERVICIO, 'utf8')) {
  const filas = modulosDe(servicio).map(([m, que]) => `| \`${m}\` | ${que[0].toUpperCase()}${que.slice(1)}. |`);
  return ['| Módulo | Qué decide |', '|---|---|', ...filas].join('\n');
}

// Qué es Zovilop, para abrir los README: el epígrafe del título de `index.html`
// (lo que va tras la raya, el mismo que abre la portada) y su descripción, la
// misma que la portada, el manifiesto web y Open Graph. `undefined` si la
// página no los lleva.
export function definicionDe(pagina) {
  const epigrafe = (pagina.match(/<title>[^<]*? — ([^<]+)<\/title>/) || [])[1];
  const descripcion = (pagina.match(/<meta name="description" content="([^"]+)">/) || [])[1];
  return epigrafe && descripcion ? enRenglones(`**${epigrafe}.** ${descripcion}`) : undefined;
}

// Unas comprobaciones nombradas en una frase («`a`, `b` y `c`.»), en renglones
// de hasta ochenta columnas con la sangría de su sitio: van dentro de una lista
// del README. Las de la selección de un PR salen de `herramientas/seleccion.mjs`:
// los recorridos críticos y las que añade un PR que toca el servicio.
export const enumeradas = (nombres, sangria = '') => enRenglones(enumeracion(nombres.map(n => `\`${n}\``)) + '.', sangria);
export const SELECCION = {
  criticas: () => enumeradas(CRITICAS, '  '),
  'del-servicio': () => enumeradas(REGLAS.find(r => r.ficheros.test('zovilop/src/services/votacion.ts')).pide, '    ')
};

// Los valores del aparato que el guion de arranque de `index.html` aplica antes
// del primer pintado, como los define `aparato.ts`. Es un guion clásico, que no
// puede importar: los lleva escritos, con la sangría de su bloque.
const literal = (v) => typeof v === 'number' ? String(v)
  : typeof v === 'string' ? `'${v.replace(/[\\']/g, '\\$&')}'`
  : `{ ${Object.entries(v).map(([k, x]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : literal(k)}: ${literal(x)}`).join(', ')} }`;
export function valoresDelArranque() {
  const valores = {
    CLAVES: CLAVES_DEL_APARATO,
    TEMA_GUARDADO,
    APAGADO,
    ESCALAS: Object.fromEntries(LETRAS.filter(l => l.escala).map(l => [l.valor, l.escala])),
    COLOR_BARRA,
    FUNDIDO_DEL_TEMA_MS
  };
  return Object.entries(valores).map(([nombre, v]) => `      const ${nombre} = ${literal(v)};`).join('\n');
}

// Lo que va entre las marcas `<!-- marca:inicio -->` y `<!-- marca:fin -->` (en
// un guion, `// marca:inicio` y `// marca:fin`), o `undefined` si no las lleva;
// y el texto con el bloque cambiado. La marca del cierre puede ir sangrada,
// dentro de una lista o de un bloque.
const marcaDe = (marca, lado) => `(?:<!-- ${marca}:${lado} -->|// ${marca}:${lado})`;
export const bloqueDe = (texto, marca) =>
  (texto.match(new RegExp(`${marcaDe(marca, 'inicio')}\\n([\\s\\S]*?)\\n[ \\t]*${marcaDe(marca, 'fin')}`)) || [])[1];
const conBloque = (texto, marca, contenido) =>
  texto.replace(new RegExp(`(${marcaDe(marca, 'inicio')}\\n)[\\s\\S]*?(\\n[ \\t]*${marcaDe(marca, 'fin')})`), (_, a, z) => a + contenido + z);

if (import.meta.main) {
  // No admite argumentos: con cualquiera se detiene antes de empezar.
  leerArgumentos({});
  const leer = (rel) => readFileSync(join(RAIZ, rel), 'utf8');
  const definicion = definicionDe(leer('index.html')), arranque = arranqueDe(leer('README.md'));
  if (definicion === undefined) parar('`index.html` no lleva su título con el epígrafe ni su descripción.', 1);
  if (arranque === undefined) parar('«Ejecución local», en el README del proyecto, no tiene las órdenes de arranque.', 1);
  // Cada documento, desde la raíz del proyecto, con lo que va entre cada una de
  // sus marcas; y el índice, en los que lo llevan.
  const bloques = {
    '../README.md': { definicion: () => definicion, arranque: () => arranque },
    'README.md': { definicion: () => definicion, modulos: () => tablaDeModulos() },
    'pruebas/README.md': { comprobaciones: () => tablaDeComprobaciones(), ...SELECCION },
    'index.html': { aparato: valoresDelArranque },
    'diseno/estilo.md': { bandas: tablaDeBandas, generos: documentosDeCadaGenero }
  };
  for (const rel of CON_INDICE) bloques[rel] = { ...bloques[rel], indice: indiceDe };
  const cambiados = [];
  for (const [rel, suyos] of Object.entries(bloques)) {
    const antes = leer(rel);
    let texto = antes;
    for (const [marca, contenido] of Object.entries(suyos)) {
      if (bloqueDe(texto, marca) === undefined) parar(`${rel} no lleva las marcas de «${marca}».`, 1);
      texto = conBloque(texto, marca, contenido(texto));
    }
    if (texto !== antes) { writeFileSync(join(RAIZ, rel), texto); cambiados.push(rel); }
  }
  console.log(cambiados.length ? `Reescritos: ${cambiados.join(', ')}.` : 'Nada que reescribir: los bloques ya están al día.');
}
