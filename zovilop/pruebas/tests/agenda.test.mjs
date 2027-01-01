import { test } from 'node:test';
import assert from 'node:assert/strict';
// El fichero iCalendar del comicio, sin navegador: lo que lee una agenda. Se
// carga el real (el nombre del fichero es el de `comicios.ts`).
import * as ics from '../../src/services/ics.ts';
import { QUE_ESTA_ABIERTO } from '../../src/services/reglas.ts';

const datos = {
  limites: ['2026-09-13T10:00:00.000Z', '2026-09-20T10:00:00.000Z', '2026-09-27T10:00:00.000Z', '2026-10-04T10:00:00.000Z', '2026-10-11T10:00:00.000Z'],
  desfases: [7200, 7200, 7200, 7200, 7200],
  huso: 'Europe/Madrid', comicio: 'Asamblea general', organizacion: 'Ateneo de Valdebruma', id: '1',
  ahora: new Date('2026-10-01T08:30:00.000Z')
};
// El calendario con lo que se le cambie, sin los pliegues de sus renglones, y
// cada uno de sus eventos; y los valores de una propiedad suya.
const desplegar = (cambios) => ics.calendarioIcs({ ...datos, ...cambios }).replace(/\r\n /g, '');
const enEventos = (cambios) => desplegar(cambios).split('BEGIN:VEVENT').slice(1);
const valores = (t, propiedad) => [...t.matchAll(new RegExp(`^${propiedad}:(.*)$`, 'gm'))].map(m => m[1].trim());
const octetos = (renglon) => new TextEncoder().encode(renglon).length;
const texto = ics.calendarioIcs(datos), desplegado = desplegar(), eventos = enEventos();

test('un calendario con sus cuatro fases y el momento de la clasificación', () => {
  assert.match(texto, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
  assert.match(texto, /END:VCALENDAR\r\n$/);
  assert.equal(eventos.length, 5);
  assert.deepEqual(eventos.map(e => e.match(/SUMMARY:([^—\r]+)/)[1].trim()),
    ['Registro', 'Verificación', 'Publicación', 'Votación', 'Se publica la clasificación']);
});

test('cada fase va de su frontera a la siguiente, en UTC', () => {
  const votacion = eventos[3];
  assert.match(votacion, /DTSTART:20261004T100000Z\r\n/);
  assert.match(votacion, /DTEND:20261011T100000Z\r\n/);
  assert.match(eventos[4], /DTSTART:20261011T100000Z\r\n/);
  assert.doesNotMatch(eventos[4], /DTEND/);
});

// La descripción de un evento (la primera línea que lo dice, no la de sus
// avisos), como la lee la agenda: sin los escapes del formato.
const descripcion = (e) => (e.match(/^DESCRIPTION:(.*)$/m)?.[1] ?? '').trim()
  .replace(/\\(n|N|,|;|\\)/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));

test('describe cada fase con las palabras de la puerta, y cuándo se abre y se cierra en la hora del comicio', () => {
  const fechas = ['13/09/2026', '20/09/2026', '27/09/2026', '04/10/2026', '11/10/2026'];
  eventos.slice(0, 4).forEach((e, i) => {
    const fase = e.match(/SUMMARY:(\S+)/)[1];
    assert.ok(descripcion(e).startsWith(`${QUE_ESTA_ABIERTO[fase]} Se abre el ${fechas[i]} a las 12:00 y se cierra el ${fechas[i + 1]} a las 12:00 (Europe/Madrid).`), fase);
  });
  assert.equal(descripcion(eventos[4]), 'Se cierra la votación el 11/10/2026 a las 12:00 (Europe/Madrid), y los resultados se publican en Transparencia.');
  assert.ok(desplegado.includes(`X-WR-CALDESC:${ics.escapar('Las fases del comicio «Asamblea general», de Ateneo de Valdebruma. Cada una cambia a las 12:00 (Europe/Madrid).')}\r\n`));
  assert.match(desplegado, /X-WR-TIMEZONE:Europe\/Madrid\r\n/);
});

// La fecha de cada frontera es la de su zona, aunque en UTC caiga en otro día:
// a las 12:00 del verano de Auckland, en UTC aún es la víspera.
test('la fecha de cada frontera es la de la zona del comicio', () => {
  const lejos = desplegar({ huso: 'Pacific/Auckland', desfases: [43200, 43200, 43200, 46800, 46800],
    limites: ['2026-09-13T00:00:00.000Z', '2026-09-20T00:00:00.000Z', '2026-09-27T00:00:00.000Z', '2026-10-03T23:00:00.000Z', '2026-10-10T23:00:00.000Z'] });
  assert.match(lejos, /Se abre el 04\/10\/2026 a las 12:00 y se cierra el 11\/10\/2026 a las 12:00 \(Pacific\/Auckland\)/);
});

const alarmas = (e) => [...e.matchAll(/BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:([^\r]*)\r\n(TRIGGER[^\r]*)\r\nEND:VALARM/g)].map(m => `${m[2]} ${m[1]}`);

test('a quien participa, le avisa al abrirse y la víspera del cierre de las dos fases en que hay algo que hacer', () => {
  assert.deepEqual(eventos.map(alarmas), [
    [], [],
    ['TRIGGER;RELATED=START:PT0S Hoy se abre la Publicación: ya se puede firmar.', 'TRIGGER;RELATED=END:-P1D Mañana se cierra la publicación: queda un día para firmar.'],
    ['TRIGGER;RELATED=START:PT0S Hoy se abre la Votación: ya se puede votar.', 'TRIGGER;RELATED=END:-P1D Mañana se cierra la votación: queda un día para votar.'],
    []
  ]);
  assert.equal(ics.calendarioIcs({ ...datos, rol: 'Participante' }), texto, 'sin puesto, como quien participa');
});

// El censo se fija al abrirse la Votación: la víspera que pide cotejar es la
// del cierre de la Publicación, y no la del cierre de la Verificación, tras la
// que el cotejo sigue abierto.
test('a quien coteja, además, la apertura del Registro y la víspera de que se fije el censo; al personal del servicio, nada', () => {
  for (const rol of ['Gestor', 'Anfitrión']) {
    const suyos = enEventos({ rol });
    assert.deepEqual(suyos.map(alarmas).map(a => a.length), [1, 0, 2, 2, 0], rol);
    assert.deepEqual(alarmas(suyos[0]), ['TRIGGER;RELATED=START:PT0S Hoy se abre el Registro: llegan las altas que cotejar.'], rol);
    assert.deepEqual(alarmas(suyos[2]), ['TRIGGER;RELATED=START:PT0S Hoy se abre la Publicación: ya se puede firmar.',
      'TRIGGER;RELATED=END:-P1D Mañana se cierra la publicación y la Votación fija el censo: coteja las altas que queden.'], rol);
    assert.ok(descripcion(suyos[0]).endsWith('\nLo tuyo: cotejar las altas que lleguen y entregar a cada cual su código.'), rol);
  }
  for (const rol of ['Técnico', 'Propietario']) assert.doesNotMatch(desplegar({ rol }), /BEGIN:VALARM|Lo tuyo/, rol);
});

// Quien está fuera del censo, o tiene el alta declinada, no firma ni vota en
// ese comicio, y la agenda no le dice lo contrario que su Inicio. A quien
// coteja le queda su aviso de la víspera de que se fije el censo.
test('a quien no se le abre ninguna sala no le pide firmar ni votar, ni se lo avisa', () => {
  const enlace = 'https://zovilop.example/';
  const fuera = enEventos({ sinSala: true, enlace });
  assert.deepEqual(fuera.map(alarmas), [[], [], [], [], []]);
  assert.deepEqual(fuera.map(e => descripcion(e).includes('Lo tuyo')), [true, true, false, false, false]);
  assert.deepEqual(valores(desplegar({ sinSala: true, enlace }), 'URL'), ['inicio', 'inicio', 'inicio', 'inicio', 'auditoria'].map(sala => `${enlace}#/${sala}`));
  assert.deepEqual(enEventos({ sinSala: true, rol: 'Gestor' }).flatMap(alarmas), [
    `TRIGGER;RELATED=START:PT0S ${ics.AL_ABRIRSE.coteja['Registro']}`, `TRIGGER;RELATED=END:-P1D ${ics.LA_VISPERA.coteja['Publicación']}`]);
});

test('lo suyo en cada fase, para quien participa', () => {
  assert.deepEqual(eventos.map(e => descripcion(e).split('\nLo tuyo: ')[1] ?? ''), [
    'si tu alta espera su cotejo, acudir a quien coteja en tu casa.',
    'si tu alta aún espera su cotejo, acudir a quien coteja en tu casa antes de que la Votación fije el censo.',
    'firmar tu contribución, si quieres proponer algo.',
    'juzgar los duelos que te salgan, cada uno entre dos contribuciones.',
    ''
  ]);
});

test('con la dirección del servicio, cada evento enlaza su sala, también en la descripción', () => {
  const enlace = 'https://zovilop.example/demo/';
  for (const [cambios, ...salas] of [[{ olvido: '2027-04-09T10:00:00.000Z' }, 'inicio', 'inicio', 'publicar', 'votar', 'auditoria', 'auditoria'],
    [{ rol: 'Gestor' }, 'verificacion', 'verificacion', 'publicar', 'votar', 'auditoria']]) {
    assert.deepEqual(valores(desplegar({ enlace, ...cambios }), 'URL'), salas.map(sala => `${enlace}#/${sala}`));
  }
  assert.ok(descripcion(enEventos({ enlace })[3]).endsWith(`\nEnlace: ${enlace}#/votar`));
  assert.ok(!desplegado.includes('URL:') && !desplegado.includes('Enlace:'), 'y sin ella, ningún enlace');
});

test('con enunciado, la Publicación y la Votación lo dicen: en una se le responde, y en la otra se juzga por él', () => {
  const enunciado = '¿Qué debería cambiar el Ateneo en el próximo curso?';
  const todas = enEventos({ enunciado, enlace: 'https://zovilop.example/' }).map(descripcion);
  assert.deepEqual(todas.map(d => d.match(/\nEnunciado: (.*)/)?.[1] ?? ''), ['', '', enunciado, enunciado, '']);
  assert.match(todas[2], /\nLo tuyo: .+\nEnunciado: .+\nEnlace: /, 'tras lo suyo, y antes del enlace');
  assert.ok(!desplegado.includes('Enunciado:'), 'y sin enunciado, ninguno');
});

test('identificadores estables: reimportar actualiza en vez de duplicar', () => {
  const uids = valores(desplegado, 'UID');
  assert.deepEqual(valores(desplegar({ ahora: new Date('2026-10-02T00:00:00.000Z') }), 'UID'), uids);
  assert.equal(new Set(uids).size, 5);
  // Otro comicio con el mismo ordinal y las mismas fechas, como en otra copia de
  // la DEMO, tiene otra semilla, y sus eventos no sustituyen a estos.
  const deOtro = ['a', 'b'].flatMap(cifra => valores(desplegar({ semilla: cifra.repeat(64) }), 'UID'));
  assert.equal(new Set([...uids, ...deOtro]).size, 15);
});

test('escapa lo que el formato reserva y no pasa de 75 octetos por renglón', () => {
  assert.equal(ics.escapar('a, b; c\\d\ne'), 'a\\, b\\; c\\\\d\\ne');
  const comicio = 'Comisión de local, servicios; y mantenimiento informático de la biblioteca';
  for (const r of ics.calendarioIcs({ ...datos, comicio }).split('\r\n')) assert.ok(octetos(r) <= 75, r);
  assert.ok(desplegar({ comicio }).includes('Comisión de local\\, servicios\\; y mantenimiento informático de la biblioteca'));
});

test('con el olvido programado, un evento más: el día en que dejan de publicarse los documentos', () => {
  const todos = enEventos({ olvido: '2027-04-09T10:00:00.000Z' });
  assert.equal(todos.length, 6);
  assert.match(todos[5], /DTSTART:20270409T100000Z\r\n/);
  assert.match(todos[5], /SUMMARY:Dejan de publicarse sus documentos — Asamblea general · Ateneo de Valdebruma\r\n/);
  assert.doesNotMatch(todos[5], /DTEND|VALARM/);
  assert.equal(new Set(todos.flatMap(e => valores(e, 'UID'))).size, 6);
});

// El límite es de 75 octetos y se agota: partir antes sería válido, pero
// indicaría que nadie mira la frontera. Los renglones que siguen empiezan por su
// espacio, que también cuenta. Un emoji, en JavaScript, son dos unidades:
// partido por en medio, desplegado vuelve a ser el de partida, pero cada mitad
// suelta se escribe «�» al pasar a UTF-8.
test('plegar agota los 75 octetos de cada renglón, sin partir una letra de dos octetos ni un emoji', () => {
  for (const [linea, renglones] of [
    ['A'.repeat(75), [75]], ['A'.repeat(76), [75, 2]], ['A'.repeat(75 + 74), [75, 75]], ['A'.repeat(75 + 75), [75, 75, 2]],
    ['ó'.repeat(37) + 'A', [75]], ['ó'.repeat(38), [74, 3]], ['X:' + 'ó'.repeat(80), [74, 75, 15]], ['X'.repeat(72) + '🎉'.repeat(3), [72, 13]]
  ]) {
    const plegada = ics.plegar(linea);
    assert.deepEqual(plegada.split('\r\n').map(octetos), renglones, linea);
    assert.equal(plegada.replace(/\r\n /g, ''), linea, 'desplegada, es la de partida');
    assert.equal(new TextDecoder().decode(new TextEncoder().encode(plegada)), plegada, 'y ninguna letra se ha partido');
  }
});

test('el fichero se llama como el comicio, y no sale de la carpeta de descargas', () => {
  for (const [nombre, fichero] of [['Asamblea general', 'asamblea-general'], ['  Año nuevo: ¿votamos?  ', 'ano-nuevo-votamos'], ['Ñandú — 2026', 'nandu-2026'],
    ['../../etc/passwd', 'etc-passwd'], ...['', '¡¿?!', '———', 'Собрание'].map(sinLetras => [sinLetras, 'comicio'])]) {
    assert.equal(ics.ficheroDelCalendario(nombre), fichero + '.ics', JSON.stringify(nombre));
  }
  // Con cualquier texto: minúsculas y cifras separadas por un guion, sin guion
  // al principio ni al final.
  const letras = 'aáeéíóúüñÑ AZ09-_./\\:\t\n¡?«»—·';
  for (let i = 0; i < 500; i++) {
    let nombre = '';
    for (let n = Math.floor(Math.random() * 30); n > 0; n--) nombre += letras[Math.floor(Math.random() * letras.length)];
    assert.match(ics.ficheroDelCalendario(nombre), /^[a-z0-9]+(-[a-z0-9]+)*\.ics$/, JSON.stringify(nombre));
  }
});

// La huella de la semilla, en la agenda de cada cual: quien la descargó al
// convocarse el comicio tiene, fuera del servicio, con qué comprobar la semilla
// que se publique al concluir.
test('con la huella de la semilla, la clasificación dice qué huella ha de dar la semilla que se publica con ella', () => {
  const huella = 'a8ae6e6e'.repeat(8);
  const todos = enEventos({ semilla: huella });
  assert.equal(todos.length, 5);
  assert.ok(descripcion(todos[4]).endsWith(` ${ics.HUELLA_DE_LA_SEMILLA_EN_LA_AGENDA} ${huella}`));
  assert.ok(todos.slice(0, 4).every(e => !e.includes(huella)), 'solo en la clasificación');
  assert.ok(!desplegado.includes(ics.escapar(ics.HUELLA_DE_LA_SEMILLA_EN_LA_AGENDA)), 'y sin huella, nada');
  for (const r of ics.calendarioIcs({ ...datos, semilla: huella }).split('\r\n')) assert.ok(octetos(r) <= 75, r);
});
