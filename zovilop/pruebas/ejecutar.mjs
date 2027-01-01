// El ejecutor de las comprobaciones: pasa cada una con la aplicación servida y
// resume el resultado. La que no afirma nada no se da por aprobada.
//
//   npm run pruebas                     todas
//   npm run pruebas firma cotejo        solo esas
//   npm run pruebas -- --jobs 2         todas, dos a la vez
//   npm run pruebas -- --con-navegador  todas menos las que no abren navegador
//   npm run pruebas -- --sin-navegador  solo las que no abren navegador, sin
//                                       pedir navegador ni aplicación
//
// Los dos guiones son para que npm pase el argumento; con
// `node pruebas/ejecutar.mjs --jobs 2` no hacen falta.
//
// Variables: ZOVILOP_URL (por defecto, la de `npm run dev`), ZOVILOP_CHROME
// (ruta a un Chromium; si falta se busca uno), ZOVILOP_MOTOR (`firefox` o
// `webkit`, para usar ese motor de Playwright), ZOVILOP_PLAZO (segundos
// por comprobación; media hora por defecto) y ZOVILOP_REGISTROS (carpeta para
// la salida entera de las que suspenden). En GitHub, además,
// GITHUB_STEP_SUMMARY, que pone GitHub: el resumen va también a la página de la
// ejecución.
import { availableParallelism } from 'node:os';
import { appendFileSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { APUNTADO_ANTES, URL as DEMO, abreNavegador, chromiumDeLaMaquina, comprobacionesDe, exigirLaAplicacion, motorPedido, salir } from './comun.mjs';
import { cuenta, leerArgumentos, parar } from '../herramientas/argumentos.mjs';
import { enParalelo } from '../herramientas/paralelo.mjs';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));

// Lo que no es `--jobs` (o `-j`), `--con-navegador` ni `--sin-navegador` son
// nombres de comprobaciones. Con `--con-navegador`, de lo pedido se omiten las
// que no abren navegador: el trabajo con navegador de la CI depende del que ya
// las ha pasado, y aquí competirían por las CPU con el servidor y los
// navegadores. Con `--sin-navegador`, al revés: solo esas, sin navegador ni
// aplicación que pedir. Es lo que ejecutan `npm run rapidas` y el trabajo sin
// navegador de la CI: una nueva que no abra navegador entra sola en los dos.
const { tiene, entero, sueltos: pedidas } = leerArgumentos({
  conValor: ['--jobs'], sinValor: ['--con-navegador', '--sin-navegador'], cortas: { '-j': '--jobs' }, conSueltos: true
});
const conNavegador = tiene('con-navegador');
const sinNavegador = tiene('sin-navegador');
if (conNavegador && sinNavegador) parar('--con-navegador y --sin-navegador se excluyen: con las dos no quedaría ninguna.');
const trabajadoresPedidos = tiene('jobs') ? entero('jobs') : null;

// Plazo por comprobación, holgado para `legible`, la más lenta («Cuánto
// tardan», en `pruebas/README.md`; lo que tardó, en el resumen). Sin plazo, la
// CI cancelaría el trabajo entero sin decir cuál se colgó.
//
// `setTimeout` no programa más de 2³¹ − 1 ms (unos 24,8 días): por encima,
// Node lo deja en 1 ms y todas vencerían al empezar. Un plazo así se rechaza
// como cualquier otro que no sirva.
const PLAZO_MAXIMO = Math.floor((2 ** 31 - 1) / 1000);
const plazoDado = process.env.ZOVILOP_PLAZO;
const plazo = plazoDado === undefined || plazoDado === '' ? 1800 : Number(plazoDado);
if (!Number.isFinite(plazo) || plazo <= 0 || plazo > PLAZO_MAXIMO) {
  parar(`ZOVILOP_PLAZO quiere los segundos que se le consienten a cada una, hasta ${PLAZO_MAXIMO}, y ha recibido «${plazoDado}».`);
}

const todas = comprobacionesDe(aqui);
const elegidas = pedidas.length
  ? todas.filter(f => pedidas.some(p => f === p || f === p + '.mjs'))
  : todas;

// Si algún nombre no existe se rechaza todo, en vez de ejecutar solo una parte.
const desconocidas = pedidas.filter(p => !todas.some(f => f === p || f === p + '.mjs'));
if (desconocidas.length || !elegidas.length) {
  parar((desconocidas.length ? `Comprobaciones desconocidas: ${desconocidas.join(', ')}\n` : '')
    + `No hay ninguna comprobación que se llame así. Hay ${todas.length}:\n  ${todas.map(f => f.replace('.mjs', '')).join(' ')}`);
}

// Las que no abren navegador, si se omiten, se dicen; y si no queda ninguna,
// no hay nada que ejecutar, ni navegador ni aplicación que pedir. Las que lo
// abren, omitidas, solo se cuentan: son casi todas.
const abre = (f) => abreNavegador(readFileSync(join(aqui, f), 'utf8'));
const omitidas = conNavegador ? elegidas.filter(f => !abre(f)) : sinNavegador ? elegidas.filter(abre) : [];
const lista = elegidas.filter(f => !omitidas.includes(f));
if (omitidas.length && conNavegador) {
  console.log(`Sin ${omitidas.length === 1 ? 'la que no abre' : `las ${omitidas.length} que no abren`} navegador (--con-navegador): `
    + omitidas.map(f => f.replace('.mjs', '')).join(', ') + '.');
} else if (omitidas.length) {
  console.log(`Sin ${omitidas.length === 1 ? 'la que abre' : `las ${omitidas.length} que abren`} navegador (--sin-navegador).`);
}
if (!lista.length) {
  console.log(conNavegador ? 'Ninguna de las pedidas abre navegador: no queda nada que ejecutar.'
    : 'Todas las pedidas abren navegador: no queda nada que ejecutar.');
  process.exit(0);
}

// Con `--sin-navegador`, ni Playwright, ni la aplicación, ni el navegador: lo
// que queda no los pide.
let chromium, motor, hallado, version;
if (!sinNavegador) {
  // Playwright es dependencia de desarrollo: si falta, se dice una vez.
  try {
    ({ chromium } = await import('playwright'));
  } catch { parar('Falta playwright, que es lo que conduce el navegador: instala lo que fija el lockfile.\n  npm ci'); }

  // Primero, que la aplicación responda.
  await exigirLaAplicacion();

  // El navegador se busca una vez, como lo buscaría cada comprobación suelta,
  // y se les pasa: así ninguna repite la búsqueda. Con otro motor
  // (`ZOVILOP_MOTOR`), el de Playwright, que no se busca.
  try { motor = motorPedido(); } catch (e) { parar(e.message); }
  hallado = motor === 'chromium' ? chromiumDeLaMaquina(chromium) : 'de Playwright';
  if (!hallado) {
    parar('No hay ningún Chromium con el que abrir la aplicación. Instala el de\n'
      + 'Playwright (npx playwright install chromium) o indica cuál usar:\n  ZOVILOP_CHROME=/ruta/a/chrome node pruebas/ejecutar.mjs');
  }
  if (motor === 'chromium') process.env.ZOVILOP_CHROME = hallado;

  // Que la ruta exista no implica que arranque: se prueba una vez, y se apunta
  // qué versión es, para la cabecera.
  try {
    const b = motor === 'chromium'
      ? await chromium.launch({ executablePath: process.env.ZOVILOP_CHROME })
      : await (await import('playwright'))[motor].launch();
    version = typeof b.version === 'function' ? b.version() : undefined;
    await b.close();
  } catch (e) {
    parar(`No arranca el navegador ${motor === 'chromium' ? 'de ' + process.env.ZOVILOP_CHROME : motor + ' de Playwright (npx playwright install ' + motor + ')'}:\n  ${String(e.message).split('\n')[0]}`);
  }
}

// `availableParallelism()` y no `cpus().length`, que cuenta las de la máquina
// aunque la afinidad del contenedor sea menor.
const hilos = availableParallelism();

// Por defecto, tantas a la vez como CPU, sin pasar de las que se piden. En
// orden alfabético: ordenar por duración apenas ahorraría tiempo.
const trabajadores = Math.max(1, Math.min(trabajadoresPedidos ?? hilos, lista.length));

const reloj = (ms) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${(ms / 1000).toFixed(1).replace('.', ',')} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
};

// Cada comprobación va en su propio grupo de procesos, y al grupo se le habla
// entero: así se cierra con ella lo que haya puesto en marcha sin apartarlo,
// como el `ng build` de `compila` y `paquete`. Si no, seguiría con la salida
// abierta, y `close` no llegaría hasta el plazo. El navegador no va en ese grupo:
// Playwright lo lanza en el suyo (`detached`), con la entrada y la salida
// conectadas a la comprobación y no al ejecutor, y lo que lo cierra es que se
// corte su tubería de DevTools al terminar ella (también con SIGKILL). Quien lo
// lance de otro modo (como servidor aparte, o conectándose a uno ya abierto)
// tendrá que cerrarlo él. En Windows no hay grupos: se habla al proceso.
const enGrupo = process.platform !== 'win32';
const avisar = (p, senal) => {
  try { if (enGrupo && p.pid) process.kill(-p.pid, senal); else p.kill(senal); } catch { /* ya no está */ }
};

// Las que están en marcha, para cerrarlas si se interrumpe la ejecución.
const enMarcha = new Set();
for (const [senal, numero] of [['SIGINT', 2], ['SIGTERM', 15]]) {
  process.on(senal, () => {
    for (const p of enMarcha) avisar(p, 'SIGTERM');
    process.exit(128 + numero);
  });
}

const ejecuta = (f) => new Promise(res => {
  const desde = Date.now();
  const p = spawn(process.execPath, [join(aqui, f)], { env: process.env, detached: enGrupo });
  enMarcha.add(p);
  // Decodificado por el flujo: `salida += d` trozo a trozo partiría caracteres
  // de varios bytes («ñ»), y de aquí saca `detalle` el texto de la aserción.
  p.stdout.setEncoding('utf8');
  p.stderr.setEncoding('utf8');
  let salida = '';
  p.stdout.on('data', d => salida += d);
  p.stderr.on('data', d => salida += d);
  // Pasado el plazo, SIGTERM (Playwright cierra su navegador) y, a los cinco
  // segundos, SIGKILL.
  let vencida = false;
  const vence = setTimeout(() => {
    vencida = true;
    avisar(p, 'SIGTERM');
    setTimeout(() => avisar(p, 'SIGKILL'), 5000).unref();
  }, plazo * 1000);
  let terminada = false;
  const termina = (code) => {
    if (terminada) return;
    terminada = true;
    clearTimeout(vence);
    enMarcha.delete(p);
    res({ code, salida, ms: Date.now() - desde, vencida });
  };
  // Si ni siquiera arranca, el aviso llega por `error`, y quizá nunca por `close`.
  p.on('error', e => { salida += `\nNo arranca: ${e.message}\n`; termina(1); });
  // Si la corta una señal, `close` trae un código nulo: no es un aprobado.
  p.on('close', code => termina(code ?? 1));
  // Acabada la comprobación, lo que quede de su grupo (un navegador huérfano)
  // sobra: se le da un momento para soltar la salida y se cierra, y con él
  // llega `close`.
  p.on('exit', () => setTimeout(() => { if (!terminada) avisar(p, 'SIGKILL'); }, 2000).unref());
});

// Dónde iba la que acaba en un error («Timeout 30000ms exceeded» no lo dice):
// su última sección «— … —» y el primer renglón de la pila en la comprobación.
// Si la pila pasa antes por `comun.mjs` (venció una espera suya), el renglón de
// la ayuda va detrás: el de la comprobación es el que dice quién la pidió.
const SECCION = /^—\s.+\s—$/;
const nombreDeSeccion = (l) => l.replace(/^—\s|\s—$/g, '');
const donde = (lineas) => {
  const seccion = [...lineas].reverse().find(l => SECCION.test(l));
  const sitios = lineas.filter(l => /^at\s/.test(l)).map(l => l.match(/[\\/]pruebas[\\/]([^\\/]+\.mjs:\d+)/)?.[1]).filter(Boolean);
  const propio = sitios.find(sitio => !sitio.startsWith('comun.mjs:'));
  const ayuda = sitios[0]?.startsWith('comun.mjs:') ? sitios[0] : null;
  const sitio = propio && ayuda ? `${propio}, en ${ayuda}` : propio ?? ayuda;
  return [seccion ? `en «${nombreDeSeccion(seccion)}»` : '', sitio ? `(${sitio})` : ''].filter(Boolean);
};

// Cada «FALLO» con lo que necesita para leerse solo: su sección, cuando cambia,
// y, si su rótulo sigue al de antes (va sangrado, «  y los lleva todos»), el
// renglón al que sigue. Los rótulos se repiten entre secciones, y uno sangrado
// no dice nada sin el suyo.
const incumplidasConSuSitio = (salida) => {
  const dichas = [];
  let seccion = '', dicha = '', anterior = '';
  for (const l of salida.split('\n')) {
    if (SECCION.test(l.trim())) { seccion = nombreDeSeccion(l.trim()); anterior = ''; continue; }
    const m = l.match(/^ {2}(?:ok {2}|FALLO )(.*)$/);
    if (!m) continue;
    const sigue = /^\s/.test(m[1]);
    if (!sigue) anterior = m[1];
    if (!l.startsWith('  FALLO ')) continue;
    if (seccion && seccion !== dicha) { dichas.push(`en «${seccion}»`); dicha = seccion; }
    dichas.push(`FALLO ${sigue && anterior ? `${anterior} → ${m[1].trim()}` : m[1].trim()}`);
    if (dichas.filter(d => d.startsWith('FALLO ')).length === 4) break;
  }
  return dichas;
};

// Lo que la vigilancia apuntó antes del error: `banco` lo vuelca al
// salir, por la salida normal, y el error va por la de errores, así que pueden
// llegar en cualquier orden. Se aparta de los renglones, para no tomarlo por el
// error, y va detrás del error y de dónde iba, dos como mucho.
const sinLoApuntado = (todas) => {
  const i = todas.indexOf(APUNTADO_ANTES);
  if (i < 0) return { lineas: todas, antes: [] };
  let j = i + 1;
  while (j < todas.length && todas[j].startsWith('- ')) j++;
  const apuntados = todas.slice(i + 1, j).map(l => l.slice(2));
  const resto = apuntados.length > 2 ? ` (y ${apuntados.length - 2} más)` : '';
  return { lineas: [...todas.slice(0, i), ...todas.slice(j)],
           antes: apuntados.length ? [`y antes: ${apuntados.slice(0, 2).join(' · ')}${resto}`] : [] };
};

// Qué contar de una que falla. Si acabó en una excepción, lo útil es su
// mensaje, no el epílogo de Node («Node.js v22…») ni el volcado del objeto.
const detalle = (salida) => {
  const incumplidas = incumplidasConSuSitio(salida);
  if (incumplidas.length) return incumplidas.join('\n     ');
  // Lo que `fin()` enumera tras «N FALLOS:» sin haberlo afirmado: lo que apunta
  // el vigía de la pestaña (la consola, un recurso que no llega). Solo ahí: el
  // registro de llamadas de Playwright también lleva renglones «  - …».
  const enumeradas = salida.split(/^\d+ FALLOS?:$/m).slice(1).join('\n').match(/^\s*-\s.*$/gm);
  if (enumeradas?.length) return enumeradas.slice(0, 4).map(s => s.trim()).join('\n     ');
  // Acabó en una excepción: va al final y se busca hacia atrás, sin lo que la
  // vigilancia volcó al salir (`sinLoApuntado`) ni los colores con que
  // Playwright pinta su registro de llamadas.
  const { lineas, antes } = sinLoApuntado(salida.split('\n').map(l => l.replace(/\x1b\[[0-9;]*m/g, '').trim()));
  // Primero el error: «TimeoutError: …» parece un par «clave: valor» y el bucle
  // de abajo se lo saltaría.
  const error = [...lineas].reverse().find(l => /^\w*Error( \[\w+\])?:\s/.test(l));
  if (error) return [error, ...donde(lineas), ...antes].join('\n     ');
  // Playwright encabeza los suyos con la llamada, sin «Error:»
  // («page.screenshot: Timeout 30000ms exceeded.»): el nombre lleva punto, y
  // la clave de un par del volcado, no.
  const llamada = [...lineas].reverse().find(l => /^[a-z]\w*(\.[a-z]\w*)+: \S/i.test(l));
  if (llamada) return [llamada, ...donde(lineas), ...antes].join('\n     ');
  for (let i = lineas.length - 1; i >= 0; i--) {
    const l = lineas[i];
    if (!l) continue;
    if (/^(at\s|node:|\^|triggerUncaughtException|Node\.js v)/.test(l)) continue;
    // Llaves, pares «clave: valor» y elementos entrecomillados del volcado del
    // objeto de error (el `log` de Playwright, renglón a renglón).
    if (/^[{}[\]]/.test(l) || /^[a-zA-Z_$][\w$]*:\s/.test(l) || /^['"`]/.test(l)) continue;
    // Si lo último que queda son aciertos, no hay mensaje que extraer.
    if (/^(ok|FALLO)\s/.test(l)) break;
    return [l, ...donde(lineas), ...antes].join('\n     ');
  }
  return salida.trim().split('\n').slice(-3).join('\n     ');
};

// Con qué navegador: las que miden píxeles pueden contestar distinto con otra
// compilación, y si el que espera Playwright no está en disco se usa otro sin
// preguntar (`chromiumDeLaMaquina`). La salida deja constancia, y lo avisa.
// Sin navegador, no hay nada que decir de él.
const aLaVez = trabajadores === 1 ? 'de una en una' : `${trabajadores} a la vez`;
if (sinNavegador) {
  console.log(`${cuenta(lista.length, 'comprobación', 'comprobaciones')} sin navegador · ${hilos} CPU · ${aLaVez}\n`);
} else {
  const esperado = (() => { try { return motor === 'chromium' ? chromium.executablePath() : undefined; } catch { return undefined; } })();
  const navegador = (motor === 'chromium' ? `${hallado} (Chromium${version ? ' ' + version : ''})` : `${motor} de Playwright${version ? ' ' + version : ''}`);
  console.log(`${cuenta(lista.length, 'comprobación', 'comprobaciones')} en ${DEMO} · ${hilos} CPU · ${aLaVez}\n` +
              `Navegador: ${navegador}` +
              (esperado && esperado !== hallado ? `\n  No es el que espera Playwright (${esperado}): las que miden píxeles pueden contestar distinto.` : '') +
              '\n');
}
const malas = [], vacias = [], resultados = [];
let total = 0;

// Cada renglón se escribe entero al terminar, para que no se pisen con varias
// en marcha; salen en orden de llegada.
const registros = process.env.ZOVILOP_REGISTROS;

const anota = (f, { code, salida, ms, vencida }) => {
  const nombre = f.replace('.mjs', '');
  // Cuántas cosas ha afirmado: las líneas «ok» y las «FALLO».
  const afirmaciones = (salida.match(/^\s{2}(ok|FALLO)\s/gm) || []).length;
  // Un «FALLO» cuenta aunque salga con cero: sin llegar a `fin()`, el código de
  // salida no lo refleja.
  const incumplida = /^\s{2}FALLO\s/m.test(salida);
  const falla = vencida || code !== 0 || incumplida;
  // El resumen trae cuatro fallos; la salida entera, también la de la que no
  // afirma nada, va a ZOVILOP_REGISTROS si se pide (la CI la publica).
  if ((falla || !afirmaciones) && registros) {
    mkdirSync(registros, { recursive: true });
    writeFileSync(join(registros, `${nombre}.log`), salida);
  }
  // Sin afirmaciones no se aprueba, aunque escriba «sin fallos».
  const resultado = vencida ? 'SUPERA EL PLAZO' : falla ? 'FALLA' : !afirmaciones ? 'no afirma nada'
    : cuenta(afirmaciones, 'comprobada', 'comprobadas');
  resultados.push({ nombre, ms, resultado });
  console.log(`  ${nombre.padEnd(16)}${reloj(ms).padStart(10)}  ${resultado}`);
  if (vencida) {
    malas.push({ nombre, detalle: [`superó el plazo de ${reloj(plazo * 1000)} y se detuvo`, ...donde(salida.split('\n').map(s => s.trim()))].join('\n     ') });
  } else if (falla) malas.push({ nombre, detalle: detalle(salida) });
  else if (!afirmaciones) vacias.push(nombre);
  else total += afirmaciones;
};

const desdeElPrincipio = Date.now();
await enParalelo(lista, trabajadores, async (f) => anota(f, await ejecuta(f)));
const transcurrido = Date.now() - desdeElPrincipio;

console.log('');
if (vacias.length) console.log(`${vacias.length} sin afirmar nada (no cuentan): ${vacias.join(', ')}`);
if (malas.length) {
  console.log(`\n${malas.length} ${malas.length === 1 ? 'FALLA' : 'FALLAN'}:`);
  for (const m of malas) console.log(`\n  ${m.nombre}\n     ${m.detalle}`);
} else if (!vacias.length) {
  console.log(`${lista.length === 1 ? 'En verde' : 'Todas en verde'}: ${cuenta(total, 'cosa afirmada', 'cosas afirmadas')}.`);
}

// Los tiempos se escriben aunque algo falle: la suma, lo que ha tardado todo y
// el suelo (el mayor entre la suma repartida y la más lenta sola). Cerca del
// suelo, lo que queda es acelerar la más lenta, no ejecutar más a la vez.
const suma = resultados.reduce((n, x) => n + x.ms, 0);
const lenta = resultados.reduce((a, b) => (b.ms > a.ms ? b : a));
if (trabajadores === 1 || resultados.length < 2) {
  console.log(`\n${reloj(suma)} en total.`);
} else {
  const suelo = Math.max(suma / trabajadores, lenta.ms);
  console.log(`\nSuman ${reloj(suma)} y, repartidas entre ${trabajadores}, han tardado ${reloj(transcurrido)}.`);
  console.log(`El suelo era ${reloj(suelo)}: la suma entre ${trabajadores} (${reloj(suma / trabajadores)}) ` +
              `o la más lenta\nsola (${lenta.nombre}, ${reloj(lenta.ms)}), lo que sea mayor.`);
}

// En GitHub, el resumen va también a la página de la ejecución
// (`GITHUB_STEP_SUMMARY`): quien abre un pull request ve qué falló, y dónde,
// sin abrir el registro del paso. Primero el veredicto y el detalle de las que
// fallan; debajo, plegada, cada una con su tiempo. Si no se puede escribir, se
// dice y el veredicto no cambia.
const paginaDeLaEjecucion = process.env.GITHUB_STEP_SUMMARY;
if (paginaDeLaEjecucion) {
  const celda = (t) => String(t).replace(/\|/g, '\\|');
  const de = cuenta(lista.length, 'comprobación', 'comprobaciones');
  const veredicto = malas.length ? `${malas.length} ${malas.length === 1 ? 'falla' : 'fallan'} de ${de}`
    : vacias.length ? `${vacias.length} sin afirmar nada de ${de}`
    : `${lista.length === 1 ? 'En verde' : 'Todas en verde'}: ${de}, ${cuenta(total, 'cosa afirmada', 'cosas afirmadas')}`;
  const pagina = [
    `### Comprobaciones${sinNavegador ? ' sin navegador' : conNavegador ? ' con navegador' : ''}: ${veredicto}`, '',
    ...malas.flatMap((m) => [`**${m.nombre}**`, '', '~~~text', m.detalle.replace(/\n {5}/g, '\n'), '~~~', '']),
    ...(vacias.length ? [`Sin afirmar nada (no cuentan): ${vacias.join(', ')}`, ''] : []),
    '<details><summary>Cada una, con su tiempo</summary>', '',
    '| Comprobación | Tiempo | Resultado |', '|---|---:|---|',
    ...resultados.map((c) => `| ${celda(c.nombre)} | ${reloj(c.ms)} | ${celda(c.resultado)} |`),
    '', '</details>', ''
  ].join('\n');
  try {
    appendFileSync(paginaDeLaEjecucion, pagina);
  } catch (e) {
    console.log(`\nNo se ha podido escribir el resumen en la página de la ejecución: ${e.message}`);
  }
}

// `salir` deja que el resumen llegue entero por la tubería de la CI.
salir(malas.length || vacias.length ? 1 : 0);
