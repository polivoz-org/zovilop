// `compila` y la integración continua: que cada trabajo ejecute lo que dicen
// los README (las que no abren navegador, con el ejecutor; las de un PR, con
// `herramientas/seleccion.mjs`), que el flujo cumpla lo que el repositorio
// promete de él y que pruebe las versiones de Node que admite `engines`.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { parse, parseDocument, visit } from 'yaml';
import { CAPTURAS, capturas, CRITICAS, elegir, propias, REGLAS, TODAS } from '../../herramientas/seleccion.mjs';
import { abreNavegador, NO_SON_COMPROBACIONES, salvo } from '../comun.mjs';
import { AQUI, arranque, comprobaciones, deCorrido, DEL_PROYECTO, desdeAqui, GUIONES, indice, leer, ninguno, ok, paqueteDeNpm, RAIZ, readme, readmePruebas, readmeRaiz } from './base.mjs';

// Los flujos de CI, como los lee GitHub: con una biblioteca de YAML, que da a
// cada alias (`*nombre`) lo de su ancla (`&nombre`), deja fuera los
// comentarios y lee `on` como una clave. Cada uno con su nombre, por orden; y
// aparte el de las comprobaciones, también como está escrito, para mirar sus
// anclas. Lo que no se deja leer (YAML roto, un alias sin su ancla delante)
// detiene aquí `compila`, con lo que dice la biblioteca: GitHub tampoco lo
// ejecutaría.
const CARPETA_DE_LOS_FLUJOS = join(RAIZ, '..', '.github', 'workflows');
const flujos = readdirSync(CARPETA_DE_LOS_FLUJOS).filter(f => f.endsWith('.yml')).sort()
  .map(f => [f, parse(readFileSync(join(CARPETA_DE_LOS_FLUJOS, f), 'utf8')) ?? {}]);
const flujoEscrito = readFileSync(join(CARPETA_DE_LOS_FLUJOS, 'comprobaciones.yml'), 'utf8');
const flujo = parse(flujoEscrito) ?? {};
// Los trabajos de un flujo, por su nombre; los pasos de uno; los de todos, el
// que repite un alias tantas veces como aparece; y de qué trabajos depende uno
// (`needs`, uno o una lista).
const trabajosDelFlujo = (f) => Object.keys(f.jobs ?? {});
const pasosDelTrabajo = (f, trabajo) => f.jobs?.[trabajo]?.steps ?? [];
const pasosDelFlujo = (f) => trabajosDelFlujo(f).flatMap(j => pasosDelTrabajo(f, j));
const usa = (p, accion) => String(p?.uses ?? '').startsWith(accion + '@');
const necesita = (f, trabajo) => [f.jobs?.[trabajo]?.needs ?? []].flat();
// Lo que ejecutan los pasos de un flujo (cada `run:`), renglón a renglón, sin
// los comentarios del guion ni los renglones en blanco.
const ordenesDelFlujo = (f) => pasosDelFlujo(f).flatMap(p => typeof p?.run === 'string' ? p.run.split('\n') : [])
  .filter(l => l.trim() && !/^\s*#/.test(l)).map(l => l.replace(/\s+#.*$/, '')).join('\n');
// La condición de cada paso de «compilar» que comprueba algo: se ejecuta aunque
// haya fallado otro, si la instalación fue bien. `sinLanzarSiempre` da, de unas
// órdenes, las que ningún paso con esa condición a secas ejecuta como renglón
// entero.
const SIEMPRE = "${{ !cancelled() && steps.instalar.outcome == 'success' }}";
const aSecas = (p) => deCorrido(String(p.if ?? '')) === SIEMPRE;
const sinLanzarSiempre = (pasos, ordenes) => ordenes.filter(o => !pasos
  .filter(p => String(p.run ?? '').split('\n').map(l => l.trim()).includes(o))
  .some(aSecas));

// `compilar` y `versiones` ejecutan las unitarias con `npm run unitarias`, que
// las descubre por su nombre, y las comprobaciones sin navegador con el
// ejecutor (`--sin-navegador`), que las elige con el mismo criterio que aquí:
// una nueva entra sola, sin lista que mantener. Se exige que lo hagan así.
console.log('\n— Y el ejecutor pasa todas las que no necesitan navegador —');
{
  const sinNavegador = comprobaciones.filter(([, texto]) => !abreNavegador(texto)).map(([f]) => f);

  ok(sinNavegador.length >= 3,
     `${sinNavegador.length} comprobaciones contestan sin navegador: ${sinNavegador.join(', ')}`);
  ok(abreNavegador("import { abrirNavegador, svc } from './comun.mjs';")
     && abreNavegador("import {\n  URL,\n  abrirNavegador\n} from './comun.mjs';")
     && !abreNavegador("import { banco } from './comun.mjs';\n// sin `abrirNavegador`, que solo se cita")
     && !abreNavegador("import { abrirNavegadorAparte } from './comun.mjs';"),
     'el criterio reconoce la importación de `abrirNavegador`, también en varios renglones, y no su nombre citado ni otro que empiece igual');

  // Lo que el flujo ejecuta: una ruta citada en un `name:` o en un comentario
  // del guion no se ejecuta.
  ok(ordenesDelFlujo(parse('jobs:\n  a:\n    steps:\n      - name: node pruebas/y.mjs\n        run: |\n          # node pruebas/z.mjs\n'
       + '          node pruebas/w.mjs # y no pruebas/v.mjs\n  b:\n    steps:\n      - run: node pruebas/u.mjs\n')) === 'node pruebas/w.mjs\nnode pruebas/u.mjs',
     'el inventario lee los pasos `run:` y no lo que se cita en nombres o comentarios');

  // En «compilar» y en «versiones», cada uno en un paso que se ejecuta siempre
  // que la instalación vaya bien: con una condición añadida (la del paso de las
  // mil contribuciones, solo al avanzar `main` y a mano) dejaría de ejecutarse
  // en los PR sin que nada lo dijera.
  const ORDENES = ['npm run unitarias', 'npm run tipos', 'node pruebas/ejecutar.mjs --sin-navegador'];
  for (const trabajo of ['compilar', 'versiones']) {
    const pasos = pasosDelTrabajo(flujo, trabajo);
    ninguno(sinLanzarSiempre(pasos, ORDENES), `el trabajo «${trabajo}» ejecuta las unitarias, los tipos y las que no abren navegador, cada orden en un paso con la condición a secas`, ': falta ');
    // Y en él un fallo no esconde los demás: cada paso que comprueba algo se
    // ejecuta mientras la instalación haya ido bien, aunque haya fallado uno
    // anterior. Con la condición de fábrica, `success()`, el primero que falla
    // salta los siguientes; el trabajo sigue en rojo si falla cualquiera. Los
    // que solo enseñan lo que pasó se ejecutan si algo falló (`failure()`).
    const instalar = pasos.findIndex(p => /^npm ci\b/.test(p.run ?? ''));
    const siguen = (p) => /!cancelled\(\)/.test(p.if ?? '') && /steps\.instalar\.outcome == 'success'/.test(p.if ?? '');
    const ensenan = (p) => /^\$\{\{\s*failure\(\)/.test(p.if ?? '');
    const sueltos = pasos.slice(instalar + 1).filter(p => p.run && !siguen(p) && !ensenan(p)).map(p => `«${p.name ?? p.run}»`);
    if (pasos[instalar]?.id !== 'instalar') sueltos.push('`npm ci`, que no se llama «instalar»');
    ok(pasos.length - instalar > ORDENES.length && sueltos.length === 0,
       `  y en «${trabajo}» los ${pasos.length - instalar - 1} pasos que siguen a la instalación se ejecutan aunque falle otro, si ella fue bien${salvo(sueltos, '; no lo hacen ')}`);
  }
  const deMuestra = pasosDelTrabajo(parse('jobs:\n  compilar:\n    steps:\n      - id: instalar\n        run: npm ci\n'
    + "      - if: ${{ !cancelled() && steps.instalar.outcome == 'success' && github.event_name == 'push' }}\n        run: npm run a\n"
    + `      - if: ${SIEMPRE}\n        run: npm run b\n  otro:\n    steps:\n      - if: ${SIEMPRE}\n        run: npm run c\n`), 'compilar');
  ok(sinLanzarSiempre(deMuestra, ['npm run a', 'npm run b', 'npm run c']).join() === 'npm run a,npm run c',
     '  y el criterio rechaza la orden que solo ejecuta un paso con otra condición y la que ejecuta otro trabajo');

  // Y el trabajo con navegador no las repite: las ha pasado `compilar`, del
  // que depende, y en él competirían por las CPU con el servidor y los
  // navegadores. Cada vez que llama al ejecutor, sin otro motor, lo hace con
  // `--con-navegador`.
  const conNavegador = pasosDelTrabajo(flujo, 'navegador');
  const lanzan = conNavegador.filter(p => /npm run pruebas\b/.test(p.run ?? ''));
  const repiten = lanzan.filter(p => !/npm run pruebas -- --con-navegador\b/.test(p.run)).map(p => `«${p.name ?? p.run}»`);
  ok(necesita(flujo, 'navegador').includes('compilar') && lanzan.length > 0 && repiten.length === 0,
     `y el trabajo «navegador», que depende de «compilar», lanza el ejecutor con \`--con-navegador\`${salvo(repiten, '; no lo hace ')}`);

  // `npm run rapidas`, que los README presentan como lo mismo en local, encadena
  // las mismas tres órdenes; y `npm run unitarias`, todas las de `pruebas/tests`.
  const scripts = paqueteDeNpm.scripts ?? {};
  ninguno(ORDENES.filter(o => !(scripts.rapidas ?? '').split(' && ').includes(o)), 'y «npm run rapidas» también', ': falta ');
  const unitarias = readdirSync(join(AQUI, 'tests')).filter(f => f.endsWith('.test.mjs'));
  ok(unitarias.length > 0 && scripts.unitarias === 'node --test --test-reporter=spec "pruebas/tests/*.test.mjs"',
     `y «npm run unitarias» ejecuta las ${unitarias.length} de pruebas/tests, por su nombre`);

  const ordenes = ordenesDelFlujo(flujo);
  const alAvanzar = (guion) => guion.match(/"\$EVENTO" = "push" \]; then\n([\s\S]*?)\n\s*elif /)?.[1] ?? '';
  const pide = (guion) => [...alAvanzar(guion).matchAll(/^\s*LISTA=(.*)$/gm)].map(m => m[1].trim());
  const ejemplo = (l) => `if [ -n "$SOLO" ]; then\n  LISTA="$SOLO"\nelif [ "$EVENTO" = "push" ]; then\n  ${l}\nelif [ x ]; then\n  LISTA="b"\nfi`;
  ok(pide(ejemplo('LISTA=""')).join() === '""' && pide(ejemplo('LISTA="a b"')).join() === '"a b"',
     'el detector lee lo que pide la rama de «main», y no las demás');
  ok(pide(ordenes).join() === '""',
     `y al avanzar «main» el flujo las pide todas, sin lista${pide(ordenes).length ? '' : ': no encuentro esa rama del paso'}`);

  // Las que afirman medidas del texto pintado las nombra el README de las
  // comprobaciones, para que quien lea un fallo de `main` sepa si puede ser de
  // la máquina: el flujo remite a él. Las que nombra han de existir.
  const pixel = (deCorrido(readmePruebas).match(/que afirman medidas del texto pintado[^:]*: ([^.]+)\./)?.[1] ?? '')
    .match(/`[a-z0-9]+`/g)?.map(x => x.slice(1, -1)) ?? [];
  const fantasmas = pixel.filter(n => !comprobaciones.some(([f]) => f === n + '.mjs'));
  ok(pixel.length > 0 && fantasmas.length === 0,
     `y el README nombra ${pixel.length}, las que afirman medidas del texto pintado, que existen: ${pixel.join(', ')}${salvo(fantasmas, '; no existen ')}`);
  ok(/zovilop\/pruebas\/README\.md/.test(alAvanzar(ordenes)),
     '  y al avanzar «main» el flujo remite a él para saber cuáles son');
}

// Qué pide un PR lo decide el paso «Las comprobaciones» con `TODAS`, de
// `herramientas/seleccion.mjs`, una expresión regular sobre los ficheros que
// cambia el PR: si ninguno la cumple, pide solo los recorridos críticos. Se
// escribe a mano y puede quedarse atrás: lo que importa `main.ts` y lo que
// comparten las comprobaciones se lee aquí del código.
console.log('\n— Y un PR que toca lo que comparte todo las pide todas —');
{
  ok(/^\s*LISTA=\$\(node herramientas\/seleccion\.mjs --desde "origin\/\$BASE"\)$/m.test(ordenesDelFlujo(flujo)),
     'el flujo pide la lista de un PR a `herramientas/seleccion.mjs`, desde su base, en una asignación');

  // Lo que comparte todo:
  //   - la raíz de la aplicación, con lo que importa del proyecto;
  //   - la configuración y las dependencias, con la versión de Node;
  //   - los estilos compartidos;
  //   - lo que comparten las comprobaciones: el ejecutor, `comun.mjs` y la
  //     siembra, cuyos nombres y claves cita la mayoría, también muchas que no
  //     son recorridos críticos ni vigilan el servicio.
  const importa = [...arranque.matchAll(/^import\b[^;]*?\bfrom '\.\/([^']+)';$/gm)]
    .map(m => m[1] + '.ts');
  const comunes = ['main.ts', 'index.html', ...importa, 'package.json', 'package-lock.json', '.nvmrc',
    'angular.json', 'tsconfig.json', '.postcssrc.json', 'src/styles.css', 'src/services/datos-demo.ts',
    ...NO_SON_COMPROBACIONES.map(f => `pruebas/${f}`)];
  const sueltos = comunes.filter(f => !TODAS.test(`zovilop/${f}`));
  ok(importa.length >= 4 && sueltos.length === 0,
     `y los ${comunes.length} ficheros que comparte todo la cumplen, con los ${importa.length} que importa \`main.ts\`${salvo(sueltos, ': no la cumplen ')}`);

  // Estos se quedan en los recorridos críticos, que para eso están.
  ninguno(['src/components/votacion.component.ts', 'src/components/transparencia/muestra.ts',
    'src/services/votacion.ts', 'pruebas/secreto.mjs', 'manuales/gestor.md', 'README.md'].filter(f => TODAS.test(`zovilop/${f}`)),
          'y no la cumplen los de una sala, un servicio, una comprobación o la prosa', ', salvo ');

  // El icono lleva una copia en PNG para la pantalla de inicio de iOS, y solo
  // `ajustes` la compara con el dibujo; el manifiesto lo leen `ajustes` (que el
  // navegador lo da por bueno y la página por instalable) y `concordancia` (su
  // descripción), y ninguna es un recorrido crítico. Un PR que toca lo que
  // sirve `public/` (lo que piden el manifiesto y el `apple-touch-icon`, y el
  // propio manifiesto), o la herramienta que pinta la copia, pide las dos
  // aunque no toque nada más.
  const publicos = readdirSync(join(RAIZ, 'public')).map(f => `public/${f}`);
  const delIcono = [...new Set([...JSON.parse(leer('public', 'manifest.webmanifest')).icons.map(i => i.src),
    indice.match(/<link rel="apple-touch-icon" href="([^"]+)">/)?.[1]])].filter(Boolean)
    .map(f => `public/${f}`).concat('herramientas/icono.mjs');
  const piden = (f) => REGLAS.filter(r => r.ficheros.test(`zovilop/${f}`)).flatMap(r => r.pide);
  const tocan = [...new Set([...publicos, ...delIcono])];
  const sinLasDos = tocan.filter(f => !['ajustes', 'concordancia'].every(n => piden(f).includes(n)));
  ok(publicos.includes('public/manifest.webmanifest') && delIcono.length >= 3 && sinLasDos.length === 0,
     `y uno que toca el icono o el manifiesto pide \`ajustes\` y \`concordancia\`: ${tocan.join(', ')}${salvo(sinLasDos, '; no las pide ')}`);

  // Lo que añade cada regla lo dice la regla, y no se repite aquí. Se mira que
  // cada una nombre comprobaciones que existen y no repita los recorridos
  // críticos, que ya se piden siempre; y que algún fichero del proyecto la
  // active: una sala renombrada la dejaría muda.
  const hay = comprobaciones.map(([f]) => f.slice(0, -'.mjs'.length));
  const delProyecto = DEL_PROYECTO.map(f => `zovilop/${desdeAqui(f)}`);
  const nombradas = [...new Set(REGLAS.flatMap(r => r.pide))];
  const inexistentes = nombradas.filter(n => !hay.includes(n));
  const repetidas = nombradas.filter(n => CRITICAS.includes(n));
  const mudas = REGLAS.map(r => r.ficheros).filter(r => !delProyecto.some(f => r.test(f))).map(r => r.source);
  ok(CRITICAS.length >= 10 && delProyecto.length > 100 && inexistentes.length === 0 && repetidas.length === 0 && mudas.length === 0,
     `y cada una de las ${REGLAS.length} reglas, con los ${CRITICAS.length} recorridos críticos, nombra comprobaciones que existen y no son críticas, y algún fichero la activa`
     + salvo(inexistentes, '; no existen ') + salvo(repetidas, '; son críticas ') + salvo(mudas, '; ningún fichero cumple '));

  // Y uno que toca un módulo de una sala que una comprobación con navegador
  // importa para calcular lo que espera (el comicio de ejemplo, la muestra, las
  // pestañas de Transparencia o la lista de los manuales) la pide: si no, su
  // fallo no se vería hasta avanzar `main`. Los de `ui/` ya las piden todas.
  const importadas = comprobaciones.filter(([, texto]) => abreNavegador(texto))
    .flatMap(([f, texto]) => [...texto.matchAll(/^import\b[^;]*?\bfrom '\.\.\/src\/components\/((?!ui\/)[^']+)';$/gm)]
      .map((m) => [f.slice(0, -'.mjs'.length), `zovilop/src/components/${m[1]}`]));
  // Y lo mismo con lo que lee del proyecto por su ruta, como la ayuda o la guía
  // de auditoría: la ruta sale de los trozos de cada `readFileSync`.
  const leidas = comprobaciones.filter(([, texto]) => abreNavegador(texto))
    .flatMap(([f, texto]) => [...texto.matchAll(/\breadFileSync\(([^;]*?), 'utf8'\)/g)]
      .map((m) => [f.slice(0, -'.mjs'.length), ['zovilop', ...[...m[1].matchAll(/'(?:\.\.\/)*([^']+)'/g)].map((x) => x[1]).filter((x) => x !== '..')].join('/')]))
    .filter(([, fichero]) => delProyecto.includes(fichero));
  const sinPedir = [...importadas, ...leidas].filter(([n, modulo]) => { const e = elegir([modulo]); return !e.todas && !e.lista.includes(n); })
    .map(([n, modulo]) => `${n} (${modulo.slice('zovilop/'.length)})`);
  ok(importadas.length >= 6 && leidas.length >= 6 && sinPedir.length === 0,
     `y uno que toca lo que una comprobación con navegador importa de las salas o lee del proyecto la pide: ${importadas.length} importaciones y ${leidas.length} lecturas${salvo(sinPedir, '; no pide ')}`);

  // Y uno que cambia una comprobación la pide, aunque no esté entre las de
  // arriba: las saca de los ficheros que siguen en el PR (una comprobación
  // borrada no se pide), y no los de `pruebas/` que no lo son
  // (`NO_SON_COMPROBACIONES`: `comun` y `ejecutar`, que ya piden todas), ni lo
  // demás. La herramienta no importa `comun.mjs`, que carga módulos de la
  // aplicación y `axe-core`, y escribe aparte esos dos: se le dan los de la
  // lista.
  const sacadas = propias(['zovilop/pruebas/secreto.mjs', ...NO_SON_COMPROBACIONES.map(f => `zovilop/pruebas/${f}`),
    'zovilop/pruebas/tests/sesion.test.mjs', 'zovilop/src/services/votacion.ts', 'zovilop/pruebas/olvido-programado.mjs',
    'zovilop/pruebas/legible.mjs']);
  const conLasSuyas = elegir(['zovilop/src/components/sala.ts', 'zovilop/pruebas/secreto.mjs'], ['zovilop/src/components/sala.ts']);
  // Con cualquier nombre que admita el ejecutor: con guion, también.
  ok(sacadas.join() === 'secreto,olvido-programado,legible' && !conLasSuyas.lista.includes('secreto'),
     `y uno que cambia una comprobación la añade a su lista: de un PR con secreto, comun, ejecutar, una unitaria, un servicio, olvido-programado y legible saca ${sacadas.join(', ') || 'ninguna'}, y la borrada no la pide`);

  // Y el paso decide sobre lo que el PR cambia de verdad. Si git no puede
  // decirlo, el paso se detiene: la herramienta sale con error, y en una
  // asignación, con el intérprete de fábrica (`bash -e`), eso lo para, en vez
  // de dejarlo en verde con solo los recorridos críticos. Y un fichero movido
  // cuenta también por su origen: el que sale de `src/components/ui/` toca lo
  // que comparten todas, y el que sale del servicio, el servicio. La lista
  // pedida a mano va palabra a palabra, sin expandir comodines. En local, la
  // herramienta cuenta además lo que aún no se ha confirmado: si no, a quien
  // pregunta mientras trabaja le contestaría los recorridos críticos, como si
  // no hubiera tocado nada. Se ejecuta el guion del paso, con el ejecutor
  // cambiado por un eco de cada palabra, en un repositorio de prueba con la
  // herramienta y una rama por caso.
  const EJECUTOR = /npm run pruebas -- --con-navegador "\$\{NOMBRES\[@\]\}"\s*$/;
  const guion = pasosDelTrabajo(flujo, 'navegador').find(p => EJECUTOR.test(p.run ?? ''))?.run;
  const repo = mkdtempSync(join(tmpdir(), 'zovilop-flujo-'));
  const git = (...a) => spawnSync('git', ['-c', 'user.name=compila', '-c', 'user.email=compila@localhost', '-c', 'commit.gpgsign=false',
    '-c', 'core.hooksPath=/dev/null', ...a],
    { cwd: repo, encoding: 'utf8' });
  const ejecutar = (entorno) => {
    const r = spawnSync('bash', ['-e', '-c', guion.replace(EJECUTOR, 'printf "PIDE:"; printf " «%s»" "${NOMBRES[@]}"; echo')], {
      cwd: join(repo, 'zovilop'), encoding: 'utf8', env: { ...process.env, EVENTO: 'pull_request', BASE: 'main', SOLO: '', ...entorno }
    });
    const pedidas = (r.stdout.match(/^PIDE:(.*)$/m) || [])[1];
    return { status: r.status, lista: pedidas === undefined ? null : [...pedidas.matchAll(/«([^»]*)»/g)].map(m => m[1]).filter(Boolean) };
  };
  const enLaRama = (base, preparar, confirma = true) => {
    git('checkout', '-q', '-B', 'pr', 'main');
    preparar();
    if (confirma) { git('add', '-A'); git('commit', '-q', '-m', 'pr'); }
    return ejecutar({ BASE: base });
  };
  // Sin el guion, ningún caso llega a ejecutarse.
  const SIN_GUION = { status: undefined, lista: null };
  let casos = { sala: SIN_GUION, deLaPieza: SIN_GUION, delServicio: SIN_GUION, sinBase: SIN_GUION, aPeticion: SIN_GUION, sinConfirmar: SIN_GUION };
  if (guion) {
    const escribir = (f, t) => { mkdirSync(dirname(join(repo, f)), { recursive: true }); writeFileSync(join(repo, f), t); };
    for (const f of ['seleccion.mjs', 'argumentos.mjs']) escribir(`zovilop/herramientas/${f}`, leer('herramientas', f));
    escribir('zovilop/src/components/ui/pieza.ts', 'a\n');
    escribir('zovilop/src/services/votacion.ts', 'b\n');
    escribir('zovilop/src/components/sala.ts', 'c\n');
    git('init', '-q');
    git('checkout', '-q', '-b', 'main');
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    casos = {
      sala: enLaRama('main', () => escribir('zovilop/src/components/sala.ts', 'cc\n')),
      deLaPieza: enLaRama('main', () => git('mv', 'zovilop/src/components/ui/pieza.ts', 'zovilop/src/components/pieza.ts')),
      delServicio: enLaRama('main', () => git('mv', 'zovilop/src/services/votacion.ts', 'zovilop/src/components/votacion.ts')),
      sinBase: enLaRama('no-existe', () => escribir('zovilop/src/components/sala.ts', 'ccc\n')),
      aPeticion: ejecutar({ EVENTO: 'workflow_dispatch', SOLO: '  *   fase ' }),
      // El último, porque deja cambios sin confirmar.
      sinConfirmar: enLaRama('main', () => {
        escribir('zovilop/src/services/votacion.ts', 'bb\n');
        escribir('zovilop/pruebas/nueva.mjs', 'd\n');
      }, false)
    };
  }
  rmSync(repo, { recursive: true, force: true });
  const { sala, deLaPieza, delServicio, sinBase, aPeticion, sinConfirmar } = casos;
  // Lo que pidió cada caso: su salida y su lista, que vacía es todas.
  const loQuePide = ({ status, lista }) => `sale con ${status}, ${lista === null ? 'sin llegar al ejecutor' : `y pide ${lista.join(' ') || 'todas'}`}`;
  ok(sala.status === 0 && sala.lista?.join(' ') === CRITICAS.join(' '), `el paso, con un PR que toca una sala, pide los recorridos críticos (${loQuePide(sala)})`);
  ok(sinBase.status > 0 && sinBase.lista === null, `y si \`git diff\` falla, se detiene sin llegar al ejecutor (${loQuePide(sinBase)})`);
  ok(deLaPieza.status === 0 && deLaPieza.lista?.length === 0, `y un fichero movido fuera de \`src/components/ui/\` las pide todas (${loQuePide(deLaPieza)})`);
  ok(delServicio.status === 0 && ['cerrojos', 'techo', 'factura'].every(n => delServicio.lista?.includes(n)),
     `y uno movido fuera del servicio, las que lo vigilan (${loQuePide(delServicio)})`);
  ok(sinConfirmar.status === 0 && ['cerrojos', 'nueva'].every(n => sinConfirmar.lista?.includes(n)),
     `y cuentan también uno del servicio cambiado sin confirmar y una comprobación nueva (${loQuePide(sinConfirmar)})`);
  ok(aPeticion.status === 0 && aPeticion.lista?.join('|') === '*|fase',
     `y la lista pedida a mano va palabra a palabra, sin expandir comodines: «  *   fase » llega en ${aPeticion.lista?.length ?? 0} palabras (${loQuePide(aPeticion)})`);
}

// El primer trabajo que da un paso lo lleva con su ancla (`- &nombre`), y los
// demás, con su alias (`- *nombre`). Un alias sin su ancla delante no lo
// resolvería YAML, y la lectura de arriba se detiene con él. Un ancla sin alias
// no repite nada, y un paso copiado entero en otro trabajo se escribe dos
// veces.
console.log('\n— Y los pasos que el flujo repite se escriben una vez —');
{
  const anclas = [], alias = [];
  visit(parseDocument(flujoEscrito), {
    Node(_, n) { if (n.anchor) anclas.push(n.anchor); },
    Alias(_, n) { alias.push(n.source); }
  });
  const sinUso = anclas.filter(a => !alias.includes(a));
  ok(alias.length >= 10 && sinUso.length === 0,
     `los ${alias.length} pasos que repiten otro lo nombran con un alias, y las ${anclas.length} anclas se usan${salvo(sinUso, '; sin usar: ')}`);
  // Leído, el alias es el mismo paso que su ancla: uno igual que otro y
  // distinto de él está copiado.
  const pasos = trabajosDelFlujo(flujo).flatMap(j => pasosDelTrabajo(flujo, j).map(p => [j, p]));
  const copiados = pasos.filter(([, p], i) => pasos.slice(0, i).some(([, q]) => q !== p && isDeepStrictEqual(q, p)))
    .map(([j, p]) => `«${j}» (${p.name ?? p.id ?? p.uses ?? p.run})`);
  ok(pasos.length > alias.length && copiados.length === 0, `  y ninguno se copia entero: el que repite otro es su alias${salvo(copiados, '; se copia en ')}`);
}

// Cada acción va fijada a un SHA: una etiqueta se puede mover a otro código sin
// que el flujo cambie, y el SHA no. Los flujos prometen que `npm ci` no ejecuta
// los guiones de instalación y que ningún paso escribe en GitHub; y el README
// de las comprobaciones, que el trabajo sin navegador comprueba los tipos y que
// la auditoría va aparte, sin detener nada más. Una acción por etiqueta, un
// `npm ci` sin la opción o una auditoría cambiada por un `echo` pasarían en
// verde sin que nada más lo dijera.
console.log('\n— Y el flujo cumple lo que el repositorio promete de él —');
{
  // Lo que usa cada paso (`uses:`, una acción) y cada trabajo (otro flujo).
  const usan = (f) => [...Object.values(f.jobs ?? {}), ...pasosDelFlujo(f)].flatMap(x => typeof x?.uses === 'string' ? [x.uses] : []);

  const fijada = (u) => /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/.test(u);
  const usos = flujos.flatMap(([n, f]) => usan(f).map(u => [n, u]));
  const sueltas = usos.filter(([, u]) => !fijada(u)).map(([f, u]) => `${u} (${f})`);
  ok(usos.length >= 6 && sueltas.length === 0, `las ${usos.length} acciones de los flujos van fijadas a un SHA, que no se mueve como una etiqueta${salvo(sueltas, ': no ')}`);
  ok(!fijada('actions/checkout@v7') && !fijada('actions/checkout@3d3c42e') && fijada('actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9'),
     '  y el criterio no da por fijada una etiqueta ni un SHA abreviado');

  const instalaciones = flujos.flatMap(([n, f]) => ordenesDelFlujo(f).split('\n')
    .filter(l => /\bnpm (ci|install|i)\b/.test(l)).map(l => [n, l.trim()]));
  const conGuiones = instalaciones.filter(([, l]) => !/(^|\s)--ignore-scripts(\s|$)/.test(l)).map(([f, l]) => `«${l}» (${f})`);
  ok(instalaciones.length >= 3 && conGuiones.length === 0,
     `y las ${instalaciones.length} instalaciones de npm van sin guiones de instalación (\`--ignore-scripts\`)${salvo(conGuiones, ': no ')}`);
  // Y fuera de la CI, igual: el `.npmrc` del proyecto los apaga en cualquier
  // `npm ci` o `npm install`, también en las máquinas de desarrollo. Con él,
  // npm tampoco ejecuta los guiones previos y posteriores de una orden (los que
  // se llaman como ella con `pre` o `post` delante): ninguna ha de contar con
  // ellos.
  const ordenes = paqueteDeNpm.scripts ?? {};
  const conPrevios = Object.keys(ordenes).filter(n => `pre${n}` in ordenes || `post${n}` in ordenes);
  ok(/^ignore-scripts\s*=\s*true\s*$/m.test(leer('.npmrc')) && conPrevios.length === 0,
     `y fuera de la CI, igual: el \`.npmrc\` del proyecto los apaga (\`ignore-scripts=true\`), y ninguna orden de \`package.json\` cuenta con un guion previo o posterior${salvo(conPrevios, ', salvo ')}`);

  // Un bloque de permisos en la raíz, de solo lectura, y ninguno que escriba
  // en un trabajo: ningún flujo publica nada.
  const soloLee = (p) => p === 'read-all' || (!!p && typeof p === 'object' && Object.values(p).every(v => v === 'read' || v === 'none'));
  const deLectura = (f) => soloLee(f.permissions) && Object.values(f.jobs ?? {}).every(j => j?.permissions === undefined || soloLee(j.permissions));
  ninguno(flujos.filter(([, f]) => !deLectura(f)).map(([n]) => n), 'y cada flujo declara permisos de solo lectura, y ningún trabajo escribe', ': no ');
  ok(['on: push\npermissions:\n  contents: read\njobs:\n  a:\n    steps: []\n', 'permissions:\n  contents: write\n', 'on: push\njobs:\n  a:\n    steps: []\n',
      'permissions:\n  contents: read\njobs:\n  a:\n    permissions:\n      pull-requests: write\n',
      'permissions:\n  contents: read\njobs:\n  a:\n    permissions:\n      pages: write\n      id-token: write\n'].map(f => deLectura(parse(f))).join() === 'true,false,false,false,false',
     '  y el criterio rechaza un permiso de escritura, en la raíz o en un trabajo, y la falta del bloque');

  // Ningún `checkout` deja el token guardado en `.git/config`: ningún paso lo
  // necesita (el `git diff` de `navegador` lee la historia ya descargada), y lo
  // que se ejecuta después, dependencias y comprobaciones incluidas, lo tendría
  // a mano mientras dura el trabajo.
  const checkouts = flujos.flatMap(([n, f]) => pasosDelFlujo(f).filter(p => usa(p, 'actions/checkout')).map(p => [n, p]));
  const conToken = checkouts.filter(([, p]) => String(p.with?.['persist-credentials']) !== 'false').map(([n]) => n);
  ok(checkouts.length >= 4 && conToken.length === 0,
     `y los ${checkouts.length} \`checkout\` de los flujos no guardan el token (\`persist-credentials: false\`)${salvo(conToken, ', salvo los de ')}`);

  // Las variables `ZOVILOP_*` que el flujo da a un paso las lee alguno de los
  // guiones: si una se renombrara en un lado y no en el otro, el paso seguiría
  // en verde sin hacer lo que dice (`diseno` se saltaría las mil
  // contribuciones, y `otros-motores` usaría Chromium).
  const leidas = GUIONES.map(([, texto]) => texto).join('\n');
  const leida = (v) => new RegExp(`process\\.env\\.${v}\\b|process\\.env\\[['"]${v}['"]\\]`).test(leidas);
  const entornos = (f) => [f.env, ...Object.values(f.jobs ?? {}).map(j => j?.env), ...pasosDelFlujo(f).map(p => p?.env)]
    .filter(e => e && typeof e === 'object');
  const dadas = [...new Set(flujos.flatMap(([, f]) => entornos(f).flatMap(e => Object.keys(e)).filter(v => /^ZOVILOP_[A-Z_]+$/.test(v))))];
  const sinLeer = dadas.filter(v => !leida(v));
  ok(dadas.length >= 4 && sinLeer.length === 0,
     `y las ${dadas.length} variables que el flujo da a sus pasos (${dadas.join(', ')}) las lee algún guion${salvo(sinLeer, '; nadie lee ')}`);

  // Y el plazo de cada comprobación, el que da el paso o el de fábrica del
  // ejecutor, cabe en el de su trabajo: si no, GitHub lo cancelaría entero
  // antes de que nadie dijera cuál se colgó.
  const deFabrica = leer('pruebas', 'ejecutar.mjs').match(/ \? (\d+) : Number\(plazoDado\);/)?.[1];
  const conPlazo = trabajosDelFlujo(flujo).flatMap(j => pasosDelTrabajo(flujo, j).filter(p => /\bejecutar\.mjs\b|\bnpm run pruebas\b/.test(p.run ?? ''))
    .map(p => [j, Number(p.env?.ZOVILOP_PLAZO || deFabrica) / 60, flujo.jobs[j]['timeout-minutes']]));
  const noCaben = conPlazo.filter(([, plazo, delTrabajo]) => !(plazo < delTrabajo)).map(([j, plazo, delTrabajo]) => `«${j}» (${plazo} minutos, y el trabajo, ${delTrabajo})`);
  ok(conPlazo.length >= 4 && noCaben.length === 0, `y el plazo de cada comprobación cabe en el de su trabajo${salvo(noCaben, ', salvo en ')}`);

  // La auditoría: un trabajo que ejecuta las dos que detienen, sin
  // `continue-on-error` ni condición que la salte en algún evento, y del que
  // no depende ninguno.
  const trabajos = trabajosDelFlujo(flujo);
  const AUDITORIAS = ['npm audit --omit=dev', 'npm audit --audit-level=critical'];
  const detiene = (x) => (x['continue-on-error'] ?? false) === false;
  const auditan = trabajos.filter(j => AUDITORIAS.every(a => pasosDelTrabajo(flujo, j).some(p => p.run === a && detiene(p))));
  const deLaAuditoria = auditan.find(j => flujo.jobs[j].if === undefined && detiene(flujo.jobs[j]));
  const dependen = trabajos.filter(j => deLaAuditoria && necesita(flujo, j).includes(deLaAuditoria));
  ok(trabajos.length >= 4 && necesita(flujo, 'navegador').join() === 'compilar' && necesita(flujo, 'compilar').length === 0,
     `el flujo tiene ${trabajos.length} trabajos (${trabajos.join(', ')}), y «navegador» depende de «compilar», que no depende de nadie`);
  ok(deLaAuditoria !== undefined && deLaAuditoria !== 'compilar' && dependen.length === 0,
     `y la auditoría que detiene (${AUDITORIAS.map(a => `\`${a}\``).join(' y ')}) va en un trabajo propio, «${deLaAuditoria ?? 'ninguno'}», del que no depende ninguno${salvo(dependen, ', salvo ')}`);

  // Los trabajos que comprueban, y con qué eventos se ejecuta cada uno, como
  // dice el README en «En GitHub».
  const CUANDO = {
    compilar: ['pull_request', 'push', 'workflow_dispatch', 'schedule'],
    versiones: ['pull_request', 'push', 'workflow_dispatch', 'schedule'],
    navegador: ['pull_request', 'push', 'workflow_dispatch'],
    'otros-motores': ['push', 'workflow_dispatch']
  };
  // Un fallo suyo pone la ejecución en rojo: con `continue-on-error`, en el
  // trabajo o en un paso, un PR saldría en verde con una comprobación rota.
  // Solo lo lleva `otros-motores`, que informa.
  const callan = Object.keys(CUANDO).flatMap(j => [[`«${j}»`, flujo.jobs[j] ?? {}], ...pasosDelTrabajo(flujo, j).map(p => [`«${j}» (${p.name ?? p.id ?? p.uses ?? p.run})`, p])])
    .filter(([, x]) => !detiene(x)).map(([n]) => n);
  ok(callan.join() === '«otros-motores»',
     `un fallo en los trabajos que comprueban pone la ejecución en rojo, salvo en ${callan.join(', ') || 'ninguno'}: solo ha de callarlo «otros-motores», que informa`);
  // Y ninguno deja de ejecutarse con un evento suyo: un PR sin «navegador»
  // también saldría en verde. Su condición se evalúa con cada evento, porque
  // las de aquí se escriben igual en JavaScript; si se comparara con un texto,
  // reescribirla fallaría sin motivo.
  const laBateria = pasosDelTrabajo(flujo, 'navegador').find(p => /\bnpm run pruebas\b/.test(p.run ?? ''));
  // Y sin más filtro que el de `main`: con uno por fichero, un PR que no lo
  // cumpliera no comprobaría nada, y saldría en verde.
  const EVENTOS = { pull_request: null, push: { branches: ['main'] } };
  const salta = (evento) => evento in flujo.on && (!(evento in EVENTOS) || isDeepStrictEqual(flujo.on[evento], EVENTOS[evento]));
  const seEjecuta = (j, evento) => salta(evento) && !!flujo.jobs[j] && (j !== 'navegador' || (!!laBateria && laBateria.if === undefined))
    && new Function('github', 'inputs', `return ${String(flujo.jobs[j].if ?? true).replace(/^\$\{\{|\}\}$/g, '')}`)(
      { event_name: evento, ref: evento === 'pull_request' ? 'refs/pull/1/merge' : 'refs/heads/main' }, { solo: '' });
  const aDestiempo = Object.entries(CUANDO).map(([j, debe]) => [j, debe.join(', '), CUANDO.compilar.filter(e => seEjecuta(j, e)).join(', ')])
    .filter(([, debe, hace]) => debe !== hace).map(([j, debe, hace]) => `«${j}», que ha de ejecutarse con ${debe} y se ejecuta con ${hace || 'ninguno'}`);
  ok(aDestiempo.length === 0, `y cada uno se ejecuta con los eventos que dice el README${salvo(aDestiempo, ', salvo ', '; ')}`);
}

// El README de las comprobaciones nombra a mano las de los otros motores, y la
// cabecera del flujo remite a él. Se leen del flujo y se exige que el README
// diga las mismas: un cambio en el flujo las dejaría atrás en silencio. Las de
// la selección de un PR las escribe `npm run documentacion`.
console.log('\n— Y las que se ejecutan con los otros motores son las del flujo —');
{
  const motores = (pasosDelTrabajo(flujo, 'otros-motores').map(p => String(p.run ?? '').trim().match(/^npm run pruebas -- ([a-z0-9 ]+)$/)?.[1]).find(Boolean) ?? '').split(' ').filter(Boolean);
  const enElReadme = (deCorrido(readmePruebas).match(/((?:`[a-z]+`(?:, | y )?)+) se ejecutan también con el Firefox/)?.[1] ?? '').match(/`[a-z0-9]+`/g)?.map(x => x.slice(1, -1)) ?? [];
  ok(motores.length >= 2 && [...enElReadme].sort().join() === [...motores].sort().join(),
     `las ${motores.length} que se ejecutan con los otros motores (${motores.join(', ')}) las nombra igual el README: ${enElReadme.join(', ') || 'ninguna'}`);
  // A mano se ejecutan con la batería entera, y no si se piden unas sueltas,
  // porque nadie las ha pedido. La condición del trabajo se evalúa: se escribe
  // igual en JavaScript.
  const aMano = (solo) => new Function('github', 'inputs', `return ${flujo.jobs['otros-motores'].if}`)({ event_name: 'workflow_dispatch' }, { solo });
  ok(aMano('') && !aMano('techo'), `y, a mano, ${aMano('') ? '' : 'no '}se ejecutan con la batería entera y ${aMano('techo') ? '' : 'no '}al pedir una suelta: solo han de ejecutarse con la entera`);
}

// De la versión no basta la mayor: Angular 22 admite la 22 desde la 22.22.3 y
// la 24 desde la 24.15, deja fuera la 23 y la 25, y desde la 26 las admite
// todas, impares incluidas; las comprobaciones cargan TypeScript sin opciones
// (desde la 22.18), que esas ya traen. El rango de `engines` es el de Angular, y
// npm se niega a instalar con otra versión (`engine-strict`, en `.npmrc`). La de
// referencia, que instala la CI, la dice `.nvmrc`: es de la mayor más nueva que
// nombra el rango, la que más soporte tiene por delante.
console.log('\n— La versión de Node se declara una vez, y es la que funciona —');
{
  const nvmrc = leer('.nvmrc').trim();
  const rango = paqueteDeNpm.engines?.node ?? '';
  const angular = JSON.parse(leer('node_modules', '@angular', 'core', 'package.json')).engines?.node ?? '';

  const mayores = rango.split('||').map(a => (a.trim().match(/^(?:\^|>=)(\d+)\./) || [])[1]).filter(Boolean);
  ok(/^\d+\.\d+\.\d+$/.test(nvmrc) && nvmrc.split('.')[0] === mayores.at(-1),
     `\`.nvmrc\` dice una versión entera, ${nvmrc}, de la mayor más nueva que nombra el rango de \`engines\`: ${rango}`);
  ok(rango === angular, `y el rango es el de Angular (${angular}), el que piden el compilador y la construcción`);
  ok(/^engine-strict=true$/m.test(leer('.npmrc')), '  y npm se niega a instalar con un Node fuera de él (`engine-strict`, en `.npmrc`)');

  // La CI instala lo que dice `.nvmrc`, en todos sus flujos. Lo que no abre
  // navegador se ejecuta además con la última de cada mayor del rango, en su
  // propio trabajo, por una matriz (`matrix.node`) y sin conformarse con la que
  // trae la imagen (`check-latest`). Y el verificador, que se ejecuta con el
  // Node de quien audita, con el más antiguo que admite (`NODE_MINIMO`, en su
  // cabecera): «compilar» lo instala antes que el de `.nvmrc` y deja su ruta en
  // `ZOVILOP_NODE_DEL_VERIFICADOR`, con la que su unitaria lo ejecuta.
  const instalaNode = (p) => usa(p, 'actions/setup-node');
  const instalan = flujos.flatMap(([n, f]) => pasosDelFlujo(f).filter(instalaNode).map(p => [n, p.with ?? {}]));
  const minimo = (leer('herramientas', 'verificar.mjs').match(/^const NODE_MINIMO = \[(\d+), (\d+)\];$/m) ?? []).slice(1);
  const delNvmrc = (con) => con['node-version-file'] === 'zovilop/.nvmrc' && con['node-version'] === undefined;
  const deLaMatriz = (con) => /^\$\{\{\s*matrix\.node\s*\}\}$/.test(String(con['node-version'] ?? '')) && con['node-version-file'] === undefined && con['check-latest'] === true;
  const delVerificador = (con) => minimo.length === 2 && con['node-version'] === `${minimo.join('.')}.0` && con['node-version-file'] === undefined;
  const ajenas = instalan.filter(([, con]) => !delNvmrc(con) && !deLaMatriz(con) && !delVerificador(con)).map(([f]) => f);
  ok(instalan.length >= 3 && ajenas.length === 0,
     `los ${instalan.length} pasos de CI que instalan Node leen \`.nvmrc\`, o la versión de una matriz o la del verificador${salvo(ajenas, ', salvo en ')}`);
  const deCompilar = pasosDelTrabajo(flujo, 'compilar');
  const instala = (cual) => deCompilar.findIndex(p => instalaNode(p) && cual(p.with ?? {}));
  const antiguo = instala(delVerificador);
  ok(antiguo >= 0 && antiguo < instala(delNvmrc) && instalan.filter(([, con]) => delVerificador(con)).length === 1
     && String(deCompilar[antiguo + 1]?.run ?? '').trim() === 'echo "ZOVILOP_NODE_DEL_VERIFICADOR=$(command -v node)" >> "$GITHUB_ENV"',
     `  y «compilar» instala antes el Node ${minimo.join('.')}, el más antiguo que pide el verificador, para ejecutarlo con él en su unitaria`);
  // Y lo piden igual los textos que lee quien audita: la guía y la sala.
  const piden = [['auditoria.md'], ['src', 'components', 'transparencia', 'transparencia.component.ts']]
    .map((ruta) => [ruta.at(-1), [...new Set([...leer(...ruta).matchAll(/\bNode (\d+\.\d+)(?![.\d])/g)].map(([, v]) => v))].join(', ')]);
  ok(piden.every(([, v]) => v === minimo.join('.')), `  y ese mismo piden la guía de auditoría y Transparencia: ${piden.map(([f, v]) => `${f}, ${v || 'ninguno'}`).join('; ')}`);
  // Cada matriz prueba cada mayor del rango, ni más ni menos, también la de
  // `.nvmrc`. Esa versión exacta la prueba `compilar`, del que dependen los de
  // navegador, pero quien instala hoy esa mayor recibe la última, con otros
  // datos de zonas horarias y otra forma de borrar los tipos.
  // Y de la matriz no depende nadie: algo que solo rompiera una versión nueva
  // no dejaría sin ejecutar lo demás.
  const matrices = flujos.flatMap(([n, f]) => Object.values(f.jobs ?? {}).flatMap(j => j?.strategy?.matrix?.node === undefined ? []
    : [[n, [j.strategy.matrix.node].flat().map(String)]]));
  const usan = instalan.filter(([, con]) => deLaMatriz(con)).length;
  const cojas = matrices.filter(([, vs]) => vs.join() !== mayores.join()).map(([f, vs]) => `${f} (${vs.map(v => v || '«»').join(', ')})`);
  ok(matrices.length === usan && usan >= 1 && cojas.length === 0 && mayores.length > 0,
     `y la matriz de Node (${matrices.length}) prueba las mayores ${mayores.join(' y ')}${salvo(cojas, ', salvo en ')}`);
  const conLaMatriz = trabajosDelFlujo(flujo).filter(j => flujo.jobs[j]?.strategy?.matrix?.node !== undefined && pasosDelTrabajo(flujo, j).some(instalaNode));
  const deLaMatrizDependen = trabajosDelFlujo(flujo).filter(j => conLaMatriz.some(m => necesita(flujo, j).includes(m)));
  ok(conLaMatriz.length === 1 && !conLaMatriz.includes('compilar') && deLaMatrizDependen.length === 0,
     `  en un trabajo propio, «${conLaMatriz.join('», «')}», del que no depende ninguno${salvo(deLaMatrizDependen, ', salvo ')}`);

  // Un resumen como «22.18 o posterior» admitiría la 23.
  ok(readme.includes('Requisitos: Node.js `' + rango + '`'), 'y el README pide el mismo rango');
  ok(!/Node\.js `[^`]+`/.test(readmeRaiz) && readmeRaiz.includes('(zovilop/README.md#ejecución-local)'),
     '  y el de la raíz no lo copia: remite a «Ejecución local»');
}

// El paso «Las capturas, en corto» pregunta a `seleccion.mjs` (`--capturas`) si
// hay tanda, como pide la lista de las comprobaciones. Una expresión regular
// escrita en el flujo, sin prueba, se quedaría corta: cambian las capturas las
// salas, los estilos y la herramienta, pero también la raíz de la aplicación,
// los manuales que fotografía, la siembra, los textos del servicio y lo que la
// herramienta importa.
console.log('\n— Y la tanda corta de capturas de un PR la decide la herramienta —');
{
  ok(/^\s*CAPTURAS=\$\(node herramientas\/seleccion\.mjs --desde "origin\/\$BASE" --capturas\)$/m.test(ordenesDelFlujo(flujo)),
     'el flujo pregunta a `herramientas/seleccion.mjs` si un PR saca capturas, desde su base, en una asignación');
  const seVen = ['src/components/votacion.component.ts', 'src/components/ui/icono.component.ts', 'src/styles.css', 'src/app.component.ts',
    'index.html', 'main.ts', 'src/app.routes.ts', 'manuales/participante.md', 'src/services/datos-demo.ts', 'src/services/reglas.ts',
    'public/icono.svg', 'package-lock.json', 'herramientas/capturas.mjs'];
  // Y lo que la herramienta toma del proyecto: si cambia, cambian las capturas.
  const importa = [...leer('herramientas', 'capturas.mjs').matchAll(/^import\b[^;]*?\bfrom '(\.{1,2}\/[^']+)';$/gm)]
    .map(m => join('herramientas', m[1]).replace(/\\/g, '/'));
  const noSeVen = ['README.md', 'pruebas/secreto.mjs', 'pruebas/tests/sesion.test.mjs', 'herramientas/sonda.mjs', 'diseno/portada.md'];
  const sinCapturas = [...seVen, ...importa].filter(f => !CAPTURAS.test(`zovilop/${f}`));
  const conCapturas = noSeVen.filter(f => CAPTURAS.test(`zovilop/${f}`));
  ok(importa.length >= 3 && sinCapturas.length === 0 && conCapturas.length === 0,
     `la sacan las salas, la raíz, el servicio y su siembra, los manuales, \`public/\`, las dependencias y la herramienta con los ${importa.length} que importa (${importa.join(', ')})${salvo(sinCapturas, '; no la sacan ')}${salvo(conCapturas, '; la sacan de más ')}`);
  const dice = capturas(['zovilop/README.md', 'zovilop/manuales/gestor.md']);
  ok(dice.saca && dice.dicho.includes('zovilop/manuales/gestor.md') && !capturas(['zovilop/README.md']).saca,
     '  y dice por qué la saca, y que no la saca cuando nada de lo que cambia se ve');
}
