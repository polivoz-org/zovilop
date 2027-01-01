import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
// La lista de Contribuciones como la lee Transparencia: del archivo que ofrece
// descargar. Se cargan el lector real y las piezas con que el servicio escribe
// el documento (`csvDe`, `hojaDeLaFila`, `listaCongeladaDe`), y la hoja y la
// huella se rehacen además con el SHA-256 de Node, como lo haría cualquiera.
import * as L from '../../src/components/transparencia/lista-publicada.ts';
import { barajadoDeLaLista, csvDe, hojaDeLaFila, listaCongeladaDe, numerarPorBarajado, sha256 } from '../../src/services/nucleo.ts';

const sha = (texto) => createHash('sha256').update(texto, 'utf8').digest('hex');
const COLUMNAS = ['ID', 'Contribución', 'Firma', 'Sal', 'Hoja'];
const sal = (i) => sha(`sal ${i}`).slice(0, 32);
const SEMILLA = '0123456789abcdef'.repeat(4);
// El nombre que da el censo a cada número: el de quien firma cada una y el de
// alguien que no firmó.
const NOMBRES = new Map([['4', 'Ana'], ['5', '=Berta'], ['6', 'Carlos'], ['9', 'Diego']]);
// Tres contribuciones firmadas, cada una con su sal y su hoja. La última nombra
// a quien firmaba la primera.
const TEXTOS = ['Abrir la sala a las ocho.', '=1+1, o «sí»', 'Grabar los ensayos, como dijo Ana.'];
const FIRMADAS = TEXTOS.map((texto, i) => ({ id: String(i + 1), texto, firma: String(i + 4), sal: sal(i),
  hoja: hojaDeLaFila(sal(i), [NOMBRES.get(String(i + 4)), texto]) }));
const documento = (filas) => csvDe(COLUMNAS, filas.map(f => [f.id, f.texto, f.firma, f.sal, f.hoja]));
const CONGELACION = sha256(listaCongeladaDe(FIRMADAS.map(f => f.hoja)));
// Lo que dice la cabecera del libro: el acta de la semilla, la tercera del
// registro, y las ocho que contaba el sello de la apertura.
const AL_FIRMAR = { tras: 3, hasta: 8 };
// Un olvido como lo lee Transparencia del registro (`olvidosDelRegistro`): el
// puesto de su acta, su número, la fila del libro tras la que se ejerció, su
// instante y las contribuciones que tachó, con la huella de cómo quedan, que es
// la hoja que dan con su sal nueva. Sin más, el de después de la apertura.
const olvido = (numero, citadas = {}, acta = 9) => ({ acta, numero, fila: 0, instante: Date.parse('2026-03-01T10:00:00Z'),
  contribuciones: new Map(Object.entries(citadas).map(([id, [nombre, { texto, sal }]]) => [id, hojaDeLaFila(sal, [nombre, texto])])) });
// Ninguno, o el del 4 del censo, que firmaba la primera y al que nombraba la
// tercera: la retira y tacha su nombre.
const SIN_OLVIDOS = [];
const TACHADA = { texto: 'Grabar los ensayos, como dijo Identidad olvidada.', sal: sal(7) };
const OLVIDO_DEL_4 = [olvido('4', { 3: ['Carlos', TACHADA] })];
const hojasQueNoSalen = (lista, olvidos) => L.hojasQueNoSalen(lista, NOMBRES, olvidos, AL_FIRMAR);
// La lista con algunas de sus filas cambiadas, por su puesto.
const conCambios = (cambios) => L.leerLista(documento(FIRMADAS.map((f, i) => ({ ...f, ...cambios[i] }))));
const RETIRADA = { texto: '[Retirada por su autor]', sal: '' };

test('la hoja es el SHA-256 de la sal, dos puntos, el nombre de quien firma y el texto, y la lista, el de sus hojas ordenadas', () => {
  assert.equal(FIRMADAS[0].hoja, sha(`${sal(0)}:"Ana","Abrir la sala a las ocho."`));
  assert.equal(FIRMADAS[1].hoja, sha(`${sal(1)}:"'=Berta","'=1+1, o «sí»"`), 'cada celda, como la escribe un documento');
  const ordenadas = FIRMADAS.map(f => f.hoja).sort();
  assert.equal(listaCongeladaDe([...ordenadas].reverse()),
    ['"ID","Hoja"', ...ordenadas.map((h, i) => `"${i + 1}","${h}"`)].join('\n'), 'en cualquier orden, la misma lista');
  assert.equal(CONGELACION, sha(['"ID","Hoja"', ...ordenadas.map((h, i) => `"${i + 1}","${h}"`)].join('\n')));
});

test('del archivo salen el texto firmado, la sal y la hoja de cada una', () => {
  const lista = L.leerLista(documento(FIRMADAS));
  assert.deepEqual(lista, FIRMADAS, 'el texto que una hoja de cálculo ejecutaría vuelve sin su apóstrofo');
  assert.equal(hojasQueNoSalen(lista, SIN_OLVIDOS), 0);
  assert.equal(L.huellaDeLasHojas(lista), CONGELACION);
  assert.ok(FIRMADAS.every(f => L.llevaLaHoja(lista, f, f.firma)));
});

test('la hoja de quien firmó ha de seguir a su nombre: ni de otro, ni retirada', () => {
  const lista = L.leerLista(documento(FIRMADAS));
  assert.ok(!L.llevaLaHoja(lista, FIRMADAS[0], FIRMADAS[1].firma), 'con el número de otro, no es la suya');
  const deOtro = L.leerLista(documento(FIRMADAS.map((f, i) => i === 0 ? { ...f, firma: '9' } : f)));
  assert.equal(L.huellaDeLasHojas(deOtro), CONGELACION, 'atribuida a otro, la lista de hojas es la misma');
  assert.equal(hojasQueNoSalen(deOtro, SIN_OLVIDOS), 1, 'pero su hoja lleva el nombre de quien la firmó, y no sale del otro');
  assert.ok(!L.llevaLaHoja(deOtro, FIRMADAS[0], FIRMADAS[0].firma), 'ni quien la firmó la encuentra a su nombre');
  // Dos firmas intercambiadas, o un número que no es de nadie: tampoco salen.
  const cambiadas = L.leerLista(documento(FIRMADAS.map((f, i) => i < 2 ? { ...f, firma: FIRMADAS[1 - i].firma } : f)));
  assert.equal(hojasQueNoSalen(cambiadas, SIN_OLVIDOS), 2);
  assert.equal(hojasQueNoSalen(L.leerLista(documento(FIRMADAS.map((f, i) => i === 0 ? { ...f, firma: '99' } : f))), SIN_OLVIDOS), 1);
  const retirada = L.leerLista(documento(FIRMADAS.map((f, i) => i === 0 ? { ...f, texto: '[Retirada por su autor]', sal: '' } : f)));
  assert.ok(!L.llevaLaHoja(retirada, FIRMADAS[0], FIRMADAS[0].firma), 'ni dada por retirada: quien se va pierde sus hojas');
});

test('un texto cambiado deja su hoja sin salir de él; rehecha la hoja, la lista ya no da su huella', () => {
  const cambiada = FIRMADAS.map((f, i) => i === 1 ? { ...f, texto: f.texto + ' Y otra cosa.' } : f);
  const lista = L.leerLista(documento(cambiada));
  assert.equal(hojasQueNoSalen(lista, SIN_OLVIDOS), 1);
  assert.equal(L.huellaDeLasHojas(lista), CONGELACION, 'con la hoja de antes, la lista cuadra: lo dice la hoja');
  const rehecha = L.leerLista(documento(cambiada.map((f, i) => i === 1 ? { ...f, hoja: hojaDeLaFila(f.sal, [NOMBRES.get(f.firma), f.texto]) } : f)));
  assert.equal(hojasQueNoSalen(rehecha, SIN_OLVIDOS), 0);
  assert.notEqual(L.huellaDeLasHojas(rehecha), CONGELACION, 'con la hoja rehecha, la lista no da la huella de la congelación');
  assert.ok(!L.llevaLaHoja(rehecha, FIRMADAS[1], FIRMADAS[1].firma), 'y la hoja que guardó quien la firmó ya no está');
});

test('tras un olvido, la retirada y la tachada conservan su hoja, y la lista sigue dando su huella', () => {
  const olvidada = { 0: RETIRADA, 2: TACHADA }, lista = conCambios(olvidada);
  assert.equal(hojasQueNoSalen(lista, OLVIDO_DEL_4), 0);
  assert.equal(L.huellaDeLasHojas(lista), CONGELACION);
  assert.ok(FIRMADAS.slice(1).every(f => L.llevaLaHoja(lista, f, f.firma)), 'y la hoja de cada firmante que sigue, en ella');
  // Sin la sal con que se firmó, la hoja no confirma el texto a quien lo adivine.
  assert.ok(['', TACHADA.sal].every(s => hojaDeLaFila(s, ['Carlos', TEXTOS[2]]) !== FIRMADAS[2].hoja));
  // Una hoja sin la forma de una huella no se da por buena.
  assert.equal(hojasQueNoSalen(conCambios({ ...olvidada, 0: { ...RETIRADA, hoja: 'x' } }), OLVIDO_DEL_4), 1);
  // Ni la que va retirada y conserva su sal, aunque su hoja salga de ese texto.
  const conSuSal = { texto: RETIRADA.texto, hoja: hojaDeLaFila(sal(0), ['Ana', RETIRADA.texto]) };
  assert.equal(hojasQueNoSalen(conCambios({ ...olvidada, 0: conSuSal }), OLVIDO_DEL_4), 1);
  assert.equal(hojasQueNoSalen(conCambios({ 0: conSuSal }), SIN_OLVIDOS), 1);
  // Ni la que el olvido dice haber tachado y vuelve con su sal y su nombre.
  assert.equal(hojasQueNoSalen(conCambios({ 0: RETIRADA }), OLVIDO_DEL_4), 1);
});

test('una hoja que no sale de lo publicado solo se da por buena con el acta del olvido que la explica', () => {
  const lista = conCambios({ 0: RETIRADA, 2: TACHADA });
  // Sin ningún olvido en el registro, ninguna de las dos. La retirada, con el
  // del número del censo que firma: el de otro no la explica, ni uno sin número.
  assert.equal(hojasQueNoSalen(lista, SIN_OLVIDOS), 2);
  const queCita = (numero) => [olvido(numero, { 3: ['Carlos', TACHADA] })];
  assert.equal(hojasQueNoSalen(lista, queCita('5')), 1, 'el olvido del 5 no retira la del 4');
  assert.equal(hojasQueNoSalen(lista, queCita('')), 1, 'ni uno que no dice número');
  // Y posterior a los que la tacharon: retirada, no le queda nada que tachar.
  const otroLaCita = (acta) => olvido('9', { 1: ['Ana', TACHADA] }, acta);
  assert.equal(hojasQueNoSalen(lista, [otroLaCita(8), ...OLVIDO_DEL_4]), 0);
  assert.equal(hojasQueNoSalen(lista, [...OLVIDO_DEL_4, otroLaCita(10)]), 1, 'ni con otro que la cita después');
  // Un texto cambiado, con otra sal o sin ella, y con la hoja de antes: la lista
  // sigue dando su huella. Pero no dice que se retiró ni que perdió un nombre,
  // o lo dice sin que ningún olvido lo cite.
  for (const [texto, que] of [['=1+1, o «no»', 'sin decir por qué'], [RETIRADA.texto, 'dado por retirado, y su firma sigue en el censo'],
    ['Identidad olvidada dice =1+1, o «no»', 'con la identidad olvidada escrita']]) {
    for (const conOtra of ['', sal(7)]) {
      const tapada = conCambios({ 1: { texto, sal: conOtra } });
      assert.equal(L.huellaDeLasHojas(tapada), CONGELACION);
      assert.equal(hojasQueNoSalen(tapada, [olvido('4')]), 1, que);
    }
  }
});

test('un nombre tachado, con el olvido que lo cita; o sin cita, con uno de antes de que la lista tuviera números', () => {
  const quedo = { texto: 'Identidad olvidada dice =1+1, o «sí»', sal: sal(7) }, elDel4 = olvido('4', { 2: ['=Berta', quedo] });
  const con = (cambio, olvidos = [elDel4]) => hojasQueNoSalen(conCambios({ 1: cambio }), olvidos);
  assert.equal(con(quedo), 0);
  for (const [cambio, que] of [[{ texto: quedo.texto.replace('sí', 'no') }, 'cambiado después, no da la huella que le puso el olvido'],
    [{ firma: '9' }, 'ni con la firma de otra persona'], [{ sal: '' }, 'ni sin la sal que le dio'], [{ sal: sal(1) }, 'ni con la de antes']]) {
    assert.equal(con({ ...quedo, ...cambio }), 1, que);
  }
  assert.equal(con(quedo, [olvido('4', { 2: ['=Berta', quedo] }, 8)]), 1, 'ni con uno de antes de la apertura, que no tenía número que citar');
  // Lo que cita un olvido lleva la identidad olvidada: lo que cambió fue un nombre.
  const sinMarca = { texto: 'Hoy digo =1+1', sal: sal(7) };
  assert.equal(con(sinMarca, [olvido('4', { 2: ['=Berta', sinMarca] })]), 1);
  // Manda el último olvido que la cita, aunque haya otro más reciente que no.
  const dos = { texto: 'Identidad olvidada dice Identidad olvidada', sal: sal(8) }, deLosDos = [elDel4, olvido('6', { 2: ['=Berta', dos] }, 10), olvido('9', {}, 11)];
  assert.deepEqual([con(dos, deLosDos), con(quedo, deLosDos)], [0, 1], 'como lo dejó el primero, ya no');
  // Tachado mientras se firmaba, sin número que citar ni sal: vale un olvido
  // desde que nació el comicio, con el acta de su semilla, hasta el sello de la
  // apertura.
  const sinNumero = { ...quedo, sal: '' };
  assert.deepEqual([3, 4, 8, 9].map(acta => con(sinNumero, [olvido('', {}, acta)])), [1, 0, 0, 1]);
  assert.equal(con(sinNumero, [olvido('', {}, 4), elDel4]), 1, 'ni uno de entonces, si otro la cita ya con su número');
  assert.equal(L.hojasQueNoSalen(conCambios({ 1: sinNumero }), NOMBRES, [olvido('', {}, 4)]), 1, 'y sin decir cuáles son, ninguno');
});

test('quien firmó distingue su texto tachado por un olvido de uno cambiado, y otra sal de la suya', () => {
  // Quien solo descarga la lista no lo distingue si el olvido que la cita le
  // pone la huella de ese texto. El dispositivo de quien lo firmó lo guarda.
  const [, suya, laQueNombra] = FIRMADAS;
  const cambiada = { texto: 'Identidad olvidada dice =1+1, o «no»', sal: sal(7) };
  assert.equal(hojasQueNoSalen(conCambios({ 1: cambiada }), [olvido('4', { 2: ['=Berta', cambiada] })]), 0);
  for (const [cambio, que] of [[cambiada, 'tachado, y además cambiado'], [{ sal: sal(9) }, 'con otra sal, aunque la hoja fuera la suya'],
    [{ texto: suya.texto + ' Y otra cosa.' }, 'otro texto con su sal y su hoja']]) {
    assert.ok(!L.llevaLaHoja(conCambios({ 1: cambio }), suya, suya.firma), que);
  }
  assert.ok(!L.llevaLaHoja(conCambios({ 2: { texto: TACHADA.texto } }), laQueNombra, laQueNombra.firma),
    'ni tachado con la sal con que se firmó, que confirmaría el nombre a quien lo adivine');
  // Lo que deja un olvido: cada trozo que queda, en su orden, y entre dos, un
  // nombre que no es vacío.
  const firmado = 'Como dijo Ana, y Ana insistió.', olvidada = 'Identidad olvidada';
  for (const [publicado, texto] of [[`Como dijo ${olvidada}, y ${olvidada} insistió.`, firmado], [`${olvidada} y ${olvidada}`, 'Ana y Luis']]) {
    assert.ok(L.tachadoDe(texto, publicado), publicado);
  }
  for (const [publicado, texto, que] of [['Abrir la sala.', 'Abrir la sala.', 'sin nada tachado, no es un texto tachado'],
    [`Grabar ${olvidada}.`, 'Grabar.', 'tachar no añade'], [`${olvidada} dijo no.`, 'Ana dijo sí.', 'ni cambia lo que no tacha'],
    [`Como pidió ${olvidada}, y ${olvidada} insistió.`, firmado, 'ni el principio'], [`Como dijo ${olvidada}, pero ${olvidada} insistió.`, firmado, 'ni un trozo de en medio'],
    [`Ana${olvidada}`, 'Ana', 'ni tacha un nombre vacío']]) {
    assert.ok(!L.tachadoDe(texto, publicado), que);
  }
  assert.ok(!L.tachadoDe('Ana, Luis y Eva', `${olvidada} y ${olvidada}, ${olvidada}`), 'ni mueve los trozos de sitio');
});

test('un olvido explica un documento cambiado solo si deja su rastro en él', () => {
  const retirada = conCambios({ 0: RETIRADA }), tachada = conCambios({ 2: TACHADA });
  assert.ok(L.rastroDeUnOlvido(retirada, OLVIDO_DEL_4), 'la retirada, firmada con el número de su acta');
  assert.ok(L.rastroDeUnOlvido(tachada, [olvido('', { 3: ['Carlos', TACHADA] })]), 'un nombre tachado que su acta cita, aunque no lleve número');
  // Sin ninguno, nada lo explica. Ni el de quien ni firmó ni sale en ningún
  // texto, que no retira lo de otro número ni tacha lo que no cita.
  for (const [lista, olvidos] of [[retirada, SIN_OLVIDOS], [retirada, [olvido('7')]], [retirada, [olvido('')]], [tachada, [olvido('7')]],
    [conCambios({ 0: { firma: '9' } }), [olvido('7')]]]) {
    assert.ok(!L.rastroDeUnOlvido(lista, olvidos), JSON.stringify([lista[0].firma, lista[2].texto, olvidos.length]));
  }
});

test('el número de cada una sale del barajado de su lista, con la semilla del sorteo', () => {
  // Numeradas como las numera el servicio (`numerarPorBarajado`), en el orden
  // de su número.
  const porHoja = [...FIRMADAS].sort((a, b) => a.hoja < b.hoja ? -1 : 1);
  const numeradas = numerarPorBarajado(porHoja, barajadoDeLaLista(porHoja.length, SEMILLA, CONGELACION), (f, numero) => ({ ...f, id: String(numero) }))
    .sort((a, b) => Number(a.id) - Number(b.id));
  const lista = L.leerLista(documento(numeradas));
  assert.equal(L.numerosQueNoSalen(lista, SEMILLA, CONGELACION), 0);
  // Dos números cambiados entre sí, cada uno en su fila: no sale ninguno.
  const cambiadas = numeradas.map((f, k) => k < 2 ? { ...numeradas[1 - k], id: f.id } : f);
  assert.equal(L.numerosQueNoSalen(L.leerLista(documento(cambiadas)), SEMILLA, CONGELACION), 2);
  // Ni fuera de su orden, aunque cada una conserve su número.
  assert.equal(L.numerosQueNoSalen(L.leerLista(documento([...numeradas].reverse())), SEMILLA, CONGELACION), 2,
    'invertidas, solo la del medio sigue en su fila');
  // El barajado de otra semilla ya es otro: en uno de los dos, algún número no
  // sale (con tres, dos semillas podrían coincidir).
  assert.ok(['f', 'e'].some((c) => L.numerosQueNoSalen(lista, c.repeat(64), CONGELACION) > 0));
});

test('la lista congelada que se descarga en la Votación da la huella de la congelación y lleva la hoja de quien firmó', () => {
  // Solo las hojas, por orden de hoja, como la escribe el servicio; su huella
  // se rehace con el SHA-256 de Node.
  const lista = listaCongeladaDe(FIRMADAS.map(f => f.hoja));
  const suya = { hoja: FIRMADAS[1].hoja };
  assert.deepEqual(L.cotejarLaListaCongelada(lista, sha(lista), suya), { cuadra: true, lleva: true });
  assert.equal(sha(lista), CONGELACION, 'su huella, la de la congelación');
  assert.equal(L.cotejarLaListaCongelada(lista, CONGELACION, null).lleva, null, 'sin hoja en el dispositivo, nada que buscar');

  // Sin la suya, que el servicio dejó fuera: ni la huella ni su hoja.
  const sinLaSuya = listaCongeladaDe(FIRMADAS.filter(f => f !== FIRMADAS[1]).map(f => f.hoja));
  assert.deepEqual(L.cotejarLaListaCongelada(sinLaSuya, CONGELACION, suya), { cuadra: false, lleva: false });
  // Con la huella rehecha para la lista sin ella, la huella cuadra; su hoja, no.
  assert.deepEqual(L.cotejarLaListaCongelada(sinLaSuya, sha(sinLaSuya), suya), { cuadra: true, lleva: false });
  // Los octetos son los de la huella: un salto de línea al final, o la marca de
  // orden de bytes, ya no la dan, aunque las hojas sean las mismas.
  for (const otra of [lista + '\n', '\uFEFF' + lista]) {
    assert.deepEqual(L.cotejarLaListaCongelada(otra, CONGELACION, suya), { cuadra: false, lleva: true });
  }
  assert.equal(L.cotejarLaListaCongelada(lista, '', suya).cuadra, false, 'sin huella que comparar, no cuadra');
});
