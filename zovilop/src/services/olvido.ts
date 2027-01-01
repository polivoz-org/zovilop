// Reglas del derecho al olvido: qué se lleva quien se va, qué se queda
// y cómo se tacha lo que se queda.
//
// Sin Angular: el servicio recorre los comicios de la casa y guarda, y este
// módulo decide qué queda. Lo comprueba `reglas`, sin navegador.
//
// Quien se va se lleva su voz y su voto. Lo conservado (filas, números,
// huellas) queda sin su nombre, para que cuadren las cuentas de los demás. El
// diseño pide borrar la cuenta con todos sus datos: es la divergencia «olvido»
// del README. Solo afecta a su cuenta en esa casa: a lo que la casa guarda, a
// lo que otros dejaron a medias en ella y al correo del personal del servicio,
// que no es de ninguna. Y a nadie se le borra lo que no pidió borrar: lo que se
// cruzó con los demás se queda en sus buzones, sin su nombre.
import type { Ambito, FilaDelLibro } from './reglas.ts';
import { ALCANCE_DEL_SERVICIO, DIRECCION_SERVICIO, entreElPersonal, esDelPersonal, nombreDeLaParte } from './mensajeria.ts';
import { comoNombre } from './comicios.ts';
import { estaInscrito } from './miembros.ts';
import { IDENTIDAD_OLVIDADA } from './tipos.ts';
import type { Alta, AvisoDeLaCasa, Contribucion, Mensaje, Miembro, MiembroInscrito, Parte, Rol } from './tipos.ts';
import { actaTrasElOlvido, hojaDelActa } from './actas.ts';
import { hojaDeLaFila, salNueva } from './nucleo.ts';
import type { Acta, FilaCitada } from './actas.ts';

// Las formas en que un texto escribe un nombre: como en la cuenta y, si lleva
// apellido, también con otras mayúsculas, tildes o espacios (`comoNombre`), que
// es la misma mención. El nombre de pila solo cuenta letra a letra: sin su
// tilde, podría ser otra palabra.
const PALABRA = /[\p{L}\p{M}\p{N}]+/gu;
function grafias(texto: string, nombre: string): string[] {
  const buscado = comoNombre(nombre), cuantas = nombre.match(PALABRA)?.length ?? 0;
  if (cuantas < 2 || !comoNombre(texto).includes(buscado)) return [nombre];
  const palabras = [...texto.matchAll(PALABRA)];
  const trozos = palabras.slice(cuantas - 1).map((ultima, i) => texto.slice(palabras[i].index, ultima.index + ultima[0].length));
  return [...new Set([nombre, ...trozos.filter(trozo => comoNombre(trozo) === buscado)])];
}

// Un texto que se conserva, sin su nombre dentro (`anonimizarMenciones`), con
// cualquiera de sus grafías. Así se tachan también los nombres que escribe la
// casa: el suyo, el de cada comicio y los vínculos («Equipo de Ana»).
export const tachado = (texto: string, nombre: string, ajenos: readonly string[]): string =>
  grafias(texto, nombre).reduce((queda, grafia) => !queda.includes(grafia) ? queda
    : anonimizarMenciones(queda, grafia, ajenos.flatMap(ajeno => grafias(texto, ajeno)), IDENTIDAD_OLVIDADA), texto);

// Cómo queda un nombre que da la casa: como lo escriba `escritura`
// (`tachadosDistintos`), si lo dice, o tachado sin más.
export const comoQueda = (texto: string, escritura: ReadonlyMap<string, string> | undefined, nombre: string,
  ajenos: readonly string[]): string => escritura?.get(texto) ?? tachado(texto, nombre, ajenos);

// Cómo quedan los textos de una lista que se tachan a la vez, sin que dos
// distintos acaben iguales (`choca`). La marca es siempre la misma: sin esto,
// dos vínculos que nombran a dos personas que se van se fundirían en uno, y dos
// comicios o dos casas se llamarían igual. El que no cambia conserva su
// escritura, y el que chocaría con otro, o con uno de `fijos`, se distingue con
// un número: «Equipo de Identidad olvidada (2)». El registro cuenta los actos
// con la marca sola (`registroTrasElOlvido`).
export function tachadosDistintos(textos: readonly string[], tachar: (texto: string) => string,
  choca: (nuevo: string, otros: readonly string[]) => boolean, fijos: readonly string[] = []): Map<string, string> {
  const distintos = [...new Set(textos)];
  const queda = new Map(distintos.filter(t => tachar(t) === t).map(t => [t, t] as const));
  const ocupados = [...fijos, ...queda.values()];
  for (const t of distintos) {
    if (queda.has(t)) continue;
    const base = tachar(t);
    let nuevo = base;
    for (let n = 2; choca(nuevo, ocupados); n++) nuevo = `${base} (${n})`;
    queda.set(t, nuevo);
    ocupados.push(nuevo);
  }
  return queda;
}

// Por qué no ejerce el olvido quien lo pide, o null. Solo lo ejerce, con
// sesión, la cuenta de un Participante: otro rol dejaría a la casa sin ese
// responsable, así que antes ha de quedar relevado (`retiene`). Se mira la
// cuenta, no solo el puesto de entrada, y ha de haberla en esa casa: sin cuenta
// no hay de quién olvidarse, y el olvido firmaría un acta sin que nadie
// se fuera.
//
// Tampoco quien es del personal del servicio, aunque sea Técnico en otra casa:
// sus visitas, despliegues y nombramientos son la constancia de quién atendió
// cada casa, y el olvido de su cuenta en una de ellas los firmaría con la
// identidad olvidada. Antes lo releva la Dirección. Después, lo que firmó como
// Técnico en las demás casas queda a su nombre, como esa constancia; su correo
// de servicio queda sin él (`correoDelPersonalTrasElOlvido`).
export type MotivoSinOlvidarse = 'sin-sesion' | 'sin-alcance';

export const motivoSinOlvidarse = (puesto: Rol | null, tieneCuenta: boolean, retiene: Rol | null): MotivoSinOlvidarse | null =>
  puesto === null ? 'sin-sesion' : puesto === 'Participante' && tieneCuenta && !retiene ? null : 'sin-alcance';

// Lo que cita el acta del olvido: cada fila que cambió, un acta o una
// contribución, por su número y con la huella de cómo queda, que es la hoja
// (`hojaDeLaFila`) de sus celdas con la sal que acaba de recibir. Si alguien
// retocara después la fila, o se la atribuyera a otra persona, la fila ya no
// daría esa huella. Cambió la que lleva una sal que no estaba en `antes`.
//
// El acta se publica en el momento, también en plena Votación, y se queda en el
// registro, pero con sus huellas nadie prueba nombres:
//   - si después se va otra persona a la que nombra la fila, la fila recibe otra
//     sal, o la pierde si es la contribución que firmó. La de antes, sin la que
//     la huella no se rehace, deja de publicarse;
//   - y la sal de una contribución es secreta hasta que concluye el comicio,
//     cuando se publican las firmas: quien la tiene delante en un duelo no la
//     sabe.
export function citasDelOlvido<F extends { hoja?: string; sal?: string }>(antes: readonly F[], despues: readonly F[],
  numeroDe: (fila: F) => number, celdasDe: (fila: F) => readonly string[]): FilaCitada[] {
  const sales = new Set(antes.map(f => f.sal));
  return despues.flatMap(f => !f.sal || sales.has(f.sal) ? [] : [{ numero: numeroDe(f), huella: hojaDeLaFila(f.sal, celdasDe(f)) }]);
}

// La contribución de quien se va. Con la lista congelada, su número ya es
// público: sigue en la lista, retirada, sin texto, firma ni sal, y con su fila
// del censo y su hoja, que la lista compromete. Antes de congelarse, sale sin
// rastro.
//
// Las de los demás quedan sin su nombre dentro, como el correo. Ninguna cambia
// de número, que está escrito desde la congelación (`congelacion.ts`), ni de
// hoja: la que cambia de texto conserva la de lo que se firmó, y la lista se
// sigue comprobando entera. Pero pierde la sal con que se firmó, que con esa
// hoja confirmaría el nombre tachado a quien lo adivinara, y recibe otra, con la
// que la cita el acta del olvido (`citasDelOlvido`). Antes de congelarse, sin
// número con que citarla, se queda sin ninguna.
export function contribucionesTrasElOlvido(contribuciones: readonly Contribucion[], nombre: string,
  congelada: boolean, filaOlvidada: number | undefined, ajenos: readonly string[]): Contribucion[] {
  const suya = (p: Contribucion): boolean => p.estado === 'vigente' && p.firmante === nombre;
  const sinSuNombre = (p: Contribucion): Contribucion => {
    if (p.estado !== 'vigente') return p;
    const texto = tachado(p.texto, nombre, ajenos);
    if (texto === p.texto) return p;
    const { sal: _, ...sinSal } = p;
    return { ...sinSal, texto, ...(congelada ? { sal: salNueva() } : {}) };
  };
  if (!congelada) return contribuciones.filter(p => !suya(p)).map(sinSuNombre);
  return contribuciones.map((p): Contribucion => !suya(p) ? sinSuNombre(p)
    : { id: p.id, firmada: p.firmada, hoja: p.hoja, estado: 'retirada', ...(filaOlvidada === undefined ? {} : { fila: filaOlvidada }) });
}

// Sus filas del libro conservan su ordinal, su duelo y su hora, y quedan
// anuladas: sin firma, contendientes ni ganador, y con su fila del censo
// (`indiceDelCenso`). El duelo no dice nada de lo tachado: es el ordinal de su
// emparejamiento, y sigue enlazando sus dos filas.
export function libroTrasElOlvido(libro: readonly FilaDelLibro[], nombre: string,
  filaOlvidada: number | undefined, hojaQueTenia: (n: number) => string | undefined = () => undefined): FilaDelLibro[] {
  return libro.map(fila => {
    if (fila.tipo === 'anulado' || fila.votante !== nombre) return fila;
    // Y la hoja que tenía, que ya no se puede rehacer sin su contenido.
    const hoja = hojaQueTenia(fila.n);
    return {
      n: fila.n, duelo: fila.duelo, fechada: fila.fechada, tipo: 'anulado',
      ...(filaOlvidada === undefined ? {} : { fila: filaOlvidada }),
      ...(hoja === undefined ? {} : { hoja }),
      ...(fila.escrita === undefined ? {} : { escrita: fila.escrita })
    };
  });
}

// Nombres que no se tachan (el censo y la Dirección): tachar dentro de una
// frase podría llevarse el de otra persona (`anonimizarMenciones`).
export const amparados = (censo: readonly { nombre: string }[]): string[] =>
  [...censo.map(u => u.nombre), DIRECCION_SERVICIO];

// Los actos se conservan, los suyos firmados por la identidad olvidada, y su
// nombre se tacha de lo que cada uno guarda escrito (`actaTrasElOlvido`): de
// quién trata, y los nombres y motivos de entonces. El acta que cambia lo que
// publica (`filaDe`, sus celdas) guarda la hoja que tenía, y la cadena del
// registro sigue entera. Y cada olvido que la cambia le da otra sal, como a una
// contribución.
export function registroTrasElOlvido(registro: readonly Acta[], nombre: string,
  ajenos: readonly string[], filaDe: (acta: Acta) => readonly string[]): Acta[] {
  return registro.map(acta => {
    const tras = actaTrasElOlvido(acta, nombre, IDENTIDAD_OLVIDADA, texto => tachado(texto, nombre, ajenos)), fila = filaDe(acta);
    return filaDe(tras).every((celda, i) => celda === fila[i]) ? tras
      : { ...tras, sal: salNueva(), hoja: hojaDelActa(acta, fila) };
  });
}

// El alta de los demás queda sin su nombre: donde quien se va emitió un código,
// respondió de una activación o declinó un alta consta la identidad olvidada, y
// su nombre se tacha del motivo. Si no, la cola de Verificación y la tarjeta de
// cada cuenta devolverían el nombre a las actas que en el registro ya firma la
// «Identidad olvidada». Solo se toca lo que lo nombra.
function altaTrasElOlvido(alta: Alta, nombre: string, ajenos: readonly string[]): Alta {
  switch (alta.estado) {
    case 'CODIGO_EMITIDO': return alta.emitidoPor === nombre ? { ...alta, emitidoPor: IDENTIDAD_OLVIDADA } : alta;
    case 'VERIFICADA': return alta.cotejadaPor === nombre ? { ...alta, cotejadaPor: IDENTIDAD_OLVIDADA } : alta;
    case 'RECHAZADA': {
      const motivo = tachado(alta.motivo, nombre, ajenos);
      return alta.declinadaPor !== nombre && motivo === alta.motivo ? alta
        : { ...alta, declinadaPor: alta.declinadaPor === nombre ? IDENTIDAD_OLVIDADA : alta.declinadaPor, motivo };
    }
    case 'PENDIENTE': return alta;
  }
}

// Una parte de un mensaje, sin su nombre: la identidad olvidada, con el puesto
// que tenía al escribirse.
const parteSin = (parte: Parte, nombre: string): Parte =>
  nombreDeLaParte(parte) !== nombre ? parte
    : esDelPersonal(parte) ? { personal: IDENTIDAD_OLVIDADA } : { miembro: IDENTIDAD_OLVIDADA };

// Su correo se queda, sin su nombre: a nadie se le borra lo que no pidió
// borrar, y la mensajería es el canal de denuncia. Lo que escribió sigue en el
// buzón de quien lo recibió, firmado por la identidad olvidada, y lo que le
// escribieron, entre lo enviado por cada cual. Su buzón, que se leía con su
// nombre, deja de existir con su cuenta; en todo el correo, su nombre se tacha.
export function correoTrasElOlvido(mensajes: readonly Mensaje[], nombre: string,
  ajenos: readonly string[]): Mensaje[] {
  return mensajes.map(m => ({ ...m, de: parteSin(m.de, nombre), para: parteSin(m.para, nombre),
    cuerpo: tachado(m.cuerpo, nombre, ajenos) }));
}

// Sus avisos a la casa se quedan, como sus actas: la casa entera los leyó, y
// el que respondía a unos Referentes sigue respondiendo. Los firma la identidad
// olvidada, y en todos se tacha su nombre.
export const avisosTrasElOlvido = (avisos: readonly AvisoDeLaCasa[], nombre: string,
  ajenos: readonly string[]): AvisoDeLaCasa[] =>
  avisos.map(a => ({ ...a, firma: a.firma === nombre ? IDENTIDAD_OLVIDADA : a.firma, cuerpo: tachado(a.cuerpo, nombre, ajenos) }));

// El correo entre el personal del servicio no es de ninguna casa: lo guarda el
// servicio. El que el personal cruza con una casa lo guarda esa casa. Fuera de
// la suya, lo que escribió o recibió como personal quien se va, aunque hoy ya
// no lo sea, queda como lo de su casa (`correoTrasElOlvido`): sin su nombre en
// las partes ni en el cuerpo. Su nombre se tacha también del que se cruzaron
// otros del personal (`entreElPersonal`). El resto del correo de otra casa es
// de esa casa, y no se toca.
export function correoDelPersonalTrasElOlvido(mensajes: readonly Mensaje[], nombre: string,
  ajenos: readonly string[]): Mensaje[] {
  const comoPersonal = (parte: Parte) => esDelPersonal(parte) && parte.personal === nombre;
  return mensajes.map(m => {
    const suyo = comoPersonal(m.de) || comoPersonal(m.para);
    if (!suyo && !entreElPersonal(m)) return m;
    const cuerpo = tachado(m.cuerpo, nombre, ajenos);
    return !suyo && cuerpo === m.cuerpo ? m
      : { ...m, ...(suyo ? { de: parteSin(m.de, nombre), para: parteSin(m.para, nombre) } : {}), cuerpo };
  });
}

// Su nombre se borra de las excepciones del ámbito de un comicio y se tacha
// dentro de sus vínculos, como en las filas del censo (`miembrosTrasElOlvido`):
// quien tenía el vínculo sigue dentro. Los vínculos se escriben como diga
// `escritura` (`tachadosDistintos`), si lo dice.
export const ambitoSin = (ambito: Ambito, nombre: string, ajenos: readonly string[],
  escritura: ReadonlyMap<string, string> = new Map()): Ambito => ({
  ...ambito,
  vinculos: ambito.vinculos && ambito.vinculos.map(v => comoQueda(v, escritura, nombre, ajenos)),
  incluidos: ambito.incluidos.filter(n => n !== nombre),
  excluidos: ambito.excluidos.filter(n => n !== nombre)
});

// Lo que otra persona dejó a medias (un borrador, un mensaje, un formulario) sin
// el nombre de quien se va: tachado con `tachar` en cada texto, y fuera de las
// excepciones de un ámbito, que son listas de nombres (`ambitoSin`). `campo` es
// el que lleva el valor: un vínculo que se escribe como ese nombre se queda,
// tachado, y el que se escribe como un comicio no toma la escritura del comicio.
export const aMediasSin = <T>(v: T, nombre: string, tachar: (texto: string, campo: string) => string, campo = ''): T =>
  (typeof v === 'string' ? tachar(v, campo)
    : Array.isArray(v) ? v.filter(x => x !== nombre || !/^(in|ex)cluidos$/.test(campo)).map(x => aMediasSin(x, nombre, tachar, campo))
      : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, aMediasSin(x, nombre, tachar, k)])) : v) as T;

// El sello del libro guarda los nombres de la casa y del comicio con que se
// publicó, para contar después un cambio de nombre (`cambiosEnElLibro`). En
// ellos se tacha el de quien se va como en los de hoy, con su misma escritura
// (`tachadosDistintos`): lo que quede distinto es un cambio de nombre real. Y
// el sello recuerda que se tachó alguno: sin ese nombre, el libro publicado ya
// no se rehace, y su huella ya no coincide.
export const selloTrasElOlvido = <S extends { casa: string; comicio: string; nombreTachado?: boolean }>(sello: S, nombre: string,
  ajenos: readonly string[], escritura: { casa?: ReadonlyMap<string, string>; comicio?: ReadonlyMap<string, string> } = {}): S => {
  const casa = comoQueda(sello.casa, escritura.casa, nombre, ajenos), comicio = comoQueda(sello.comicio, escritura.comicio, nombre, ajenos);
  return casa === sello.casa && comicio === sello.comicio ? sello : { ...sello, casa, comicio, nombreTachado: true };
};

// Se van también la marca de lectura (`buzonLeido`) de su cuenta en su casa y
// la del buzón del servicio, si fue Técnico.
export function leidoSin<M extends { de: string; alcance: string }>(leido: readonly M[], nombre: string, casa: string): M[] {
  return leido.filter(marca => marca.de !== nombre || (marca.alcance !== casa && marca.alcance !== ALCANCE_DEL_SERVICIO));
}

// Quien se va deja de ser miembro, con su cuenta. Si estaba en un censo
// publicado, su fila queda en la casa, sin nombre, vínculos, rol ni alta
// (`MiembroOlvidado`): esos censos la siguen citando por su número
// (`congelacion.ts`). Si no, sale sin rastro.
//
// Los demás quedan sin su nombre. En sus vínculos, el cotejado y el declarado,
// con la misma `escritura` que en los ámbitos y en los censos congelados
// (`ambitoSin`, `congelacionTrasElOlvido`): así, comparten vínculo los mismos
// que antes, y nadie entra ni sale de un ámbito. Y en su alta
// (`altaTrasElOlvido`).
export function miembrosTrasElOlvido(miembros: readonly Miembro[], nombre: string,
  publicada: boolean, ajenos: readonly string[],
  escritura: ReadonlyMap<string, string> = new Map()): Miembro[] {
  const queda = (vinculo: string) => comoQueda(vinculo, escritura, nombre, ajenos);
  const ajeno = (m: MiembroInscrito): MiembroInscrito => {
    const vinculo = queda(m.vinculo);
    const declarado = m.vinculoDeclarado === undefined ? undefined : queda(m.vinculoDeclarado);
    const alta = altaTrasElOlvido(m.alta, nombre, ajenos);
    return vinculo === m.vinculo && declarado === m.vinculoDeclarado && alta === m.alta ? m
      : { ...m, vinculo, ...(declarado === undefined ? {} : { vinculoDeclarado: declarado }), alta };
  };
  return miembros.flatMap((m): Miembro[] => {
    if (!estaInscrito(m)) return [m];
    if (m.nombre !== nombre) return [ajeno(m)];
    return publicada ? [{ id: m.id, olvidado: true }] : [];
  });
}

// ---------------------------------------------------------------------------
// Cómo se tacha un nombre dentro de un texto que se conserva.
//
// Dentro de la prosa («Asigna el rol Gestor a Ana») una sustitución literal
// alcanzaría al nombre ajeno que lo contiene: olvidar a Ana dejaría «… María»
// donde decía «Ana María».
//
// Se respeta la aparición cubierta por un nombre ajeno que contiene al olvidado,
// y la que forma parte de una palabra más larga (olvidar a Ana Peña no deja
// «… lver» de Ana Peñalver); el resto se tacha, sin solapes. Sin choques y con
// el nombre en palabras enteras, equivale a una sustitución literal. No
// reconoce nombres: solo evita tachar de más.
export function anonimizarMenciones(
  texto: string,
  olvidado: string,
  censo: readonly string[],
  marca: string
): string {
  if (!olvidado || !texto.includes(olvidado)) return texto;
  // Solo se amparan los nombres ajenos que contienen al olvidado.
  const amparos: Array<[number, number]> = [];
  for (const ajeno of censo) {
    if (ajeno === olvidado || !ajeno.includes(olvidado)) continue;
    for (let i = texto.indexOf(ajeno); i >= 0; i = texto.indexOf(ajeno, i + ajeno.length)) {
      amparos.push([i, i + ajeno.length]);
    }
  }
  // Un borde del nombre que es letra, marca o cifra no puede tocar otra: estaría
  // dentro de una palabra más larga. Sí puede tocar otra aparición del nombre,
  // como en el nombre repetido sin espacio. Se mira un carácter entero, que
  // puede ocupar dos unidades. El último de un trozo se aparta antes de
  // mirarlo: con la clase justo delante del `$`, el V8 de Node 26 no reconoce
  // al final uno de dos unidades, y en «𝐀Ana» tacharía a Ana.
  const deLetra = /^[\p{L}\p{M}\p{N}]/u;
  const empiezaEnLetra = (trozo: string): boolean => deLetra.test(trozo);
  const acabaEnLetra = (trozo: string): boolean => deLetra.test(Array.from(trozo).at(-1) ?? '');
  const abrePalabra = empiezaEnLetra(olvidado), cierraPalabra = acabaEnLetra(olvidado);
  const entera = (i: number, fin: number): boolean =>
    (!abrePalabra || texto.endsWith(olvidado, i) || !acabaEnLetra(texto.slice(Math.max(0, i - 2), i)))
    && (!cierraPalabra || texto.startsWith(olvidado, fin) || !empiezaEnLetra(texto.slice(fin, fin + 2)));
  let salida = '';
  let desde = 0;
  for (let i = texto.indexOf(olvidado); i >= 0; i = texto.indexOf(olvidado, i + olvidado.length)) {
    const fin = i + olvidado.length;
    if (!entera(i, fin) || amparos.some(([abre, cierra]) => abre <= i && fin <= cierra)) continue;
    salida += texto.slice(desde, i) + marca;
    desde = fin;
  }
  return salida + texto.slice(desde);
}
