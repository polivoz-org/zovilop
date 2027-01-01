// Qué guarda la pestaña y cómo se revisa lo que vuelve de ella o de un fichero.
// Una aserción de TypeScript no valida JSON: aquí se comprueba su estructura.
import { calendarioValido, restaurarCalendario, DIA_MS } from './calendario.ts';
import { IDENTIDAD_OLVIDADA, esGrupo, esRol } from './tipos.ts';
import type {
  Alta, AvisoDeLaCasa, Casa, CasaId, Cierre, Comicio, ComicioId, Congelacion, Contribucion, Estado, FilaCongelada, Mensaje, MiembroInscrito, MiembroOlvidado, SelloDelRegistro,
  ParticipacionContada, Parte, ReferenteAlCierre, RolDeCasa, RolDelServicio, Servicio, Sesion, VisitaDeSoporte
} from './tipos.ts';
import { DIRECCION_SERVICIO } from './mensajeria.ts';
import type { Acta, ActaDeComicio } from './actas.ts';
import type { Liquidacion } from './factura.ts';
import { esRolDeCasa } from './roles.ts';
import { LEE_EL_EMPAREJAMIENTO, LEE_EL_VOTO, configPosible, marcoCoherente } from './reglas.ts';
import { enRenglones, enUnaLinea } from './texto.ts';
import { esMoneda } from './moneda.ts';
import type { Ambito, ConfigDelComicio, FilaDelLibro, Marco } from './reglas.ts';
import { ALFABETO_CLAVE, LARGO_CLAVE, LARGO_DEL_CODIGO } from './alta.ts';
import { esHuella, esSal, esSemilla, hojaDeLaFila, huellaDeLaSemilla } from './nucleo.ts';

// Un diccionario: un objeto que no es una lista ni `null`.
export const objeto = (v: unknown): v is Record<string, any> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

// --- Lo que guarda la pestaña, y con qué nombre ---
//
// El estado de la sesión lleva dentro su versión, lo primero, igual en la
// pestaña que en el fichero con que se sigue en otra. Cada versión descarta los
// estados de las demás en vez de migrarlos. Migrar obligaría a inventar lo que
// no se guardaba (un calendario que nadie comprometió, por ejemplo), y cada
// campo opcional «por si viene de antes» sería una rama más que cubrir para un
// estado que la aplicación ya no produce. Por lo mismo, lo que la pestaña
// guarda en otras claves se lee con la forma de hoy o no se lee: lo de otras
// versiones se va al cerrarse la pestaña. La DEMO publicada no cambia: el
// rechazo sirve a las copias que alguien compile después con otra versión.
export const VERSION_DEL_ESTADO = 1;
export const CLAVE_ESTADO = 'zovilop-estado';

// Claves fuera del estado versionado, para que subir de versión no las borre:
// borradores de contribución y de mensaje, formularios, marcas de lectura del
// buzón, de las actas que conciernen a cada cual y de los avisos de su casa,
// acuses de voto, hojas de lo firmado, testigos del cierre, justificantes y
// testigos del registro. Se van con la sesión al reiniciar la DEMO o cargar
// otra, y el fichero de la sesión las lleva aparte (`Aparte`). Las cinco
// últimas son pruebas de un estado concreto (`PRUEBAS_DEL_ESTADO`), y se van
// también con el estado que se descarta (`descartarEstado`).
export const CLAVE_BORRADORES = 'zovilop.borrador';
export const CLAVE_MENSAJES = 'zovilop.mensajes';
export const CLAVE_FORMULARIOS = 'zovilop.formularios';
export const CLAVE_LEIDO = 'zovilop.leidoHasta';
const CLAVE_ENTERADOS = 'zovilop.actasLeidas';
const CLAVE_AVISOS_LEIDOS = 'zovilop.avisosLeidos';
export const CLAVE_ACUSES = 'zovilop.acuses';
export const CLAVE_HOJAS = 'zovilop.hojas';
export const CLAVE_TESTIGOS = 'zovilop.testigos';
export const CLAVE_JUSTIFICANTES = 'zovilop.justificantes';
export const CLAVE_TESTIGOS_DEL_REGISTRO = 'zovilop.testigosDelRegistro';
// Si la sala de publicación estaba en pantalla, para distinguir una recarga de
// una entrada (`abrirSalaDeFirma`). Es de la pestaña, no del servicio: no va en
// el estado ni en el fichero de la sesión, que se sigue desde su Inicio.
export const CLAVE_SALA_MONTADA = 'zovilop.salaDeFirmaMontada';
// El fichero de una sesión recién cargada, para que la pestaña que arranca con
// ella lo diga una sola vez (`tomarSesionSeguida`).
export const CLAVE_SEGUIDA = 'zovilop.sesionSeguida';
// Que la pestaña ya enseñó el aviso de la DEMO, que sale una vez por pestaña
// (`aviso-demo.component.ts`). Es de la pestaña, no de la sesión: reiniciar la
// DEMO o cargar otra sesión no lo vuelve a sacar. Las comprobaciones lo ponen
// antes de abrir la página, como quien ya lo vio (`SIN_AVISO`).
export const CLAVE_AVISO_VISTO = 'zovilop.avisoVisto';

// Si la página no tiene dónde guardar. Con los datos de los sitios bloqueados
// en el navegador, o en un `iframe` aislado, tocar el almacén lanza un
// SecurityError, y en algún navegador el almacén vale null; el permiso es el
// mismo para el de la pestaña y el del navegador. La DEMO queda entonces solo
// en memoria (`soloEnMemoria`). Un almacén lleno es otra cosa: está, y lo que
// no cabe se avisa como guardado fallido.
export function sinAlmacen(): boolean {
  try {
    return !sessionStorage;
  } catch {
    return true;
  }
}

// Lo guardado en una clave, revisado. Si no se puede leer, `vacio`; si se lee,
// `revisar` decide qué forma admite.
export function leerGuardado<T>(clave: string, revisar: (guardado: unknown) => T, vacio: T): T {
  try {
    const texto = sessionStorage.getItem(clave);
    return texto === null ? vacio : revisar(JSON.parse(texto));
  } catch {
    return vacio;
  }
}

// Escribe el texto de una clave o, sin texto, la quita. Devuelve si se pudo; si
// no, lo guardado sigue en memoria mientras dure la página.
function escribir(clave: string, texto: string | null): boolean {
  try {
    if (texto === null) sessionStorage.removeItem(clave);
    else sessionStorage.setItem(clave, texto);
    return true;
  } catch {
    return false;
  }
}

// Guarda en una clave, o la quita si `vacio`.
export const guardarEn = (clave: string, valor: unknown, vacio = false): boolean => escribir(clave, vacio ? null : JSON.stringify(valor));

// Guarda varias claves a la vez, o ninguna; una lista vacía quita la suya. La
// que no cabe sigue como estaba, y las de antes vuelven a lo que tenían, de la
// última a la primera: cada paso vuelve a un estado que ya cupo.
export function guardarJuntas(cosas: readonly { clave: string; valor: unknown }[]): boolean {
  const antes: [string, string | null][] = [];
  const caben = cosas.every(({ clave, valor }) => {
    try { antes.unshift([clave, sessionStorage.getItem(clave)]); } catch { return false; }
    return guardarEn(clave, valor, Array.isArray(valor) && !valor.length);
  });
  if (!caben) for (const [clave, texto] of antes.slice(1)) escribir(clave, texto);
  return caben;
}

// Tope del fichero de una sesión. Una de la DEMO pesa medio MB. El estado ha de
// caber en la pestaña (unos cinco millones de caracteres en los navegadores de
// 2026), y el fichero, con su sangría, ocupa casi el doble: unos diez MB como
// mucho. Lo que pasa de veinte no es una sesión, y leerlo entero podría colgar
// la pestaña: se rechaza sin abrirlo.
export const PESO_MAXIMO_DE_UNA_SESION = 20 * 1024 * 1024;

// Por qué no se carga la sesión de un fichero: no es una sesión, es de otra
// versión (`esDeOtraVersion`), está dañada (`restaurarEstado` la rechaza) o el
// navegador no deja guardarla en la pestaña. Lo redacta la pantalla de acceso.
// Lo de otra versión se dice aparte: no lo ha estropeado nadie, y no hay nada
// que arreglar en él.
export type MotivoSinCargar = 'no-es-sesion' | 'otra-version' | 'danada' | 'sin-guardar';

// Sustituye la sesión entera (al cargar una, o por nada al reiniciar) con lo que
// va con ella. La lista está en un solo sitio para que no sobreviva ninguna
// clave. Devuelve si se pudo: si no cabe entera, con lo que el fichero lleva
// aparte, sigue la de antes.
//
// Al cargar, apunta además de qué fichero viene. Si eso no cabe, la sesión ya
// está sustituida: se carga igual, sin decir el nombre.
export function sustituirLaSesion(estado: unknown, fichero?: string, aparte?: Aparte): boolean {
  const cabe = guardarJuntas([
    { clave: CLAVE_ESTADO, valor: estado ?? [] },
    ...LO_QUE_VA_CON_LA_SESION.map(clave => ({ clave, valor: [] })),
    ...Object.entries(estado ? aparte ?? {} : {}).map(([que, valor]) => ({ clave: APARTADOS[que as QueVaAparte].clave, valor }))
  ]);
  if (cabe && estado && fichero) guardarEn(CLAVE_SEGUIDA, fichero);
  return cabe;
}

// El fichero de la sesión que se acaba de cargar, una sola vez: el arranque lo
// lee y lo borra, y una recarga después ya no lo repite.
export function tomarSesionSeguida(): string | null {
  const fichero = leerGuardado(CLAVE_SEGUIDA, g => typeof g === 'string' && g ? g : null, null);
  guardarEn(CLAVE_SEGUIDA, null, true);
  return fichero;
}

// Lo guardado al arrancar, sin interpretar: el texto del estado, o null si no
// hay ninguno. Interpretarlo es cosa de `restaurarEstado`. Si el almacén no se
// deja leer, da un error, y quien arranca lo trata como un estado roto.
export function estadoGuardado(): string | null {
  return sessionStorage.getItem(CLAVE_ESTADO);
}

// Tira el estado guardado que no se pudo releer, para que la recarga siguiente
// no tropiece con él. Tira también las pruebas que el dispositivo guardaba de
// ese estado (`PRUEBAS_DEL_ESTADO`): la DEMO arranca de la siembra, con los
// mismos comicios, y al cierre su libro y su lista ya no serían los que esas
// pruebas vieron. Lo demás de la pestaña (borradores, marcas de lectura) se
// queda.
export function descartarEstado(): void {
  try {
    for (const clave of [CLAVE_ESTADO, ...PRUEBAS_DEL_ESTADO.map(que => APARTADOS[que].clave)]) sessionStorage.removeItem(clave);
  } catch {
    /* sin almacenamiento */
  }
}

// --- Cómo se revisa lo que vuelve ---
//
// Cada comprobación dice por qué no vale un valor: `null` si vale o, si no, el
// camino del campo que falla, de fuera adentro
// («servicio.comicios.1.ambito.vinculos»). Cada comprobación compuesta antepone
// su paso al camino de la que falla dentro y para en el primer fallo, así que
// el camino es uno. Lo da `motivoDeRechazo`.
//
// Las pantallas revisan con ellas lo que guardan en la pestaña sin que el
// servicio lo interprete, el borrador de cada formulario (`lectorConForma`).
type Fallo = readonly string[] | null;
type Comprobar = (v: unknown) => Fallo;
type Campos = Record<string, Comprobar>;
// Un valor suelto, por su predicado: vale entero o no vale.
export const si = (bien: (v: unknown) => boolean): Comprobar => v => bien(v) ? null : [];
// El fallo de dentro, con un paso más.
const en = (paso: string, fallo: Fallo): Fallo => fallo && [paso, ...fallo];
// El primer fallo de una serie, o `null` si no falla ninguno.
const primero = <T>(xs: Iterable<T>, comprobar: (x: T) => Fallo): Fallo => {
  for (const x of xs) {
    const fallo = comprobar(x);
    if (fallo) return fallo;
  }
  return null;
};

// Los campos que un tipo lleva siempre y los que puede llevar. `forma<T>` pide
// una comprobación para cada uno y ninguna de más, así que un campo nuevo de lo
// que se guarda no compila sin la suya: la lista de campos es la del tipo.
type Obligatorios<T> = { [K in keyof T as {} extends Pick<T, K> ? never : K]-?: Comprobar };
type Opcionales<T> = { [K in keyof T as {} extends Pick<T, K> ? K : never]-?: Comprobar };
type CamposDe<T> = keyof Opcionales<T> extends never ? [campos: Obligatorios<T>] : [campos: Obligatorios<T>, opcionales: Opcionales<T>];

// Una forma: campos obligatorios, opcionales y ninguno más. No se aplica a
// `mapa`, cuyas claves son nombres o identificadores.
//
// Una clave de más se rechaza, no se ignora ni se limpia: un campo olvidado aquí
// volvería sin revisar, y lo guardado alimenta documentos con huella. Al
// rechazar, `#recuperarElEstado` borra lo guardado, avisa con
// `sesionDescartada` y la DEMO arranca de la siembra; por eso lo guardado
// lleva su versión.
const formaDe = (campos: Campos, opcionales: Campos = {}): Comprobar => v => !objeto(v) ? []
  : primero(Object.entries(campos), ([k, f]) => Object.hasOwn(v, k) ? en(k, f(v[k])) : [`${k} (falta)`])
    ?? primero(Object.entries(opcionales), ([k, f]) => Object.hasOwn(v, k) ? en(k, f(v[k])) : null)
    ?? primero(Object.keys(v), k => Object.hasOwn(campos, k) || Object.hasOwn(opcionales, k) ? null : [`${k} (de más)`]);
export const forma = <T>(...[campos, opcionales]: CamposDe<T>): Comprobar => formaDe(campos as Campos, opcionales as Campos | undefined);
// Un lector de lo que ha de tener esa forma: lo da entero, en una copia que no
// comparte nada con lo guardado, o `null` si no la tiene.
export const lectorConForma = <T>(...campos: CamposDe<T>): ((v: unknown) => T | null) => {
  const comprobar = forma<T>(...campos);
  return v => comprobar(v) === null ? structuredClone(v) as T : null;
};

// Una unión por su campo discriminante (`estado`, `tipo`): de cada variante,
// por su valor, lo que lleva además de ese campo y de lo que llevan todas
// (`comunes`, `Comun`). Cada renglón se compara con su variante, así que una
// nueva no compila sin el suyo. Un valor que no es de ninguna falla en el campo.
type Variantes<U, C extends keyof U, Comun> = { [V in U[C] & string]: CamposDe<Omit<Extract<U, Record<C, V>>, C | keyof Comun>> };
const segun = <U, C extends keyof U & string, Comun = {}>(campo: C, variantes: Variantes<U, C, Comun>, ...comunes: CamposDe<Comun> | []): Comprobar => {
  const [deTodas = {}, opcionalesDeTodas = {}] = comunes as [Campos?, Campos?];
  const formas = new Map(Object.entries(variantes as Record<string, [Campos, Campos?]>).map(([valor, [campos, opcionales]]) =>
    [valor, formaDe({ ...deTodas, [campo]: si(v => v === valor), ...campos }, { ...opcionalesDeTodas, ...opcionales })]));
  return v => !objeto(v) ? [] : (formas.get(String(v[campo])) ?? (() => [campo]))(v);
};

export const lista = (f: Comprobar): Comprobar => v => !Array.isArray(v) ? [] : primero(v.entries(), ([i, x]) => en(String(i), f(x)));
// La unicidad es por colección: colecciones distintas pueden repetir números.
const listaIdentificada = (f: Comprobar): Comprobar => v => lista(f)(v)
  ?? (new Set((v as { id: unknown }[]).map(x => x.id)).size === (v as unknown[]).length ? null : ['(identificador repetido)']);
// Una lista que no puede ir vacía, como los vínculos de un ámbito.
const algunos = (f: Comprobar): Comprobar => v => lista(f)(v) ?? ((v as unknown[]).length ? null : ['(ninguno)']);
const mapa = (f: Comprobar): Comprobar => v => !objeto(v) ? [] : primero(Object.entries(v), ([k, x]) => en(k, f(x)));
// Lo que admite `f`, o nulo.
export const oNulo = (f: Comprobar): Comprobar => v => v === null ? null : f(v);
// Unos cuantos campos con la misma comprobación.
export const todos = <K extends string>(f: Comprobar, ...nombres: K[]): Record<K, Comprobar> =>
  Object.fromEntries(nombres.map(k => [k, f])) as Record<K, Comprobar>;

// --- Lo que la pestaña guarda aparte ---
//
// Va en listas de registros con campos: de quién es cada uno lo dice un campo,
// sin deshacer una clave compuesta. De cada lista se queda lo que tiene su
// forma, con sus campos y sin los que no son suyos, y lo demás se pierde sin
// tumbar la lectura.
const registros = <T>(campos: Obligatorios<T>) => (g: unknown): T[] => !Array.isArray(g) ? []
  : g.flatMap(x => objeto(x) && primero(Object.entries(campos as Campos), ([k, f]) => Object.hasOwn(x, k) ? f(x[k]) : []) === null
    ? [Object.fromEntries(Object.keys(campos).map(k => [k, x[k]])) as T] : []);
export const texto = si(v => typeof v === 'string');
const lleno = si(v => typeof v === 'string' && v !== '');
// Salvo los desfases, una cifra guardada no es nunca negativa; una cuenta es
// entera, y un ordinal o un número publicado empieza en el uno.
const esNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const esEntero = (v: unknown): v is number => esNumero(v) && Number.isSafeInteger(v);
const esOrdinal = (v: unknown): v is number => esEntero(v) && v >= 1;
const numero = si(esNumero), entero = si(esEntero), ordinal = si(esOrdinal);

// Un borrador sin firmar: de quién, en qué comicio, y lo que lleva escrito.
export interface Borrador { de: string; comicio: string; contenido: string | null; firma: string | null; }
// Un mensaje a medio escribir: de quién, a quién y de qué casa es la
// conversación (en blanco, de ninguna: es entre el personal del servicio).
export interface BorradorDeMensaje { de: string; para: string; casa: string; texto: string }
// Un formulario de configuración a medio rellenar: de quién, cuál y de qué (su
// comicio, su casa o, en blanco, el servicio), y lo tecleado.
export interface BorradorDeFormulario { de: string; formulario: string; donde: string; valor: unknown }
// Hasta dónde ha leído alguien un buzón, con su alcance (su casa, o el servicio
// entero), y la hora del último mensaje que vio.
interface MarcaDeLectura { de: string; alcance: string; hasta: number }
// Hasta dónde ha dado alguien por leídas las actas de su casa que le conciernen
// (`actasQueMeConciernen`): el ordinal de la última, en el registro de esa casa.
interface MarcaDeEnterado { de: string; casa: string; hasta: number }
// Y los avisos de su casa (`avisosPorLeer`): la hora del último que vio.
interface MarcaDeAvisos { de: string; casa: string; hasta: number }

// Borradores de contribución: lo escrito y la firma, cada uno texto o nada.
export const revisarBorradores = registros<Borrador>({ de: texto, comicio: texto, contenido: oNulo(texto), firma: oNulo(texto) });

// Mensajes a medio escribir: solo los que tienen su forma y algo escrito.
export const revisarMensajes = registros<BorradorDeMensaje>({
  ...todos(texto, 'de', 'para', 'casa'), texto: si(v => typeof v === 'string' && v.trim() !== '')
});

// De cada formulario solo se exige de quién y de qué es: la forma de lo
// tecleado la exige su pantalla.
export const revisarFormularios = registros<BorradorDeFormulario>({ ...todos(texto, 'de', 'formulario', 'donde'), valor: si(v => v !== null) });

// Solo las marcas con una hora válida: otro valor daría por leído todo, o nada.
export const revisarLeido = registros<MarcaDeLectura>({ ...todos(texto, 'de', 'alcance'), hasta: numero });

// Y solo las que señalan un acta, por su ordinal.
const revisarEnterados = registros<MarcaDeEnterado>({ ...todos(texto, 'de', 'casa'), hasta: ordinal });

// Las de los avisos, también con una hora válida, como las del buzón.
const revisarAvisosLeidos = registros<MarcaDeAvisos>({ ...todos(texto, 'de', 'casa'), hasta: numero });

// El acuse de un voto: el eslabón de su fila en el libro de Comparaciones
// (`eslabonDe`) y el ID con el que la fila se publicará. Lo guarda al votar el
// dispositivo de quien vota, uno por persona y comicio: el del último voto, que
// encadena todos los anteriores. Al cierre, Transparencia lo busca en el libro
// publicado: si el servicio tocara después cualquier fila de antes, ya no
// estaría.
export interface Acuse { de: string; comicio: string; fila: number; eslabon: string }
export const revisarAcuses = registros<Acuse>({
  ...todos(texto, 'de', 'comicio'),
  fila: ordinal,
  eslabon: si(esHuella)
});

// La hoja de una contribución firmada (`hojaDeLaFila`), que el dispositivo de
// quien la firma guarda al firmarla, con la sal que sacó él mismo y el texto
// que firmó, una por persona y comicio: la de la última firma. Al cierre,
// Transparencia la busca en la lista publicada: si el servicio dejara fuera la
// contribución, se la atribuyera a otra persona o le cambiara el texto o la
// sal, ya no estaría como se firmó (`llevaLaHoja`). Solo se guarda la que sale
// de su sal, su nombre y su texto: otra no acreditaría nada.
export interface HojaFirmada { de: string; comicio: string; hoja: string; sal: string; texto: string }
const HOJAS = registros<HojaFirmada>({ ...todos(texto, 'de', 'comicio'), hoja: si(esHuella), sal: si(esSal), texto: lleno });
export function revisarHojas(g: unknown): HojaFirmada[] {
  return HOJAS(g).filter(h => hojaDeLaFila(h.sal, [h.de, h.texto]) === h.hoja);
}

// El testigo del cierre: cuántas filas tenía el libro de Comparaciones, y el
// eslabón de la última (vacío, si ninguna), cuando el dispositivo de quien
// estaba en la sesión vio cerrarse la votación de su comicio, antes de que el
// servicio escribiera el cierre. Uno por persona y comicio. Al cierre,
// Transparencia lo compara con el libro publicado: si el servicio añadiera
// después un voto, aunque lo fechara antes del cierre, o tocara cualquier fila,
// el libro ya no acabaría así.
export interface Testigo { de: string; comicio: string; filas: number; eslabon: string }
const TESTIGOS = registros<Testigo>({
  ...todos(texto, 'de', 'comicio'),
  filas: entero,
  eslabon: si(v => v === '' || esHuella(v))
});
export function revisarTestigos(g: unknown): Testigo[] {
  return TESTIGOS(g).filter(t => (t.filas === 0) === (t.eslabon === ''));
}

// Los justificantes de lo que alguien hizo en el libro de un comicio, uno por
// persona y comicio. Cada uno guarda:
//   - cada fila suya que vio su dispositivo (cada duelo que se le sirvió y
//     cada voto que emitió), con su ID publicado, su eslabón y lo que dirá su
//     acción («5 vs. 12», en el orden en que se enseñó, o «Gana 5»);
//   - cuántas filas le atribuía ya el libro antes de la primera.
// Al cierre, Transparencia comprueba que el libro le atribuye esas, como las
// vio, y ninguna más.
interface FilaJustificada { fila: number; accion: string; eslabon: string }
export interface Justificante { de: string; comicio: string; previas: number; filas: FilaJustificada[] }
const esFilaJustificada = (v: unknown): v is FilaJustificada =>
  objeto(v) && esOrdinal(v.fila) && typeof v.accion === 'string'
  && (LEE_EL_EMPAREJAMIENTO.test(v.accion) || LEE_EL_VOTO.test(v.accion)) && esHuella(v.eslabon);
const JUSTIFICANTES = registros<Justificante>({
  ...todos(texto, 'de', 'comicio'),
  previas: entero,
  filas: si(v => Array.isArray(v) && v.length > 0 && v.every(esFilaJustificada)
    && new Set(v.map(f => f.fila)).size === v.length)
});
export function revisarJustificantes(g: unknown): Justificante[] {
  return JUSTIFICANTES(g).map(j => ({ ...j, filas: j.filas.map(({ fila, accion, eslabon }) => ({ fila, accion, eslabon })) }));
}

// El testigo del registro: cuántas actas llevaba el registro administrativo del
// comicio y el eslabón de la última. Lo anota el dispositivo de quien está en
// la sesión al anotarse un acta que firmó, al abrirse la Votación y al
// concluir. Uno por persona y comicio: el último, que encadena todas las actas
// de antes. Transparencia lo busca en el registro publicado, que se publica al
// día: si el servicio tocara después cualquier acta de antes, aunque rehiciera
// la cadena entera y sus dos sellos, el registro ya no pasaría por él. Un
// registro vacío no compromete nada: no se anota.
export interface TestigoDelRegistro { de: string; comicio: string; actas: number; eslabon: string }
export const revisarTestigosDelRegistro = registros<TestigoDelRegistro>({
  ...todos(texto, 'de', 'comicio'),
  actas: ordinal,
  eslabon: si(esHuella)
});

// Las once listas que se guardan aparte, cada una en su clave y con su
// revisor, escritas una vez: de aquí salen sus señales en el servicio, lo que
// lleva el fichero de la sesión (`Aparte`), cómo se revisa y qué se sustituye
// al cargar otra.
export const APARTADOS = {
  borradores: { clave: CLAVE_BORRADORES, revisar: revisarBorradores },
  mensajes: { clave: CLAVE_MENSAJES, revisar: revisarMensajes },
  formularios: { clave: CLAVE_FORMULARIOS, revisar: revisarFormularios },
  leido: { clave: CLAVE_LEIDO, revisar: revisarLeido },
  enterados: { clave: CLAVE_ENTERADOS, revisar: revisarEnterados },
  avisosLeidos: { clave: CLAVE_AVISOS_LEIDOS, revisar: revisarAvisosLeidos },
  acuses: { clave: CLAVE_ACUSES, revisar: revisarAcuses },
  hojas: { clave: CLAVE_HOJAS, revisar: revisarHojas },
  testigos: { clave: CLAVE_TESTIGOS, revisar: revisarTestigos },
  justificantes: { clave: CLAVE_JUSTIFICANTES, revisar: revisarJustificantes },
  testigosDelRegistro: { clave: CLAVE_TESTIGOS_DEL_REGISTRO, revisar: revisarTestigosDelRegistro }
} as const;
export type QueVaAparte = keyof typeof APARTADOS;
const LO_QUE_VA_CON_LA_SESION = [...Object.values(APARTADOS).map(a => a.clave), CLAVE_SALA_MONTADA, CLAVE_SEGUIDA];

// Lo que el dispositivo guarda de un estado concreto para compararlo con lo
// publicado: el acuse del último voto, la hoja de lo firmado, el testigo del
// cierre, los justificantes de los duelos y el testigo del registro. Valen con
// ese estado y con ningún otro: comparados con el libro, la lista y el registro
// de otro, acusarían de manipular lo que nunca vieron. Los borradores y las
// marcas de lectura, en cambio, valen con cualquiera.
export const PRUEBAS_DEL_ESTADO = ['acuses', 'hojas', 'testigos', 'justificantes', 'testigosDelRegistro'] as const satisfies readonly QueVaAparte[];
export type PruebaDelEstado = (typeof PRUEBAS_DEL_ESTADO)[number];

// Lo que el fichero de una sesión lleva además del estado, bajo `APARTE`: lo
// que la pestaña guarda en esas claves. Va fuera de los campos que exige una
// recarga, y un fichero sin ello (o con algo que no se lee) carga igual.
export const APARTE = 'aparte';
export type Aparte = { -readonly [K in QueVaAparte]: ReturnType<(typeof APARTADOS)[K]['revisar']> };

export function revisarAparte(g: unknown): Aparte {
  const o: Record<string, unknown> = objeto(g) ? g : {};
  return Object.fromEntries(Object.entries(APARTADOS).map(([que, { revisar }]) => [que, revisar(o[que])])) as Aparte;
}

// --- La forma del estado ---
//
// La clave y el código, con la forma en que se generan (`alta.ts`): sin ella,
// entraría algo que después no se podría escribir en su campo.
const claveDeAlta = si(v => typeof v === 'string' && v.length === LARGO_CLAVE && [...v].every(c => ALFABETO_CLAVE.includes(c)));
const codigoPersonal = si(v => typeof v === 'string' && new RegExp(`^[1-9]\\d{${LARGO_DEL_CODIGO - 1}}$`).test(v));
// Un texto como lo deja un acto, ya en una línea (`enUnaLinea`). Puede ir
// vacío, como el vínculo de una persona; lleno, es un nombre (de una casa, de
// un comicio o de una persona del censo) o el texto de una contribución, que
// se firma así (`textoAlFirmar`) y vacío no se firma. El tope y el mínimo de
// la contribución no se miran: el olvido de otra persona la alarga o la acorta
// al tachar su nombre.
const enLinea = (v: unknown): boolean => typeof v === 'string' && enUnaLinea(v) === v;
const linea = si(enLinea);
const nombre = si(v => enLinea(v) && v !== '');
// El cuerpo de un mensaje admite renglones, pero no ir vacío ni llevar solo lo
// que no se ve: `motivoSinEnviar` no lo deja salir. Y va como lo deja el envío
// (`enRenglones`): sin lo que no se ve ni los controles, que se pintarían en el
// buzón de quien lo recibe. El tope de 500 tampoco se mira, por lo mismo que el
// de la contribución.
const cuerpo = si(v => typeof v === 'string' && v !== '' && enRenglones(v) === v);
// Las horas guardadas, con años de cuatro cifras y sitio para el acto
// siguiente: el día de la DEMO se escribe AAAA-MM-DD, y en el borde de Date
// el milisegundo que suma la fila siguiente del libro o del registro lo
// desbordaría. Desde 1970, porque las marcas no son negativas.
const ULTIMO_INSTANTE = Date.UTC(9998, 11, 31, 23, 59, 59, 999);
const marcaTiempo = si(v => esNumero(v) && v <= ULTIMO_INSTANTE);
// Un desfase de días: negativo si el día de la DEMO está antes de hoy. El día
// al que lleva ha de caber en el mismo margen que las horas guardadas.
const desfase = si(v => {
  if (typeof v !== 'number' || !Number.isSafeInteger(v)) return false;
  const dia = Date.now() + v * DIA_MS;
  return dia >= 0 && dia <= ULTIMO_INSTANTE;
});
const booleano = si(v => typeof v === 'boolean');
// Un identificador acaba en claves y en el `UID` del ICS, donde un salto de
// línea inventaría una línea. Se admite algo más que cifras y hexadecimal, pero
// acotado.
const identificador = si(v => typeof v === 'string' && /^[0-9A-Za-z_-]{1,64}$/.test(v));
const rol = si(v => typeof v === 'string' && esRol(v));
// Lo que un comicio escribe al abrirse su Votación y al concluir
// (`Congelacion`, `Cierre`). Los números de la congelación acaban en documentos
// publicados: los de cada lista, desde el 1 y sin repetirse.
//
// El sello del registro (`SelloDelRegistro`), con un acta al menos: el registro
// nace con el comicio.
const sello = forma<SelloDelRegistro>({ actas: ordinal, eslabon: si(esHuella) });
const congelacion = oNulo(forma<Congelacion>({
  censo: lista(forma<FilaCongelada>({ fila: entero, vinculo: linea, numero: ordinal })),
  contribuciones: mapa(ordinal),
  huellas: forma<Congelacion['huellas']>({ lista: texto, censo: texto, registro: sello }),
  candidatos: entero, encuentros: entero, ratio: entero, umbral: entero
}));
const cierre = oNulo(forma<Cierre>({
  liquidacion: forma<Liquidacion>(todos(numero, 'usuarios', 'publicaciones', 'votos', 'limite',
    'expresion', 'juicio', 'media', 'precioMaxPorUsuario', 'precio')),
  participacion: forma<ParticipacionContada>({ conVoto: lista(entero), votaron: lista(entero) }),
  huellas: forma<Cierre['huellas']>({ comparaciones: texto, contribuciones: texto, referentes: texto, registro: sello }),
  casa: texto, comicio: texto, anuladas: entero,
  referentes: lista(forma<ReferenteAlCierre>({ estable: texto, aFavor: entero, enContra: entero, vistas: entero }))
}, { nombreTachado: booleano }));
// Un miembro de una casa (`Miembro`), con su alta entera (`Alta`): sin quién la
// cotejó ni cuándo se activó, una cuenta «verificada» a mano votaría sin acta.
const alta = segun<Alta, 'estado'>('estado', {
  PENDIENTE: [{}, { codigoAnulado: marcaTiempo }],
  CODIGO_EMITIDO: [{ codigo: codigoPersonal, emitidoPor: lleno, emitido: marcaTiempo }, { fallos: entero }],
  VERIFICADA: [{ cotejadaPor: lleno, activada: marcaTiempo }],
  RECHAZADA: [{ declinadaPor: lleno, declinada: marcaTiempo, motivo: lleno }, { codigoAnulado: marcaTiempo }]
});
const miembroInscrito = forma<MiembroInscrito>({ id: entero, nombre, vinculo: linea, rol, alta }, { vinculoDeclarado: linea });
const miembroOlvidado = forma<MiembroOlvidado>({ id: entero, olvidado: si(v => v === true) });
const miembros = listaIdentificada(v => (objeto(v) && Object.hasOwn(v, 'olvidado') ? miembroOlvidado : miembroInscrito)(v));
// Una contribución está vigente o retirada (`Contribucion`), y en los dos casos
// lleva su hoja:
//   - vigente, con su texto, su firma y su sal (que pierde si un olvido le
//     tacha un nombre antes de congelarse la lista);
//   - retirada, sin ellos y con la fila del censo de quien la firmó, que la
//     atribuye en un documento publicado: por eso se revisa.
const publicaciones = listaIdentificada(segun<Contribucion, 'estado', Pick<Contribucion, 'id' | 'firmada' | 'hoja'>>('estado', {
  vigente: [{ firmante: texto, texto: nombre }, { sal: si(esSal) }],
  retirada: [{}, { fila: entero }]
}, { id: identificador, firmada: marcaTiempo, hoja: si(esHuella) }));
// Una fila del libro, por su acto (`FilaDelLibro`). El ordinal no se repite.
const contendientes: Comprobar = v => !Array.isArray(v) || v.length !== 2 ? [] : primero(v.entries(), ([i, x]) => en(String(i), identificador(x)));
const ordinalesSinRepetir = (f: Comprobar): Comprobar => v => lista(f)(v)
  ?? (new Set((v as { n: unknown }[]).map(x => x.n)).size === (v as unknown[]).length ? null : ['(ordinal repetido)']);
const votos = ordinalesSinRepetir(segun<FilaDelLibro, 'tipo', Pick<FilaDelLibro, 'n' | 'duelo' | 'fechada' | 'escrita'>>('tipo', {
  emparejamiento: [{ votante: nombre, contendientes, sal: si(esSal) }],
  voto: [{ votante: nombre, gana: identificador, sal: si(esSal) }],
  anulado: [{}, { fila: entero, hoja: si(esHuella) }]
}, { n: ordinal, duelo: ordinal, fechada: marcaTiempo }, { escrita: marcaTiempo }));
// Un acta del registro de una casa, por su tipo (`Acta`): lo que dice cada una,
// y nada más. En la del olvido, el número y la última fila del libro son de los
// mismos comicios, y las actas y las contribuciones que cambió van sin repetir y
// cada una con su huella. La de una visita que empieza lleva su motivo. Un tipo
// nuevo no compila sin su renglón.
const filasCitadas = si(v => Array.isArray(v) && v.length > 0
  && v.every(c => objeto(c) && Object.keys(c).length === 2 && esOrdinal(c['numero']) && esHuella(c['huella']))
  && new Set(v.map(c => (c as Record<string, unknown>)['numero'])).size === v.length);
const mismasClaves = (a: object, b: object): boolean => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => Object.hasOwn(b, k));
const enteras = (f: Comprobar): Comprobar => v => f(v)
  ?? primero((v as Record<string, unknown>[]).entries(), ([i, a]) =>
    a['tipo'] === 'olvido' && !mismasClaves(a['numeros'] as object, a['filas'] as object) ? [String(i), 'filas']
      : a['tipo'] === 'visita' && Object.hasOwn(a, 'casa') !== Object.hasOwn(a, 'motivo') ? [String(i), 'motivo'] : null);
const actas = enteras(ordinalesSinRepetir(segun<Acta, 'tipo', Pick<Acta, 'n' | 'fechada' | 'firma' | 'escrita' | 'sal' | 'hoja'>>('tipo', {
  despliegue: [{ casa: texto, fundador: texto }],
  alta: [{}],
  cotejo: [{ sujeto: texto, vinculo: texto }, { anterior: texto }],
  codigo: [{ sujeto: texto }],
  activacion: [{}],
  'codigo-agotado': [{}],
  declinacion: [{ sujeto: texto, motivo: texto }],
  'vuelta-a-la-cola': [{ sujeto: texto }],
  cargo: [{ sujeto: texto, rol }],
  relevo: [{ sujeto: texto, motivo: texto }],
  clave: [{}],
  'nombre-de-la-casa': [{ antes: texto, ahora: texto }],
  visita: [{}, { casa: texto, motivo: texto }],
  olvido: [{ numeros: mapa(ordinal), filas: mapa(entero) }, { actas: filasCitadas, contribuciones: mapa(filasCitadas) }],
  convocatoria: [{ nombre: texto }],
  ambito: [{ comicio: identificador, descripcion: texto }, { nombre: texto }],
  'nombre-del-comicio': [{ comicio: identificador, antes: texto, ahora: texto }],
  enunciado: [{ comicio: identificador, texto: linea }],
  configuracion: [{ comicio: identificador, cambios: lleno }],
  'configuracion-al-nacer': [{ comicio: identificador, cifras: texto }],
  calendario: [{ comicio: identificador }],
  semilla: [{ comicio: identificador, huella: si(esHuella) }],
  marco: [{ cambios: lleno }]
}, { n: ordinal, fechada: marcaTiempo, firma: texto }, { escrita: marcaTiempo, sal: si(esSal), hoja: si(esHuella) })));
// Un mensaje (`Mensaje`). El que se cruzan dos del personal lo guarda el
// servicio, y ninguna casa: lo que tacha el olvido depende de dónde se guarde
// cada uno.
const grupo = si(v => typeof v === 'string' && esGrupo(v));
const delPersonal = forma<Extract<Parte, { personal: string }>>({ personal: texto });
const miembroDeLaCasa = forma<Extract<Parte, { miembro: string }>>({ miembro: texto });
const parte: Comprobar = v => (objeto(v) && Object.hasOwn(v, 'personal') ? delPersonal : miembroDeLaCasa)(v);
const mensajesCon = (de: Comprobar, para: Comprobar) =>
  listaIdentificada(forma<Mensaje>({ id: identificador, de, para, grupo, cuerpo, enviado: marcaTiempo }, { escrita: marcaTiempo, respondeA: identificador }));
const correoDelPersonal = mensajesCon(delPersonal, delPersonal);
const correoDeUnaCasa: Comprobar = v => mensajesCon(parte, parte)(v)
  ?? primero((v as { de: object; para: object }[]).entries(), ([i, m]) =>
    Object.hasOwn(m.de, 'personal') && Object.hasOwn(m.para, 'personal') ? [String(i), '(entre el personal)'] : null);
// Las cifras de la configuración y del marco, salvo el precio, se cuentan de
// una en una (`esCifraEntera`); el rango lo miran las reglas (`incoherencia`).
const config = forma<ConfigDelComicio>(todos(entero, 'votosPorParticipante', 'maxCaracteres', 'umbralParticipacion'));
// Un comicio, entero (`Comicio`). Las horas de sus salas de publicación miden la
// espera de la firma: un valor amañado la daría por cumplida. La semilla ha de
// tener su forma: con otra, su huella publicada no sería la de ninguna.
const comicio = forma<Comicio>({
  id: identificador, casa: identificador, nombre, enunciado: linea, convocado: marcaTiempo,
  calendario: si(calendarioValido), config,
  ambito: forma<Ambito>({ vinculos: oNulo(algunos(texto)), incluidos: lista(texto), excluidos: lista(texto) }),
  salasDeFirma: mapa(marcaTiempo),
  contribuciones: publicaciones, libro: votos, semilla: si(esSemilla), extracciones: mapa(ordinal),
  congelacion, cierre
});
const avisos = listaIdentificada(forma<AvisoDeLaCasa>({
  id: identificador, firma: nombre, enviado: marcaTiempo, cuerpo, comicio: oNulo(identificador), referentes: booleano
}, { escrita: marcaTiempo }));
const casa = forma<Casa>({
  id: identificador, nombre, claveDeAlta, miembros,
  visita: oNulo(forma<VisitaDeSoporte>({ tecnico: texto, desde: marcaTiempo, motivo: texto })), correo: correoDeUnaCasa,
  avisos, registro: actas
});
const esPuestoDeCasa = (v: unknown): boolean => typeof v === 'string' && esRol(v) && esRolDeCasa(v);
const sesionDeCasa = forma<Extract<Sesion, { puesto: RolDeCasa }>>({
  nombre, puesto: si(esPuestoDeCasa), comicio: identificador, modoParticipacion: booleano
});
const sesionDelServicio = forma<Extract<Sesion, { puesto: RolDelServicio }>>({
  nombre, puesto: si(v => typeof v === 'string' && esRol(v) && !esRolDeCasa(v)), comicio: oNulo(identificador)
});
const sesion = oNulo(v => (objeto(v) && esPuestoDeCasa(v['puesto']) ? sesionDeCasa : sesionDelServicio)(v));
const estructura = forma<Estado>({
  version: si(v => v === VERSION_DEL_ESTADO),
  servicio: forma<Servicio>({
    marco: forma<Marco>({ precioMaxPorUsuario: numero, ...todos(entero, 'umbralParticipacionMin', 'votosMin', 'votosMax',
      'caracteresMin', 'caracteresMax'), moneda: si(esMoneda) }),
    casas: mapa(casa), comicios: mapa(comicio), correo: correoDelPersonal,
    avisosApagados: lista(forma<Servicio['avisosApagados'][number]>({ casa: texto, nombre: texto }))
  }),
  sesion,
  demo: forma<Estado['demo']>({ desfaseDias: oNulo(desfase), conEfectos: booleano })
});

export function sesionValida(v: unknown): v is Estado {
  return motivoDeRechazo(v) === null;
}

// Si un estado guardado es de otra versión: lleva lo que guarda el servicio,
// pero con otra versión o sin ninguna. Lo que ni siquiera lo lleva no es una
// sesión.
export const esDeOtraVersion = (v: unknown): boolean =>
  objeto(v) && Object.hasOwn(v, 'servicio') && v['version'] !== VERSION_DEL_ESTADO;

// Por qué no vale un estado guardado, o `null` si vale: el camino del campo sin
// su forma («forma: servicio.correo.0.respondeA») o la regla que incumple. Lo
// preguntan las unitarias, para que cada caso afirme la suya y no apruebe por
// otra; la aplicación solo pregunta si vale.
export function motivoDeRechazo(v: unknown): string | null {
  if (!objeto(v)) return 'no es un objeto';
  // Lo primero, la versión: lo demás se mira con las formas de esta.
  if (v['version'] !== VERSION_DEL_ESTADO) return 'es de otra versión';
  const fallo = estructura(v);
  if (fallo) return `forma: ${fallo.join('.')}`;
  const { casas, comicios } = v['servicio'] as Servicio;
  // Cada entidad está entera y en un solo sitio, bajo su identificador.
  const casaConOtroId = (Object.keys(casas) as CasaId[]).find(id => casas[id].id !== id);
  if (casaConOtroId !== undefined) return `una casa guardada con el identificador de otra (${casaConOtroId})`;
  const comicioConOtroId = (Object.keys(comicios) as ComicioId[]).find(id => comicios[id].id !== id);
  if (comicioConOtroId !== undefined) return `un comicio guardado con el identificador de otro (${comicioConOtroId})`;
  const sinCasa = Object.values(comicios).find(c => !Object.hasOwn(casas, c.casa));
  if (sinCasa) return `un comicio de una casa que no existe (${sinCasa.id})`;
  // El registro de cada casa habla solo de sus comicios, y de cada uno lleva
  // tres actas que no se repiten: la de su calendario, sin la que su registro
  // no sabría desde cuándo existe; la de la configuración con que nace, de la
  // que parte cada cambio, y la de su semilla, con la huella de la semilla que
  // guarda: con otra, la que publique al concluir no daría la huella que
  // comprometió.
  for (const casa of Object.values(casas)) {
    const suyos = new Set<string>(Object.values(comicios).filter(c => c.casa === casa.id).map(c => c.id));
    const citados = casa.registro.flatMap((a): string[] =>
      [...('comicio' in a ? [a.comicio] : []), ...(a.tipo === 'olvido' ? Object.keys(a.numeros) : [])]);
    if (citados.some(id => !suyos.has(id))) return `un acta de un comicio que no es de su casa (${casa.id})`;
    const unaPorComicio = (tipo: ActaDeComicio['tipo']): boolean => {
      const deCuales = casa.registro.filter(a => a.tipo === tipo).map(a => (a as ActaDeComicio).comicio);
      return deCuales.length === suyos.size && new Set(deCuales).size === suyos.size;
    };
    if (!unaPorComicio('calendario')) return `un comicio sin el acta de su calendario, o con dos (${casa.id})`;
    if (!unaPorComicio('configuracion-al-nacer')) return `un comicio sin el acta de la configuración con que nace, o con dos (${casa.id})`;
    // Lo que cita un acta del olvido es un acta anterior de su casa que cambió,
    // y guarda la hoja que tenía: si no, la cita daría por buena otra cualquiera.
    const porOrdinal = new Map(casa.registro.map(a => [a.n, a]));
    const malCitada = casa.registro.find(a => a.tipo === 'olvido' && (a.actas ?? []).some(({ numero }) =>
      numero >= a.n || porOrdinal.get(numero)?.hoja === undefined));
    if (malCitada) return `un acta del olvido que cita otra que no cambió (${casa.id})`;
    if (!unaPorComicio('semilla')
      || casa.registro.some(a => a.tipo === 'semilla' && a.huella !== huellaDeLaSemilla(comicios[a.comicio].semilla))) {
      return `un comicio sin el acta de su semilla, con dos o con la huella de otra (${casa.id})`;
    }
  }
  // En una congelación, cada fila y cada número, una vez: dos filas con el
  // mismo número saldrían así en el documento publicado. Y cada contribución de
  // la lista, con el suyo.
  const sinRepetir = (xs: unknown[]) => new Set(xs).size === xs.length;
  const repetida = Object.values(comicios).find(c => c.congelacion && !(
    sinRepetir(c.congelacion.censo.map(f => f.fila)) && sinRepetir(c.congelacion.censo.map(f => f.numero))
    && sinRepetir(Object.values(c.congelacion.contribuciones))));
  if (repetida) return `una congelación con una fila o un número repetidos (${repetida.id})`;
  const sinNumero = Object.values(comicios).find(c => c.congelacion && !c.contribuciones.every(p => Object.hasOwn(c.congelacion!.contribuciones, p.id)));
  if (sinNumero) return `una congelación sin el número de una contribución (${sinNumero.id})`;
  return incoherencia(v['servicio'], v['sesion']);
}

// La fila que deja un olvido no lleva nombre.
const miembrosDe = (casa: Casa) => casa.miembros as Partial<MiembroInscrito>[];
const miembroDe = (casa: Casa, nombre: string) => miembrosDe(casa).find(m => m.nombre === nombre);
const esTecnico = (servicio: Servicio, nombre: string): boolean =>
  Object.values(servicio.casas).some(c => miembroDe(c, nombre)?.rol === 'Técnico');

// Quién puede tener la sesión de cada puesto, y dónde:
//   - la Dirección, por su nombre y fuera de todo comicio: administra desde
//     fuera;
//   - un Técnico, con su cuenta de Técnico en alguna casa; en un comicio, solo
//     de visita, con la visita anunciada en su casa a su nombre: la garantía
//     es que se vea;
//   - Gestor y Anfitrión, con su cuenta, de ese rol, en la casa de su comicio;
//   - quien participa, con cuenta en ella, del rol que sea (un cargo en el modo
//     participación sigue con su rol).
// Da por qué no, o `null`.
function sinElPuesto(servicio: Servicio, sesion: Sesion): string | null {
  const { nombre: yo, puesto } = sesion;
  const comicio = sesion['comicio'] === null ? null : Object.hasOwn(servicio.comicios, sesion['comicio']) ? servicio.comicios[sesion['comicio']] : undefined;
  if (comicio === undefined) return 'una sesión en un comicio que no existe';
  if (puesto === 'Propietario') {
    if (yo !== DIRECCION_SERVICIO) return 'la Dirección con otro nombre';
    return comicio ? 'la Dirección dentro de un comicio' : null;
  }
  if (puesto === 'Técnico') {
    if (!esTecnico(servicio, yo)) return 'un Técnico sin cuenta de Técnico en ninguna casa';
    return comicio && servicio.casas[comicio.casa].visita?.tecnico !== yo ? 'un Técnico en un comicio sin su visita anunciada' : null;
  }
  const suyo = miembroDe(servicio.casas[comicio!.casa], yo);
  if (!suyo) return `una sesión de ${puesto} sin cuenta en la casa`;
  return puesto === 'Participante' || suyo.rol === puesto ? null : `una sesión de ${puesto} con una cuenta de ${suyo.rol}`;
}

// La forma no basta: un fichero editado a mano puede traer lo que ningún acto
// produce. Se miran el marco, los nombres, los avisos, las visitas, la sesión,
// la configuración de cada comicio y quién firma. Se admite lo legítimo que
// parece raro: la Dirección no está en ningún censo, un comicio puede seguir un
// marco anterior y los sellos son históricos.
function incoherencia(servicio: Servicio, sesion: Sesion | null): string | null {
  if (!marcoCoherente(servicio.marco)) return 'el marco del servicio no es coherente';
  // En cada casa, cada nombre una vez: en la DEMO, el nombre es la clave de la
  // persona. Las filas que deja un olvido no lo llevan, y nadie lleva su
  // rótulo por nombre: se leería como una de ellas, sin cuenta.
  const casas = Object.values(servicio.casas);
  const nombresDe = (casa: Casa) => miembrosDe(casa).flatMap(m => m.nombre === undefined ? [] : [m.nombre]);
  for (const casa of casas) {
    const nombres = nombresDe(casa);
    if (nombres.includes(IDENTIDAD_OLVIDADA)) return 'un miembro con la etiqueta del olvido por nombre';
    if (new Set(nombres).size !== nombres.length) return 'un nombre repetido en el censo de una casa';
  }
  // El aviso que trata de un comicio trata de uno de su casa, y el que responde
  // a unos Referentes dice de cuál.
  for (const [id, casa] of Object.entries(servicio.casas)) {
    for (const aviso of casa.avisos) {
      if (aviso.referentes && aviso.comicio === null) return 'un aviso que responde a unos Referentes sin decir de qué comicio';
      if (aviso.comicio !== null && servicio.comicios[aviso.comicio]?.casa !== id) return 'un aviso sobre un comicio que no es de su casa';
    }
  }
  // Y la sesión es de quien tiene ese puesto: si no, cada acto firmaría en
  // nombre de quien no puede hacerlo.
  const puesto = sesion ? sinElPuesto(servicio, sesion) : null;
  if (puesto) return puesto;
  // Y una visita la hace un Técnico: a su nombre abre la sesión quien entra con
  // ese puesto (`entrarConRol`).
  if (casas.some(({ visita }) => visita && !esTecnico(servicio, visita.tecnico))) return 'una visita a nombre de quien no es Técnico';
  for (const c of Object.values(servicio.comicios)) {
    if (!configPosible(c.config)) return `la configuración de un comicio no es posible (${c.id})`;
    // La etiqueta de las bajas no vota: la fila de quien se fue queda anulada,
    // sin firma.
    if (c.libro.some(f => f.tipo !== 'anulado' && f.votante === IDENTIDAD_OLVIDADA)) return `una fila del libro firmada con la etiqueta del olvido (${c.id})`;
    // Una contribución vigente por miembro de la casa. La retirada no lleva
    // firma, y la etiqueta de las bajas tampoco firma.
    const censadas = new Set(nombresDe(servicio.casas[c.casa]));
    const firmantes = new Set<string>();
    for (const p of c.contribuciones) {
      if (p.estado !== 'vigente') continue;
      const firmante = p.firmante;
      if (firmante === IDENTIDAD_OLVIDADA) return `una contribución vigente con la etiqueta del olvido (${c.id})`;
      if (!censadas.has(firmante)) return `una contribución de quien no está en el censo de su casa (${c.id})`;
      if (firmantes.has(firmante)) return `dos contribuciones vigentes de la misma persona (${c.id})`;
      firmantes.add(firmante);
    }
  }
  return null;
}

/**
 * Lo guardado, ya comprobado, como lo toma el servicio: con el compromiso de
 * cada comicio restaurado como copia inmutable (`restaurarCalendario`). Da un
 * error si no vale (`sesionValida`), sin haber devuelto nada a medias. Es la
 * única puerta de lo que vuelve, por la recarga o por un fichero.
 */
export function restaurarEstado(valor: unknown): Estado {
  if (!sesionValida(valor)) throw new Error('Sesión incompatible');
  const comicios = Object.fromEntries(Object.entries(valor.servicio.comicios).map(([id, c]) =>
    [id, { ...c, calendario: restaurarCalendario(c.calendario) }]));
  return { ...valor, servicio: { ...valor.servicio, comicios } };
}
