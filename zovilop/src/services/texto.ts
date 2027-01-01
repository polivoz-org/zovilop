// El texto libre como se guarda y se mide: en una línea o en renglones,
// compuesto y sin lo que no se ve, y su extensión en caracteres. También, cómo
// se compara o pasa a nombre de fichero (`sinTildes`, `conGuiones`) y cómo se
// relee una frase que escribió un documento (`lectorDe`).
//
// Sin dependencias, como `cifras.ts`.

// Texto libre en una línea, como se publica en documentos y actas. Un salto
// dentro haría que la pantalla (que lo pinta como un espacio) y el archivo con
// su huella difirieran, y daría al CSV más líneas que filas. Se normaliza al
// firmar: los blancos se juntan, como hace el navegador, y además:
//
//   - Lo que no se ve (`Default_Ignorable_Code_Point`: el espacio de anchura
//     cero, el guion blando, los controles de dirección…) no se guarda: haría
//     pasar por distinto lo que se lee igual, o por lleno lo que se lee vacío,
//     y un control de dirección pinta un nombre al revés. Solo se queda lo que
//     cambia cómo se pinta lo de al lado (`loQueCambiaAlgo`): las uniones, el
//     selector y las etiquetas de un emoji, la unión y la no unión de las
//     escrituras que las usan y el selector de variante de un ideograma. En
//     otro sitio no cambiarían lo que se lee, pero sí la huella del texto, y
//     quien guarda la semilla podría probar variantes invisibles hasta dar con
//     la huella de la lista que le conviniera (README, «El sorteo, paso a
//     paso»).
//   - Los controles que `\s` no recoge (`CONTROL`: los de C0 y C1, salvo el
//     tabulador y los saltos, y las anclas de anotación interlineal) tampoco se
//     guardan: no dicen nada a quien lee, y llegarían crudos a los CSV, al
//     calendario y a la terminal donde se comprueba una huella. NEL (U+0085) es
//     un salto.
//   - El blanco del braille (U+2800) es un blanco más: `\s` no lo recoge, y un
//     texto hecho de él se leería vacío.
//   - Todo va en forma compuesta (NFC): lo pegado puede traer la tilde suelta,
//     que se ve igual, pero se compararía, se mediría y se tacharía distinto.
//
// El correo y los avisos siguen las mismas reglas, pero conservan sus renglones
// (`enRenglones`): se pintan con `whitespace-pre-wrap` y no se publican en CSV.
const NO_SE_VE = /\p{Default_Ignorable_Code_Point}/gu;
const HAY_ALGO_QUE_NO_SE_VE = /\p{Default_Ignorable_Code_Point}/u;
const NO_SE_VE_ESTE = /^\p{Default_Ignorable_Code_Point}$/u;
// Sin el modificador `v`: estas no dependen de que el navegador lo conozca.
const CONTROL = /[\u0000-\u0008\u000E-\u001F\u007F-\u0084\u0086-\u009F\uFFF9-\uFFFB]/g;
const NEL = /\u0085/g;
const BLANCOS = /[\s\u2800]+/g;
// Cada tanda de blancos se prueba una vez, desde su primer blanco: probada
// desde cada uno de los suyos, una muy larga en medio de un mensaje congelaría
// la pestaña.
const BORDES = /^[\s\u2800]+|(?<![\s\u2800])[\s\u2800]+$/g;
const SOLO_BLANCOS = /^[\s\u2800]*$/;

// Un texto sin nada de lo que no se ve, ni siquiera lo que une: solo lo que se
// lee.
export const loQueSeVe = (texto: string): string => texto.replace(NO_SE_VE, '');

const UNION = '\u{200D}', NO_UNION = '\u{200C}', SELECTOR_DE_TEXTO = '\u{FE0E}', SELECTOR_DE_EMOJI = '\u{FE0F}';

// Los emojis que Unicode recomienda para el intercambio (`RGI_Emoji`, UTS #51),
// cada uno entero, con sus uniones, su selector y sus etiquetas: «👩‍💻»,
// «❤️», «1️⃣» o la bandera de Escocia. Fuera de uno de ellos, la unión entre dos
// emojis los deja como estaban, uno al lado del otro, y el selector de emoji
// tras uno que ya se pinta así no lo cambia. Lo sabe el modificador `v` de las
// expresiones regulares, que traen todos los navegadores que admite la DEMO;
// sin él no se reconocería ninguno, y de cada emoji quedaría lo que se ve.
// Cada expresión se hace la primera vez que un texto la pide: son miles de
// secuencias, y hacerla al cargar la página retrasaría lo primero que se ve.
const conModificadorV = (fuente: string, modificadores = '') => {
  let hecha: RegExp | undefined;
  return (): RegExp | null => {
    try { return hecha ??= new RegExp(fuente, modificadores + 'v'); } catch { return null; }
  };
};
const EMOJI_RECOMENDADO = conModificadorV(String.raw`\p{RGI_Emoji}`, 'g');
const ES_EMOJI_RECOMENDADO = conModificadorV(String.raw`^\p{RGI_Emoji}$`);

// Emojis unidos sin el selector que pide alguno de ellos («🏳‍🌈», sin el de la
// bandera blanca): el navegador los pinta como la secuencia completa
// («🏳️‍🌈»), y así se guardan, con el selector tras cada emoji que sin él se
// pintaría como un signo.
const UNIDOS = /\p{Extended_Pictographic}(?:\u{FE0F}|\p{Emoji_Modifier})?(?:\u{200D}\p{Extended_Pictographic}(?:\u{FE0F}|\p{Emoji_Modifier})?)+/gu;
const SIN_SELECTOR = /\p{Extended_Pictographic}(?!\u{FE0F}|\p{Emoji_Modifier})/gu;
const SE_PINTA_COMO_SIGNO = /^(?!\p{Emoji_Presentation})\p{Emoji}$/u;

function completos(texto: string): string {
  const recomendado = texto.includes(UNION) ? ES_EMOJI_RECOMENDADO() : null;
  if (!recomendado) return texto;
  return texto.replace(UNIDOS, unidos => {
    if (recomendado.test(unidos)) return unidos;
    const completo = unidos.replace(SIN_SELECTOR, e => SE_PINTA_COMO_SIGNO.test(e) ? e + SELECTOR_DE_EMOJI : e);
    return recomendado.test(completo) ? completo : unidos;
  });
}

// Cuáles de los signos de un texto son parte de un emoji recomendado.
function enUnEmoji(texto: string, signos: readonly string[]): Uint8Array {
  const dentro = new Uint8Array(signos.length), recomendado = EMOJI_RECOMENDADO();
  if (!recomendado) return dentro;
  let i = 0, unidades = 0;
  for (const emoji of texto.matchAll(recomendado)) {
    for (; unidades < emoji.index; i++) unidades += signos[i].length;
    for (const fin = emoji.index + emoji[0].length; unidades < fin; i++) {
      dentro[i] = 1;
      unidades += signos[i].length;
    }
  }
  return dentro;
}

// El selector de texto (U+FE0E) pide pintar como un signo el emoji que lleva
// delante: se queda tras uno, y solo uno. No tras sus piezas (las cifras de una
// tecla, los tonos de piel, las letras de una bandera).
const ADMITE_EL_SELECTOR_DE_TEXTO = /^(?!\p{Emoji_Component})\p{Emoji}$/u;

// Los selectores de variante de los ideogramas chinos y japoneses (los de
// compatibilidad, U+FE00–FE0D, y los ideográficos, U+E0100–E01EF): uno tras el
// ideograma que matiza.
const SELECTOR_DE_IDEOGRAMA = /^[\u{FE00}-\u{FE0D}\u{E0100}-\u{E01EF}]$/u;
const IDEOGRAMA = /^\p{Ideographic}$/u;

// Las escrituras que forman las consonantes conjuntas con un virama (el
// devanagari, el bengalí, el tamil, el cingalés, el birmano…) usan la unión y
// la no unión tras él para escoger cómo se pinta la conjunta, como admite la
// regla CONTEXTJ de los nombres de dominio (RFC 5892). Son las marcas de la
// clase combinatoria 9 de Unicode, que una versión nueva puede ampliar
// (`reglas` comprueba que cada una lo es).
export const VIRAMA = /^[\u{94D}\u{9CD}\u{A4D}\u{ACD}\u{B4D}\u{BCD}\u{C4D}\u{CCD}\u{D3B}\u{D3C}\u{D4D}\u{DCA}\u{E3A}\u{EBA}\u{F84}\u{1039}\u{103A}\u{1714}\u{1715}\u{1734}\u{17D2}\u{1A60}\u{1B44}\u{1BAA}\u{1BAB}\u{1BF2}\u{1BF3}\u{2D7F}\u{A806}\u{A82C}\u{A8C4}\u{A953}\u{A9C0}\u{AAF6}\u{ABED}\u{10A3F}\u{11046}\u{11070}\u{1107F}\u{110B9}\u{11133}\u{11134}\u{111C0}\u{11235}\u{112EA}\u{1134D}\u{113CE}-\u{113D0}\u{11442}\u{114C2}\u{115BF}\u{1163F}\u{116B6}\u{1172B}\u{11839}\u{1193D}\u{1193E}\u{119E0}\u{11A34}\u{11A47}\u{11A99}\u{11C3F}\u{11D44}\u{11D45}\u{11D97}\u{11F41}\u{11F42}\u{1612F}]$/u;

// Las escrituras que ligan sus letras (el árabe, con el persa y el urdu, el
// siríaco, el mongol…) usan la no unión entre dos letras de las suyas para que
// no se liguen: «می‌خواهم», en persa. Las tildes y vocales que van sobre la
// letra no cuentan. Una escritura que el navegador no conozca no se reconoce.
const QUE_LIGAN = ['Arabic', 'Syriac', 'Nko', 'Mongolian', 'Mandaic', 'Manichaean', 'Psalter_Pahlavi',
  'Hanifi_Rohingya', 'Sogdian', 'Old_Uyghur', 'Chorasmian', 'Adlam', 'Phags_Pa']
  .flatMap(escritura => {
    try { return [new RegExp(String.raw`^(?=\p{scx=${escritura}})\p{L}$`, 'u')]; } catch { return []; }
  });
const MARCA = /^\p{Mn}$/u;

function entreLetrasQueSeLigan(signos: readonly string[], i: number): boolean {
  let antes = i - 1, despues = i + 1;
  while (antes >= 0 && MARCA.test(signos[antes])) antes--;
  while (despues < signos.length && MARCA.test(signos[despues])) despues++;
  const a = signos[antes] ?? '', b = signos[despues] ?? '';
  return QUE_LIGAN.some(escritura => escritura.test(a) && escritura.test(b));
}

// Si el signo `i`, que no se ve, cambia cómo se pinta lo que tiene al lado. Los
// de dentro de un emoji recomendado ya se han apartado.
function cambiaLoQueSeVe(signos: readonly string[], i: number): boolean {
  const signo = signos[i], antes = signos[i - 1] ?? '';
  if (signo === UNION || signo === NO_UNION) {
    return VIRAMA.test(antes) || (signo === NO_UNION && entreLetrasQueSeLigan(signos, i));
  }
  if (signo === SELECTOR_DE_TEXTO) return ADMITE_EL_SELECTOR_DE_TEXTO.test(antes);
  if (SELECTOR_DE_IDEOGRAMA.test(signo)) return IDEOGRAMA.test(antes);
  return false;
}

// Un texto con solo lo invisible que cambia lo que se ve, y en forma compuesta.
// Cada signo se mira con sus vecinos, y quitar uno puede cambiar los de otro:
// la forma compuesta ordena las marcas que se juntan (una tilde y un virama), y
// una unión que seguía al virama puede quedar tras la tilde. Por eso se repite
// hasta que no cambia nada, y pasar dos veces deja lo mismo. Cada vuelta
// recorre el texto entero, y con uniones y viramas encadenados a propósito
// harían falta miles. A un texto corriente le bastan dos: el que pasa de
// `VUELTAS` se queda solo con lo que se ve.
const VUELTAS = 8;
function loQueCambiaAlgo(texto: string): string {
  let ahora = texto.normalize('NFC');
  for (let vuelta = 0; vuelta < VUELTAS; vuelta++) {
    const antes = ahora, completo = completos(antes);
    const signos = [...completo];
    const dentro = enUnEmoji(completo, signos);
    ahora = signos.filter((s, i) => dentro[i] || !NO_SE_VE_ESTE.test(s) || cambiaLoQueSeVe(signos, i)).join('').normalize('NFC');
    if (ahora === antes) return ahora;
  }
  return loQueSeVe(ahora).normalize('NFC');
}

// El texto sin tildes ni mayúsculas: la vara de la búsqueda (`busqueda.ts`) y de
// los nombres (`comoNombre`). La eñe queda en ene: «Nunez» encuentra a Núñez.
export const sinTildes = (texto: string): string =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');

// Un texto como trozo de un nombre de fichero o de un ancla: sin tildes ni
// mayúsculas, solo letras latinas y cifras, con un guion por cada tramo de lo
// demás y ninguno en los bordes. Si no queda nada, el respaldo.
export const conGuiones = (texto: string, respaldo: string): string =>
  sinTildes(texto).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || respaldo;

// Lo que hacen `enUnaLinea` y `enRenglones`: quitar los controles y lo
// invisible, salvo lo que cambia lo que se ve (`loQueCambiaAlgo`), recortar los
// bordes y componer, o dar '' si no queda nada a la vista. Los controles se
// quitan antes, porque uno entre un virama y su unión la dejaría suelta. Lo que
// se hace con los blancos (`blancos`: juntarlos en una línea, o dejarlos en
// renglones) va después de quitar lo invisible, porque de ese orden depende
// cómo queda un blanco separado de otro por un carácter invisible.
function sinLoQueNoSeVe(texto: unknown, blancos: (texto: string) => string): string {
  if (typeof texto !== 'string') return '';
  const sinControles = texto.replace(NEL, '\n').replace(CONTROL, '');
  const visible = HAY_ALGO_QUE_NO_SE_VE.test(sinControles) ? loQueCambiaAlgo(sinControles) : sinControles;
  const limpio = blancos(visible).replace(BORDES, '');
  return SOLO_BLANCOS.test(loQueSeVe(limpio)) ? '' : limpio.normalize('NFC');
}

export function enUnaLinea(texto: unknown): string {
  return sinLoQueNoSeVe(texto, (t) => t.replace(BLANCOS, ' '));
}

// Texto libre en varios renglones, como el cuerpo de un mensaje interno: como
// `enUnaLinea`, sin lo que no se ve y compuesto, pero con sus saltos y sus
// blancos, que el buzón pinta tal cual; solo se recortan los bordes. Cada salto
// se guarda como uno corriente, y cada blanco que no es un tabulador, como un
// espacio, sin juntarlos: el espacio duro no se distingue del corriente, y el
// salto de página no se vería. Lo invisible haría aquí lo mismo que en una
// línea:
//   - un espacio de anchura cero dentro de un nombre lo libraría del olvido
//     (`correoTrasElOlvido` lo busca letra a letra), y uno duro, también;
//   - un control de dirección pintaría al revés el buzón de quien lo recibe;
//   - contaría para el tope sin verse.
const OTROS_SALTOS = /\r\n?|[\v\f\u2028\u2029]/g, OTROS_BLANCOS = /[^\S\n\t]|\u2800/g;
export function enRenglones(texto: unknown): string {
  return sinLoQueNoSeVe(texto, (t) => t.replace(OTROS_SALTOS, '\n').replace(OTROS_BLANCOS, ' '));
}

// Una frase que un documento escribe y Transparencia relee: la expresión que
// la lee, sacada de la función que la compone (`componer`), para escribirla una
// sola vez. Cada hueco se compone con una marca que ningún texto guardado
// lleva (un control, que no se guarda), y en la expresión pasa a ser lo que lo
// lee, en su grupo: `huecos`, una fuente de expresión regular por hueco, en
// orden. La expresión abarca la frase entera, de principio a fin. Una frase
// sin alguno de sus huecos, o con uno repetido, no se deja leer: da un error al
// cargarse el módulo.
export function lectorDe(componer: (...huecos: string[]) => string, ...huecos: string[]): RegExp {
  const marcas = huecos.map((_, i) => `\u0000${i}\u0000`);
  let fuente = componer(...marcas).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  huecos.forEach((hueco, i) => {
    if (fuente.split(marcas[i]).length !== 2) throw new Error(`La frase ha de llevar una vez su hueco ${i + 1}: ${componer(...marcas)}`);
    fuente = fuente.replace(marcas[i], () => `(${hueco})`);
  });
  return new RegExp(`^${fuente}$`);
}

// La extensión de un texto en puntos de código: los que cuenta `len()` en
// Python sobre el documento publicado y, casi siempre, los caracteres que ve
// quien lo lee. No en unidades UTF-16 (`length`, `maxlength`), donde un emoji
// cuenta dos. Se mide la forma compuesta (NFC), la que se firma
// (`textoAlFirmar`): «canción» con la tilde suelta también cuenta siete. La
// misma vara para el servicio y para cada contador.
export const caracteresDe = (texto: string): number => [...texto.normalize('NFC')].length;

// Si un texto cabe en un campo de una línea con ese tope, medido como lo mide
// el servicio: en caracteres y sin los blancos de más (`enUnaLinea`).
export const cabeEnUnaLinea = (texto: unknown, tope: number): texto is string =>
  typeof texto === 'string' && caracteresDe(enUnaLinea(texto)) <= tope;

// Por qué una línea no cabe en su campo: vacía, o más larga que su tope,
// medida como la mide el servicio (`enUnaLinea`, en caracteres), o null. Para
// los motivos que firma un acta y para los vínculos.
export function lineaInadmisible(texto: unknown, tope: number): 'vacio' | 'largo' | null {
  const limpio = enUnaLinea(texto);
  if (!limpio) return 'vacio';
  if (caracteresDe(limpio) > tope) return 'largo';
  return null;
}
