import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
// El registro administrativo como lo lee Transparencia: del archivo que ofrece
// descargar. Se cargan el lector real y las piezas con que el servicio escribe
// el documento (`csvDe`, `hojaDeLaFila`, `eslabonDeLaHoja`), y la hoja y el
// eslabón se rehacen además con el SHA-256 de Node, como lo haría cualquiera.
import * as R from '../../src/components/transparencia/registro-publicado.ts';
import { csvDe, eslabonDeLaHoja, hojaDeLaFila } from '../../src/services/nucleo.ts';
import { ACTA_DEL_ALTA, ACTA_DEL_CODIGO_AGOTADO, actaDeLaCorreccion, actaDelAmbito, actaDelAmbitoAlNacer, actaDelCodigo, actaDelCotejo, actaDelNombre,
  actaDelOlvido } from '../../src/services/actas.ts';

const sha = (texto) => createHash('sha256').update(texto, 'utf8').digest('hex');
const COLUMNAS = ['ID', 'Fecha (UTC)', 'Hora (UTC)', 'Actor', 'Acción', 'Sal', 'Hoja', 'Eslabón'];
const sal = (i) => sha(`sal ${i}`).slice(0, 32);
// Tres actas, cada una con su sal, su hoja y su eslabón, como las encadena el
// servicio; la que se dé con `hoja`, como la deja un olvido, con otra sal.
const FILAS = [
  ['01/03/2026', '10:00:00', 'Ana', 'Despliega la casa «Ateneo»'],
  ['01/03/2026', '10:05:00', 'Ana', 'Coteja el vínculo de Berta: Coro'],
  ['01/03/2026', '10:06:00', '=Berta', 'Activa su cuenta']
];
const OTRA_SAL = sal('de un olvido');
const encadenadas = (filas) => {
  let anterior = '';
  return filas.map((f, i) => {
    const conSal = f.sal ?? (f.hoja ? OTRA_SAL : sal(i)), hoja = f.hoja ?? hojaDeLaFila(conSal, f.fila);
    anterior = eslabonDeLaHoja(anterior, hoja);
    return [String(i + 1), ...f.fila, conSal, hoja, anterior];
  });
};
const documento = (filas) => csvDe(COLUMNAS, encadenadas(filas));
const LIMPIO = FILAS.map(fila => ({ fila }));
// La frase del olvido que cita unas actas, por su ordinal, cada una con la
// huella de la fila que se le da (`actaDelOlvido`): la hoja de cómo queda, con
// la sal nueva.
const olvidoQueCita = (numero, citas) => actaDelOlvido(numero, numero ? 3 : 0,
  citas.map(([ordinal, fila]) => ({ que: 'acta', numero: ordinal, huella: hojaDeLaFila(OTRA_SAL, fila) })));
const TACHADA = [...FILAS[1].slice(0, 3), 'Coteja el vínculo de Identidad olvidada: Coro'];

test('la hoja es el SHA-256 de la sal, dos puntos y la fila; el eslabón, el del anterior, dos puntos y la hoja', () => {
  const celdas = FILAS[0].map(c => `"${c}"`).join(',');
  assert.equal(hojaDeLaFila(sal(0), FILAS[0]), sha(`${sal(0)}:${celdas}`));
  assert.equal(eslabonDeLaHoja('', 'x'), sha(':x'));
  // La celda que una hoja de cálculo ejecutaría entra desarmada, como se publica.
  assert.equal(hojaDeLaFila(sal(2), FILAS[2]), sha(`${sal(2)}:"01/03/2026","10:06:00","'=Berta","Activa su cuenta"`));
});

test('del archivo salen las actas, y la cadena se rehace entera', () => {
  const actas = R.leerRegistro(documento(LIMPIO));
  assert.deepEqual(actas.map(a => a.fila), FILAS, 'con el texto firmado, sin el apóstrofo que desarma la celda');
  assert.equal(R.hojasQueNoSalen(actas), 0);
  assert.equal(R.eslabonesRotos(actas), 0);
  assert.deepEqual([actas, [actas[1], actas[0], actas[2]]].map(R.actasFueraDeOrden), [0, 2], 'cada una en su puesto, sin retroceder');
  assert.ok(R.cuadraElSello(actas, { actas: 2, eslabon: actas[1].eslabon }) && !R.cuadraElSello(actas, { actas: 0, eslabon: '' }),
    'un sello sin ninguna acta no prueba nada: el registro nace con el comicio');
  assert.ok(!R.cuadraElSello(actas, { actas: 2, eslabon: actas[2].eslabon }) && !R.cuadraElSello(actas, { actas: 4, eslabon: actas[2].eslabon }),
    'un sello cuadra con el eslabón de su acta, no con el de otra ni con un acta que no está');
  const elSegundo = (hito) => R.cuadraElSello(actas, { actas: 2, eslabon: actas[1].eslabon }, Date.parse(hito));
  assert.deepEqual([elSegundo('2026-03-01T10:05:01Z'), elSegundo('2026-03-01T10:05:00Z')], [true, false], 'y su última acta va antes del hito que sella');
});

test('un acta cambiada no da su hoja; rehecha la cadena entera, el sello de antes ya no cuadra', () => {
  const limpio = R.leerRegistro(documento(LIMPIO));
  const sello = { actas: 3, eslabon: limpio[2].eslabon };
  const cambiada = LIMPIO.map((f, i) => i === 1 ? { fila: [...f.fila.slice(0, 3), 'Coteja el vínculo de Berta: Cuerda'] } : f);
  // Con la hoja y los eslabones de antes, la hoja no sale de su fila.
  const csv = documento(LIMPIO).replace('Coteja el vínculo de Berta: Coro', 'Coteja el vínculo de Berta: Cuerda');
  assert.equal(R.hojasQueNoSalen(R.leerRegistro(csv)), 1);
  // Rehecha solo la hoja, la cadena se rompe en ella.
  const soloLaHoja = encadenadas(cambiada).map((f, i) => [...f.slice(0, 7), limpio[i].eslabon]);
  const rota = R.leerRegistro(csvDe(COLUMNAS, soloLaHoja));
  assert.deepEqual([R.hojasQueNoSalen(rota), R.eslabonesRotos(rota)], [0, 1]);
  // Rehecha la hoja y la cadena desde ella, todo cuadra, salvo el sello.
  const rehecho = R.leerRegistro(documento(cambiada));
  assert.equal(R.hojasQueNoSalen(rehecho) + R.eslabonesRotos(rehecho), 0);
  assert.ok(!R.cuadraElSello(rehecho, sello), 'el sello de antes ya no es el de este registro');
  // Y un acta intercalada mueve todos los eslabones de después.
  const intercalada = R.leerRegistro(documento([LIMPIO[0], { fila: ['01/03/2026', '10:01:00', 'Ana', 'Renueva la clave de alta'] }, ...LIMPIO.slice(1)]));
  assert.equal(R.eslabonesRotos(intercalada), 0);
  assert.ok(!R.cuadraElSello(intercalada, sello) && !R.cuadraElSello(intercalada, { actas: 2, eslabon: limpio[1].eslabon }));
});

test('tras un olvido, el acta en que tachó un nombre conserva su hoja, y la cadena y los sellos siguen', () => {
  const limpio = R.leerRegistro(documento(LIMPIO));
  // El olvido tacha el nombre y anota su acta al final, firmada por la
  // identidad olvidada: cita el acta que cambió por su ordinal, con la huella
  // de cómo queda su fila.
  const OLVIDO = { fila: ['01/03/2026', '11:00:00', 'Identidad olvidada', olvidoQueCita(2, [[2, TACHADA]])] };
  const olvidado = [...LIMPIO.map((f, i) => i === 1 ? { fila: TACHADA, hoja: limpio[1].hoja } : f), OLVIDO];
  const actas = R.leerRegistro(documento(olvidado));
  assert.equal(R.hojasQueNoSalen(actas) + R.eslabonesRotos(actas), 0);
  assert.ok(R.cuadraElSello(actas, { actas: 3, eslabon: limpio[2].eslabon }), 'el sello de antes sigue cuadrando');
  // Con la sal que publica ahora, la hoja no confirma el nombre a quien lo adivine.
  assert.notEqual(hojaDeLaFila(actas[1].sal, FILAS[1]), limpio[1].hoja);
  // Una hoja sin la forma de una huella no se da por buena.
  assert.equal(R.hojasQueNoSalen(R.leerRegistro(documento(olvidado.map((f, i) => i === 1 ? { ...f, hoja: 'x' } : f)))), 1);
  // Ni la de un acta que ese olvido no cita, aunque lleve la identidad
  // olvidada: quien reescribiera otra acta no la haría pasar por suya.
  const otra = R.leerRegistro(documento(olvidado.map((f, i) => i === 2
    ? { fila: [...f.fila.slice(0, 2), 'Identidad olvidada', f.fila[3]], hoja: limpio[2].hoja } : f)));
  assert.equal(R.eslabonesRotos(otra), 0, 'la cadena sigue: la hoja es la de antes');
  assert.equal(R.hojasQueNoSalen(otra), 1, 'pero ningún olvido cita el acta 3');
  // Ni la que el olvido cita, reescrita después: ya no da la huella que él le
  // puso, aunque lleve la identidad olvidada.
  const reescrita = R.leerRegistro(documento(olvidado.map((f, i) => i === 1
    ? { fila: [...TACHADA.slice(0, 3), 'Coteja el vínculo de Identidad olvidada: Cuerda'], hoja: limpio[1].hoja } : f)));
  assert.equal(R.eslabonesRotos(reescrita), 0, 'la cadena sigue');
  assert.equal(R.hojasQueNoSalen(reescrita), 1, 'pero el acta no da la huella que le puso su olvido');
  // Ni la que el olvido cita tal como queda, si no lleva la identidad olvidada:
  // lo que cambió en ella no fue un nombre.
  const citandoLa = (fila, ...citas) => R.leerRegistro(documento([...LIMPIO.map((f, i) => i === 1 ? { fila, hoja: limpio[1].hoja } : f),
    ...citas.map((cita) => ({ fila: ['01/03/2026', '11:00:00', 'Identidad olvidada', olvidoQueCita(0, [[2, cita]])] }))]));
  const sinMarca = [...FILAS[1].slice(0, 3), 'Coteja el vínculo de Berta: Cuerda'];
  assert.equal(R.hojasQueNoSalen(citandoLa(sinMarca, sinMarca)), 1);
  // De la que tacharon dos olvidos, vale la cita del último: como la dejó el
  // primero, ya no.
  const deDos = [...TACHADA.slice(0, 3), 'Coteja el vínculo de Identidad olvidada: Identidad olvidada'];
  assert.deepEqual([R.hojasQueNoSalen(citandoLa(deDos, TACHADA, deDos)), R.hojasQueNoSalen(citandoLa(TACHADA, TACHADA, deDos))], [0, 1]);
  // Un acta que sigue como se firmó, y que un olvido dice haber cambiado, no;
  // tampoco si ya nombraba entonces a la identidad olvidada.
  for (const intacta of [LIMPIO[1], { fila: TACHADA, sal: OTRA_SAL }]) assert.equal(R.hojasQueNoSalen(R.leerRegistro(documento([LIMPIO[0], intacta, LIMPIO[2], OLVIDO]))), 1);
  // Ni la de un olvido reescrito, ni las que cita: ningún otro cambia su acta,
  // aunque la cite con la huella de cómo queda.
  const otroOlvido = { fila: ['01/03/2026', '12:00:00', 'Identidad olvidada', olvidoQueCita(0, [[4, OLVIDO.fila]])] };
  assert.equal(R.hojasQueNoSalen(R.leerRegistro(documento([...olvidado.slice(0, 3), { ...OLVIDO, hoja: 'ab'.repeat(32) }, otroOlvido]))), 2);
});

test('un acta cambiada que ningún olvido explica no da su hoja por buena, aunque la cadena y el sello cuadren', () => {
  const limpio = R.leerRegistro(documento(LIMPIO));
  const sello = { actas: 3, eslabon: limpio[2].eslabon };
  // Cambiada, con otra sal y con la hoja de antes: la cadena sigue, y el sello.
  const tapada = R.leerRegistro(documento(LIMPIO.map((f, i) => i === 1
    ? { fila: [...f.fila.slice(0, 3), 'Coteja el vínculo de Berta: Cuerda'], hoja: limpio[1].hoja } : f)));
  assert.ok(R.eslabonesRotos(tapada) === 0 && R.cuadraElSello(tapada, sello));
  assert.equal(R.hojasQueNoSalen(tapada), 1, 'pero no lleva la identidad olvidada, ni la sigue un olvido');
  // Con la identidad olvidada y sin el acta del olvido después, tampoco.
  const sinOlvido = R.leerRegistro(documento(LIMPIO.map((f, i) => i === 1
    ? { fila: [...f.fila.slice(0, 3), 'Coteja el vínculo de Identidad olvidada: Coro'], hoja: limpio[1].hoja } : f)));
  assert.equal(R.hojasQueNoSalen(sinOlvido), 1, 'un olvido que no consta no explica nada');
  // Ni con un olvido anotado antes que ella, aunque la cite: lo que tacha un
  // olvido es anterior.
  const OLVIDO = { fila: ['01/03/2026', '10:01:00', 'Identidad olvidada', olvidoQueCita(0, [[3, TACHADA]])] };
  const antes = R.leerRegistro(documento([LIMPIO[0], OLVIDO, ...LIMPIO.slice(1).map((f, i) => i === 0
    ? { fila: [...f.fila.slice(0, 3), 'Coteja el vínculo de Identidad olvidada: Coro'], hoja: limpio[1].hoja } : f)]));
  assert.equal(R.hojasQueNoSalen(antes), 1);
  // Ni con un olvido después que no la cita, o que no firma la identidad
  // olvidada.
  const conOlvido = (accion, actor = 'Identidad olvidada') => R.leerRegistro(documento([...LIMPIO.map((f, i) => i === 1
    ? { fila: [...f.fila.slice(0, 3), 'Coteja el vínculo de Identidad olvidada: Coro'], hoja: limpio[1].hoja } : f),
  { fila: ['01/03/2026', '11:00:00', actor, accion] }]));
  assert.equal(R.hojasQueNoSalen(conOlvido(olvidoQueCita(2, []))), 1, 'sin citarla');
  assert.equal(R.hojasQueNoSalen(conOlvido(olvidoQueCita(2, [[1, FILAS[0]], [3, FILAS[2]]]))), 3, 'citando otras, que siguen como se firmaron');
  assert.equal(R.hojasQueNoSalen(conOlvido(olvidoQueCita(0, [[2, TACHADA]]), 'Ana')), 1, 'firmado por otra');
  assert.equal(R.hojasQueNoSalen(conOlvido(olvidoQueCita(0, [[2, FILAS[1]]]))), 1, 'citándola con la huella de otra fila');
  assert.equal(R.hojasQueNoSalen(conOlvido(olvidoQueCita(0, [[2, TACHADA]]))), 0, 'y citándola con la suya, sí');
});

// El compromiso de la semilla: el comicio nace con el acta del calendario y,
// en el mismo segundo, la de la semilla, que firma el servicio, antes del
// inicio que fija la primera. La cabecera del libro cita la segunda por su
// ordinal, su instante y su huella (`lineaDelCompromiso`).
const SEMILLA = sha('semilla');
const HUELLA = sha(SEMILLA);
const CALENDARIO = 'Fija el calendario: cuatro semanas desde el 08/03/2026 a las 12:00 (Europe/Madrid); '
  + 'la votación cierra el 05/04/2026 a las 12:00, en UTC 2026-04-05T10:00:00.000Z';
const compromete = (huella) => `Compromete la semilla del sorteo: su huella SHA-256 es ${huella}`;
const NACE = [
  ['01/03/2026', '10:00:00', 'Ana', 'Despliega la casa «Ateneo»'],
  ['01/03/2026', '10:07:00', 'Ana', CALENDARIO],
  ['01/03/2026', '10:07:00', 'Servicio Zovilop', compromete(HUELLA)],
  ['02/03/2026', '09:00:00', 'Ana', 'Coteja el vínculo de Berta: Coro']
].map(fila => ({ fila }));
const CITA = { ordinal: 3, instante: Date.parse('2026-03-01T10:07:00Z'), huella: HUELLA };

test('la semilla comprometida: la da, y el acta citada es la única, con la del calendario, antes de su inicio y con su sal', () => {
  const actas = R.leerRegistro(documento(NACE));
  assert.equal(R.cotejarLaSemilla(actas, SEMILLA, CITA), 'comprometida');
  assert.equal(R.cotejarLaSemilla(actas, sha('otra'), CITA), 'no-la-da', 'otra semilla no da la huella');
  assert.equal(R.cotejarLaSemilla(actas, '', CITA), 'no-la-da', 'ni ninguna');
  // La cabecera ha de citarla como es: su ordinal y su instante.
  assert.equal(R.cotejarLaSemilla(actas, SEMILLA, { ...CITA, ordinal: 2 }), 'sin-acta');
  assert.equal(R.cotejarLaSemilla(actas, SEMILLA, { ...CITA, instante: CITA.instante + 1000 }), 'sin-acta');
});

test('una semilla escogida después no pasa por comprometida, aunque la cadena se rehaga', () => {
  const otra = sha('otra semilla'), cita = { ...CITA, huella: sha(otra) };
  const rehecho = (filas) => R.leerRegistro(documento(filas.map(fila => ({ fila }))));
  const NACIDAS = NACE.map(f => f.fila);
  // Otra acta de semilla, añadida después con la cadena rehecha: hay dos.
  const anadida = rehecho([...NACIDAS, ['02/03/2026', '09:30:00', 'Ana', compromete(sha(otra))]]);
  assert.equal(R.eslabonesRotos(anadida) + R.hojasQueNoSalen(anadida), 0, 'la cadena cuadra');
  assert.equal(R.cotejarLaSemilla(anadida, otra, { ...cita, ordinal: 5, instante: Date.parse('2026-03-02T09:30:00Z') }), 'sin-acta');
  assert.equal(R.cotejarLaSemilla(anadida, SEMILLA, CITA), 'sin-acta', 'ni la primera, con otra detrás');
  // La misma acta, reescrita con su sal y su hoja nuevas: la cadena rehecha
  // cuadra, pero no el eslabón que se anotó antes. La cita la da por
  // comprometida: lo que la delata son los sellos.
  const reescrita = rehecho(NACIDAS.map((f, i) => i === 2 ? [...f.slice(0, 3), compromete(sha(otra))] : f));
  assert.equal(R.cotejarLaSemilla(reescrita, otra, cita), 'comprometida', 'sola, la reescritura con su cadena se ve en los sellos');
  // Firmada a otra hora que la del calendario, o por una persona y no por el
  // servicio (también la que convocó), o sin la del calendario justo antes, o
  // después del inicio que fija: no nació con el comicio.
  const aOtraHora = rehecho(NACIDAS.map((f, i) => i === 2 ? ['01/03/2026', '10:08:00', f[2], f[3]] : f));
  assert.equal(R.cotejarLaSemilla(aOtraHora, SEMILLA, { ...CITA, instante: Date.parse('2026-03-01T10:08:00Z') }), 'sin-acta');
  for (const quien of ['Berta', 'Ana']) {
    const dePersona = rehecho(NACIDAS.map((f, i) => i === 2 ? [...f.slice(0, 2), quien, f[3]] : f));
    assert.equal(R.cotejarLaSemilla(dePersona, SEMILLA, CITA), 'sin-acta', `firmada por ${quien}`);
  }
  const sinCalendario = rehecho(NACIDAS.map((f, i) => i === 1 ? [...f.slice(0, 3), 'Renueva la clave de alta'] : f));
  assert.equal(R.cotejarLaSemilla(sinCalendario, SEMILLA, CITA), 'sin-acta');
  const tarde = rehecho(NACIDAS.map((f, i) => i === 1 || i === 2 ? ['09/03/2026', '10:07:00', f[2], f[3]] : f));
  assert.equal(R.cotejarLaSemilla(tarde, SEMILLA, { ...CITA, instante: Date.parse('2026-03-09T10:07:00Z') }), 'sin-acta');
  // Dos actas del calendario, antes o después: el comicio solo nace una vez.
  const dosCalendarios = rehecho([NACIDAS[0], NACIDAS[1], ...NACIDAS.slice(1)]);
  assert.equal(R.cotejarLaSemilla(dosCalendarios, SEMILLA, { ...CITA, ordinal: 4 }), 'sin-acta');
  assert.equal(R.cotejarLaSemilla(rehecho([...NACIDAS, NACIDAS[1]]), SEMILLA, CITA), 'sin-acta');
});

test('el olvido de quien convocó no toca el acta de la semilla, y la del calendario la ata su olvido', () => {
  const limpio = R.leerRegistro(documento(NACE));
  // El olvido de quien convocó tacha su nombre en el acta del calendario y la
  // cita con la huella de cómo queda su fila. La de la semilla la firma el
  // servicio: la conserva entera.
  const calendarioTachado = [...NACE[1].fila.slice(0, 2), 'Identidad olvidada', NACE[1].fila[3]];
  const olvidadas = (accion) => R.leerRegistro(documento([...NACE.map((f, i) => i === 1
    ? { fila: calendarioTachado, hoja: limpio[i].hoja } : f),
  { fila: ['03/03/2026', '11:00:00', 'Identidad olvidada', accion] }]));
  const citadas = olvidadas(olvidoQueCita(0, [[2, calendarioTachado]]));
  assert.equal(R.hojasQueNoSalen(citadas) + R.eslabonesRotos(citadas), 0);
  assert.equal(R.cotejarLaSemilla(citadas, SEMILLA, CITA), 'comprometida', 'la sigue confirmando el registro');
  // Sin que el olvido la cite, el acta del calendario cambiada no respalda nada.
  assert.equal(R.cotejarLaSemilla(olvidadas(olvidoQueCita(0, [[4, NACE[3].fila]])), SEMILLA, CITA), 'sin-acta');
  // Y un olvido que dijera haber cambiado la de la semilla, tampoco: ninguna
  // persona la firma, y ningún olvido la toca.
  const conOtraSal = R.leerRegistro(documento([...NACE.map((f, i) => i === 2
    ? { fila: f.fila, hoja: limpio[i].hoja } : f),
  { fila: ['03/03/2026', '11:00:00', 'Identidad olvidada', olvidoQueCita(0, [[3, NACE[2].fila]])] }]));
  assert.equal(R.cotejarLaSemilla(conOtraSal, SEMILLA, CITA), 'sin-acta');
  // Ni reescrita con otra huella y la hoja de antes, sin olvido.
  const otra = sha('otra semilla');
  const tapada = R.leerRegistro(documento(NACE.map((f, i) => i === 2
    ? { fila: [...f.fila.slice(0, 3), compromete(sha(otra))], hoja: limpio[2].hoja } : f)));
  assert.equal(R.eslabonesRotos(tapada), 0, 'la cadena y los sellos cuadran');
  assert.equal(R.cotejarLaSemilla(tapada, otra, { ...CITA, huella: sha(otra) }), 'sin-acta');
});

// ---- El censo, ante el registro ----
//
// La casa de Ana, que la funda, con Berta en el Coro y con Eva en la Biblioteca,
// las tres con su código. A quien viene después lo añade cada caso.
const HORA = ['01/03/2026', '10:00:00'];
const cotejada = (nombre, vinculo) => [['Ana', actaDelCotejo(nombre, vinculo)], ['Ana', actaDelCodigo(nombre)]];
const CASA = [...cotejada('Ana', 'Junta'), ['Berta', ACTA_DEL_ALTA], ...cotejada('Berta', 'Coro'), ['Eva', ACTA_DEL_ALTA], ...cotejada('Eva', 'Biblioteca')];
const CENSO = [['Ana', 'Junta'], ['Berta', 'Coro'], ['Eva', 'Biblioteca']];
const anteElRegistro = (censo, actas, hasta = actas.length) => R.censoAnteElRegistro(csvDe(['ID', 'Nombre y apellidos', 'Vínculo'], censo.map((f, i) => [String(i + 1), ...f])),
  R.leerRegistro(documento(actas.map((a) => ({ fila: [...HORA, ...a] })))), hasta);
const CUADRA = { sobran: [], faltan: [], otroVinculo: [], repetidos: [] };
const ambito = (dicho, comicio = 'Asamblea') => ['Ana', actaDelAmbito(comicio, dicho)];

test('el censo es el del registro: las cuentas cotejadas que alcanza su ámbito, con su último vínculo', () => {
  const corrige = (de, a) => ['Ana', actaDeLaCorreccion('Berta', de, a)];
  for (const [que, censo, actas] of [
    ['sin acta del ámbito, toda la casa', CENSO, CASA],
    ['con el vínculo corregido, también si llevan una flecha', [CENSO[0], ['Berta', 'Tarde → noche'], CENSO[2]],
      [...CASA, corrige('Coro', 'Mañana → tarde'), corrige('Mañana → tarde', 'Tarde → noche')]],
    ['con dos nombres que empiezan igual, y uno con dos puntos', [...CENSO, ['Eva: Coro', 'Socia: tarde']], [...CASA, ['Eva: Coro', ACTA_DEL_ALTA], ...cotejada('Eva: Coro', 'Socia: tarde')]],
    ['de un ámbito declarado al nacer', [CENSO[1]], [...CASA, ['Ana', actaDelAmbitoAlNacer('Coro')]]],
    ['con quien entra y quien sale de él por su nombre', [CENSO[0], CENSO[2]], [...CASA, ambito('Junta, Coro · dentro pese al ámbito: Eva · fuera pese al ámbito: Berta')]],
    ['del último ámbito, y no del primero', [CENSO[1]], [...CASA, ambito('Junta'), ambito('Coro')]],
    ['con el nombre del comicio y un vínculo que llevan la puntuación del acta', [['Berta', 'Grupo «A»: tarde']],
      [...CASA, corrige('Coro', 'Grupo «A»: tarde'), ambito('Grupo «A»: tarde', 'Sala «Norte»: obras')]]
  ]) assert.deepEqual(anteElRegistro(censo, actas), CUADRA, que);
});

test('y dice quién sobra, quién falta, quién lleva otro vínculo y quién sale dos veces', () => {
  const agotado = ['Berta', ACTA_DEL_CODIGO_AGOTADO];
  for (const [que, censo, actas, esperado, hasta] of [
    ['alguien que el registro no nombra', [...CENSO, ['Luis', 'Coro']], CASA, { sobran: ['Luis'] }],
    ['alguien en la cola, sin código', [...CENSO, ['Luis', 'Coro']], [...CASA, ['Luis', ACTA_DEL_ALTA], ['Ana', actaDelCotejo('Luis', 'Coro')]], { sobran: ['Luis'] }],
    ['alguien con su código agotado, que sin él vuelve a la cola', CENSO, [...CASA, agotado], { sobran: ['Berta'] }],
    ['y no si le emitieron otro', CENSO, [...CASA, agotado, ['Ana', actaDelCodigo('Berta')]], {}],
    ['alguien cotejado después del sello de la apertura', [...CENSO, ['Luis', 'Coro']], [...CASA, ...cotejada('Luis', 'Coro')], { sobran: ['Luis'] }, CASA.length],
    ['alguien quitado', CENSO.slice(1), CASA, { faltan: ['Ana'] }],
    ['alguien de fuera del ámbito', CENSO, [...CASA, ambito('Junta, Coro')], { sobran: ['Eva'] }],
    ['alguien que el ámbito excluye por su nombre', CENSO, [...CASA, ambito('Toda la organización · fuera pese al ámbito: Eva')], { sobran: ['Eva'] }],
    ['alguien que el ámbito incluye por su nombre', CENSO.slice(0, 2), [...CASA, ambito('Junta, Coro · dentro pese al ámbito: Eva')], { faltan: ['Eva'] }],
    ['un ámbito que solo un nombre del comicio con su puntuación haría más corto', [CENSO[1]], [...CASA, ['Ana', actaDelNombre('Obras', 'Obras»: Coro · fuera pese al ámbito: X')],
      ambito('Toda la organización', 'Obras»: Coro · fuera pese al ámbito: X')], { faltan: ['Ana', 'Eva'] }],
    ['un ámbito sin nadie del censo', CENSO.slice(0, 1), [...CASA, ambito('Archivo')], { sobran: ['Ana'] }],
    ['otro vínculo, o el suyo con un número que ningún olvido puso', [['Ana', 'Coro'], ['Berta', 'Coro (2)'], CENSO[2]], CASA, { otroVinculo: ['Ana', 'Berta'] }],
    ['la misma persona dos veces', [...CENSO, CENSO[1]], CASA, { repetidos: ['Berta'] }]
  ]) assert.deepEqual(anteElRegistro(censo, actas, hasta), { ...CUADRA, ...esperado }, que);
});

test('tras un olvido, la fila tachada va con su raya, y un vínculo tachado puede llevar su número', () => {
  // Se fue Eva: el registro lleva la marca donde estaba su nombre, y el censo,
  // además, el número con que distingue dos vínculos que quedarían iguales.
  const olvidada = 'Identidad olvidada', actas = [...CASA.slice(0, 5), [olvidada, ACTA_DEL_ALTA], ...cotejada(olvidada, 'Biblioteca'),
    ...cotejada('Luis', `Equipo de ${olvidada}`)];
  const censo = (raya, equipo) => [...CENSO.slice(0, 2), [olvidada, raya], ['Luis', equipo]];
  assert.deepEqual(anteElRegistro(censo('—', `Equipo de ${olvidada} (2)`), actas), CUADRA);
  assert.deepEqual(anteElRegistro(censo('Coro', `Equipo de ${olvidada}`), actas), { ...CUADRA, otroVinculo: [olvidada] });
  // Con un ámbito por vínculos no se dice que falte: el registro ya no distingue
  // el suyo de otro igual. Con toda la organización, sí.
  assert.deepEqual(anteElRegistro([CENSO[1]], [...actas, ambito(`Coro, Equipo de ${olvidada}`)]), CUADRA);
  assert.deepEqual(anteElRegistro(censo('—', '').slice(0, 3), actas), { ...CUADRA, faltan: ['Luis'] });
  // Lo que se firma después sí lleva el número, y otro olvido puede poner el suyo
  // detrás.
  const equipo = `Equipo de ${olvidada}`, corrige = (de, a) => ['Ana', actaDeLaCorreccion('Luis', de, a)];
  for (const [que, vinculo, mas, esperado] of [
    ['su corrección, desde el vínculo con su número', 'Coro', [corrige(`${equipo} (2)`, 'Coro'), ambito('Coro')], {}],
    ['el ámbito, con el número', `${equipo} (2)`, [ambito(`Coro, ${equipo} (2)`)], {}],
    ['con los de dos olvidos', `${equipo} (2) (3)`, [corrige(equipo, `${equipo} (2)`), ambito(`Coro, ${equipo} (2) (3)`)], {}],
    ['con el de otro vínculo', `${equipo} (2)`, [ambito(`Coro, ${equipo} (3)`)], { sobran: ['Luis'] }]
  ]) assert.deepEqual(anteElRegistro([CENSO[1], ['Luis', vinculo]], [...actas, ...mas]), { ...CUADRA, ...esperado }, que);
});

test('a quien ejerció el olvido después se le juzga por las actas que cita el suyo, y a nadie si una la citan dos', () => {
  const olvidada = 'Identidad olvidada', FILA = [olvidada, '—'], quien = (n) => `quien se fue con el olvido del acta ${n}`;
  const olvido = (numero, ...citas) => [olvidada, actaDelOlvido(numero, 0, citas.map((n) => ({ que: 'acta', numero: n, huella: sha(`${n}`) })))];
  // Eva, con sus actas tachadas; y con ella Berta, que la había cotejado: esas
  // dos actas las citan los dos olvidos.
  const EVA = [...CASA.slice(0, 5), [olvidada, ACTA_DEL_ALTA], ...cotejada(olvidada, 'Biblioteca')], SIN_ELLA = CENSO.slice(0, 2);
  const LAS_DOS = [...CASA.slice(0, 2), [olvidada, ACTA_DEL_ALTA], ...cotejada(olvidada, 'Coro'), [olvidada, ACTA_DEL_ALTA],
    [olvidada, actaDelCotejo(olvidada, 'Biblioteca')], [olvidada, actaDelCodigo(olvidada)]];
  for (const [que, censo, antes, olvidos, esperado] of [
    ['con su código y su fila', [...SIN_ELLA, FILA], EVA, [olvido(3, 6, 7, 8)], {}],
    ['con su código y sin su fila', SIN_ELLA, EVA, [olvido(0, 6, 7, 8)], { faltan: [quien(9)] }],
    ['con su fila y el código agotado', [...SIN_ELLA, FILA], [...EVA, [olvidada, ACTA_DEL_CODIGO_AGOTADO]], [olvido(3, 6, 7, 8, 9)], { sobran: [quien(10)] }],
    ['sin su fila, y con su vínculo en el ámbito', [CENSO[1]], [...EVA, ambito('Coro, Biblioteca')], [olvido(0, 6, 7, 8)], { faltan: [quien(10)] }],
    ['sin su fila, y con su vínculo fuera de él', [CENSO[1]], [...EVA, ambito('Coro')], [olvido(0, 6, 7, 8)], {}],
    ['sin su fila, y fuera del ámbito por su nombre', SIN_ELLA, [...EVA, ambito(`Toda la organización · fuera pese al ámbito: ${olvidada}`)], [olvido(0, 6, 7, 8, 9)], {}],
    ['con su fila, y dentro del ámbito por su nombre', [CENSO[1], FILA], [...EVA, ambito(`Coro · dentro pese al ámbito: ${olvidada}`)], [olvido(2, 6, 7, 8, 9)], {}],
    ['ida antes del sello, sin cuenta desde entonces', SIN_ELLA, [...EVA, olvido(0, 6, 7, 8)], [], {}],
    ['las dos sin su fila, y sin saber cuál es cuál', [CENSO[0]], LAS_DOS, [olvido(0, 3, 4, 5, 7, 8), olvido(0, 6, 7, 8)], {}]
  ]) assert.deepEqual(anteElRegistro(censo, [...antes, ...olvidos], antes.length), { ...CUADRA, ...esperado }, que);
});
