import { test } from 'node:test';
import assert from 'node:assert/strict';
// El libro de Comparaciones como lo lee Transparencia: del archivo que ofrece
// descargar, y no de otra respuesta del servicio. Se cargan el lector real y
// las piezas con que el servicio escribe el documento (`csvDe`,
// `lineaDeCabecera`, las frases de su cabecera y las de las actas), para leer
// un archivo con su forma: si el servicio retoca una frase y el lector no la
// sigue, falla aquí, y no solo con un navegador.
import * as L from '../../src/components/transparencia/libro-publicado.ts';
import { csvDe, eslabonDe, hojaDeLaFila, lineaDeCabecera, sha256 } from '../../src/services/nucleo.ts';
import { lineaDeLaBaja, lineaDeLaCadencia, lineaDeLaLista, lineaDeLaSemilla, lineaDeLaVotacion, lineaDeLosEncuentros, lineaDelCenso,
  lineaDelCompromiso, lineaDelSello, lineaDelTecho } from '../../src/services/cabecera.ts';
import { actaDeLaSemilla, actaDelOlvido } from '../../src/services/actas.ts';
import { documentoDelCenso, numerarElCenso } from '../../src/services/congelacion.ts';
import { cuentaDelLibro } from '../../src/services/reglas.ts';

const SEMILLA = '0123456789abcdef'.repeat(4);
const HUELLA = sha256(SEMILLA);
const LISTA = sha256('');
const COLUMNAS = ['ID', 'Fecha (UTC)', 'Hora (UTC)', 'Acción', 'Votante', 'Par', 'Sal', 'Hoja', 'Eslabón'];
// La sal de la fila i, fija para que las cuentas se repitan.
const salDe = (i) => sha256(`sal ${i}`).slice(0, 32);
const ANULADA = 'Anulado por derecho al olvido';
// Las filas encadenadas como las escribe el servicio: cada una, [hora, acción,
// votante, par], el 01/03/2026, con su ID delante y su sal, su hoja y su
// eslabón detrás. La hoja que se le dé (la anulada conserva la que tenía, y no
// tiene sal), o la que da (`hojaDeLaFila`), y el eslabón que encadena
// (`eslabonDe`).
const encadenadas = (filas) => {
  let anterior = LISTA;
  return filas.map(([hora, accion, votante, par, laQueTenia], i) => {
    const sal = accion === ANULADA ? '' : salDe(i), hoja = laQueTenia ?? hojaDeLaFila(sal, [accion, par]);
    anterior = eslabonDe(anterior, ['01/03/2026', hora, votante, hoja]);
    return [String(i + 1), '01/03/2026', hora, accion, votante, par, sal, hoja, anterior];
  });
};
// Un libro con su cabecera y sus filas, como lo escribe el servicio.
const cabecera = (techos) => [
  'comparaciones · Asamblea · Ateneo',
  lineaDeLaSemilla(SEMILLA),
  lineaDelCompromiso(7, '01/02/2026', '09:00:00', HUELLA),
  lineaDeLaLista(LISTA),
  lineaDeLaCadencia(3),
  ...techos
].map(lineaDeCabecera).join('\n') + '\n';
const TECHO = [lineaDelTecho(2, 2, 4)];
const libro = (filas, { techos = TECHO } = {}) => cabecera(techos) + csvDe(COLUMNAS, encadenadas(filas));
const instante = (hora) => Date.parse(`2026-03-01T${hora}Z`);

test('lee las filas del archivo y lo que dice su cabecera', () => {
  const l = L.leerLibro(libro([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:40', 'Gana 2', '5', 'a'], ['10:01:00', 'Anulado por derecho al olvido', '9', 'b']]));
  assert.equal(l.filas.length, 3);
  const celdas = [['01/03/2026', '10:00:00', '1 vs. 2', '5', 'a', salDe(0)], ['01/03/2026', '10:00:40', 'Gana 2', '5', 'a', salDe(1)]];
  const hojas = [hojaDeLaFila(salDe(0), ['1 vs. 2', 'a']), hojaDeLaFila(salDe(1), ['Gana 2', 'a'])];
  const primero = eslabonDe(LISTA, ['01/03/2026', '10:00:00', '5', hojas[0]]), segundo = eslabonDe(primero, ['01/03/2026', '10:00:40', '5', hojas[1]]);
  assert.deepEqual(l.filas[0], { tipo: 'emparejamiento', contendientes: ['1', '2'], id: 1, instante: instante('10:00:00'), votante: '5', par: 'a',
    hoja: hojas[0], eslabon: primero, celdas: celdas[0] });
  assert.deepEqual(l.filas[1], { tipo: 'voto', gana: '2', id: 2, instante: instante('10:00:40'), votante: '5', par: 'a',
    hoja: hojas[1], eslabon: segundo, celdas: celdas[1] });
  assert.equal(l.filas[2].tipo, 'anulado');
  assert.equal(l.semilla, SEMILLA);
  assert.equal(l.huellaDeLaSemilla, HUELLA);
  assert.equal(l.actaDeLaSemilla, 7);
  assert.equal(l.instanteDeLaSemilla, Date.parse('2026-02-01T09:00:00Z'), 'con el instante que cita');
  assert.equal(l.lista, sha256(''));
  assert.equal(l.m, 3);
  assert.deepEqual(l.techos, [{ desde: null, techo: 2, vigentes: 4 }]);
  // Sin las líneas que no lleva, nada que leer en ellas.
  assert.deepEqual([l.votacion, l.censo, l.encuentros, l.sellos], [null, '', null, { votacion: null, cierre: null }]);
});

// Las líneas que dicen cuándo se votó, con qué censo, de dónde sale la
// cadencia y cómo estaba el registro al abrirse la Votación y al concluir.
const CENSO = sha256('censo');
const ESLABON = sha256('eslabón');
const COMPLETA = [lineaDelTecho(2, 2, 4),
  lineaDeLaVotacion({ fecha: '01/03/2026', hora: '09:00:00' }, { fecha: '08/03/2026', hora: '09:00:00' }),
  lineaDelCenso(CENSO), lineaDeLosEncuentros(4, 1234, 2),
  lineaDelSello('al abrirse la Votación', { actas: 1234, eslabon: ESLABON }), lineaDelSello('al cerrarse la votación', { actas: 1235, eslabon: CENSO })];

test('y cuándo se votó, el censo, las entradas de la cadencia y los dos sellos del registro', () => {
  const l = L.leerLibro(libro([], { techos: COMPLETA }));
  assert.deepEqual(l.votacion, { abre: instante('09:00:00'), cierra: Date.parse('2026-03-08T09:00:00Z') });
  assert.equal(l.censo, CENSO);
  assert.deepEqual(l.encuentros, { vigentes: 4, previstos: 2468, personas: 1234, techo: 2 });
  assert.deepEqual(l.sellos, { votacion: { actas: 1234, eslabon: ESLABON }, cierre: { actas: 1235, eslabon: CENSO } });
  const conPunto = L.leerLibro(libro([], { techos: [lineaDeLosEncuentros(4, 12345, 2), lineaDelSello('al abrirse la Votación', { actas: 12345, eslabon: ESLABON })] }));
  assert.deepEqual([conPunto.encuentros, conPunto.sellos.votacion.actas], [{ vigentes: 4, previstos: 24690, personas: 12345, techo: 2 }, 12345],
    'con los millares con punto');
  assert.equal(lineaDeLosEncuentros(4, 1234, 2),
    'la cadencia sale de 4 contribuciones vigentes y 2468 encuentros previstos: 1234 personas del censo por un techo de 2');
  assert.equal(lineaDelSello('al abrirse la Votación', { actas: 12345, eslabon: ESLABON }),
    `el registro administrativo llevaba 12.345 actas al abrirse la Votación; el eslabón de la última era ${ESLABON}`);
});

test('la cadencia cuadra con sus entradas, y con las filas del censo publicado', () => {
  // 4 vigentes / ln(1234 · 2) = 0,51…, que da 1.
  const l = L.leerLibro(libro([], { techos: COMPLETA }));
  assert.equal(L.cuadraLaCadencia({ ...l, m: 1 }, 1234), true);
  assert.equal(L.cuadraLaCadencia({ ...l, m: 3 }, 1234), false, 'otra cadencia no sale de esas entradas');
  assert.equal(L.cuadraLaCadencia({ ...l, m: 1 }, 1233), false, 'ni con otro censo');
  assert.equal(L.cuadraLaCadencia({ ...l, m: 1, techos: [{ desde: null, techo: 3, vigentes: 4 }] }, 1234), false, 'ni con otro techo');
  assert.equal(L.cuadraLaCadencia({ ...l, m: 1, techos: [{ desde: null, techo: 2, vigentes: 5 }] }, 1234), false, 'ni con otras vigentes');
  assert.equal(L.cuadraLaCadencia({ ...l, m: 1, encuentros: { ...l.encuentros, previstos: 2469 } }, 1234), false, 'ni con otros encuentros');
  assert.equal(L.cuadraLaCadencia({ ...l, m: 1, encuentros: null }, 1234), false, 'y sin sus entradas, no se da por buena');
  assert.equal(L.cuadraLaCadencia({ ...l, m: 1 }, null), true, 'sin el censo publicado, se comprueba lo demás');
  assert.equal(L.cuadraLaCadencia({ ...l, m: 3 }, null), false);
  // 21 vigentes, 25 personas y un techo de 15: 21 / ln(375) = 3,54…, que da 4.
  const ejemplo = { m: 4, encuentros: { vigentes: 21, previstos: 375, personas: 25, techo: 15 }, techos: [{ desde: null, techo: 15, vigentes: 21 }] };
  assert.equal(L.cuadraLaCadencia(ejemplo, 25), true);
  assert.equal(L.cuadraLaCadencia({ ...ejemplo, m: 3 }, 25), false);
});

test('el techo que bajó un olvido se lee con el instante de su acta', () => {
  const l = L.leerLibro(libro([], { techos: [lineaDelTecho(1, 20, 3), lineaDeLaBaja(31, '01/03/2026', '11:00:05', 2, 0)] }));
  assert.deepEqual(l.techos, [{ desde: null, techo: 1, vigentes: 3 }, { desde: instante('11:00:05'), techo: 0, vigentes: 2 }]);
  // Con una sola vigente, en singular, y con los millares que se marcan desde
  // las cinco cifras (`conMillares`): se leen igual. Las cifras, por cómo se
  // escriben, no por lo que darían.
  const singular = L.leerLibro(libro([], { techos: [lineaDelTecho(1, 1, 1), lineaDeLaBaja(9, '01/03/2026', '11:00:05', 1, 0)] }));
  assert.deepEqual(singular.techos, [{ desde: null, techo: 1, vigentes: 1 }, { desde: instante('11:00:05'), techo: 0, vigentes: 1 }]);
  const muchas = L.leerLibro(libro([], { techos: [lineaDelTecho(20, 20, 12345), lineaDeLaBaja(9, '01/03/2026', '11:00:05', 12344, 19)] }));
  assert.ok(lineaDelTecho(20, 20, 12345).endsWith('y 12.345 contribuciones vigentes'));
  assert.deepEqual(muchas.techos, [{ desde: null, techo: 20, vigentes: 12345 }, { desde: instante('11:00:05'), techo: 19, vigentes: 12344 }]);
});

test('la cabecera se lee con las frases con que se escribe: cada una, entera', () => {
  // Una cadencia de un voto, en singular, y una de doce mil, con su punto.
  const solo = (...lineas) => lineas.map(lineaDeCabecera).join('\n') + '\n' + csvDe(COLUMNAS, []);
  for (const m of [1, 3, 12000]) assert.equal(L.leerLibro(solo(lineaDeLaCadencia(m))).m, m, `cada ${m}`);
  // Lo que no es la frase entera no se toma por ella: una línea que la
  // continúa, o que solo la empieza.
  const alargada = L.leerLibro(solo(lineaDeLaSemilla(SEMILLA) + ' (y algo más)', lineaDeLaLista(LISTA).slice(0, -1)));
  assert.equal(alargada.semilla, '');
  assert.equal(alargada.lista, '');
});

test('las celdas desarmadas vuelven a lo firmado, y una coma dentro de comillas no parte la celda', () => {
  const d = L.leerDocumento(csvDe(['ID', 'Contribución', 'Firma'], [['1', '=1+1, o «sí»', '3'], ['2', '"citado"', '4']]));
  assert.deepEqual(d.columnas, ['ID', 'Contribución', 'Firma']);
  assert.deepEqual(d.filas, [['1', '=1+1, o «sí»', '3'], ['2', '"citado"', '4']]);
  assert.deepEqual(d.cabecera, []);
});

test('un duelo por par: su emparejamiento, su voto o su anulación', () => {
  const l = L.leerLibro(libro([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:05', '3 vs. 4', '6', 'b'], ['10:00:40', 'Gana 2', '5', 'a'],
    ['10:01:00', 'Anulado por derecho al olvido', '9', 'c'], ['10:01:40', 'Anulado por derecho al olvido', '9', 'c']]));
  const duelos = L.duelosDelLibro(l.filas);
  assert.deepEqual(duelos.map(d => [d.n, d.votante, d.contendientes.join(' vs. '), d.gana, d.anulada]),
    [[1, '5', '1 vs. 2', '2', false], [2, '6', '3 vs. 4', '', false], [4, '9', '', '', true]]);
  assert.deepEqual(cuentaDelLibro(l.filas), { filas: 5, emparejamientos: 2, votos: 1, sinVotar: 1, anonimizadas: 2 });
});

// Cuatro contribuciones: la 1 la firma el 7 del censo; la 2, el 8; la 3, el 9;
// la 4, el 10.
const AUTORIA = new Map([['1', '7'], ['2', '8'], ['3', '9'], ['4', '10']]);

test('las reglas se cumplen en un libro limpio', () => {
  const l = L.leerLibro(libro([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:40', 'Gana 2', '5', 'a'], ['10:01:00', '3 vs. 4', '5', 'b'],
    ['10:01:40', 'Gana 4', '5', 'b']]));
  assert.deepEqual(L.reglasDelLibro(l, AUTORIA, []), { repetidos: 0, propias: 0, porEncimaDelTecho: 0, agotados: 0, abiertosALaVez: 0,
    sinSuDuelo: 0, sinEspera: 0, fueraDeLaVotacion: 0, servidosTarde: 0, fueraDelCenso: 0 });
});

test('cada voto cierra su duelo, a su tiempo, dentro de la Votación y de alguien del censo, y ningún duelo se sirve sin tiempo para su espera', () => {
  const votacion = { abre: instante('09:00:00'), cierra: instante('11:00:00') }, censo = new Set(['5', '6']);
  const reglas = (filas) => L.reglasDelLibro({ ...L.leerLibro(libro(filas)), votacion }, AUTORIA, [], censo);
  const limpio = reglas([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:30', 'Gana 2', '5', 'a'], ['10:01:00', '3 vs. 4', '6', 'b'],
    ['10:01:40', 'Gana 4', '6', 'b']]);
  assert.deepEqual([limpio.sinSuDuelo, limpio.sinEspera, limpio.fueraDeLaVotacion, limpio.fueraDelCenso], [0, 0, 0, 0],
    'treinta segundos justos bastan');
  // Un voto sin su emparejamiento, con el par de otro votante, por una ajena
  // al duelo o por segunda vez.
  assert.equal(reglas([['10:00:00', 'Gana 2', '5', 'a']]).sinSuDuelo, 1, 'sin emparejamiento');
  assert.equal(reglas([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:40', 'Gana 2', '6', 'a']]).sinSuDuelo, 1, 'de otro votante');
  assert.equal(reglas([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:40', 'Gana 3', '5', 'a']]).sinSuDuelo, 1, 'por una que no estaba');
  assert.equal(reglas([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:40', 'Gana 2', '5', 'a'], ['10:01:20', 'Gana 1', '5', 'a']]).sinSuDuelo, 1,
    'dos veces');
  // Antes de los treinta segundos.
  assert.equal(reglas([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:29', 'Gana 2', '5', 'a']]).sinEspera, 1);
  // Antes de abrirse la Votación, o desde su cierre.
  assert.equal(reglas([['08:59:59', '1 vs. 2', '5', 'a'], ['11:00:00', 'Gana 2', '5', 'a']]).fueraDeLaVotacion, 2);
  // Un duelo servido sin tiempo para su espera antes del cierre: a treinta
  // segundos justos, ya no cabe; a treinta y uno, sí. Un voto en ese medio
  // minuto, de un duelo servido a tiempo, no es una falta, y lo que cae fuera
  // se cuenta una vez, como fuera.
  assert.equal(reglas([['10:59:30', '1 vs. 2', '5', 'a']]).servidosTarde, 1, 'a treinta segundos del cierre');
  assert.equal(reglas([['10:59:29', '1 vs. 2', '5', 'a']]).servidosTarde, 0, 'a treinta y uno');
  assert.equal(reglas([['10:59:00', '1 vs. 2', '5', 'a'], ['10:59:59', 'Gana 2', '5', 'a']]).servidosTarde, 0, 'el voto');
  const desdeElCierre = reglas([['11:00:00', '1 vs. 2', '5', 'a']]);
  assert.deepEqual([desdeElCierre.fueraDeLaVotacion, desdeElCierre.servidosTarde], [1, 0], 'desde el cierre');
  // Un votante que no está en el censo publicado.
  assert.equal(reglas([['10:00:00', '1 vs. 2', '7', 'a']]).fueraDelCenso, 1);
  const { numeros, filas } = L.censoPublicado('ID,Nombre y apellidos,Vínculo\r\n1,Ana,Socia\r\n2,Identidad olvidada,\r\n');
  assert.deepEqual([[...numeros], filas], [['1', '2'], 2]);
  // Sin la Votación ni el censo, esas tres no se cuentan.
  const sinCabecera = L.reglasDelLibro(L.leerLibro(libro([['08:00:00', '1 vs. 2', '7', 'a']])), AUTORIA, []);
  assert.deepEqual([sinCabecera.fueraDeLaVotacion, sinCabecera.servidosTarde, sinCabecera.fueraDelCenso], [0, 0, 0]);
});

test('y cada una cuenta su falta', () => {
  const repetido = L.leerLibro(libro([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:40', 'Gana 2', '5', 'a'], ['10:01:00', '2 vs. 1', '5', 'b']]));
  assert.equal(L.reglasDelLibro(repetido, AUTORIA, []).repetidos, 1, 'el mismo par, en cualquier orden');
  const propia = L.leerLibro(libro([['10:00:00', '1 vs. 3', '9', 'a']]));
  assert.equal(L.reglasDelLibro(propia, AUTORIA, []).propias, 1, 'el 9 firma la 3');
  const deMas = L.leerLibro(libro([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:40', 'Gana 2', '5', 'a'], ['10:01:00', '3 vs. 4', '5', 'b'],
    ['10:01:40', 'Gana 4', '5', 'b'], ['10:02:00', '1 vs. 3', '5', 'c'], ['10:02:40', 'Gana 1', '5', 'c']]));
  assert.equal(L.reglasDelLibro(deMas, AUTORIA, []).porEncimaDelTecho, 1, 'un tercer voto con techo 2');
  const abiertos = L.leerLibro(libro([['10:00:00', '1 vs. 2', '5', 'a'], ['10:01:00', '3 vs. 4', '5', 'b']]));
  assert.equal(L.reglasDelLibro(abiertos, AUTORIA, []).abiertosALaVez, 1, 'un duelo nuevo con el primero abierto');
});

// Una retirada, tras la fila que dice el acta de su olvido.
test('un duelo abierto que invalida una retirada ya no cuenta como abierto, ni admite su voto', () => {
  const l = L.leerLibro(libro([['10:00:00', '1 vs. 2', '5', 'a'], ['10:02:00', '3 vs. 4', '5', 'b'], ['10:03:00', 'Gana 1', '5', 'a']]));
  const con = (fila, contribucion) => { const r = L.reglasDelLibro(l, AUTORIA, [{ fila, contribucion }]); return [r.abiertosALaVez, r.sinSuDuelo]; };
  assert.deepEqual(con(1, '2'), [0, 1], 'entre los dos duelos');
  assert.deepEqual(con(2, '2'), [1, 1], 'tras el segundo duelo, que ya se sirvió con otro abierto');
  assert.deepEqual(con(3, '2'), [1, 0], 'tras el voto, que ya estaba dado');
  assert.deepEqual(con(1, '9'), [1, 0], 'la de otra que no está en él no cambia nada');
});

test('el techo que rige es el del momento del voto, y a igual segundo, el de antes del acta', () => {
  const techos = [lineaDelTecho(2, 2, 4), lineaDeLaBaja(31, '01/03/2026', '10:01:40', 3, 1)];
  const mismoSegundo = L.leerLibro(libro([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:40', 'Gana 2', '5', 'a'], ['10:01:00', '3 vs. 4', '5', 'b'],
    ['10:01:40', 'Gana 4', '5', 'b']], { techos }));
  assert.equal(L.reglasDelLibro(mismoSegundo, AUTORIA, []).porEncimaDelTecho, 0);
  const despues = L.leerLibro(libro([['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:40', 'Gana 2', '5', 'a'], ['10:01:00', '3 vs. 4', '5', 'b'],
    ['10:01:41', 'Gana 4', '5', 'b']], { techos }));
  assert.equal(L.reglasDelLibro(despues, AUTORIA, []).porEncimaDelTecho, 1);
});

test('la autoría sale de Contribuciones, y las retiradas, de las actas del olvido del registro', () => {
  const contribuciones = csvDe(['ID', 'Contribución', 'Firma'], [['1', 'Una', '7'], ['2', '[Retirada por su autor]', '8']]);
  const registro = csvDe(['ID', 'Fecha (UTC)', 'Hora (UTC)', 'Actor', 'Acción'], [
    ['1', '01/02/2026', '09:00:00', 'Ana', actaDeLaSemilla(HUELLA)],
    ['2', '01/03/2026', '10:30:00', 'Identidad olvidada', actaDelOlvido(8, 6)],
    ['3', '01/03/2026', '10:40:00', 'Identidad olvidada', actaDelOlvido(0, 0)]
  ]);
  assert.deepEqual([...L.autoriaDeLasContribuciones(contribuciones)], [['1', '7'], ['2', '8']]);
  assert.deepEqual(L.retiradasPorOlvido(registro, contribuciones), [{ fila: 6, contribucion: '2' }]);
});

// La cadena: cada fila, con la hoja que sale de su sal, su acción y su par, y
// el eslabón que sale del anterior, su fecha, su hora, su votante y su hoja; la
// primera, de la huella de la lista congelada.
const LIMPIO = [['10:00:00', '1 vs. 2', '5', 'a'], ['10:00:40', 'Gana 2', '5', 'a'], ['10:01:00', '3 vs. 4', '6', 'b'],
  ['10:01:40', 'Gana 4', '6', 'b'], ['10:02:00', '1 vs. 3', '5', 'c'], ['10:02:40', 'Gana 1', '5', 'c']];

test('la cadena del libro se rehace sobre lo publicado', () => {
  const l = L.leerLibro(libro(LIMPIO));
  assert.equal(L.eslabonesRotos(l), 0);
  // Sin su sal ninguna da su hoja; desde otra lista no encadena la primera, y
  // las demás salen de la anterior publicada.
  assert.equal(L.eslabonesRotos({ ...l, filas: l.filas.map(f => ({ ...f, celdas: [...f.celdas.slice(0, 5), ''] })) }), LIMPIO.length);
  assert.equal(L.eslabonesRotos({ ...l, lista: '1'.repeat(64) }), 1);
});

test('una fila tocada rompe su eslabón, y rehecha la cadena, desaparecen los acuses de después', () => {
  const limpio = L.leerLibro(libro(LIMPIO));
  // El acuse de cada votante: el eslabón de su último voto, en su fila, que
  // se busca por su número del censo.
  const acuseDe = (l, id) => ({ fila: id, eslabon: l.filas[id - 1].eslabon, votante: l.filas[id - 1].votante });
  const lleva = (l, a) => L.llevaElAcuse(l, a, a.votante);
  const delPrimero = acuseDe(limpio, 2), delSegundo = acuseDe(limpio, 4), delTercero = acuseDe(limpio, 6);
  assert.ok([delPrimero, delSegundo, delTercero].every(a => lleva(limpio, a)));
  // Y solo en un voto suyo: a nombre de otro, o en un emparejamiento, no.
  assert.ok(!L.llevaElAcuse(limpio, delPrimero, '6'), 'a nombre de otro');
  assert.ok(!L.llevaElAcuse(limpio, { fila: 1, eslabon: limpio.filas[0].eslabon }, '5'), 'en un emparejamiento');

  // El voto de la fila 4 cambia de ganador, sin tocar las hojas ni los
  // eslabones: ya no da su hoja, y solo se rompe esa fila, porque la siguiente
  // sale de la publicada.
  const csv = libro(LIMPIO);
  const tocado = L.leerLibro(csv.replace('"Gana 4"', '"Gana 3"'));
  assert.equal(L.eslabonesRotos(tocado), 1);

  // Rehecha la cadena entera desde la fila tocada, cuadra, pero el acuse de
  // quien votó en ella, y el de quien votó después, ya no están.
  const rehecho = L.leerLibro(libro(LIMPIO.map(f => f[1] === 'Gana 4' ? [f[0], 'Gana 3', f[2], f[3]] : f)));
  assert.equal(L.eslabonesRotos(rehecho), 0);
  assert.ok(lleva(rehecho, delPrimero), 'el de antes sigue');
  assert.ok(!lleva(rehecho, delSegundo) && !lleva(rehecho, delTercero), 'los de la fila tocada y de después, no');
  // Ni moviéndolo de fila: el acuse dice cuál es la suya.
  assert.ok(!lleva(limpio, { ...delSegundo, fila: 3 }));
  // Y un corte al final se lleva el último acuse.
  assert.ok(!lleva(L.leerLibro(libro(LIMPIO.slice(0, 5))), delTercero));
});

test('el libro atribuye a cada votante las filas de sus justificantes, y ninguna más', () => {
  const limpio = L.leerLibro(libro(LIMPIO));
  // Los justificantes del votante 5: cada fila suya que vio su dispositivo,
  // dos duelos y sus dos votos, con lo que vio en ella y su eslabón.
  const suyas = limpio.filas.filter(f => f.votante === '5');
  assert.equal(suyas.length, 4);
  const vistas = (filas) => filas.map(f => ({ fila: f.id, accion: f.celdas[2], eslabon: f.eslabon }));
  const justificante = { previas: 0, filas: vistas(suyas) };
  assert.deepEqual(L.cotejarJustificantes(limpio, '5', justificante), { deMas: 0, tocadas: 0 });
  // Las de antes de la primera, de otro dispositivo, cuentan como previas.
  assert.deepEqual(L.cotejarJustificantes(limpio, '5', { previas: 2, filas: justificante.filas.slice(2) }), { deMas: 0, tocadas: 0 });
  // Un duelo más a su nombre, encadenado y fechado antes del cierre: la cadena
  // cuadra, y también sus justificantes, pero ese no lo vio.
  const conOtro = L.leerLibro(libro([...LIMPIO, ['10:03:00', '2 vs. 3', '5', 'd']]));
  assert.equal(L.eslabonesRotos(conOtro), 0);
  assert.deepEqual(L.cotejarJustificantes(conOtro, '5', justificante), { deMas: 1, tocadas: 0 });
  // Con el ID de una que sí vio, pasaría por vista. El ID no entra en la hoja ni
  // en el eslabón, y lo delata su orden.
  const conElDeOtra = { ...conOtro, filas: conOtro.filas.map((f, i, { length }) => i < length - 1 ? f : { ...f, id: suyas[0].id }) };
  assert.deepEqual([L.cotejarJustificantes(conElDeOtra, '5', justificante), L.eslabonesRotos(conElDeOtra)], [{ deMas: 0, tocadas: 0 }, 0]);
  assert.deepEqual([conOtro, conElDeOtra].map(l => L.fueraDeOrden(l.filas)), [0, 1]);
  // Ni una hora que retrocede o que no existe, ni una fila de menos.
  const [una, otra, ...resto] = limpio.filas;
  assert.deepEqual([[{ ...una, instante: otra.instante + 1 }, otra], [una, { ...otra, instante: NaN }], [otra, ...resto]].map(L.fueraDeOrden), [1, 1, LIMPIO.length - 1]);
  // Un voto de otro tocado y la cadena rehecha desde él: las suyas de después
  // ya no llevan el eslabón que vio.
  const rehecho = L.leerLibro(libro(LIMPIO.map(f => f[1] === 'Gana 4' ? [f[0], 'Gana 3', f[2], f[3]] : f)));
  assert.equal(L.eslabonesRotos(rehecho), 0);
  assert.deepEqual(L.cotejarJustificantes(rehecho, '5', justificante), { deMas: 0, tocadas: 2 });
  // Una fila que vio, con otro número: no está donde la vio.
  const movida = justificante.filas.map(j => j.fila === 2 ? { ...j, fila: 3 } : j);
  assert.deepEqual(L.cotejarJustificantes(limpio, '5', { previas: 0, filas: movida }), { deMas: 1, tocadas: 1 });
  // Lo de antes de la primera que vio ha de ser lo que el libro ya le
  // atribuía entonces: ni una menos, ni una más.
  const vistasEn = (l) => vistas(l.filas.filter(f => f.votante === '5'));
  const sinLasDeAntes = L.leerLibro(libro(LIMPIO.slice(2)));
  assert.deepEqual(L.cotejarJustificantes(sinLasDeAntes, '5', { previas: 2, filas: vistasEn(sinLasDeAntes) }),
    { deMas: 0, tocadas: 2 }, 'sin las dos de antes');
  const conUnaAntes = L.leerLibro(libro([['09:59:00', '2 vs. 4', '5', 'z'], ...LIMPIO]));
  assert.deepEqual(L.cotejarJustificantes(conUnaAntes, '5', { previas: 2, filas: vistasEn(conUnaAntes).slice(3) }),
    { deMas: 1, tocadas: 0 }, 'con una más antes');
  // Y las del 5 no son del 6: las del 6 no las vio, y las que vio no son suyas.
  assert.deepEqual(L.cotejarJustificantes(limpio, '6', { previas: 0, filas: justificante.filas }), { deMas: 2, tocadas: 4 });
});

test('un voto escrito del revés desde el principio lleva el eslabón que se dio, pero no lo que se eligió', () => {
  // El 5 eligió el 1 en su segundo duelo, y el servicio escribió «Gana 3»:
  // le dio el eslabón de esa fila, que encadena, y nada lo rehízo después.
  const delReves = L.leerLibro(libro(LIMPIO.map(f => f[1] === 'Gana 1' ? [f[0], 'Gana 3', f[2], f[3]] : f)));
  assert.equal(L.eslabonesRotos(delReves), 0);
  const filas = delReves.filas.filter(f => f.votante === '5').map(f => ({ fila: f.id, accion: f.celdas[2], eslabon: f.eslabon }));
  // Con lo que dice la fila, todo cuadra: el eslabón solo prueba que no cambió.
  assert.deepEqual(L.cotejarJustificantes(delReves, '5', { previas: 0, filas }), { deMas: 0, tocadas: 0 });
  // Con lo que vio quien votó, no.
  const loElegido = filas.map(f => f.accion === 'Gana 3' ? { ...f, accion: 'Gana 1' } : f);
  assert.deepEqual(L.cotejarJustificantes(delReves, '5', { previas: 0, filas: loElegido }), { deMas: 0, tocadas: 1 });
  // Ni la pareja enseñada en otro orden que el que publica su fila.
  const otroOrden = filas.map(f => f.accion === '1 vs. 3' ? { ...f, accion: '3 vs. 1' } : f);
  assert.deepEqual(L.cotejarJustificantes(delReves, '5', { previas: 0, filas: otroOrden }), { deMas: 0, tocadas: 1 });
});

test('el libro acaba en el testigo del cierre: ni una fila de más, ni una tocada', () => {
  const limpio = L.leerLibro(libro(LIMPIO));
  // El testigo: cuántas filas tenía el libro al concluir y el eslabón de la última.
  const testigo = { filas: limpio.filas.length, eslabon: limpio.filas.at(-1).eslabon };
  assert.ok(L.acabaEnElTestigo(limpio, testigo));
  // Un voto añadido después, encadenado y fechado antes del cierre: la cadena
  // cuadra, los acuses siguen, pero el libro ya no acaba así.
  const conOtro = L.leerLibro(libro([...LIMPIO, LIMPIO.at(-1)]));
  assert.ok(L.eslabonesRotos(conOtro) === 0
    && limpio.filas.filter(f => f.tipo === 'voto').every(f => L.llevaElAcuse(conOtro, { fila: f.id, eslabon: f.eslabon }, f.votante)));
  assert.ok(!L.acabaEnElTestigo(conOtro, testigo), 'una fila de más');
  // Una fila de antes tocada y la cadena rehecha cambian el último eslabón.
  const rehecho = L.leerLibro(libro(LIMPIO.map(f => f[1] === 'Gana 4' ? [f[0], 'Gana 3', f[2], f[3]] : f)));
  assert.ok(!L.acabaEnElTestigo(rehecho, testigo), 'una fila tocada');
  // Y un corte se lleva la última.
  assert.ok(!L.acabaEnElTestigo(L.leerLibro(libro(LIMPIO.slice(0, -1))), testigo), 'una fila de menos');
  // Sin filas, el testigo de un libro vacío.
  assert.ok(L.acabaEnElTestigo({ filas: [] }, { filas: 0, eslabon: '' }) && !L.acabaEnElTestigo(limpio, { filas: 0, eslabon: '' }));
});

test('la fila anulada por un olvido conserva su hoja, y su eslabón se rehace como el de las demás', () => {
  const limpio = L.leerLibro(libro(LIMPIO));
  // El olvido del 6: sus filas quedan anuladas con la hoja que tenían, y ningún
  // eslabón cambia.
  const olvidado = LIMPIO.map((f, i) => f[2] === '6' ? [f[0], ANULADA, '6', 'z', limpio.filas[i].hoja] : f);
  const l = L.leerLibro(libro(olvidado));
  assert.equal(L.eslabonesRotos(l), 0);
  assert.deepEqual(l.filas.map(f => f.eslabon), limpio.filas.map(f => f.eslabon));
  // Y sin su sal, la hoja no dice qué se votó: probar las acciones posibles con
  // la celda vacía no la rehace.
  const acciones = ['1', '2', '3', '4'].flatMap(a => [`Gana ${a}`, ...['1', '2', '3', '4'].filter(b => b !== a).map(b => `${a} vs. ${b}`)]);
  const voto = l.filas[3];
  assert.equal(voto.celdas[5], '', 'la anulada no publica sal');
  assert.ok(!acciones.some(a => hojaDeLaFila('', [a, 'b']) === voto.hoja));
  assert.ok(L.llevaElAcuse(l, { fila: 6, eslabon: limpio.filas[5].eslabon }, '5'), 'el acuse de quien votó después sigue en el libro');
  // La hoja de la anulada no se rehace, pero ha de llevar una: sin ella, o sin
  // su forma, se cuenta. Y su eslabón se rehace: otro la rompe.
  assert.equal(L.eslabonesRotos(L.leerLibro(libro(olvidado).replace(limpio.filas[3].hoja, 'x'))), 1);
  const otroEslabon = L.leerLibro(libro(olvidado).replace(limpio.filas[3].eslabon, 'f'.repeat(64)));
  assert.equal(L.eslabonesRotos(otroEslabon), 2, 'la anulada, y la que encadena con ella');
});

// El olvido del 6, a las 10:05, tras la sexta fila, en el registro: lo firma
// la identidad olvidada y dice su número del censo y esa fila.
const REGISTRO_CON_OLVIDO = csvDe(['ID', 'Fecha (UTC)', 'Hora (UTC)', 'Actor', 'Acción'], [
  ['1', '01/02/2026', '09:00:00', 'Ana', actaDeLaSemilla(HUELLA)],
  ['2', '01/03/2026', '10:05:00', 'Identidad olvidada', actaDelOlvido(6, 6)],
  ['3', '01/03/2026', '10:06:00', 'Identidad olvidada', actaDelOlvido(0, 0)],
  ['4', '01/03/2026', '10:07:00', 'Ana', actaDelOlvido(7, 6)]
]);

test('las actas del olvido se leen del registro: las firma la identidad olvidada, con su número o sin él', () => {
  assert.deepEqual(L.olvidosDelRegistro(REGISTRO_CON_OLVIDO),
    [{ acta: 2, numero: '6', fila: 6, instante: instante('10:05:00'), contribuciones: new Map() },
      { acta: 3, numero: '', fila: 0, instante: instante('10:06:00'), contribuciones: new Map() }],
    'la que firma otro no es un olvido, aunque lo diga');
  const queTacha = csvDe(['ID', 'Fecha (UTC)', 'Hora (UTC)', 'Actor', 'Acción'], [['1', '01/03/2026', '10:05:00', 'Identidad olvidada',
    actaDelOlvido(6, 6, [{ que: 'acta', numero: 4, huella: LISTA }, { que: 'contribucion', numero: 3, huella: HUELLA }])]]);
  assert.deepEqual([...L.olvidosDelRegistro(queTacha)[0].contribuciones], [['3', HUELLA]], 'con la contribución a la que tachó un nombre y su huella');
  assert.deepEqual(L.olvidosDelRegistro(''), []);
});

test('cada fila anulada, con el acta de su olvido; y ninguna fila sin anular de quien se olvidó', () => {
  const limpio = L.leerLibro(libro(LIMPIO));
  const olvidos = L.olvidosDelRegistro(REGISTRO_CON_OLVIDO);
  // El olvido del 6: sus dos filas, anuladas con la hoja que tenían.
  const olvidado = L.leerLibro(libro(LIMPIO.map((f, i) => f[2] === '6' ? [f[0], ANULADA, '6', 'z', limpio.filas[i].hoja] : f)));
  assert.deepEqual(L.anulacionesDelLibro(olvidado.filas, olvidos), { explicadas: 2, sinOlvido: 0, sinAnular: 0 });
  // Sin su acta, no las explica nada.
  assert.deepEqual(L.anulacionesDelLibro(olvidado.filas, []), { explicadas: 0, sinOlvido: 2, sinAnular: 0 });
  // Ni con un acta anterior a la fila: el olvido no anula lo que aún no está.
  const enOtroSitio = (fila, hora) => [{ numero: '6', fila, instante: instante(hora), contribuciones: new Map() }];
  assert.deepEqual(L.anulacionesDelLibro(olvidado.filas, enOtroSitio(3, '10:01:00')), { explicadas: 1, sinOlvido: 1, sinAnular: 0 });
  // Ni con un acta que dice haberse ejercido antes de ellas, aunque su hora
  // sea posterior.
  assert.deepEqual(L.anulacionesDelLibro(olvidado.filas, enOtroSitio(2, '10:05:00')), { explicadas: 0, sinOlvido: 2, sinAnular: 0 });
  // Ni la que lleva una hora posterior a la de su acta.
  assert.deepEqual(L.anulacionesDelLibro(olvidado.filas, enOtroSitio(6, '10:01:00')), { explicadas: 1, sinOlvido: 1, sinAnular: 0 });
  // Tras ese olvido, el voto del 5 dado por anulado, con su hoja: la cadena
  // cuadra, porque esa hoja no se rehace, pero ningún olvido del 5 lo explica.
  const borrado = L.leerLibro(libro(LIMPIO.map((f, i) => f[2] === '6' || i === 1
    ? [f[0], ANULADA, f[2], f[2] === '6' ? 'z' : 'a', limpio.filas[i].hoja] : f)));
  assert.equal(L.eslabonesRotos(borrado), 0);
  assert.deepEqual(L.anulacionesDelLibro(borrado.filas, olvidos), { explicadas: 2, sinOlvido: 1, sinAnular: 0 });
  // Ni atribuyéndoselo al 6: sus filas siguen ahí, sin anular.
  const atribuido = L.leerLibro(libro(LIMPIO.map((f, i) => i === 1 ? [f[0], ANULADA, '6', 'a', limpio.filas[i].hoja] : f)));
  assert.deepEqual(L.anulacionesDelLibro(atribuido.filas, olvidos), { explicadas: 1, sinOlvido: 0, sinAnular: 2 });
});

// Con las filas del 6 ya anuladas, el acta de su olvido explicaría también las
// del 5 puestas a su nombre. Lo delata la cadena, que no se salta las anuladas:
// quien toca una fila la rompe o, si la rehace entera, cambia los eslabones que
// siguen, y con ellos los acuses y el testigo.
test('un olvido de verdad no tapa un voto ajeno, ni puesto como anulado de quien se fue ni vuelto del revés', () => {
  const limpio = L.leerLibro(libro(LIMPIO)), olvidos = L.olvidosDelRegistro(REGISTRO_CON_OLVIDO);
  const olvidado = LIMPIO.map((f, i) => f[2] === '6' ? [f[0], ANULADA, '6', 'z', limpio.filas[i].hoja] : f);
  const acuse = { fila: 6, eslabon: limpio.filas[5].eslabon }, testigo = { filas: 6, eslabon: limpio.filas[5].eslabon };
  for (const [que, filas, desde, rotas] of [
    ['el primer duelo del 5, anulado a nombre del 6', olvidado.map((f, i) => i < 2 ? [f[0], ANULADA, '6', 'y', limpio.filas[i].hoja] : f), 0, 2],
    ['el primer voto del 5, del revés', olvidado.map((f, i) => i === 1 ? [f[0], 'Gana 1', '5', 'a'] : f), 2, 1]
  ]) {
    const rehecho = L.leerLibro(libro(filas));
    assert.equal(L.anulacionesDelLibro(rehecho.filas, olvidos).sinOlvido, 0, `${que}: el registro no tiene nada que decir`);
    // Con los eslabones que tenían desde la primera anulada, la cadena se
    // rompe.
    const sinRehacer = { ...rehecho, filas: rehecho.filas.map((f, i) => i < desde ? f : { ...f, eslabon: limpio.filas[i].eslabon }) };
    assert.equal(L.eslabonesRotos(sinRehacer), rotas, `${que}: con los eslabones de antes`);
    // Rehechos todos, cuadra, pero ya no están el acuse de quien votó después
    // ni el final que anotó el testigo.
    assert.equal(L.eslabonesRotos(rehecho), 0, `${que}: con todo rehecho`);
    assert.ok(!L.llevaElAcuse(rehecho, acuse, '5') && !L.acabaEnElTestigo(rehecho, testigo), `${que}: el acuse y el testigo lo delatan`);
  }
});

test('solo la anulada como la deja un olvido conserva una hoja que no se rehace', () => {
  const limpio = L.leerLibro(libro(LIMPIO));
  const olvidos = L.olvidosDelRegistro(REGISTRO_CON_OLVIDO);
  // Otra prosa con la hoja de antes: se lee como anulada, pero su hoja se
  // rehace, y no la explica ningún olvido.
  const conOtraProsa = libro(LIMPIO.map((f, i) => f[2] === '6' ? [f[0], 'Retirado', '6', 'z', limpio.filas[i].hoja] : f));
  for (const csv of [conOtraProsa, conOtraProsa.replace(/("Retirado","6","z",)"[0-9a-f]+"/g, '$1""')]) {
    const otraProsa = L.leerLibro(csv);
    assert.equal(otraProsa.filas[2].tipo, 'anulado');
    assert.equal(L.eslabonesRotos(otraProsa), 2, 'con su sal o sin ella');
    assert.deepEqual(L.anulacionesDelLibro(otraProsa.filas, olvidos), { explicadas: 0, sinOlvido: 2, sinAnular: 0 });
  }
  // Y la anulada con sal tampoco es la de un olvido, que la pierde.
  const conSal = libro(LIMPIO.map((f, i) => f[2] === '6' ? [f[0], ANULADA, '6', 'z', limpio.filas[i].hoja] : f))
    .replace(`"${ANULADA}","6","z",""`, `"${ANULADA}","6","z","${'0'.repeat(32)}"`);
  const leido = L.leerLibro(conSal);
  assert.equal(L.eslabonesRotos(leido), 1, 'la hoja de la que lleva sal se rehace, y no sale');
  assert.deepEqual(L.anulacionesDelLibro(leido.filas, olvidos), { explicadas: 1, sinOlvido: 1, sinAnular: 0 });
});

test('el número de quien mira sale del censo publicado, por su nombre', () => {
  const censo = csvDe(['ID', 'Nombre y apellidos', 'Vínculo'], [['1', 'Ana', 'Socia'], ['2', '=Luis', 'Socio'], ['3', 'Ana', 'Socia']]);
  assert.equal(L.numeroEnElCensoPublicado(censo, 'Ana'), '1', 'el de su primera fila, como lo busca el servicio');
  assert.equal(L.numeroEnElCensoPublicado(censo, '=Luis'), '2', 'el nombre desarmado vuelve a lo firmado');
  assert.equal(L.numeroEnElCensoPublicado(censo, 'Eva'), '');
});

test('el número de cada persona sale del barajado del censo ordenado por nombre', () => {
  // Numerado como lo congela el servicio (`numerarElCenso`), y escrito en el
  // orden de su número.
  const numerado = numerarElCenso(['Berta', 'Ana', '=Carla', 'Íñigo', 'Dani'].map((nombre, id) => ({ id, nombre, vinculo: 'Coro' })))
    .sort((a, b) => a.numero - b.numero);
  assert.equal(L.numerosDelCensoQueNoSalen(documentoDelCenso(numerado)), 0);
  // Dos números cambiados entre sí: no sale ninguno.
  const cambiado = numerado.map((u, k) => k < 2 ? { ...numerado[1 - k], numero: u.numero } : u);
  assert.equal(L.numerosDelCensoQueNoSalen(documentoDelCenso(cambiado)), 2);
  // Ni en otro orden, aunque cada persona lleve su número.
  assert.equal(L.numerosDelCensoQueNoSalen(documentoDelCenso([numerado[1], numerado[0], ...numerado.slice(2)])), 2);
  // Otro nombre cambia el orden por nombre y la semilla: el barajado ya es
  // otro, y alguno no sale.
  const otroNombre = numerado.map((u, k) => k === 0 ? { ...u, nombre: u.nombre + ' Ruiz' } : u);
  assert.ok(L.numerosDelCensoQueNoSalen(documentoDelCenso(otroNombre)) > 0);
});

test('el censo tras un olvido: cada fila tachada, con el acta de su número, y cada acta con su fila', () => {
  const COLUMNAS_DEL_CENSO = ['ID', 'Nombre y apellidos', 'Vínculo'];
  const olvidos = L.olvidosDelRegistro(REGISTRO_CON_OLVIDO);
  // El olvido del 6 deja su fila en su sitio, tachada, y tacha su nombre en
  // el vínculo de otro.
  const tachado = csvDe(COLUMNAS_DEL_CENSO, [['5', 'Ana', 'Equipo de Identidad olvidada'], ['6', 'Identidad olvidada', '—'], ['7', 'Eva', 'Socia']]);
  assert.deepEqual(L.olvidosEnElCenso(tachado, olvidos), { tachadas: ['6'], sinActa: [], sinTachar: [], rastro: true });
  // Sin su acta, la fila tachada no la explica nada; y el acta del 7, que
  // firma otro, no es un olvido.
  assert.deepEqual(L.olvidosEnElCenso(tachado, []), { tachadas: ['6'], sinActa: ['6'], sinTachar: [], rastro: true });
  // La fila del 6 con un nombre: su acta no tiene fila tachada.
  const sinTachar = csvDe(COLUMNAS_DEL_CENSO, [['5', 'Ana', 'Socia'], ['6', 'Luis', 'Socio'], ['7', 'Eva', 'Socia']]);
  assert.deepEqual(L.olvidosEnElCenso(sinTachar, olvidos), { tachadas: [], sinActa: [], sinTachar: ['6'], rastro: false });
  // El olvido de quien no estaba en el censo solo deja rastro en un vínculo
  // que lo nombraba; sin él, ninguno.
  const sinNumero = [{ numero: '', instante: instante('10:06:00') }];
  assert.deepEqual(L.olvidosEnElCenso(csvDe(COLUMNAS_DEL_CENSO, [['1', 'Ana', 'Equipo de Identidad olvidada']]), sinNumero),
    { tachadas: [], sinActa: [], sinTachar: [], rastro: true });
  assert.deepEqual(L.olvidosEnElCenso(csvDe(COLUMNAS_DEL_CENSO, [['1', 'Ana', 'Socia']]), sinNumero),
    { tachadas: [], sinActa: [], sinTachar: [], rastro: false });
});
