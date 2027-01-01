import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// El lector de opciones de las herramientas (`herramientas/argumentos.mjs`),
// en herramientas de muestra ejecutadas aparte: lo que no encaja termina el
// proceso con 2, y eso solo se ve desde fuera. Cada una declara sus opciones y
// dice lo que ha leído de la orden. Van en una carpeta que se borra al
// terminar.
const ARGUMENTOS = new URL('../../herramientas/argumentos.mjs', import.meta.url).href;
const aparte = mkdtempSync(join(tmpdir(), 'zovilop-argumentos-'));
after(() => rmSync(aparte, { recursive: true, force: true }));
const herramienta = (nombre, codigo) => {
  const fichero = join(aparte, nombre + '.mjs');
  writeFileSync(fichero, `import { leerArgumentos, unoDe, variosDe } from ${JSON.stringify(ARGUMENTOS)};\n${codigo}`);
  const ejecutar = (orden) => {
    const r = spawnSync(process.execPath, [fichero, ...orden], { encoding: 'utf8', timeout: 10000 });
    assert.ifError(r.error);
    return r;
  };
  return {
    lee: (orden, leido) => { const r = ejecutar(orden); assert.equal(r.status, 0, r.stderr); assert.deepEqual(JSON.parse(r.stdout), leido, orden.join(' ')); },
    // Lo que no encaja detiene la orden con 2, y dice por qué.
    para: (orden, porque) => { const r = ejecutar(orden); assert.equal(r.status, 2, orden.join(' ')); assert.match(r.stderr, porque, orden.join(' ')); }
  };
};
// Con opciones con valor y una sin él, como la sonda.
const { lee, para } = herramienta('herramienta',
  `const { tiene, opcion, entero } = leerArgumentos({ conValor: ['--solo', '--pasos'], sinValor: ['--tactil'] });
console.log(JSON.stringify({ tactil: tiene('tactil'), solo: opcion('solo', null), pasos: entero('pasos', 120), conSolo: tiene('solo') }));`);

test('lee las opciones sin valor y las que lo llevan, y lo de por defecto si no se dan', () => {
  lee([], { tactil: false, solo: null, pasos: 120, conSolo: false });
  lee(['--tactil', '--solo', 'portada,votar', '--pasos', '7'], { tactil: true, solo: 'portada,votar', pasos: 7, conSolo: true });
  // El orden no importa, y una opción sin valor no se come lo que la sigue.
  lee(['--solo', 'portada', '--tactil'], { tactil: true, solo: 'portada', pasos: 120, conSolo: true });
  // El valor también va pegado, tras un igual.
  lee(['--solo=portada', '--pasos=7'], { tactil: false, solo: 'portada', pasos: 7, conSolo: true });
});

test('con sueltos, los da aparte; y la letra de una opción vale por ella', async () => {
  const { leerArgumentos } = await import(ARGUMENTOS);
  const { opcion, tiene, sueltos } = leerArgumentos({ conValor: ['--jobs'], sinValor: ['--rapido'], cortas: { '-j': '--jobs' }, conSueltos: true },
    ['firma', '-j', '3', 'cotejo', '--rapido']);
  assert.deepEqual(sueltos, ['firma', 'cotejo']);
  assert.equal(opcion('jobs', null), '3');
  assert.equal(tiene('rapido'), true);
  assert.equal(leerArgumentos({ conValor: ['--jobs'], cortas: { '-j': '--jobs' } }, ['-j4']).opcion('jobs', null), '4');
});

// Un argumento suelto o el valor de una opción que no lo lleva no los leería
// nadie, y de una opción repetida solo valdría la primera.
test('lo que no encaja detiene la orden: un argumento suelto, una opción repetida, desconocida o sin su valor, y un valor de más', () => {
  for (const orden of [['portada'], ['--solo', 'portada', 'votar-espera'], ['--tactil', 'x'], ['--pasos', '7', '8']]) {
    para(orden, /No sé qué hacer con «[^»]+»: cada valor va detrás de su opción/);
  }
  for (const orden of [['--pasos', '3', '--pasos', '9'], ['--tactil', '--tactil']]) para(orden, /va una sola vez/);
  for (const orden of [['--solo'], ['--solo', '--tactil'], ['--solo', ''], ['--solo= ']]) para(orden, /--solo pide un valor\./);
  para(['--tactil=si'], /--tactil va sola, sin valor\./);
  para(['--tactill'], /No conozco --tactill\. Se puede: --solo, --pasos, --tactil\./);
  // Y el entero, como tal.
  para(['--pasos', '0'], /--pasos quiere un entero desde 1, y ha recibido «0»/);
});

test('la herramienta que no admite nada lo dice, y no ofrece una lista vacía', () => {
  const sinNada = herramienta('sin-nada', "leerArgumentos({});\nconsole.log('\"hecho\"');");
  sinNada.lee([], 'hecho');
  sinNada.para(['--todas'], /^No conozco --todas\. No admite ninguna\.$/m);
  sinNada.para(['portada'], /^No sé qué hacer con «portada»: .*\. No admite ninguna\.$/m);
});

test('preguntar por una opción que no se declaró es un error de quien la lee', async () => {
  const { leerArgumentos } = await import(ARGUMENTOS);
  const { tiene, opcion } = leerArgumentos({ conValor: ['--solo'], sinValor: ['--tactil'] }, []);
  assert.throws(() => tiene('teclado'), /--teclado no está entre las opciones declaradas/);
  // Una opción sin valor no tiene ninguno que dar.
  assert.throws(() => opcion('tactil', null), /--tactil no está entre las opciones declaradas \(--solo\)/);
  assert.equal(opcion('solo', 'nada'), 'nada');
});

test('un valor de una lista cerrada, y varios separados por comas, solo de los que se admiten', () => {
  const cerrada = herramienta('cerrada', `const { opcion } = leerArgumentos({ conValor: ['--tema', '--temas'] }), admitidos = ['claro', 'oscuro'];
console.log(JSON.stringify({ tema: unoDe('tema', opcion('tema', 'claro'), admitidos), temas: variosDe('temas', opcion('temas', 'claro'), admitidos) }));`);
  cerrada.lee([], { tema: 'claro', temas: ['claro'] });
  cerrada.lee(['--tema', 'oscuro', '--temas', 'oscuro, claro'], { tema: 'oscuro', temas: ['oscuro', 'claro'] });
  // Lo que no está en la lista detiene la orden, y dice qué se puede, con su
  // conjunción: «claro u oscuro».
  cerrada.para(['--tema', 'oscura'], /--tema quiere claro u oscuro, y ha recibido «oscura»\./);
  cerrada.para(['--temas', 'claro,gris,azul'], /--temas no conoce «gris», «azul»\. Se puede: claro, oscuro\./);
  // Y ninguno, tampoco: una lista vacía no haría nada.
  cerrada.para(['--temas', ','], /--temas pide al menos uno, separados por comas: claro u oscuro\./);
});
