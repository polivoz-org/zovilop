// Lo que un renglón no ha de separar, pegado a lo suyo.
//
// `signos.ts` pega la raya que abre a la palabra siguiente, la que cierra a la
// anterior (unión de palabras), el punto que separa a lo anterior y la cifra al
// «%», a su moneda o a la palabra que cuenta (espacio duro), para que nada
// quede suelto al borde de un renglón. Aquí se prueba la función, sin
// navegador, con textos reales de la aplicación y con lo que debe quedarse
// igual: la raya que separa, la de una casilla sin dato, la que une dos
// palabras, el punto de un producto, la cifra que no cuenta la palabra
// siguiente. Lo pintado lo mira `legible`.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { pegarSignos } = await import(new URL('../../src/components/ui/signos.ts', import.meta.url).href);

// La unión y el espacio duro no se ven: se escriben «^» y «_».
const UNION = String.fromCharCode(0x2060), DURO = String.fromCharCode(0xa0);
const pegado = (texto, antes, despues) => pegarSignos(texto, antes, despues).replaceAll(UNION, '^').replaceAll(DURO, '_');
// Cada texto se da como ha de quedar: el de partida es el mismo, sin uniones y
// con espacios corrientes. Y lo ya pegado no se vuelve a pegar.
const quedan = (...textos) => {
  for (const texto of textos) {
    assert.equal(pegado(texto.replaceAll('^', '').replaceAll('_', ' ')), texto);
    const una = texto.replaceAll('^', UNION).replaceAll('_', DURO);
    assert.equal(pegarSignos(una), una, `ya pegado: «${texto}»`);
    assert.equal(pegarSignos(una, ' ', ' '), una, `ya pegado y entre espacios: «${texto}»`);
  }
};

test('la raya que abre se pega a la palabra que la sigue, y la que cierra, a la que la precede', () => {
  quedan('Te tocan dos contribuciones al azar —^nunca la tuya^—, con las firmas tapadas',
    'Escribe una sola reflexión breve —^un sentimiento, una idea o una propuesta^— y fírmala',
    '—^Sí^— dijo, y el inciso cierra el texto —^como este^—');
});

test('tras un signo que abre y antes de uno que cierra, también', () => {
  quedan('la pregunta —^¿de verdad?^— sigue', 'lo que dice —^«por cotejar»^—.', '(—^una nota^—)', 'con un salto\n—^y su inciso^—;');
});

test('lo que no es un inciso se queda como está', () => {
  quedan('Inicio — Zovilop', '—', ' — ', 'del lunes — al martes', '1990—1995', 'sin raya ninguna', '');
});

test('la raya en el borde mira al texto de al lado, y solo se pegan las propias', () => {
  // `encima —**«por cotejar»**`, en un manual: la palabra está en la negrita.
  assert.equal(pegado('recuentos de encima —', '', '«'), 'recuentos de encima —^');
  assert.equal(pegado('recuentos de encima —', '', ' '), 'recuentos de encima —');
  // Al revés: la palabra que cierra el inciso está en el nodo de antes.
  assert.equal(pegado('—, pero el buscador', 'a', ''), '^—, pero el buscador');
  assert.equal(pegado('—, pero el buscador', ' ', ''), '—, pero el buscador');
  // La raya del vecino la pega él, cuando se le repasa.
  assert.equal(pegado('nunca la tuya', '—', '—'), 'nunca la tuya');
  // También cuando el texto lleva las suyas: sin raya propia, el de arriba ni
  // llega a mirar a los vecinos. Las del borde, que abrirían y cerrarían con
  // este texto, son de ellos y no ganan unión aquí.
  assert.equal(pegado('nunca —la tuya', '—', '—'), 'nunca —^la tuya');
  assert.equal(pegado('ni la tuya— ni', 'a —', '— b'), 'ni la tuya^— ni');
  // Sin vecinos, el borde es el principio o el final del texto.
  assert.equal(pegado('—nunca'), '—^nunca');
  assert.equal(pegado('la tuya—'), 'la tuya^—');
});

test('el punto que separa se pega a lo que lo precede, y puede cerrar renglón pero no abrirlo', () => {
  quedan('cotejo de Tomás Vela_· activada el 01/10/2026', 'código 123456_· por Tomás Vela_· 07/10/2026', 'Hoy, en «Asamblea general»_· Ateneo de Valdebruma',
    // Al principio de su texto, tras el espacio, y al final, sin nada detrás.
    '_· Ateneo de Valdebruma', 'Asamblea general_·',
    // Con una raya en el mismo texto, los dos.
    'al azar —^nunca la tuya^—_· con firma');
});

test('el punto que no separa se queda como está', () => {
  quedan('0,05·60', 'floor(0,05·N)', '·', '· no cabe más', 'sin punto ninguno');
});

test('el «%» y la moneda se pegan a su cifra, como en las plantillas, y no abren renglón', () => {
  // Un acta, un motivo del servicio y una línea de manual, escritos con un
  // espacio corriente. Y con un punto que separa en el mismo texto, los dos.
  quedan('umbral de participación del 60_% al 55_%', 'Participación 42_% < 60_%', 'Firmar costaría un 25_%.', 'umbral del 60_%_· comprometido',
    'precio máximo de 1,00_€ a 2,50_US$', 'de 1000_CLP a 1,5_MXN');
});

test('la cifra se pega a lo que cuenta, y no a otra palabra que la siga', () => {
  assert.equal(pegado('de hasta 500 caracteres, durante 180 días'), 'de hasta 500_caracteres, durante 180_días');
  assert.equal(pegado('de 10 a 30 votos, 21 de 40 personas, y dentro de 1 día y 3 horas'), 'de 10 a 30_votos, 21 de 40_personas, y dentro de 1_día y 3_horas');
  assert.equal(pegado('12.000 actas, el 60 % y 5 enlaces · 3 en total'), '12.000_actas, el 60_% y 5_enlaces_· 3 en total');
  // También si la palabra empieza como una de las que no se cuentan, o si la
  // cifra va en su negrita, y con ella se distingue el 1 del 21.
  assert.equal(pegado('hay 1 contribución y 1 portavoz, 1 con código'), 'hay 1_contribución y 1_portavoz, 1 con código');
  assert.deepEqual([pegado(' votos', '8'), pegado(' vez', '1'), pegado(' vez', '21'), pegado(' por cotejar', '1')], ['_votos', '_vez', ' vez', ' por cotejar']);
  for (const texto of ['el 12/10 y el 19/10', '2 por cotejar', '1 por cotejar', '1 de 21', 'del 1 al 10 desbordaría', 'con 0,25 sigue saliendo', '12:00, hora de Madrid', 'tres votos', '3 ', '3' + DURO + 'días']) {
    assert.equal(pegarSignos(texto), texto, `«${texto}»`);
  }
});

test('el «%» que no sigue a una cifra se queda como está', () => {
  quedan('el % de participación', ' %', '%', '60%', 'sesenta %', 'sin porcentaje ninguno');
});
