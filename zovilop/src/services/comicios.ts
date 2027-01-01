// Reglas de las casas y sus comicios: nombres, quién los administra, qué
// vínculo se admite, a quién conciernen y qué hace falta para que nazca uno.
//
// Sin Angular: el servicio reúne los hechos y este módulo decide, también para
// quien llame al servicio sin pasar por una pantalla. Cada acto devuelve el
// primer motivo que lo impide, para que la pantalla diga por qué no. Lo
// comprueba `reglas`, sin navegador.
import { crearCalendario, limiteDe, pasaDelHorizonte } from './calendario.ts';
import type { CalendarioComicio, InicioCalendario } from './calendario.ts';
import { DIRECCION_SERVICIO } from './mensajeria.ts';
import { ENTRE_VINCULOS, MARCAS_DE_LAS_EXCEPCIONES, TODA_LA_ORGANIZACION, VINCULO_AL_NACER, antesDe } from './reglas.ts';
import { cabeEnUnaLinea, conGuiones, enUnaLinea, lineaInadmisible, loQueSeVe, sinTildes } from './texto.ts';
import type { Ambito, Fase } from './reglas.ts';
import { esDelServicio, esRolDeCasa } from './roles.ts';
import { CUENTA_DEMO, FIRMA_DEL_SERVICIO, IDENTIDAD_OLVIDADA } from './tipos.ts';
import type { EstadoDelAlta, Rol } from './tipos.ts';

// ---- Los nombres ----
//
// Dos nombres son el mismo si en un listado se leen igual:
//   - en una línea, sin mayúsculas ni tildes y sin lo que no se ve
//     (`loQueSeVe`). Las tildes se quitan antes de juntar blancos: una suelta
//     dejaría dos espacios;
//   - sin la forma de las letras: la de anchura completa, la matemática y la
//     ligadura se leen como las de siempre (NFKC). Solo aquí, porque decide
//     identidades: en lo firmado cambiaría el sentido («m²» pasaría a «m2»);
//   - sin el alfabeto: la «o» cirílica, la griega y la armenia cuentan como la
//     latina (`SE_LEEN_COMO`).
// La «I» mayúscula y la «l», que en la letra de la aplicación son el mismo
// palo, siguen siendo dos: si no, «Lisa» e «Ilsa» serían el mismo nombre. Solo
// las junta `sinPalos`. La sala de publicación usa `comoNombre` para decir que
// en la firma solo cambian las mayúsculas, las tildes o los espacios.
export const comoNombre = (nombre: string): string =>
  enUnaLinea(comoLatinas(sinTildes(loQueSeVe(nombre.replace(SIGMA_LUNAR, 'c').normalize('NFKC')))));

// Un nombre como lo mide `comoNombre`, pero con la «i» y la «l» juntas. Así se
// compara con lo reservado (`nombreReservado`, `delActaDelAmbito`), y una
// persona con quien despliega, con el personal del servicio o con las cuentas
// de las demás casas (`mismaPersona`). Juntarlas apenas estorba, porque rara
// vez dos personas se llaman igual salvo por una «i» y una «l», y así
// «ldentidad olvidada» no pasa por la etiqueta de las bajas.
const sinPalos = (nombre: string): string => comoNombre(nombre).replace(/i/g, 'l');

// Las letras cirílicas, griegas y armenias que se leen como una latina sin
// tilde, según la tabla de confusibles de Unicode (UTS #39). Van con escapes:
// escritas, no se distinguirían de la latina. Y en minúscula, porque se pliegan
// después de quitar las mayúsculas: la que no se lee como una latina cuenta por
// su mayúscula (la «в» cirílica es «b», porque su «В» se lee «B»).
//
// Dos griegas se leen como una latina en minúscula y como otra en mayúscula: la
// ny, «v» y «N», y la ípsilon, «u» e «Y». Cuentan como su minúscula, así que
// esta vara no ve que su mayúscula se lee «N» o «Y».
const SE_LEEN_COMO: Readonly<Record<string, string>> = {
  a: '\u03B1\u0430',
  b: '\u03B2\u0432\u044C',
  c: '\u0441',
  d: '\u0501',
  e: '\u03B5\u0435\u04BD',
  f: '\u03DD\u0584',
  g: '\u050D\u0581',
  h: '\u03B7\u043D\u04BB\u0570',
  i: '\u03B9\u0456\u04CF',
  j: '\u03F3\u0458',
  k: '\u03BA\u043A',
  m: '\u03BC\u03FB\u043C',
  n: '\u0578\u057C',
  o: '\u03BF\u03C3\u043E\u0585',
  p: '\u03C1\u0440',
  q: '\u051B\u0563\u0566',
  r: '\u0433',
  s: '\u0455\u057F',
  t: '\u03C4\u0442',
  u: '\u03C5\u057D',
  v: '\u03BD\u0475',
  w: '\u0461\u051D\u0561',
  x: '\u03C7\u0445',
  y: '\u03B3\u0443\u04AF',
  z: '\u03B6'
};
// La sigma lunar, que se lee «c», se pliega antes: la forma de compatibilidad
// la volvería sigma.
const SIGMA_LUNAR = /[\u03F2\u03F9]/g;
const LATINA = new Map(Object.entries(SE_LEEN_COMO).flatMap(([latina, letras]) => [...letras].map(letra => [letra, latina] as const)));
const comoLatinas = (texto: string): string => texto.replace(/[\u0370-\u058F]/g, letra => LATINA.get(letra) ?? letra);

// Tope del nombre de una casa o comicio, en una línea. Los campos lo cuentan con
// `zvLargo`; renombrar, convocar y desplegar lo exigen aquí.
export const LARGO_DE_UN_NOMBRE = 48;
const nombreLargo = (nombre: string): boolean => !cabeEnUnaLinea(nombre, LARGO_DE_UN_NOMBRE);

// Por qué un nombre no vale: vacío, más largo que su tope o igual que otro de
// los suyos (`repetido` dice cómo se mide), o null. Lo piden renombrar,
// convocar y desplegar.
const motivoDelNombre = (nombre: string, repetido: (nombre: string) => unknown): 'sin-nombre' | 'nombre-largo' | 'nombre-repetido' | null =>
  !enUnaLinea(nombre) ? 'sin-nombre' : nombreLargo(nombre) ? 'nombre-largo' : repetido(nombre) ? 'nombre-repetido' : null;

// Tope del nombre de una persona, nombre y apellidos, en una línea: holgado,
// para los compuestos. Solo se escribe a mano el del fundador, al desplegar;
// los demás llegan con su alta. Entra así en su cuenta y en el censo de la
// casa, y de ahí en el que publica Participantes.
export const LARGO_DE_UN_NOMBRE_COMPLETO = 80;

// Lo que lleva nombre y se distingue por su identificador: las casas del
// servicio y los comicios de una casa.
interface ConNombre { readonly id: string; readonly nombre: string }

// El que ya se llama así en una lista (las casas del servicio, los comicios de
// una casa), con su escritura, o ''. Al renombrar, el propio no cuenta.
export function yaSeLlamaAsi(nombre: string, lista: readonly ConNombre[], salvo?: string): string {
  const buscado = comoNombre(nombre);
  if (!buscado) return '';
  return lista.find(x => x.id !== salvo && comoNombre(x.nombre) === buscado)?.nombre ?? '';
}

// El nombre del comicio en un fichero: minúsculas, sin tildes y con guiones.
// Sin barras ni puntos no sale de la carpeta de descargas; si no queda nada,
// «comicio». Lo llevan su agenda (`ics.ts`), sus documentos y los comprobantes.
// Dos comicios de una casa no se pisan en la misma carpeta, porque renombrar y
// convocar miden también con esta vara (`comicioQueSeConfunde`). Los de dos
// casas sí pueden llamarse igual: el nombre no lleva la casa, que alargaría la
// orden que comprueba su huella.
export const comicioEnFichero = (comicio: string): string => conGuiones(comicio, 'comicio');

// El comicio de la casa con el que otro se confundiría, con su escritura, o
// '': el que ya se llama así y el que daría a sus archivos el mismo nombre. El
// nombre de un archivo prescinde además de la puntuación («Asamblea-general»,
// «Asamblea general.») y, si no queda letra ni cifra, es «comicio». Al
// renombrar, el propio no cuenta.
export function comicioQueSeConfunde(nombre: string, comicios: readonly ConNombre[], salvo?: string): string {
  const mismo = yaSeLlamaAsi(nombre, comicios, salvo);
  if (mismo || !comoNombre(nombre)) return mismo;
  const fichero = comicioEnFichero(nombre);
  return comicios.find(x => x.id !== salvo && comicioEnFichero(x.nombre) === fichero)?.nombre ?? '';
}

// Los cinco documentos de Transparencia. El archivo dice qué es y de qué
// comicio: «participantes-asamblea-general.csv». Que se descarguen es la
// divergencia «descarga» del README. Mientras se vota, se descarga además la
// lista congelada: «lista-congelada-asamblea-general.csv».
export type DocumentoPublico = 'participantes' | 'contribuciones' | 'comparaciones' | 'referentes' | 'administracion';

export const ficheroDelDocumento = (documento: DocumentoPublico | 'lista-congelada', comicio: string): string =>
  `${documento}-${comicioEnFichero(comicio)}.csv`;

// Un documento sellado de una pieza, como lo sirve el servicio (`sellado`), que
// es la única vía por la que sale, y lo pinta su sello (`app-huella`):
//   - el archivo que se descarga y lo que lleva, vacío a quien no se sirve;
//   - su huella, la que da `sha256sum`, y la que se publicó, o vacía si no se
//     publicó en ningún hito;
//   - si el archivo ya no da la publicada (`alterado`), lo que cada sala
//     explica bajo su tabla;
//   - cuándo se publicó y hasta cuándo, o nada si se publica al día, acta a
//     acta (el registro): cada momento en sus piezas (`Momento`), que el sello
//     pone en renglones sin partir un texto.
export interface DocumentoSellado {
  readonly documento: DocumentoPublico;
  readonly fichero: string;
  readonly csv: string;
  readonly huella: string;
  readonly publicada: string;
  readonly alterado: boolean;
  readonly publicado: { readonly el: Momento; readonly hasta: Momento } | null;
}

// Un momento del calendario de un comicio: el día («30/09/2026») y la hora,
// con la zona del comicio detrás si quien lee está en otra («12:00, hora de
// Madrid»).
export interface Momento {
  readonly fecha: string;
  readonly hora: string;
}

// Nombres reservados. La etiqueta de las bajas, porque directorios y
// nombramientos la saltan y nadie podría cambiar el rol a quien se llamara así.
// Las firmas del servicio: la de la Dirección, porque los actos de quien se
// llamara así pasarían por actos de la Dirección y recibiría su correo, y la
// del propio servicio, que firma el compromiso de cada semilla.
type NombreReservado = 'identidad-olvidada' | 'firma-del-servicio';

export function nombreReservado(nombre: string): NombreReservado | null {
  if (sinPalos(nombre) === sinPalos(IDENTIDAD_OLVIDADA)) return 'identidad-olvidada';
  return firmaDelServicioQueImita(nombre) ? 'firma-del-servicio' : null;
}

// Cuál de las dos firmas del servicio imita un nombre, escrita como la firma el
// servicio, o null: el aviso del campo cita la que se ha tecleado.
export function firmaDelServicioQueImita(nombre: string): typeof DIRECCION_SERVICIO | typeof FIRMA_DEL_SERVICIO | null {
  const n = sinPalos(nombre);
  return n === sinPalos(DIRECCION_SERVICIO) ? DIRECCION_SERVICIO : n === sinPalos(FIRMA_DEL_SERVICIO) ? FIRMA_DEL_SERVICIO : null;
}

// Una casa tampoco se llama como el servicio. El buzón del personal rotula cada
// mensaje con su casa y el que se cruza el personal, con el nombre del
// servicio (`ROTULO_DEL_SERVICIO`): lo que escribiera una casa con ese nombre
// pasaría por interno, y con una de las dos firmas, por cosa del servicio.
export const nombreDeCasaReservado = (nombre: string): boolean => !!nombreReservado(nombre);

// ---- Quién administra una casa ----
//
// La administra su Anfitrión con la cuenta activada, como para firmar y votar. El
// fundador nace con la cuenta por activar: hasta entonces no consta que
// sea suya.
export type MotivoSinAdministrar = 'sin-alcance' | 'sin-activar';

export function motivoSinAdministrar(rol: Rol | null, estado: EstadoDelAlta | undefined): MotivoSinAdministrar | null {
  if (rol !== 'Anfitrión') return 'sin-alcance';
  if (estado !== 'VERIFICADA') return 'sin-activar';
  return null;
}

// Renombrar: no vacío, dentro del tope y sin repetir en su lista. Se puede en
// cualquier fase: el nombre no decide quién entra en el censo. Una casa se mide
// con `yaSeLlamaAsi`; un comicio, con `comicioQueSeConfunde`. El que ya tiene
// no se vuelve a juzgar: dejarlo como está no es un acto, y un olvido puede
// haberlo alargado más allá del tope.
export type MotivoSinRenombrar = MotivoSinAdministrar | 'sin-nombre' | 'nombre-largo' | 'nombre-repetido';

export function motivoSinRenombrar(administra: MotivoSinAdministrar | null, nombre: string,
  lista: readonly ConNombre[], propio: string,
  repetido: (nombre: string, lista: readonly ConNombre[], salvo: string) => string = yaSeLlamaAsi): MotivoSinRenombrar | null {
  if (administra || enUnaLinea(nombre) === lista.find(x => x.id === propio)?.nombre) return administra;
  return motivoDelNombre(nombre, n => repetido(n, lista, propio));
}

// La casa, además, sin un nombre reservado (`nombreDeCasaReservado`).
export type MotivoSinRenombrarCasa = MotivoSinRenombrar | 'nombre-reservado';

export const motivoSinRenombrarCasa = (administra: MotivoSinAdministrar | null, nombre: string,
  casas: readonly ConNombre[], propia: string): MotivoSinRenombrarCasa | null =>
  motivoSinRenombrar(administra, nombre, casas, propia) ?? (nombreDeCasaReservado(nombre) ? 'nombre-reservado' : null);

// ---- El enunciado ----
//
// La pregunta, el encargo o el tema que el comicio plantea («¿Qué debería
// cambiar la casa el próximo curso?»): lo leen quien contribuye, en la sala de
// publicación, y quien compara, sobre cada duelo. Es opcional: sin él, el tema
// es libre. Lo fija su Anfitrión en una línea breve, como lo firma su acta, y
// solo hasta que se abre la Publicación: después, las contribuciones ya le
// responden, y cambiarlo cambiaría la pregunta de lo firmado. Vacío, se retira,
// y el que ya tiene (`actual`) no se vuelve a juzgar, como el nombre.
// El diseño pide una publicación de temática libre (divergencia «enunciado» del
// README).
export const LARGO_DE_UN_ENUNCIADO = 120;
export const enunciadoFijable = (fase: Fase): boolean => antesDe(fase, 'Publicación');

export type MotivoSinEnunciar = MotivoSinAdministrar | 'enunciado-fijado' | 'enunciado-largo';

export function motivoSinEnunciar(administra: MotivoSinAdministrar | null, fase: Fase | null, enunciado: string, actual?: string): MotivoSinEnunciar | null {
  if (administra || enUnaLinea(enunciado) === actual) return administra;
  if (fase === null || !enunciadoFijable(fase)) return 'enunciado-fijado';
  return cabeEnUnaLinea(enunciado, LARGO_DE_UN_ENUNCIADO) ? null : 'enunciado-largo';
}

// ---- El vínculo ----
//
// El que cada cual declara al darse de alta y le cotejan (`alta.ts`): con él,
// el ámbito de cada comicio dice a quién concierne. Va en una línea, no vacío
// ni más largo que su tope: los campos lo cuentan con `zvLargo`, y aquí lo
// exige el servicio a quien llame sin ellos.
//
// Tampoco se escribe como lo que el acta del ámbito dice además de los vínculos
// (`describeAmbito` y `describeExcepciones`): «Toda la organización», medido
// como los nombres reservados (`sinPalos`), la coma que los separa y las marcas
// de las excepciones. Si no, el acta diría otra cosa: un vínculo «Toda la
// organización» anunciaría a toda la casa un comicio que solo alcanza a quien
// lo lleva, y uno «Refugio y rutas, Secretaría» se leería como dos. Lo demás
// sigue libre, escrito a mano.
export const LARGO_DE_UN_VINCULO = 40;
export type VinculoInadmisible = 'vacio' | 'largo' | 'reservado';

// Lo que un texto lleva del acta del ámbito, leído como un nombre: «Toda la
// organización», si es un vínculo (`comoVinculo`) y se llama así; su coma, o
// una de sus marcas, sin los blancos de los bordes, que pondría el vínculo o el
// nombre de al lado. Escrito como lo escribe el acta, para citarlo, o null. Al
// nombre que se escribe a mano, el del fundador, le basta no llevar la coma ni
// las marcas: va en la lista de las excepciones, tras una de ellas.
export function delActaDelAmbito(texto: string, comoVinculo: boolean): string | null {
  const leido = sinPalos(texto);
  if (comoVinculo && leido === sinPalos(TODA_LA_ORGANIZACION)) return TODA_LA_ORGANIZACION;
  return leido.includes(ENTRE_VINCULOS) ? ENTRE_VINCULOS
    : MARCAS_DE_LAS_EXCEPCIONES.map(marca => marca.trim()).find(marca => leido.includes(sinPalos(marca))) ?? null;
}

// El que la casa ya escribe (`deLaCasa`) no se vuelve a juzgar, como el nombre
// de un comicio: un olvido puede haberlo alargado más allá del tope.
export const vinculoInadmisible = (vinculo: string, deLaCasa: readonly string[] = []): VinculoInadmisible | null =>
  deLaCasa.includes(comoLoEscribeLaCasa(vinculo, deLaCasa)) ? null
    : lineaInadmisible(vinculo, LARGO_DE_UN_VINCULO) ?? (delActaDelAmbito(vinculo, true) ? 'reservado' : null);

// ---- El ámbito ----
//
// Un vínculo como ya lo escribe la casa: con otras mayúsculas, tildes o blancos
// sería otro (`perteneceAlAmbito` compara letra a letra), y dejaría a la persona
// fuera del ámbito que lo nombra. Si la casa no lo tiene, se queda como llega.
// En blanco no es ninguno, aunque se mida igual que uno que solo sea una tilde.
export const comoLoEscribeLaCasa = (vinculo: string, deLaCasa: readonly string[]): string => {
  const limpio = enUnaLinea(vinculo);
  return (limpio && deLaCasa.find(v => comoNombre(v) === comoNombre(limpio))) || limpio;
};

// Los vínculos de un ámbito tal como se guardan: en una línea, sin repetir y como
// ya los escribe la casa (`comoLoEscribeLaCasa`), la misma vara que el cotejo.
// `perteneceAlAmbito` compara letra a letra: «biblioteca» no nombraría a nadie
// de «Biblioteca», y el cotejo siguiente tomaría esa grafía como de la casa.
// Dos grafías del mismo vínculo que la casa aún no tiene quedan en la primera.
// `null` es toda la casa.
export const vinculosLimpios = (vinculos: readonly string[] | null, deLaCasa: readonly string[] = []): string[] | null => {
  if (vinculos === null) return null;
  const escritos: string[] = [];
  for (const v of vinculos) {
    const limpio = comoLoEscribeLaCasa(v, [...deLaCasa, ...escritos]);
    if (limpio && !escritos.includes(limpio)) escritos.push(limpio);
  }
  return escritos;
};

// Un ámbito no nombra un vínculo que ninguna persona podría llevar, porque el
// cotejo no lo admite (`vinculoInadmisible`) y el ámbito se escribe entero en
// su acta. Se avisa antes del largo que del que el acta leería como otra cosa.
type MotivoDelVinculo = 'vinculo-largo' | 'vinculo-reservado';
export const vinculoDelAmbitoInadmisible = (ambito: Ambito, deLaCasa?: readonly string[]): MotivoDelVinculo | null => {
  const motivos = (ambito.vinculos ?? []).map(v => vinculoInadmisible(v, deLaCasa));
  return motivos.includes('largo') ? 'vinculo-largo' : motivos.includes('reservado') ? 'vinculo-reservado' : null;
};

// Las excepciones, cada nombre en una línea, como se guarda en el censo: con
// blancos de más no casaría con nadie, y un salto partiría la fila del acta.
const nombresLimpios = (nombres: readonly string[] | undefined): string[] =>
  [...new Set((nombres || []).map(enUnaLinea).filter(Boolean))];

// El ámbito entero sin huecos ni repeticiones, con los vínculos de la casa.
// Con toda la casa, nadie va «dentro pese al ámbito»: ya lo está, y la
// excepción no decidiría nada, pero quedaría firmada y publicada a su nombre.
// La pantalla las vacía al elegir «Toda la organización»; el servicio, aquí.
// Quien va fuera sí cuenta, y se queda.
export const ambitoLimpio = (ambito: Ambito, deLaCasa: readonly string[] = []): Ambito => {
  const vinculos = vinculosLimpios(ambito.vinculos, deLaCasa);
  return {
    vinculos,
    incluidos: vinculos === null ? [] : nombresLimpios(ambito.incluidos),
    excluidos: nombresLimpios(ambito.excluidos)
  };
};

// «Solo estos vínculos» sin ninguno deja el comicio sin nadie, y el ámbito se
// congela con la Publicación. Se mira la lista y no el recuento: hasta entonces
// vale un vínculo que aún no tenga a nadie cotejado. Las excepciones corrigen
// un ámbito, no lo forman: aunque metan a alguien, un ámbito sin vínculos sigue
// sin valer.
export const ambitoSinNadie = (ambito: Ambito): boolean => {
  const vinculos = vinculosLimpios(ambito.vinculos);
  return vinculos !== null && vinculos.length === 0;
};

// Si dos ámbitos conciernen a los mismos, sin contar huecos, repeticiones ni
// orden. Declarar el que ya había no cambia nada ni deja acta.
export const mismoAmbito = (a: Ambito, b: Ambito): boolean => {
  const huella = (ambito: Ambito) => {
    const { vinculos, incluidos, excluidos } = ambitoLimpio(ambito);
    return JSON.stringify([vinculos && [...vinculos].sort(), [...incluidos].sort(), [...excluidos].sort()]);
  };
  return huella(a) === huella(b);
};

// El ámbito es de un solo comicio y se declara antes de su Publicación: después
// cambiaría una lista camino de sellarse.
export const ambitoDeclarable = (fase: Fase): boolean => antesDe(fase, 'Publicación');

export type MotivoSinDeclararAmbito = MotivoSinAdministrar | 'ajeno' | 'censo-publicado' | 'sin-vinculos'
  | MotivoDelVinculo | 'excepcion-doble' | 'excepcion-sin-cotejar';

// `fase` es la del comicio, o null si no existe o es de otra casa.
//
// Solo entra como excepción una cuenta cotejada de la casa (`cotejada`), como
// en la pantalla: otro nombre dejaría en el acta a quien no está en el censo,
// sin meter ni sacar a nadie. Lo ya firmado en el ámbito guardado (`vigente`)
// no se vuelve a juzgar: si una cuenta excluida pierde su cotejo (agota su
// código), el ámbito se sigue declarando con su exclusión, que suele ser la de
// una suplantación.
//
// Nadie va en las dos listas: la exclusión mandaría en silencio
// (`perteneceAlAmbito`).
export function motivoSinDeclararAmbito(administra: MotivoSinAdministrar | null, fase: Fase | null,
  ambito: Ambito, cotejada: (nombre: string) => boolean, vigente: Ambito, deLaCasa?: readonly string[]): MotivoSinDeclararAmbito | null {
  if (administra) return administra;
  if (fase === null) return 'ajeno';
  if (!ambitoDeclarable(fase)) return 'censo-publicado';
  if (ambitoSinNadie(ambito)) return 'sin-vinculos';
  const delVinculo = vinculoDelAmbitoInadmisible(ambito, deLaCasa);
  if (delVinculo) return delVinculo;
  const { incluidos, excluidos } = ambitoLimpio(ambito);
  if (incluidos.some(n => excluidos.includes(n))) return 'excepcion-doble';
  const ya = ambitoLimpio(vigente);
  const nuevas = [...incluidos.filter(n => !ya.incluidos.includes(n)), ...excluidos.filter(n => !ya.excluidos.includes(n))];
  if (nuevas.some(n => !cotejada(n))) return 'excepcion-sin-cotejar';
  return null;
}

// ---- Nacer ----
//
// Un comicio lo convoca el Anfitrión de la casa, que es también el suyo,
// con nombre válido. Nace para toda la casa, y su ámbito se declara después
// (`motivoSinDeclararAmbito`). Ninguno nace sin su calendario de cuatro
// semanas, tampoco los sembrados, ni con uno que empieza más allá del horizonte
// de convocatoria (`pasaDelHorizonte`): cada caso tiene su motivo, que da
// `calendarioConvocable`.
export type MotivoDelCalendario = 'sin-calendario' | 'calendario-lejano';

// El calendario que se comprometería al convocar o al desplegar, o por qué no
// vale, según la hora en que nacería el comicio (`nace`). Ha de estar:
//   - bien formado;
//   - con el inicio aún por delante, como la propuesta del formulario, que
//     puede vencer con él abierto;
//   - entre los que se ofrecen (`pasaDelHorizonte`).
// Sin elegir, mal formado o vencido, no hay calendario; lejos de hoy, lo hay,
// y su motivo lo dice. El servicio lo comprueba antes de tocar el estado.
export function calendarioConvocable(inicio: InicioCalendario | null, nace: number): CalendarioComicio | MotivoDelCalendario {
  let calendario: CalendarioComicio;
  try {
    if (!inicio) return 'sin-calendario';
    calendario = crearCalendario(inicio);
  } catch {
    return 'sin-calendario';
  }
  if (limiteDe(calendario, 'inicio') <= nace) return 'sin-calendario';
  return pasaDelHorizonte(calendario, nace) ? 'calendario-lejano' : calendario;
}

// Por qué no se puede comprometer un calendario propuesto, o nada si se puede.
export const motivoDelCalendario = (c: CalendarioComicio | MotivoDelCalendario): MotivoDelCalendario | null =>
  typeof c === 'string' ? c : null;
export type MotivoSinConvocar = MotivoSinAdministrar | 'sin-nombre' | 'nombre-largo' | 'nombre-repetido' | MotivoDelCalendario;

export interface Convocatoria {
  administra: MotivoSinAdministrar | null;
  nombre: string;
  comicios: readonly ConNombre[];  // los de su casa
  calendario: MotivoDelCalendario | null;  // por qué no se puede comprometer el propuesto
}

// Todo lo que impide convocar, uno por campo y en el orden del formulario: el
// primero es el motivo, y la barra de lo que falta los traduce a sus campos.
export function motivosSinConvocar(c: Convocatoria): MotivoSinConvocar[] {
  if (c.administra) return [c.administra];
  const motivos: MotivoSinConvocar[] = [];
  const delNombre = motivoDelNombre(c.nombre, n => comicioQueSeConfunde(n, c.comicios));
  if (delNombre) motivos.push(delNombre);
  if (c.calendario) motivos.push(c.calendario);
  return motivos;
}

export const motivoSinConvocar = (c: Convocatoria): MotivoSinConvocar | null => motivosSinConvocar(c)[0] ?? null;

// El personal del servicio (Técnico o Dirección) despliega una casa con su
// primer comicio. Aquí empieza la cadena de confianza: quien la crea designa a
// su primer Anfitrión, sin el que nadie podría entrar.
export type MotivoSinDesplegar = 'sin-alcance' | 'sin-nombre' | 'nombre-largo' | 'nombre-repetido' | 'nombre-reservado'
  | 'sin-anfitrion' | 'anfitrion-largo' | NombreReservado | 'anfitrion-con-signos' | 'anfitrion-propio' | 'anfitrion-del-servicio'
  | MotivoDelVinculo | MotivoDelCalendario;

export interface Despliegue {
  rol: Rol | null;
  quien: string;   // quien despliega, que emite el código del fundador
  nombre: string;
  casas: readonly ConNombre[];
  anfitrion: string;
  // Quienes son hoy del personal del servicio, que no fundan ninguna casa.
  personal: readonly string[];
  // El vínculo que declara el fundador; vacío, «General» (`vinculoDelFundador`).
  vinculo?: string;
  calendario: MotivoDelCalendario | null;  // como en `Convocatoria`
}

// El fundador entra en el censo con su vínculo, cotejado por quien despliega, o
// con el de quien no declara ninguno (`VINCULO_AL_NACER`), como cualquier alta.
export const vinculoDelFundador = (vinculo: string | undefined): string => enUnaLinea(vinculo) || VINCULO_AL_NACER;

// Y con su nombre, en una línea. El de la cuenta de la DEMO, escrito de otra
// manera, se guarda como el suyo: la puerta del Participante la busca letra a
// letra (`accesoParticipante`), y con otra grafía le abriría una segunda.
export const nombreDelFundador = (anfitrion: string): string => comoLoEscribeLaCasa(anfitrion, [CUENTA_DEMO]);

// Si dos escrituras son la misma persona, con la vara de `sinPalos`. El
// despliegue y los nombramientos (`motivoSinNombrar`) la comparten: si no, lo
// que el uno rechaza entraría por el otro con solo cambiar el orden.
export const mismaPersona = (una: string, otra: string): boolean =>
  !!enUnaLinea(una) && sinPalos(una) === sinPalos(otra);

// Quien despliega coteja al fundador y le emite su código: fundar la casa a su
// propio nombre le daría una cuenta con voto en una casa cliente sin que nadie
// más comprobara quién había detrás. Nadie coteja lo suyo (`alta.ts`), escriba
// su nombre como lo escriba.
export const fundaConSuNombre = (anfitrion: string, quien: string): boolean => mismaPersona(anfitrion, quien);

// Tampoco a nombre de otro del personal: gobernaría una casa cliente, y el
// personal del servicio no tiene cargo ni voto en ninguna (`roles.ts`).
export const fundaElPersonal = (anfitrion: string, personal: readonly string[]): boolean =>
  personal.some(p => fundaConSuNombre(anfitrion, p));

// Lo mismo que al convocar: uno por campo, en el orden del formulario.
export function motivosSinDesplegar(d: Despliegue): MotivoSinDesplegar[] {
  if (!esDelServicio(d.rol)) return ['sin-alcance'];
  const motivos: MotivoSinDesplegar[] = [];
  const delNombre = motivoDelNombre(d.nombre, n => yaSeLlamaAsi(n, d.casas));
  if (delNombre) motivos.push(delNombre);
  else if (nombreDeCasaReservado(d.nombre)) motivos.push('nombre-reservado');
  const reservado = nombreReservado(d.anfitrion);
  if (!enUnaLinea(d.anfitrion)) motivos.push('sin-anfitrion');
  else if (!cabeEnUnaLinea(d.anfitrion, LARGO_DE_UN_NOMBRE_COMPLETO)) motivos.push('anfitrion-largo');
  else if (reservado) motivos.push(reservado);
  else if (delActaDelAmbito(d.anfitrion, false)) motivos.push('anfitrion-con-signos');
  else if (fundaConSuNombre(d.anfitrion, d.quien)) motivos.push('anfitrion-propio');
  else if (fundaElPersonal(d.anfitrion, d.personal)) motivos.push('anfitrion-del-servicio');
  const delVinculo = vinculoInadmisible(vinculoDelFundador(d.vinculo));
  if (delVinculo) motivos.push(delVinculo === 'reservado' ? 'vinculo-reservado' : 'vinculo-largo');
  if (d.calendario) motivos.push(d.calendario);
  return motivos;
}

export const motivoSinDesplegar = (d: Despliegue): MotivoSinDesplegar | null => motivosSinDesplegar(d)[0] ?? null;

// ---- Entrar ----
//
// Cualquiera de la casa entra en cada uno de sus comicios y lo lee: a quién
// concierne, su registro administrativo y, cuando se publican, su censo y los
// demás documentos. Firmar y votar en él es solo de su censo
// (`motivoSinParticipar`). Una sola regla para las dos puertas: la lista de
// comicios de la casa, que la pregunta aquí, y la pantalla de acceso, que la
// cumple porque encarna a quien tiene el puesto en la casa (`entrarConRol`). Si
// una mirara el censo y la otra no, el Gestor de una casa con un solo comicio
// ceñido a otros vínculos no podría cotejar.
//
// El personal del servicio no es de ninguna casa: el Técnico entra en los
// comicios de la que visita, y la Dirección, en ninguno.
export const entraEnElComicio = (puesto: Rol | null, esDeSuCasa: boolean): boolean =>
  esDeSuCasa && (esRolDeCasa(puesto) || puesto === 'Técnico');
