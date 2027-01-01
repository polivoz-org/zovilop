import { test } from 'node:test';
import assert from 'node:assert/strict';
// La convocatoria para difundir un comicio, sin navegador: el texto que quien
// reparte la clave pega en un correo o en un grupo. Se carga el módulo real.
import { aQuienConcierne, convocatoriaParaDifundir, ofreceLaConvocatoria } from '../../src/services/convocatoria.ts';
import { tiempoDeVotar } from '../../src/services/reglas.ts';

const calendario = {
  limites: ['2026-09-13T10:00:00.000Z', '2026-09-20T10:00:00.000Z', '2026-09-27T10:00:00.000Z', '2026-10-04T10:00:00.000Z', '2026-10-11T10:00:00.000Z'],
  desfases: [7200, 7200, 7200, 7200, 7200], huso: 'Europe/Madrid'
};
const datos = {
  casa: 'Ateneo de Valdebruma', comicio: 'Asamblea general', enunciado: '¿Qué debería cambiar el Ateneo en el próximo curso?',
  ambito: { vinculos: null, incluidos: [], excluidos: [] }, calendario, claveDeAlta: 'ATENEO-2026', votos: 10, coteja: { rol: 'Gestor', grupo: 'gestores', otro: false },
  enlace: 'https://zovilop.example/'
};

// En el orden en que le importa a quien la recibe: qué se plantea y si le
// concierne; que su contribución y su voto llevarán su nombre; los tres pasos,
// con sus plazos, y a quién acudir para el cotejo; y, al final, cuándo se vota
// y lo poco que lleva.
test('dice el comicio, lo que plantea, a quién concierne, que todo va con nombre, los tres pasos con su plazo, a quién acudir y, al final, las fechas y lo que pide votar', () => {
  assert.equal(convocatoriaParaDifundir(datos), [
    'Convocatoria de «Asamblea general», en Ateneo de Valdebruma',
    '',
    'Se plantea: ¿Qué debería cambiar el Ateneo en el próximo curso?',
    'Concierne a toda la organización.',
    '',
    'La contribución que firmes y cada voto que des llevarán tu nombre: no hay urna secreta. El censo, con sus nombres, se publica al abrirse la Votación, y las contribuciones y los votos, al cerrarse.',
    '',
    'Para participar:',
    '1. Si aún no tienes cuenta en Ateneo de Valdebruma, créala en https://zovilop.example/ con la clave de alta ATENEO-2026, desde el 13/09/2026 a las 12:00 y antes del 20/09/2026 a las 12:00. Si ya la tienes, entra con ella: no hace falta otra.',
    '2. Un Gestor de la organización coteja tu identidad y te entrega tu código personal. Ha de ser antes del 04/10/2026 a las 12:00: al abrirse la Votación, se fija el censo.',
    '3. Activa tu cuenta con ese código: para firmar, antes del 04/10/2026 a las 12:00, y para votar, antes del 11/10/2026 a las 12:00.',
    '',
    'Para el cotejo, acude a un Gestor de la organización, en persona o con un documento delante: tu Inicio te da un botón para escribirle.',
    '',
    'Cada fase se abre a las 12:00, hora de Madrid. Las fechas:',
    '- Registro, del 13/09/2026 al 20/09/2026: se crean las cuentas.',
    '- Verificación, hasta el 27/09/2026: se completa el cotejo de las altas.',
    '- Publicación, hasta el 04/10/2026: cada cual puede firmar una contribución.',
    '- Votación, hasta el 11/10/2026: se comparan las contribuciones de dos en dos. Cada cual juzga hasta 10 parejas: entre cinco y diez minutos, en una vez o en varias.',
    '- El 11/10/2026 se publicará la clasificación.'
  ].join('\n'));
});

test('sin enunciado, el tema es libre; sin dirección, nombra la aplicación; sin Gestor, coteja el Anfitrión', () => {
  const t = convocatoriaParaDifundir({ ...datos, enunciado: '', enlace: undefined, coteja: { rol: 'Anfitrión', grupo: 'anfitrion', otro: false } }).split('\n');
  assert.equal(t[2], 'El tema es libre: cada cual contribuye con lo que quiera.');
  assert.ok(t.some(r => r.startsWith('1. Si aún no tienes cuenta en Ateneo de Valdebruma, créala en Zovilop con la clave de alta ATENEO-2026,')));
  assert.ok(t.some(r => r.startsWith('2. El Anfitrión de la organización coteja tu identidad')));
  assert.ok(t.includes('Para el cotejo, acude al Anfitrión de la organización, en persona o con un documento delante: tu Inicio te da un botón para escribirle.'));
  assert.ok(!t.some(r => r.startsWith('Se plantea')));
});

test('las fechas son las de la zona del comicio, aunque en UTC caigan en otro día', () => {
  const lejos = convocatoriaParaDifundir({ ...datos, calendario: { huso: 'Pacific/Auckland', desfases: [43200, 43200, 43200, 46800, 46800],
    limites: ['2026-09-13T00:00:00.000Z', '2026-09-20T00:00:00.000Z', '2026-09-27T00:00:00.000Z', '2026-10-03T23:00:00.000Z', '2026-10-10T23:00:00.000Z'] } });
  assert.match(lejos, /hora de Auckland/);
  assert.match(lejos, /- Votación, hasta el 11\/10\/2026:/);
});

test('a quién concierne, como se declaró, y las excepciones sin nombres: la convocatoria sale de la casa', () => {
  const con = (ambito) => aQuienConcierne({ vinculos: null, incluidos: [], excluidos: [], ...ambito });
  assert.equal(con({}), 'Concierne a toda la organización.');
  assert.equal(con({ excluidos: ['Irene Sanz'] }), 'Concierne a toda la organización, salvo a quienes el comicio excluye por su nombre.');
  assert.equal(con({ vinculos: ['Coro'] }), 'Concierne a quienes tienen en la organización el vínculo «Coro».');
  assert.equal(con({ vinculos: ['Socio', 'Coro', 'Orquesta'], incluidos: ['Luis Prado'], excluidos: ['Irene Sanz'] }),
    'Concierne a quienes tienen en la organización el vínculo «Socio», «Coro» u «Orquesta», y a quienes el comicio incluye por su nombre, salvo a quienes excluye por su nombre.');
  const texto = convocatoriaParaDifundir({ ...datos, ambito: { vinculos: ['Socio'], incluidos: ['Luis Prado'], excluidos: ['Irene Sanz'] } });
  assert.ok(!/Luis Prado|Irene Sanz/.test(texto), 'ningún nombre de las excepciones');
});

test('la ofrece quien reparte la clave, mientras el comicio espera su Registro o está en él', () => {
  for (const rol of ['Gestor', 'Anfitrión']) {
    assert.ok(ofreceLaConvocatoria(rol, 'Programado') && ofreceLaConvocatoria(rol, 'Registro'), rol);
    assert.ok(['Verificación', 'Publicación', 'Votación', 'Clasificación'].every(f => !ofreceLaConvocatoria(rol, f)), rol);
  }
  for (const rol of ['Participante', 'Técnico', 'Propietario', null]) assert.ok(!ofreceLaConvocatoria(rol, 'Registro'), String(rol));
});

// Lo que pide votar va de la espera de cada duelo, sumada, al doble: exacto
// por debajo del minuto, y desde ahí en minutos hacia arriba, que es lo que se
// aparta en la agenda.
test('lo que pide votar va de la espera de cada duelo al doble, y la convocatoria lo dice con la ratio del comicio', () => {
  assert.deepEqual([1, 2, 3, 10, 15, 25].map(tiempoDeVotar),
    ['entre treinta segundos y un minuto', 'entre uno y dos minutos', 'entre dos y tres minutos', 'entre cinco y diez minutos',
      'entre ocho y quince minutos', 'entre trece y veinticinco minutos']);
  const votacion = (votos) => convocatoriaParaDifundir({ ...datos, votos }).split('\n').find(r => r.startsWith('- Votación'));
  assert.equal(votacion(1), '- Votación, hasta el 11/10/2026: se comparan las contribuciones de dos en dos. Cada cual juzga una pareja: entre treinta segundos y un minuto.');
});

test('texto plano: sin marcas de formato ni blancos al final de un renglón', () => {
  const t = convocatoriaParaDifundir(datos);
  assert.ok(!/[*_#`<>]/.test(t));
  assert.ok(t.split('\n').every(r => r === r.trimEnd()));
});
