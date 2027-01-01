// El ejecutor (`ejecutar.mjs`) y lo que vigila las pestañas (`comun.mjs`), con
// un Playwright de mentira: qué ejecuta, qué suspende y qué avisos apunta. Si
// diera por buena una comprobación que falla, la batería saldría en verde con
// el fallo dentro.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { abandonada, apuntarEspera, propiaDelContexto, provocarFallo, resumenDeEsperas, retirarProvocados, sitioDeLlamada, ventana, vigia, vigilar } from '../comun.mjs';

// Lo que el ejecutor toma de `comun.mjs`, fingido: la aplicación «responde» si
// contesta algo en `ZOVILOP_URL`, como pide la de verdad. Si una comprobación
// abre navegador lo dice el de verdad, que es el criterio que se comprueba.
const COMUN = "export const NO_SON_COMPROBACIONES = ['ejecutar.mjs', 'comun.mjs'];\n"
  + "export const URL = process.env.ZOVILOP_URL || 'http://localhost:4310';\n"
  + 'export const exigirLaAplicacion = async () => { await fetch(URL); };\n'
  + 'export const chromiumDeLaMaquina = () => process.env.ZOVILOP_CHROME;\n'
  + "export const motorPedido = () => 'chromium';\n"
  + 'export const salir = (codigo) => process.exit(codigo);\n'
  + `export { abreNavegador, APUNTADO_ANTES, comprobacionesDe } from ${JSON.stringify(new URL('../comun.mjs', import.meta.url).href)};`;

// Un Playwright de mentira que «arranca» un navegador que no hace nada.
const PLAYWRIGHT_QUE_ARRANCA =
  'export const chromium = { executablePath: () => process.execPath, launch: async () => ({ close: async () => {} }) };';
const conPlaywright = (dir, indice) => {
  const moduleDir = join(dir, 'node_modules', 'playwright');
  mkdirSync(moduleDir, { recursive: true });
  writeFileSync(join(moduleDir, 'package.json'), '{"type":"module","exports":"./index.js"}');
  writeFileSync(join(moduleDir, 'index.js'), indice);
};

// El ejecutor, en un proceso aparte y esperado sin bloquear: la aplicación
// fingida contesta desde este mismo proceso.
const ejecutarAparte = (dir, args, env) => new Promise((res, rej) => {
  // En su propio grupo de procesos, para que el límite mate también a sus
  // hijos: si no, la que se cuelga quedaría huérfana con su `setInterval`.
  const p = spawn(process.execPath, [join(dir, 'ejecutar.mjs'), ...args], { env, detached: true });
  let salida = '';
  p.stdout.on('data', d => salida += d);
  p.stderr.on('data', d => salida += d);
  const limite = setTimeout(() => {
    process.kill(-p.pid, 'SIGKILL');
    rej(new Error('el ejecutor no terminó: ' + salida));
  }, 20000);
  p.on('close', status => { clearTimeout(limite); res({ status, salida }); });
});

// El ejecutor, montado aparte en una carpeta que se borra al terminar: su
// copia, con la de lo que toma de las herramientas a su lado, como en el
// proyecto; el `comun.mjs` fingido (`comun`), los guiones (`guiones`, nombre →
// texto) y un Playwright de mentira (`playwright`, su índice). Y una
// aplicación que contesta. `fn` recibe la carpeta de los guiones, `ejecutar`
// (con unos argumentos, el código con que ha de salir y lo que cambie del
// entorno, da lo que dice) y el entorno, que apunta a esa aplicación.
const conEjecutor = async (prefijo, { comun = COMUN, guiones = {}, playwright = PLAYWRIGHT_QUE_ARRANCA } = {}, fn) => {
  const raiz = mkdtempSync(join(tmpdir(), prefijo));
  const dir = join(raiz, 'pruebas');
  const servidor = createServer((_, r) => r.end('ok'));
  try {
    mkdirSync(dir);
    mkdirSync(join(raiz, 'herramientas'));
    copyFileSync(new URL('../ejecutar.mjs', import.meta.url), join(dir, 'ejecutar.mjs'));
    for (const f of ['argumentos.mjs', 'paralelo.mjs']) copyFileSync(new URL(`../../herramientas/${f}`, import.meta.url), join(raiz, 'herramientas', f));
    writeFileSync(join(dir, 'comun.mjs'), comun);
    for (const [nombre, texto] of Object.entries(guiones)) writeFileSync(join(dir, nombre + '.mjs'), texto);
    conPlaywright(dir, playwright);
    await new Promise(r => servidor.listen(0, '127.0.0.1', r));
    // Sin la página de la ejecución de GitHub, si se lanza allí: lo que
    // escriben estos ejecutores de mentira no es el resultado de nadie.
    const { GITHUB_STEP_SUMMARY: _, ...entorno } = process.env;
    const env = { ...entorno, ZOVILOP_URL: `http://127.0.0.1:${servidor.address().port}`, ZOVILOP_CHROME: process.execPath };
    return await fn(dir, async (args, codigo, cambios = {}) => {
      const { status, salida } = await ejecutarAparte(dir, args, { ...env, ...cambios });
      assert.equal(status, codigo, salida);
      return salida;
    }, env);
  } finally {
    servidor.close();
    rmSync(raiz, { recursive: true, force: true });
  }
};

// El ejecutor de verdad, sobre un inventario pequeño y aislado. Su Playwright
// falla a propósito: llegar a él acredita que se aceptaron los argumentos, sin
// red, navegador ni aplicación servida.
test('el ejecutor valida toda la selección antes de preparar el navegador', () =>
  conEjecutor('zovilop-ejecutor-', { guiones: { firma: '', cotejo: '' }, playwright: "throw new Error('Sonda sin navegador');" }, (dir, _, env) => {
    const run = args => {
      const result = spawnSync(process.execPath, [join(dir, 'ejecutar.mjs'), ...args], { encoding: 'utf8', timeout: 5000, env });
      assert.ifError(result.error);
      assert.equal(result.status, 2, result.stderr);
      return result.stderr;
    };
    for (const args of [['firmma'], ['firma', 'firmma'], ['firma.mjs', 'cotejoo.mjs']]) {
      const error = run(args);
      assert.match(error, /Comprobaciones desconocidas:/);
      assert.doesNotMatch(error, /Falta playwright/);
    }
    // Una opción que no conoce no se toma por un nombre: se dice cuáles hay.
    assert.match(run(['firma', '--desconocida']), /No conozco --desconocida\. Se puede: --jobs, --con-navegador, --sin-navegador\./);
    for (const args of [[], ['firma'], ['firma.mjs', 'cotejo'], ['firma', 'firma.mjs'], ['firma', '--jobs', '2'], ['-j', '2', 'cotejo'],
      ['-j2', 'cotejo'], ['--jobs=2', 'firma']]) {
      assert.match(run(args), /Falta playwright/);
    }
    for (const value of ['0', '-1', '1.5', 'Infinity', 'NaN', '1e2', '0x10', '9007199254740992']) {
      assert.match(run(['firma', '--jobs=' + value]), /--jobs quiere un entero/);
    }
    for (const args of [['firma', '--jobs'], ['firma', '--jobs=']]) assert.match(run(args), /--jobs pide un valor/);
    assert.match(run(['--jobs', 'firma']), /--jobs quiere un entero/);
    assert.match(run(['--jobs', '2', '-j', '3']), /--jobs va una sola vez/);
  }));

// El veredicto, con un Playwright fingido que «arranca» y una aplicación que
// contesta: un guion que pasa, uno que escribe «FALLO» y termina en cero, uno
// que se cuelga y uno que el sistema corta tras afirmar algo. El ejecutor
// suspende los tres malos, dice cuál superó el plazo y guarda la salida entera
// de los que fallan. Y uno que no afirma nada no aprueba, aunque diga «sin
// fallos» y salga en cero, y deja la suya: es la defensa contra el guion que
// solo escribe.
test('el ejecutor suspende un FALLO aunque salga en cero, y detiene la que se cuelga', () => conEjecutor('zovilop-veredicto-', { guiones: {
  bien: "console.log('  ok  todo en orden');",
  falla: "console.log('  ok  una que pasa');\nconsole.log('  FALLO otra que no');",
  cuelga: "console.log('\\n— Esperando lo que no llega —');\nsetInterval(() => {}, 1000);",
  muerta: "console.log('  ok  antes de morir');\nsetTimeout(() => process.kill(process.pid, 'SIGKILL'), 10);",
  muda: "console.log('sin fallos');",
  // El mismo rótulo sangrado en dos secciones: el resumen dice de cuál es, y
  // a qué renglón sigue.
  sangrada: ["console.log('\\n— El Participante a 360 px —');",
    "console.log('  ok  el Participante a 360 px ve su menú');", "console.log('  FALLO   y lo lleva todo');",
    "console.log('\\n— El Gestor a 360 px —');", "console.log('  ok  el Gestor a 360 px ve su menú');",
    "console.log('  ok    y lo lleva todo');"].join('\n')
} }, async (dir, ejecutar) => {
    const registros = join(dir, 'registros');
    const conPlazo = { ZOVILOP_PLAZO: '1', ZOVILOP_REGISTROS: registros };
    const salida = await ejecutar(['bien', 'falla', 'cuelga', 'muerta'], 1, conPlazo);
    assert.match(salida, /^\s+bien\s+.*1 comprobada$/m);
    assert.match(salida, /^\s+falla\s+.*FALLA$/m);
    assert.match(salida, /FALLO otra que no/);
    assert.match(salida, /^\s+cuelga\s+.*SUPERA EL PLAZO$/m);
    // Si la corta una señal, `close` no trae código: no es un aprobado.
    assert.match(salida, /^\s+muerta\s+.*FALLA$/m);
    assert.match(await ejecutar(['sangrada'], 1, conPlazo), /\n {5}en «El Participante a 360 px»\n {5}FALLO el Participante a 360 px ve su menú → y lo lleva todo\n/);
    const muda = await ejecutar(['bien', 'muda'], 1, conPlazo);
    assert.match(muda, /^\s+muda\s+.*no afirma nada$/m);
    assert.match(muda, /^1 sin afirmar nada \(no cuentan\): muda$/m);
    assert.match(readFileSync(join(registros, 'muda.log'), 'utf8'), /sin fallos/);
    assert.match(salida, /superó el plazo de 1,0 s y se detuvo\n\s+en «Esperando lo que no llega»/);
    assert.ok(!existsSync(join(registros, 'bien.log')), 'la que pasa no deja registro');
    assert.match(readFileSync(join(registros, 'falla.log'), 'utf8'), /una que pasa[\s\S]*FALLO otra que no/);
    assert.match(readFileSync(join(registros, 'cuelga.log'), 'utf8'), /Esperando lo que no llega/);
  }));

// En GitHub, el resumen va también a la página de la ejecución, en el fichero
// de `GITHUB_STEP_SUMMARY`: el veredicto, el detalle de las que fallan y, plegada,
// cada una con su tiempo. Si no se puede escribir, se dice, y el veredicto es
// el mismo.
test('en GitHub, el resumen va también a la página de la ejecución', () => conEjecutor('zovilop-pagina-', { guiones: {
  bien: "console.log('  ok  todo en orden');",
  falla: "console.log('  ok  una que pasa');\nconsole.log('  FALLO otra | que no');"
} }, async (dir, ejecutar) => {
    const pagina = join(dir, 'pagina.md');
    await ejecutar(['bien', 'falla'], 1, { GITHUB_STEP_SUMMARY: pagina });
    const escrita = readFileSync(pagina, 'utf8');
    assert.match(escrita, /^### Comprobaciones: 1 falla de 2 comprobaciones$/m);
    assert.match(escrita, /^\*\*falla\*\*\n\n~~~text\n[\s\S]*FALLO otra \| que no[\s\S]*\n~~~$/m);
    assert.match(escrita, /^\| bien \| .+ \| 1 comprobada \|$/m);
    assert.match(escrita, /^\| falla \| .+ \| FALLA \|$/m);
    // Lo que añade otra ejecución va debajo: cada paso escribe el suyo.
    await ejecutar(['bien'], 0, { GITHUB_STEP_SUMMARY: pagina });
    const dos = readFileSync(pagina, 'utf8');
    assert.ok(dos.startsWith(escrita), 'lo de antes se queda');
    assert.match(dos.slice(escrita.length), /^### Comprobaciones: En verde: 1 comprobación, 1 cosa afirmada$/m);
    // Una página que no se deja escribir (aquí, una carpeta) no cambia el veredicto.
    assert.match(await ejecutar(['bien'], 0, { GITHUB_STEP_SUMMARY: dir }), /No se ha podido escribir el resumen en la página de la ejecución/);
    // Sin la variable (`conEjecutor` la quita), no escribe en ningún sitio.
    assert.doesNotMatch(await ejecutar(['bien'], 0), /página de la ejecución/);
  }));

// De una que acaba en un error, el resumen da el mensaje y por dónde iba, no un
// renglón del volcado. Playwright encabeza sus errores con la llamada, sin
// «Error:», y Node vuelca detrás el objeto con el registro de llamadas
// (`log: [ '  - …' ]`), en colores si sale por una tubería; con el mismo texto
// encabezado por «TimeoutError:», también el mensaje. Y lo que `fin()` enumera
// sin haberlo afirmado (lo que apunta el vigía) se cuenta tal cual, pero no
// los renglones «  - …» del registro de llamadas.
test('el resumen de una que acaba en un error da el mensaje, no un renglón del volcado', () => {
  // La salida de una captura que agotó su plazo, como la escriben Node 22 y
  // el Playwright fijado.
  const registro = (color) => ['taking page screenshot', 'waiting for fonts to load...', 'fonts loaded']
    .map(l => color ? `\x1b[2m  - ${l}\x1b[22m` : `  - ${l}`).join('\n');
  const conError = (cabecera, color) => [
    'node:internal/modules/run_main:123', '    triggerUncaughtException(', '    ^', '',
    cabecera, 'Call log:', registro(color), '',
    '    at file:///x/pruebas/legible.mjs:986:30 {', '  log: [', "    '  - taking page screenshot',",
    "    '  - waiting for fonts to load...',", "    '  - fonts loaded'", '  ],', "  name: 'TimeoutError'", '}', '',
    'Node.js v22.23.5'].join('\n');
  const guion = (texto) => "console.log('\\n— Lo que se mide en la captura —');\nconsole.log('  ok  algo que pasa');\n"
    + `process.stderr.write(${JSON.stringify(texto + '\n')}, () => process.exit(1));`;
  const guiones = {
    captura: guion(conError('page.screenshot: Timeout 30000ms exceeded.', true)),
    nombrada: guion(conError('TimeoutError: page.screenshot: Timeout 30000ms exceeded.', true)),
    sincolor: guion(conError('page.screenshot: Timeout 30000ms exceeded.', false)),
    // Vencida en una espera de `comun.mjs`: el sitio es el de la comprobación
    // que la pidió, con el de la ayuda detrás.
    ayuda: guion(conError('page.screenshot: Timeout 30000ms exceeded.', false)
      .replace('    at file:///x/pruebas/legible.mjs:986:30 {', '    at quieto (file:///x/pruebas/comun.mjs:538:11)\n    at async file:///x/pruebas/legible.mjs:986:30 {')),
    // Con algo apuntado por la vigilancia antes del error: `banco` lo vuelca al
    // salir, y el resumen lo pone tras el error, sin tomarlo por él.
    apuntada: [`import { banco } from ${JSON.stringify(new URL('../comun.mjs', import.meta.url).href)};`,
      'const { fallos, ok } = banco();', "console.log('\\n— Lo que se mide en la captura —');", "ok(true, 'algo que pasa');",
      "fallos.push('console (sonda): ERROR algo falló en la página', 'recurso (sonda): 404 http://x/y', 'pageerror (sonda): otra');",
      "throw new Error('esperarA: no llegó «main h1»');"].join('\n'),
    vigia: "console.log('  ok  algo que pasa');\n"
      + "console.log('\\n2 FALLOS:\\n - console: ERROR algo\\n - recurso: 404 http://x/y');\nprocess.exitCode = 1;"
  };
  return conEjecutor('zovilop-conError-', { guiones }, async (_, ejecutar) => {
    const salida = await ejecutar([], 1);
    const resumen = (nombre) => salida.split(/\n\n {2}/).find(t => t.startsWith(nombre + '\n'))
      ?.split('\n\n')[0].split('\n').slice(1).map(l => l.trim()).join('\n');
    const esperado = (cabecera) => `${cabecera}\nen «Lo que se mide en la captura»\n(legible.mjs:986)`;
    assert.equal(resumen('captura'), esperado('page.screenshot: Timeout 30000ms exceeded.'), salida);
    assert.equal(resumen('nombrada'), esperado('TimeoutError: page.screenshot: Timeout 30000ms exceeded.'), salida);
    assert.equal(resumen('sincolor'), esperado('page.screenshot: Timeout 30000ms exceeded.'), salida);
    assert.equal(resumen('ayuda'), esperado('page.screenshot: Timeout 30000ms exceeded.').replace('(legible.mjs:986)', '(legible.mjs:986, en comun.mjs:538)'), salida);
    assert.equal(resumen('vigia'), '- console: ERROR algo\n- recurso: 404 http://x/y', salida);
    // Con el sitio del error, que el guion lleva en `pruebas/`, como en el
    // proyecto.
    assert.equal(resumen('apuntada'), 'Error: esperarA: no llegó «main h1»\nen «Lo que se mide en la captura»\n(apuntada.mjs:6)\n'
      + 'y antes: console (sonda): ERROR algo falló en la página · recurso (sonda): 404 http://x/y (y 1 más)', salida);
  });
});

// La cabecera dice qué navegador usa, y su versión; y avisa si no es el
// que espera Playwright, que `chromiumDeLaMaquina` sustituye sin preguntar
// cuando no está en disco: las que miden píxeles pueden contestar distinto.
test('el ejecutor dice qué navegador usa, y avisa si no es el que espera Playwright', () => conEjecutor('zovilop-navegador-', {
  guiones: { bien: "console.log('  ok  todo en orden');" },
  playwright: "export const chromium = { executablePath: () => '/esperado/chrome',\n"
    + "  launch: async () => ({ version: () => '158.0.1', close: async () => {} }) };"
}, async (_, ejecutar) => {
    const elEsperado = await ejecutar([], 0, { ZOVILOP_CHROME: '/esperado/chrome' });
    assert.match(elEsperado, /^Navegador: \/esperado\/chrome \(Chromium 158\.0\.1\)$/m);
    assert.doesNotMatch(elEsperado, /No es el que espera/);
    assert.match(await ejecutar([], 0, { ZOVILOP_CHROME: '/otro/chrome' }), /^Navegador: \/otro\/chrome \(Chromium 158\.0\.1\)\n\s+No es el que espera Playwright \(\/esperado\/chrome\)/m);
  }));

// Con `--con-navegador`, el ejecutor omite de lo pedido las que no abren
// navegador (las que no importan `abrirNavegador`), y lo dice: el trabajo con
// navegador de la CI no repite las que ya ha pasado `compilar`. Si no queda
// ninguna, no hay nada que ejecutar, y no pide ni navegador ni aplicación. Con
// `--sin-navegador`, solo esas: lo que ejecutan `npm run rapidas` y `compilar`.
test('con --con-navegador, el ejecutor omite las que no abren navegador, y con --sin-navegador pasa solo esas', () => conEjecutor('zovilop-con-navegador-', {
  comun: COMUN + '\nexport const abrirNavegador = () => {};',
  guiones: {
    firma: "import { abrirNavegador } from './comun.mjs';\nconsole.log('  ok  con navegador', typeof abrirNavegador);",
    nucleo: "import { NO_SON_COMPROBACIONES } from './comun.mjs';\nconsole.log('  ok  sin navegador', NO_SON_COMPROBACIONES.length);"
  }
}, async (dir, ejecutar) => {
    const sinOpcion = await ejecutar([], 0);
    assert.match(sinOpcion, /^\s+firma\s+.*1 comprobada$/m);
    assert.match(sinOpcion, /^\s+nucleo\s+.*1 comprobada$/m);
    assert.doesNotMatch(sinOpcion, /--con-navegador/);
    for (const args of [['--con-navegador'], ['nucleo', '--con-navegador', 'firma'], ['--con-navegador', '--jobs', '1']]) {
      const salida = await ejecutar(args, 0);
      assert.match(salida, /^Sin la que no abre navegador \(--con-navegador\): nucleo\.$/m);
      assert.match(salida, /^1 comprobación en /m);
      assert.match(salida, /^\s+firma\s+.*1 comprobada$/m);
      assert.doesNotMatch(salida, /^\s+nucleo\s/m);
    }
    // Sin nada que ejecutar: ni la aplicación, que aquí no contesta.
    const sinAplicacion = { ZOVILOP_URL: 'http://127.0.0.1:9' };
    assert.match(await ejecutar(['--con-navegador', 'nucleo'], 0, sinAplicacion), /Ninguna de las pedidas abre navegador: no queda nada que ejecutar\./);
    // Y un nombre que no existe se rechaza igual.
    assert.match(await ejecutar(['--con-navegador', 'firmma'], 2), /Comprobaciones desconocidas: firmma/);
    // Con `--sin-navegador`, al revés: solo las que no lo abren, sin pedir
    // Playwright ni la aplicación, que aquí no contesta; y si todas lo abren, no
    // hay nada que ejecutar. Las dos opciones a la vez se rechazan.
    const sinPlaywright = { ...sinAplicacion, NODE_PATH: '' };
    rmSync(join(dir, 'node_modules'), { recursive: true, force: true });
    const solas = await ejecutar(['--sin-navegador'], 0, sinPlaywright);
    assert.match(solas, /^Sin la que abre navegador \(--sin-navegador\)\.$/m);
    assert.match(solas, /^1 comprobación sin navegador · /m);
    assert.match(solas, /^\s+nucleo\s+.*1 comprobada$/m);
    assert.doesNotMatch(solas, /^\s+firma\s/m);
    assert.doesNotMatch(solas, /Navegador:|Falta playwright/);
    assert.match(await ejecutar(['--sin-navegador', 'firma'], 0, sinPlaywright), /Todas las pedidas abren navegador: no queda nada que ejecutar\./);
    assert.match(await ejecutar(['--sin-navegador', '--con-navegador'], 2, sinPlaywright), /se excluyen/);
  }));

// Un mensaje de la consola como los de Playwright: su tipo, su texto y de dónde
// sale, que es la página salvo que se diga otro sitio.
const mensaje = (tipo, texto, url = 'http://localhost:4310/main.js') =>
  ({ type: () => tipo, text: () => texto, location: () => ({ url, lineNumber: 0, columnNumber: 0 }) });
// Una pestaña de mentira, con lo que se oye en ella; cada `on` sustituye al
// anterior. Y una vigilada, con lo que se apunta.
const pestana = (mas = {}) => {
  const oyentes = {};
  return { oyentes, on: (evento, f) => { oyentes[evento] = f; }, addInitScript: async () => {}, ...mas };
};
const vigilada = (mas) => {
  const pagina = pestana(mas), fallos = [];
  vigilar(pagina, fallos, 'sonda');
  return { pagina, fallos, oyentes: pagina.oyentes };
};

// `vigilar` oye la consola de una pestaña. Con una de mentira, que emite lo que
// emitiría Playwright, se ve qué apunta.
test('vigilar apunta todos los avisos de la consola, y no lo que se dice de pasada', async () => {
  const { oyentes, fallos } = vigilada();
  const consola = (tipo, texto) => oyentes.console(mensaje(tipo, texto));
  // Con código, del núcleo y de otro paquete; sin código, el del saneado; y uno
  // del navegador.
  consola('warning', 'NG0955: The provided track expression resulted in duplicated keys for a given collection.');
  consola('warning', "NG04018: Error parsing URL. Falling back to '/' instead.");
  consola('warning', 'WARNING: sanitizing HTML stripped some content, see https://angular.dev/best-practices/security');
  consola('warning', 'The specified value "1,5" cannot be parsed, or is out of range.');
  consola('log', 'NG0956: dicho de pasada, no como aviso');
  consola('info', 'Una nota del navegador');
  consola('debug', '[vite] connected.');
  assert.deepEqual(fallos.map((f) => f.split(':').slice(0, 2).join(':')),
    ['aviso (sonda): NG0955', 'aviso (sonda): NG04018', 'aviso (sonda): WARNING',
     'aviso (sonda): The specified value "1,5" cannot be parsed, or is out of range.']);
});

// Lo que Firefox atribuye al código del propio Playwright, que se ejecuta
// dentro del navegador (Juggler), no lo dice la DEMO: ni el aviso de la
// maquetación forzada, que sale al poner el tamaño de la pestaña, ni un error
// de allí. Lo que dice la página, aunque se parezca, sí se apunta.
test('vigilar no apunta lo que Firefox atribuye al propio Playwright', async () => {
  const { oyentes, fallos } = vigilada();
  const forzada = '[JavaScript Warning: "Layout was forced before the page was fully loaded. If stylesheets are not yet loaded this may cause a flash of unstyled content." {file: "chrome://juggler/content/content/main.js" line: 100}]';
  oyentes.console(mensaje('warning', forzada, 'chrome://juggler/content/content/main.js'));
  oyentes.console(mensaje('error', 'Un error del código de Playwright', 'chrome://juggler/content/content/PageAgent.js'));
  oyentes.console(mensaje('warning', 'Layout was forced before the page was fully loaded.', 'http://localhost:4310/#/login'));
  oyentes.console(mensaje('warning', 'Scroll anchoring was disabled in a scroll container.', 'http://localhost:4310/#/'));
  assert.deepEqual(fallos, ['aviso (sonda): Layout was forced before the page was fully loaded.',
    'aviso (sonda): Scroll anchoring was disabled in a scroll container.']);
});

// Lo que el navegador abandona al cambiar de pantalla o al recargar no es un
// fallo, y cada motor lo dice a su manera: Chromium, `net::ERR_ABORTED`;
// Firefox, `NS_BINDING_ABORTED`, y WebKit, un motivo con «cancelled». El
// trabajo `otros-motores` recarga y navega con los dos últimos. Lo que no llega
// por otra causa, en cualquiera de los tres, sí se apunta; y lo provocado con
// `provocarFallo`, no.
test('vigilar no apunta lo que cada motor abandona, y sí lo que no llega', async () => {
  let desviar;
  const { pagina, oyentes, fallos } = vigilada({ route: async (_, f) => { desviar = f; } });
  const peticion = (motivo, recurso) => ({ failure: () => ({ errorText: motivo }), url: () => `http://localhost:4310/${recurso}` });
  const falla = (motivo, recurso) => oyentes.requestfailed(peticion(motivo, recurso));
  falla('net::ERR_ABORTED', 'chunk-A.js');
  falla('NS_BINDING_ABORTED', 'chunk-B.js');
  falla('cancelled', 'chunk-C.js');
  falla('Load request cancelled', 'chunk-D.js');
  falla('net::ERR_CONNECTION_REFUSED', 'a.js');
  falla('NS_ERROR_CONNECTION_REFUSED', 'b.js');
  falla('Could not connect to the server.', 'c.js');
  falla('net::ERR_FAILED', 'd.js');
  // La que se corta a propósito no cuenta, con el motivo que traiga.
  await provocarFallo(pagina, '**/manuales/*');
  const cortada = peticion('NS_ERROR_FAILURE', 'manuales/gestor.md');
  await desviar({ request: () => cortada, abort: async () => {} });
  oyentes.requestfailed(cortada);
  assert.deepEqual(fallos, [
    'recurso (sonda): net::ERR_CONNECTION_REFUSED http://localhost:4310/a.js',
    'recurso (sonda): NS_ERROR_CONNECTION_REFUSED http://localhost:4310/b.js',
    'recurso (sonda): Could not connect to the server. http://localhost:4310/c.js',
    'recurso (sonda): net::ERR_FAILED http://localhost:4310/d.js'
  ]);
  // Ni un parecido: el de Chromium, solo entero.
  assert.equal(abandonada('net::ERR_ABORTED_BY_CLIENT'), false);
  assert.equal(abandonada(''), false);
});

// Lo que una sección provoca a propósito (una sala que no llega) se retira solo
// de lo apuntado desde que empezó: un error parecido de una sección anterior,
// como el de Angular con la dirección de su trozo, sigue contando.
test('retirarProvocados retira lo provocado desde la sección, y nada de antes', async () => {
  const deAntes = ['console: ERROR Error: Fallo at f (http://localhost:4310/chunk-A.js:1:2)', 'recurso (manual): 404 http://localhost:4310/x.md'];
  const fallos = [...deAntes];
  const desde = fallos.length;
  fallos.push('console: No se ha podido abrir /auditoria', 'pageerror: otra cosa', 'recurso: net::ERR_FAILED http://localhost:4310/chunk-B.js');
  const retirados = retirarProvocados(fallos, desde, /No se ha podido abrir|net::ERR_FAILED|chunk-/);
  assert.deepEqual(retirados, ['console: No se ha podido abrir /auditoria', 'recurso: net::ERR_FAILED http://localhost:4310/chunk-B.js']);
  assert.deepEqual(fallos, [...deAntes, 'pageerror: otra cosa']);
  assert.deepEqual(retirarProvocados(fallos, fallos.length, /./), []);
  for (const mal of [undefined, -1, 1.5]) assert.throws(() => retirarProvocados(fallos, mal, /x/), /desde dónde/);
});

// La mirilla (`ZOVILOP_ESPERAS=1`) dice desde qué renglón de la comprobación
// se pidió cada espera: el primero de la pila fuera de `comun.mjs`, también
// desde el código del módulo (sin función) o con barras de Windows. Y su
// resumen va por sitio, de lo que más tiempo perdió por techo a lo que menos.
test('la mirilla dice desde qué renglón se pidió cada espera, y las resume por sitio', async () => {
  const pila = ['Error', '    at sitioDeLlamada (file:///x/pruebas/comun.mjs:356:12)', '    at asentado (file:///x/pruebas/comun.mjs:440:5)',
    '    at ponerVista (file:///x/pruebas/desborde.mjs:39:9)', '    at async file:///x/pruebas/desborde.mjs:120:3'].join('\n');
  assert.equal(sitioDeLlamada(pila), 'desborde.mjs:39');
  assert.equal(sitioDeLlamada('Error\n    at async file:///x/pruebas/comun.mjs:9:1\n    at async file:///x/pruebas/panel.mjs:836:3'), 'panel.mjs:836');
  assert.equal(sitioDeLlamada('Error\n    at f (C:\\zovilop\\pruebas\\guias.mjs:92:7)'), 'guias.mjs:92');
  assert.equal(sitioDeLlamada('Error\n    at file:///x/pruebas/comun.mjs:1:1'), 'comun.mjs');
  apuntarEspera('sonda.mjs:1', 150, true);
  apuntarEspera('sonda.mjs:1', 150, true);
  apuntarEspera('sonda.mjs:2', 400, true);
  apuntarEspera('sonda.mjs:2', 50, false);
  assert.deepEqual(resumenDeEsperas().filter((l) => l.includes('sonda.mjs')), [
    '    [asentado sonda.mjs:2  2 llamadas, 1 por techo (0,4 s)]',
    '    [asentado sonda.mjs:1  2 llamadas, 2 por techo (0,3 s)  SIEMPRE POR TECHO]'
  ]);
});

// Una ventana mira un rato que algo no pase: dice cuánto y qué, o no mira.
test('una ventana dice cuánto mira y qué', async () => {
  const dormido = [];
  const pagina = { waitForTimeout: async (ms) => { dormido.push(ms); }, evaluate: async () => {} };
  for (const [ms, motivo] of [[0, 'algo'], [-5, 'algo'], [NaN, 'algo'], [400, ''], [400, '   '], [400, undefined]]) {
    await assert.rejects(ventana(pagina, ms, motivo), /Una ventana dice cuánto mira y qué/, `${ms} ms y «${motivo}»`);
  }
  assert.deepEqual(dormido, []);
  await ventana(pagina, 400, 'que el contador no siga subiendo al soltar');
  assert.deepEqual(dormido, [400]);
});

// La pestaña que se abre desde una vigilada, como un enlace con Ctrl o Cmd,
// nace en su contexto: se vigila desde entonces, con la etiqueta de la que la
// abrió, y solo una vez aunque alguien vuelva a pedirlo (y quien lo pide espera
// a la misma vigilancia). El contexto escucha la consola, para que Playwright
// mande la de la pestaña nueva desde su primer renglón, y lleva el guion que
// delata el bucle de ResizeObserver: el de la pestaña llega tarde a su primer
// documento, que ya está cargando.
test('vigilar vigila la pestaña que se abre desde la suya, desde que nace y una vez', async () => {
  const delContexto = {};
  const guionesDelContexto = [];
  const contexto = { on: (evento, f) => { delContexto[evento] = f; }, addInitScript: async (g) => { guionesDelContexto.push(g); } };
  const suya = () => pestana({ context: () => contexto });
  const fallos = [];
  vigilar(suya(), fallos, 'manual');
  // Si se vigilara dos veces, su etiqueta sería la de la segunda.
  const aparte = suya();
  delContexto.page(aparte);
  aparte.oyentes.console(mensaje('error', 'Algo falló al arrancar'));
  const primera = vigilar(aparte, fallos, 'otra vez');
  assert.equal(vigilar(aparte, fallos, 'y otra'), primera, 'quien vuelve a pedirla espera a la misma vigilancia');
  aparte.oyentes.console(mensaje('warning', 'NG0956: rehecha'));
  assert.deepEqual(fallos, ['console (manual, aparte): Algo falló al arrancar', 'aviso (manual, aparte): NG0956: rehecha']);
  assert.equal(typeof delContexto.console, 'function');
  assert.equal(guionesDelContexto.length, 1, 'el contexto lleva el guion del bucle, una vez');
  assert.match(String(guionesDelContexto[0]), /ResizeObserver loop/);
});

// La pestaña que una comprobación abre en un contexto compartido no es una que
// se abrió desde otra: se vigila con su etiqueta, no con la de la primera.
test('la segunda pestaña de un contexto compartido se vigila con su propia etiqueta', async () => {
  const delContexto = {};
  const suya = () => pestana({ context: () => contexto });
  const contexto = { on: (evento, f) => { delContexto[evento] = f; }, addInitScript: async () => {},
    newPage: async () => { const p = suya(); delContexto.page(p); return p; } };
  const fallos = [];
  await vigilar(suya(), fallos, 'primera');
  propiaDelContexto(contexto);
  const otra = await contexto.newPage();
  await vigilar(otra, fallos, 'otra pestaña');
  otra.oyentes.console(mensaje('error', 'Falla la de al lado'));
  // Y una que sí se abre desde otra sigue llevando la etiqueta de la primera.
  const emergente = suya();
  delContexto.page(emergente);
  emergente.oyentes.console(mensaje('error', 'Falla la emergente'));
  assert.deepEqual(fallos, ['console (otra pestaña): Falla la de al lado', 'console (primera, aparte): Falla la emergente']);
});

// El bucle de ResizeObserver no llega a la consola: el navegador lo lanza en
// `window`. `vigilar` pone en la pestaña, antes de que cargue, un guion que lo
// pasa a ella, y devuelve la promesa con que se espera. Ejecutado en una página
// de mentira, el guion dice el bucle con la pantalla, y nada más.
test('vigilar pone en la pestaña el guion que pasa a la consola el bucle de ResizeObserver', async () => {
  const guiones = [];
  const espera = vigilar({ on: () => {}, addInitScript: async (guion) => { guiones.push(guion); } }, [], 'sonda');
  assert.equal(typeof espera?.then, 'function');
  await espera;
  assert.equal(guiones.length, 1);
  const enLaVentana = {}, dicho = [];
  runInNewContext(`(${guiones[0]})()`, {
    addEventListener: (evento, f) => { enLaVentana[evento] = f; },
    location: { hash: '#/panel', pathname: '/' },
    console: { error: (m) => dicho.push(m) }
  });
  enLaVentana.error({ message: 'ResizeObserver loop completed with undelivered notifications.' });
  enLaVentana.error({ message: 'Uncaught TypeError: x is not a function' });
  assert.deepEqual(dicho, ['ResizeObserver loop completed with undelivered notifications. (en #/panel)']);
});

// El vigía de una pestaña colgada, con un protocolo de mentira que contesta
// como Chromium (comprobado a mano con uno de verdad):
//   - con un bucle de JavaScript no contesta la pregunta, pero sí la pausa del
//     depurador, si estaba encendido, que trae la pila, y el corte la suelta;
//   - presa en una espera del navegador (un XMLHttpRequest síncrono retenido),
//     no contesta nada;
//   - sin fotogramas, contesta, pero el que se pide en su mundo aparte no llega;
//     y si el documento cambia, el mundo se va con él, y lo que se le pregunta
//     falla.
// Con plazos de milisegundos; un intervalo sostiene el proceso, que el vigía
// no retiene.
const protocolo = (estado) => {
  const oyentes = {};
  estado.enviado = new Set();
  estado.mundos = 0;
  return {
    on: (evento, f) => { oyentes[evento] = f; },
    send: async (metodo, parametros = {}) => {
      estado.enviado.add(metodo);
      if (metodo === 'Page.getFrameTree') return { frameTree: { frame: { id: 'principal' } } };
      if (metodo === 'Page.createIsolatedWorld') return { executionContextId: estado.contexto = 100 + ++estado.mundos };
      if (metodo === 'Runtime.evaluate' && parametros.contextId !== undefined) {
        if (parametros.contextId <= (estado.perdidos ?? 0)) throw new Error('Cannot find context with specified id');
        return estado.presa || estado.sinFotogramas ? new Promise(() => {}) : { result: { value: true } };
      }
      if (metodo === 'Runtime.evaluate') return estado.presa ? new Promise(() => {}) : { result: { value: estado.hash } };
      if (metodo === 'Debugger.pause' && !estado.enviado.has('Debugger.enable')) throw new Error('Debugger agent is not enabled');
      if (metodo === 'Debugger.pause' && estado.pila) setTimeout(() => oyentes['Debugger.paused']?.({ callFrames: estado.pila }), 5);
      if (metodo === 'Runtime.terminateExecution' && estado.pila !== undefined) estado.presa = false;
      return {};
    }
  };
};
const vigiada = async (estado, colgarla, pila = false) => {
  const sosten = setInterval(() => {}, 1000);
  const dicho = [];
  // El navegador, si lo hay, contesta salvo que esté preso; sin él, no se sabe.
  const navegador = estado.navegador === undefined ? undefined : () => ({
    newBrowserCDPSession: async () => ({
      send: async () => { estado.preguntado = true; return estado.navegador === 'preso' ? new Promise(() => {}) : { product: 'Chrome/150' }; },
      detach: async () => {}
    })
  });
  await vigia({ isClosed: () => false, context: () => ({ newCDPSession: async () => protocolo(estado), browser: navegador }) }, ' (sonda)',
    { cada: 5, plazo: 60, alColgarse: (t) => dicho.push(t), pila });
  await new Promise((r) => setTimeout(r, 150));
  const antes = [...dicho];
  if (colgarla) colgarla();
  for (let i = 0; i < 100 && dicho.length === antes.length; i++) await new Promise((r) => setTimeout(r, 10));
  clearInterval(sosten);
  return { antes, despues: dicho.slice(antes.length) };
};

const bucle = [{ functionName: 'girar', url: 'http://localhost:4310/main.js?v=3', location: { lineNumber: 41 } },
               { functionName: '', url: '', location: { lineNumber: 0 } }];

// Lo que dice de una pestaña que deja de contestar: qué la cuelga, si se le pide
// la pila y lo que se sabe. Mientras contesta, calla.
const CORTADA = 'la retenía JavaScript: cortado, contesta';
for (const [que, pila, estado, alColgarse, dice] of [
  ['dónde la retiene un bucle de JavaScript', true, {}, { pila: bucle }, 'la retiene JavaScript, en girar (main.js:42) ← (anónima) (en línea:1)'],
  // Sin el depurador no se pausa, y se dice cómo verlo.
  ['que es JavaScript, sin la pila, si el corte la suelta', false, {}, { pila: bucle }, CORTADA + ' (dónde, con ZOVILOP_PILA=1)'],
  ['que es JavaScript, aunque la pausa no traiga la pila', true, {}, { pila: null }, CORTADA],
  ['que no es JavaScript lo que ni cortado la suelta', false, {}, {}, 'y no es JavaScript: la retiene la maqueta, el estilo o el propio navegador'],
  // Lo que no es JavaScript se pregunta al navegador: si contesta, es la
  // pestaña; si tampoco, el navegador entero o la máquina.
  ['que es la pestaña, si el navegador sí contesta', false, { navegador: 'vivo' }, {},
    'y no es JavaScript: la retiene la maqueta, el estilo o una espera síncrona, que el navegador sí contesta'],
  ['que es el navegador, si tampoco contesta', false, { navegador: 'vivo' }, { navegador: 'preso' },
    'y tampoco contesta el navegador: se ha atascado él, o la máquina, ahogada por lo que se ejecuta a la vez'],
  ['que es JavaScript sin preguntar al navegador', false, { navegador: 'preso' }, { pila: null }, CORTADA + ' (dónde, con ZOVILOP_PILA=1)']
]) {
  test('el vigía dice de la pestaña que no contesta ' + que, async () => {
    const suyo = { hash: '#/verificacion', ...estado };
    const { antes, despues } = await vigiada(suyo, () => Object.assign(suyo, { presa: true, ...alColgarse }), pila);
    assert.deepEqual(antes, []);
    assert.deepEqual(despues, ['la pestaña (sonda) no contesta en 0 s, en #/verificacion: ' + dice]);
    assert.equal(!!suyo.preguntado, suyo.navegador !== undefined && !('pila' in alColgarse), 'al navegador, solo si no es JavaScript');
  });
}

// Encendido, el depurador lo atrasa todo: solo con `pila`.
test('el vigía enciende el depurador solo si se le pide la pila', async () => {
  for (const pila of [false, true]) {
    const estado = { hash: '#/panel' };
    await vigiada(estado, null, pila);
    assert.equal(estado.enviado.has('Debugger.enable'), pila);
  }
});

// La que contesta y no da fotogramas no se da por sana: lo que espera
// fotogramas esperaría hasta el plazo del ejecutor sin decir por qué.
test('el vigía dice de la pestaña que contesta y no pinta que no pinta', async () => {
  const estado = { hash: '#/espacio' };
  const { antes, despues } = await vigiada(estado, () => { estado.sinFotogramas = true; });
  assert.deepEqual(antes, []);
  assert.ok(estado.enviado.has('Page.createIsolatedWorld'), 'el fotograma se pide en un mundo aparte');
  assert.deepEqual(despues, ['la pestaña (sonda) contesta, pero no pinta: en 0 s no ha dado ningún fotograma, en #/espacio']);
});

// El documento nuevo se lleva el mundo aparte: se crea otro, y no se acusa.
test('el vigía rehace el mundo aparte cuando el documento cambia, sin acusar a nadie', async () => {
  const estado = { hash: '#/panel' };
  const { antes, despues } = await vigiada(estado, () => { estado.perdidos = estado.contexto; });
  assert.deepEqual([...antes, ...despues], []);
  assert.ok(estado.mundos >= 2, `crea otro mundo al perder el suyo (${estado.mundos})`);
});

test('el ejecutor rechaza un plazo que no es un número de segundos', () => {
  // Ni uno que `setTimeout` no sabe programar: por encima de 2³¹ − 1 ms lo deja
  // en uno, y todas vencerían al empezar.
  for (const plazo of ['0', '-5', 'diez', 'Infinity', '2147484', '99999999']) {
    // La ruta del fichero, no la de la URL: con espacios o tildes en el camino,
    // `pathname` los trae codificados (`%20`) y Node no lo encontraría.
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('../ejecutar.mjs', import.meta.url)), 'firma'],
      { encoding: 'utf8', timeout: 5000, env: { ...process.env, ZOVILOP_PLAZO: plazo } });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /ZOVILOP_PLAZO quiere los segundos/);
  }
});
