// Lo que comparten los temas de `compila`: el banco de aserciones, las rutas,
// la compilación de producción (que se hace una vez, al cargar este módulo),
// el fuente de `src/` leído y sin su prosa, su árbol, los documentos y los
// guiones de Node del proyecto. No afirma nada; cada tema lo importa.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { banco, compilarProduccion, comprobacionesDe } from '../comun.mjs';

const { ok, ninguno, fin } = banco();
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// La carpeta de las comprobaciones.
const AQUI = join(RAIZ, 'pruebas');
// Lo que leen varios bloques, leído una vez:
//   - los tres README (el del proyecto, el de las comprobaciones y el de la
//     raíz) y `funcionamiento.md`;
//   - el arranque (`main.ts`), el `index.html` y la hoja de estilos;
//   - lo que npm lee del proyecto (`package.json`) y la ficha de cita que lee
//     GitHub (`CITATION.cff`);
//   - los manuales, cada uno con su nombre.
const leer = (...ruta) => readFileSync(join(RAIZ, ...ruta), 'utf8');
const conSuTexto = (...carpeta) => (f) => [f, leer(...carpeta, f)];
// Un texto de corrido, para buscar en él una frase que su fichero puede partir
// en dos renglones.
const deCorrido = (texto) => texto.replace(/\s+/g, ' ');
const readme = leer('README.md');
const funcionamiento = leer('funcionamiento.md');
const readmePruebas = leer('pruebas', 'README.md');
const readmeRaiz = leer('..', 'README.md');
const arranque = leer('main.ts');
const indice = leer('index.html');
const hoja = leer('src', 'styles.css');
const paqueteDeNpm = JSON.parse(leer('package.json'));
const fichaDeCita = parse(leer('..', 'CITATION.cff')) ?? {};
const manuales = readdirSync(join(RAIZ, 'manuales')).filter(f => f.endsWith('.md')).sort().map(conSuTexto('manuales'));
// Los guiones de Node del proyecto, con su texto: las comprobaciones (con
// `comun.mjs`, el ejecutor y los módulos de `compila`), las unitarias (con su
// arnés) y las herramientas. `guionesDe`, los de una de esas carpetas.
const GUIONES = [AQUI, join(AQUI, 'compila'), join(AQUI, 'tests'), join(RAIZ, 'herramientas')]
  .flatMap(d => readdirSync(d).filter(f => f.endsWith('.mjs')).map(f => [join(d, f), readFileSync(join(d, f), 'utf8')]));
const guionesDe = (carpeta) => GUIONES.filter(([r]) => dirname(r) === carpeta);
// Las comprobaciones, por orden, cada una con su texto: las que elige el
// ejecutor.
const comprobaciones = comprobacionesDe(AQUI).map(f => [f, GUIONES.find(([r]) => r === join(AQUI, f))[1]]);
// La compilación de producción (`compilarProduccion`, la de `npm run build`),
// lo que se serviría de ella, su informe y su metafile.
const { compilado: r, salida: DIST, raiz, informe, metafile } = compilarProduccion('zovilop-compila-');
const PAQUETE = raiz ?? join(DIST, 'browser');
const construido = r.status === 0;
const rutas = leer('src', 'app.routes.ts');
// El fuente de `src/`, cada fichero con su ruta, por orden; y con él, el
// `index.html`, que también pinta.
const ficheros = readdirSync(join(RAIZ, 'src'), { recursive: true }).filter(f => /\.(ts|html)$/.test(f)).sort()
  .map(f => [join(RAIZ, 'src', f), leer('src', f)]);
const ficherosConElIndice = [...ficheros, [join(RAIZ, 'index.html'), indice]];
// El texto del fuente de `src/` cuya ruta acaba así (`polivoz.service.ts`,
// `services/reglas.ts`), o nada si no hay ninguno. La ruta se escribe con
// barras, también en Windows.
const fuenteDe = (fin) => (ficheros.find(([f]) => f.replaceAll('\\', '/').endsWith(fin)) || [])[1] || '';
// Un renglón de comentario de JavaScript o TypeScript.
const esComentario = (l) => /^\s*(\/\/|\*|\/\*)/.test(l);
// El fuente sin su prosa: un comentario que cita una etiqueta no la pinta. Se
// quitan el bloque, la línea entera que empieza por barras (nunca media línea,
// por un `https://` o una cadena) y el comentario de plantilla.
const sinProsa = (texto) => texto
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^[ \t]*\/\/.*$/gm, '');
// Los renglones lógicos de un fuente, para los detectores que buscan una forma
// entera: el fuente parte las condiciones largas con el operador al principio
// del renglón siguiente (`|| rol === 'Anfitrión'`), y mirado renglón a renglón
// la forma no se vería. Se une al anterior el renglón que empieza por un
// operador seguido de espacio, o el que sigue a uno que acaba en un operador o
// en un paréntesis abierto; nunca a un comentario. Cada uno, con el índice de
// su primer renglón.
const renglonesLogicos = (texto) => {
  const logicos = [];
  for (const [i, l] of texto.split('\n').entries()) {
    const ultimo = logicos[logicos.length - 1];
    const sigue = ultimo && !esComentario(ultimo.texto)
      && (/^\s*(?:\|\||&&|\?\?|[<>]=?\s|[!=]==\s|[-+]\s)/.test(l) || /(?:\|\||&&|\?\?|[!=]==|[-+*(])\s*$/.test(ultimo.texto));
    if (sigue) ultimo.texto += ' ' + l.trim(); else logicos.push({ texto: l, i });
  }
  return logicos;
};
// El analizador de TypeScript, que lee un fuente por su árbol: una expresión
// regular tomaría por código lo que cita un texto o un comentario. El árbol de
// un fuente, cada uno de sus nodos, y el renglón en que empieza uno.
const ts = createRequire(import.meta.url)('typescript');
const arbolDe = (fichero, texto) => ts.createSourceFile(fichero, texto, ts.ScriptTarget.Latest, true);
const cadaNodo = (nodo, hacer) => { hacer(nodo); ts.forEachChild(nodo, (n) => cadaNodo(n, hacer)); };
const renglonDe = (arbol, nodo) => arbol.getLineAndCharacterOfPosition(nodo.getStart(arbol)).line + 1;
// Los miembros de la clase del servicio, en un fuente, cada uno con su nombre;
// y el que un nodo nombra de su propia clase (`this.x`, `this.#x`), si es eso.
const miembrosDelServicio = (texto) => {
  const arbol = arbolDe('polivoz.service.ts', texto);
  return (arbol.statements.find(d => ts.isClassDeclaration(d) && d.name?.text === 'PolivozService')?.members ?? [])
    .map(m => [ts.isConstructorDeclaration(m) || !m.name ? 'constructor' : m.name.getText(arbol), m]);
};
const delPropio = (n) => n && ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword ? n.name.text : null;
// Un gancho de git, o `git rebase -x`, deja en el entorno cuál es su
// repositorio, en variables que empiezan por `GIT_`. Con ellas, las órdenes de
// git de `compila` caerían en el de quien la ejecuta, también las de `flujo`,
// que confirman en uno de prueba.
for (const nombre of Object.keys(process.env)) if (nombre.startsWith('GIT_')) delete process.env[nombre];
// Los ficheros del proyecto, como los ve la CI: los que versiona git, y los
// nuevos que aún no ha añadido nadie; no lo que ignora `.gitignore` (las
// capturas, el diario de la sonda, lo suelto de cada cual), ni lo que ya no
// está en el disco. Fuera de un repositorio, el disco, sin lo que nunca es del
// proyecto. Y sus carpetas.
const DEL_PROYECTO = (() => {
  const git = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: RAIZ, encoding: 'utf8' });
  if (git.status === 0 && git.stdout) return [...new Set(git.stdout.split('\0').filter(Boolean))].map(f => join(RAIZ, f)).filter(f => existsSync(f));
  const FUERA = new Set(['node_modules', 'dist', '.angular', '.git']);
  return (function recorrer(d, out = []) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (FUERA.has(e.name)) continue;
      const p = join(d, e.name);
      if (e.isDirectory()) recorrer(p, out); else out.push(p);
    }
    return out;
  })(RAIZ);
})();
const CARPETAS_DEL_PROYECTO = [...new Set(DEL_PROYECTO.flatMap(f => {
  const partes = relative(RAIZ, dirname(f)).split(/[\\/]/).filter(Boolean);
  return partes.map((_, i) => join(RAIZ, ...partes.slice(0, i + 1)));
}))];
// Una ruta desde el proyecto, con barras también en Windows. Y sus documentos
// de Markdown, con los de la raíz, cada uno con esa ruta y su texto.
const desdeAqui = (f) => relative(RAIZ, f).replaceAll('\\', '/');
const DOCUMENTOS = [...readdirSync(join(RAIZ, '..')).map(f => join(RAIZ, '..', f)), ...DEL_PROYECTO]
  .filter(f => f.endsWith('.md')).map(f => conSuTexto()(desdeAqui(f)));
// Lo que `buscar` encuentra en cada fichero de `src/`, leído sin su prosa: cada
// hallazgo, con la ruta de donde está.
const enElFuente = (buscar, donde = ficheros) => donde.flatMap(([f, texto]) => buscar(sinProsa(texto)).map((hallado) => [desdeAqui(f), hallado]));

export {
  AQUI, arbolDe, arranque, cadaNodo, CARPETAS_DEL_PROYECTO, comprobaciones, construido, deCorrido, DEL_PROYECTO, delPropio, desdeAqui, DOCUMENTOS,
  enElFuente, esComentario, fichaDeCita, ficheros, ficherosConElIndice, fin, fuenteDe, funcionamiento, GUIONES, guionesDe, hoja, indice, informe, leer, manuales, metafile,
  miembrosDelServicio, ninguno, ok, PAQUETE, paqueteDeNpm, r, RAIZ, readme, readmePruebas, readmeRaiz, renglonDe, renglonesLogicos, rutas, sinProsa, ts
};
