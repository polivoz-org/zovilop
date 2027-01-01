// El registro administrativo: qué guarda un acta, de qué trata, de quién es y
// cómo se lee.
//
// Sin Angular.
//
// El registro es de la casa y guarda cada acta una vez: lo que pasó (su `tipo`
// y sus datos), quién la firma y sus dos horas; no su frase ni una copia por
// comicio. El registro de cada comicio se lee del de su casa
// (`actasDelComicio`), y la frase de cada acta se compone al servirlo y al
// escribir su documento (`fraseDelActa`). La materia de un acta sale de su
// tipo, y su dueño, de lo que lleva; ninguno, de cómo empieza su texto. Lo
// comprueba `reglas`, sin navegador.
import { enumeracion, fechaDelDocumento, hojaDeLaFila, horaDelDocumento, siguienteOrdinal } from './nucleo.ts';
import { mueveSuMargen } from './reglas.ts';
import type { Instante } from './reglas.ts';
import type { ComicioId, Rol, SelloDelRegistro } from './tipos.ts';
import { lectorDe } from './texto.ts';

// Una fila que cambió un olvido, un acta por su `n` o una contribución por su
// número público, con la huella de cómo queda (`citasDelOlvido`).
export interface FilaCitada { numero: number; huella: string }

// Lo que dice un acta. Los nombres (de la casa, del comicio, de un vínculo) y
// los motivos van como texto, tal como eran al firmarse: es lo que el documento
// publica, y lo que un derecho al olvido tacha (`actaTrasElOlvido`). `sujeto`
// es la persona sobre la que se actúa, por su nombre.
export type DatosDelActa =
  // --- De la casa: las lee el registro de todos sus comicios ---
  // Nace la casa con su primer comicio, y quien la funda es su Anfitrión.
  | { tipo: 'despliegue'; casa: string; fundador: string }
  // Alguien se inscribe: la firma quien se da de alta.
  | { tipo: 'alta' }
  // El vínculo que se le coteja a alguien; con `anterior`, su corrección.
  | { tipo: 'cotejo'; sujeto: string; vinculo: string; anterior?: string }
  | { tipo: 'codigo'; sujeto: string }
  // La firma quien activa su cuenta, o quien agota los intentos de su código.
  | { tipo: 'activacion' }
  | { tipo: 'codigo-agotado' }
  | { tipo: 'declinacion'; sujeto: string; motivo: string }
  | { tipo: 'vuelta-a-la-cola'; sujeto: string }
  | { tipo: 'cargo'; sujeto: string; rol: Rol }
  | { tipo: 'relevo'; sujeto: string; motivo: string }
  | { tipo: 'clave' }
  | { tipo: 'nombre-de-la-casa'; antes: string; ahora: string }
  // La visita del Técnico: al entrar, con el nombre de la casa y su motivo; al
  // salir, sin ellos.
  | { tipo: 'visita'; casa: string; motivo: string }
  | { tipo: 'visita'; casa?: undefined; motivo?: undefined }
  // El olvido lleva dos cifras por cada comicio con el censo congelado: el
  // número que tenía en él quien se va, que conservan sus filas anuladas del
  // libro, y la última fila de ese libro cuando se ejerció (`filas`, 0 si aún
  // no tenía ninguna). Dicen de quién es cada olvido y desde dónde cambia el
  // sorteo («El sorteo, paso a paso», en el README). También con el olvido
  // programado cumplido, porque sus documentos vuelven a publicarse si el día
  // de la DEMO vuelve atrás. Faltan donde no tenía fila, y en los comicios
  // convocados después, donde nombrarían a otra persona.
  //
  // Cita además lo que cambió al tachar su nombre, cada fila con la huella de
  // cómo queda, que ata lo que dice: las actas de la casa y las contribuciones
  // con número público de cada comicio.
  | { tipo: 'olvido'; numeros: Readonly<Record<ComicioId, number>>; filas: Readonly<Record<ComicioId, number>>;
      actas?: readonly FilaCitada[]; contribuciones?: Readonly<Record<ComicioId, readonly FilaCitada[]>> }
  | { tipo: 'convocatoria'; nombre: string }
  // --- Del comicio: las que escribe para sí, con su identificador ---
  // El ámbito, descrito como se lee; con el `nombre` del comicio, si no es el
  // de nacer.
  | { tipo: 'ambito'; comicio: ComicioId; descripcion: string; nombre?: string }
  | { tipo: 'nombre-del-comicio'; comicio: ComicioId; antes: string; ahora: string }
  // El enunciado, como queda; en blanco, retirado.
  | { tipo: 'enunciado'; comicio: ComicioId; texto: string }
  // Las cifras que cambian, como se leen: sin ninguna no hay acta.
  | { tipo: 'configuracion'; comicio: ComicioId; cambios: string }
  // Las tres con que nace, como se leen (`cifrasDeConfig`): de ellas parte cada
  // cambio.
  | { tipo: 'configuracion-al-nacer'; comicio: ComicioId; cifras: string }
  // El compromiso de las cuatro semanas: lo dice el calendario del comicio.
  | { tipo: 'calendario'; comicio: ComicioId }
  // El de la semilla del sorteo: su huella SHA-256, escrita al nacer el
  // comicio, antes de que haya lista ni votos. La semilla se publica al
  // concluir, y quien guardó el registro de cualquier día comprueba con esta
  // acta que es la misma: no se cambió a la vista de la lista.
  | { tipo: 'semilla'; comicio: ComicioId; huella: string }
  // --- Del servicio: el marco, que cada casa anota en su registro ---
  | { tipo: 'marco'; cambios: string };

// Las que un comicio escribe para sí, y sus datos, menos de qué comicio son.
export type ActaDeComicio = Extract<DatosDelActa, { comicio: ComicioId }>;
export type DatosDelActaDeComicio = ActaDeComicio extends infer A ? A extends ActaDeComicio ? Omit<A, 'comicio'> : never : never;

type TipoDeActa = DatosDelActa['tipo'];

// Un acta del registro de una casa: lo que dice, quién la firma (su identidad
// pública), su ordinal y sus horas.
export type Acta = DatosDelActa & {
  // El ordinal del acta en el registro de su casa: el orden en que se firmó.
  n: number;
  // La hora del acta, la que publica el documento.
  fechada: Instante;
  firma: string;
  // Cuándo se escribió, con el reloj real. No se publica. Con el día de la
  // DEMO adelantado queda por detrás de la hora del acta, y desde entonces el
  // reloj de su casa no baja de esa hora. Un acta sin esta marca, como las
  // sembradas, se escribió a la hora que dice.
  escrita?: Instante;
  // La sal de su hoja (`hojaDeLaFila`), al azar al firmarse, que el registro
  // publica. Si un olvido cambia lo que el acta dice, recibe otra y guarda la
  // hoja que tenía (`registroTrasElOlvido`).
  sal?: string;
  hoja?: string;
};

// Las materias de un acta, para filtrar el registro en una auditoría, en el
// orden en que se ofrecen.
export const MATERIAS_DE_ACTA = ['Censo', 'Roles', 'Comicio', 'Servicio', 'Soporte'] as const;
export type MateriaDeActa = typeof MATERIAS_DE_ACTA[number];

// La materia de cada tipo. Con el despliegue de una casa nace un comicio, como
// con la convocatoria. Un tipo nuevo no compila sin su renglón.
export const MATERIA_DEL_ACTA: { readonly [K in TipoDeActa]: MateriaDeActa } = {
  despliegue: 'Comicio', alta: 'Censo', cotejo: 'Censo', codigo: 'Censo', activacion: 'Censo', 'codigo-agotado': 'Censo',
  declinacion: 'Censo', 'vuelta-a-la-cola': 'Censo', cargo: 'Roles', relevo: 'Roles', clave: 'Comicio', 'nombre-de-la-casa': 'Comicio',
  visita: 'Soporte', olvido: 'Censo', convocatoria: 'Comicio', ambito: 'Comicio', 'nombre-del-comicio': 'Comicio', enunciado: 'Comicio',
  configuracion: 'Comicio', 'configuracion-al-nacer': 'Comicio', calendario: 'Comicio', semilla: 'Comicio', marco: 'Servicio'
};

// Las frases de las actas, redactadas una vez: con ellas, `fraseDelActa`
// compone cada acta, y Transparencia y las comprobaciones la releen.
export const actaDelDespliegue = (casa: string, fundador: string): string =>
  `Despliega la casa «${casa}» y asigna el rol Anfitrión a ${fundador}`;
export const ACTA_DEL_ALTA = 'Crea su cuenta de Participante';
export const actaDelCotejo = (nombre: string, vinculo: string): string => `Coteja el vínculo de ${nombre}: ${vinculo}`;
export const actaDeLaCorreccion = (nombre: string, anterior: string, vinculo: string): string =>
  `Corrige el vínculo de ${nombre}: ${anterior} → ${vinculo}`;
export const actaDelCodigo = (nombre: string): string => `Emite código personal para ${nombre}`;
export const ACTA_DE_LA_ACTIVACION = 'Activa su cuenta con su código personal';
export const ACTA_DEL_CODIGO_AGOTADO = 'Agota los intentos de su código personal, que queda anulado: el alta vuelve a la cola';
const actaDeLaDeclinacion = (nombre: string, motivo: string): string => `Declina el alta de ${nombre}: ${motivo}`;
const actaDeLaVueltaALaCola = (nombre: string): string => `Devuelve a la cola el alta de ${nombre}`;
export const actaDelRol = (rol: string, nombre: string): string => `Asigna el rol ${rol} a ${nombre}`;
export const actaDelRelevo = (nombre: string, motivo: string): string => `Releva de la anfitrionía a ${nombre}: ${motivo}`;
const ACTA_DE_LA_CLAVE = 'Renueva la clave de alta';
const actaDelNombreDeLaCasa = (antes: string, ahora: string): string => `Renombra la organización «${antes}» como «${ahora}»`;
const actaDeLaVisita = (casa: string, motivo: string): string => `Inicia la visita a «${casa}»: ${motivo}`;
const ACTA_DEL_FIN_DE_LA_VISITA = 'Finaliza la visita';
export const ACTA_DEL_OLVIDO = 'Ejerce el derecho al olvido';
// Con el censo publicado, el número de quien se va y la última fila del libro:
// «(número 7 del censo, tras la fila 85 del libro)», o «antes de la primera
// fila del libro» si aún no tenía ninguna.
const ANTES_DE_LA_PRIMERA_FILA = 'antes de la primera fila del libro';
const trasLaFila = (fila: string): string => `tras la fila ${fila} del libro`;
const olvidoDelNumero = (numero: string, donde: string): string => `${ACTA_DEL_OLVIDO} (número ${numero} del censo, ${donde})`;
// Lo que cambió, cada cosa con la huella de cómo queda su fila: «el acta 5
// (queda con la huella …)», «la contribución 12 (queda con la huella …)».
// Primero las actas, por su ordinal en el registro que se lee, y después las
// contribuciones, por su número, cada lista de menor a mayor.
interface LoQueCambia extends FilaCitada { que: 'acta' | 'contribucion' }
const unaCosa = (que: string, numero: string, huella: string): string => `${que} ${numero} (queda con la huella ${huella})`;
const queCambia = (cosas: string): string => `; cambia ${cosas}`;
export const actaDelOlvido = (numero: number, fila: number, cambia: readonly LoQueCambia[] = []): string =>
  (numero > 0 ? olvidoDelNumero(String(numero), fila > 0 ? trasLaFila(String(fila)) : ANTES_DE_LA_PRIMERA_FILA) : ACTA_DEL_OLVIDO)
  + (cambia.length ? queCambia(enumeracion(cambia.map(c => unaCosa(c.que === 'acta' ? 'el acta' : 'la contribución', String(c.numero), c.huella)))) : '');
const actaDeLaConvocatoria = (comicio: string): string => `Convoca el comicio «${comicio}»`;
// `declararAmbito` escribe `Declara el ámbito de «X»: …` y el comicio que nace,
// `Declara su ámbito: …`.
export const actaDelAmbitoAlNacer = (ambito: string): string => `Declara su ámbito: ${ambito}`;
export const actaDelAmbito = (comicio: string, ambito: string): string => `Declara el ámbito de «${comicio}»: ${ambito}`;
export const actaDelNombre = (antes: string, ahora: string): string => `Renombra el comicio «${antes}» como «${ahora}»`;
const actaDelEnunciado = (texto: string): string => texto ? `Fija el enunciado: «${texto}»` : 'Retira el enunciado';
export const actaDeLaSemilla = (huella: string): string =>
  `Compromete la semilla del sorteo: su huella SHA-256 es ${huella}`;

// Las que Transparencia busca en el registro publicado, leídas con las mismas
// frases que las escriben (`lectorDe`): la del olvido, con el número del censo
// de quien se fue y lo que cambió, y la que comprometía la semilla, con su
// huella. La del calendario, que se firma con ella, se lee en `calendario.ts`.
const sinAnclas = (lector: RegExp): string => lector.source.slice(1, -1);
// La misma expresión, sin capturar sus grupos, para repetirla dentro de otra.
const sinGrupos = (fuente: string): string => fuente.replace(/(?<!\\)\((?!\?)/g, '(?:');
const LEE_UNA_COSA = lectorDe(unaCosa, 'el acta|la contribución', '\\d+', '[0-9a-f]{64}');
const UNA_COSA = sinGrupos(sinAnclas(LEE_UNA_COSA));
const LEE_EL_NUMERO = lectorDe(olvidoDelNumero, '\\d+',
  `${sinAnclas(lectorDe(trasLaFila, '\\d+'))}|${sinAnclas(lectorDe(() => ANTES_DE_LA_PRIMERA_FILA))}`);
const LEE_EL_OLVIDO = new RegExp(`^(?:${sinAnclas(LEE_EL_NUMERO)}|${sinAnclas(lectorDe(() => ACTA_DEL_OLVIDO))})`
  + `(?:${sinAnclas(lectorDe(queCambia, `${UNA_COSA}(?:(?:, | y )${UNA_COSA})*`))})?$`);
// Lo que dice un acta del olvido: el número de quien se fue y la última fila
// del libro (0, sin censo publicado o sin filas aún), y lo que cambió, con la
// huella de cómo queda cada fila: las actas, por su ordinal en el registro que
// se lee, y las contribuciones, por su número.
interface OlvidoLeido { numero: number; fila: number; actas: Map<number, string>; contribuciones: Map<number, string> }
export function leerActaDelOlvido(accion: string): OlvidoLeido | null {
  const leida = LEE_EL_OLVIDO.exec(accion);
  if (!leida) return null;
  const actas = new Map<number, string>(), contribuciones = new Map<number, string>();
  const cosas = new RegExp(sinAnclas(LEE_UNA_COSA), 'g');
  for (const [, que, numero, huella] of (leida[4] ?? '').matchAll(cosas)) (que === 'el acta' ? actas : contribuciones).set(Number(numero), huella);
  return { numero: leida[1] ? Number(leida[1]) : 0, fila: leida[3] ? Number(leida[3]) : 0, actas, contribuciones };
}
export const LEE_EL_ACTA_DE_LA_SEMILLA = lectorDe(actaDeLaSemilla, '[0-9a-f]{64}');
const actaDeLaConfiguracion = (cambios: string): string => `Actualiza la configuración del comicio: ${cambios}`;
export const actaDeLaConfiguracionAlNacer = (cifras: string): string => `Declara la configuración del comicio: ${cifras}`;
export const actaDelMarco = (cambios: string): string => `Actualiza el marco del servicio: ${cambios}`;

// El registro de un comicio, leído del de su casa en el orden en que se firmó:
//   - todas las actas de la casa, también las anteriores a su convocatoria: sin
//     ellas, su censo no se podría comprobar con sus propios documentos;
//   - las suyas, que llevan su identificador;
//   - las del marco desde su primera acta propia: una anterior solo tocaba a
//     los comicios de entonces.
// El ordinal que publica su documento es la posición en este registro.
export function actasDelComicio(registro: readonly Acta[], comicio: ComicioId): Acta[] {
  let nacido = false;
  return registro.filter(acta => {
    if ('comicio' in acta) {
      if (acta.comicio !== comicio) return false;
      nacido = true;
      return true;
    }
    return acta.tipo !== 'marco' || nacido;
  });
}

// Desde qué comicio se lee un acta, y con qué compromiso: el de su calendario,
// que redacta `actaDelCalendario` con sus fechas. Y, para las actas que cita
// un olvido, el ordinal de cada acta de la casa (su `n`) en el registro que se
// lee, o 0 si no figura en él; sin `ordinalDe`, no cita ninguna.
interface LectorDelRegistro { comicio: ComicioId; compromiso: string; ordinalDe?: (n: number) => number }

// La frase de un acta: lo que se lee en la pantalla y en el documento, que se
// publica y se sella. La del olvido lleva el número que quien se fue tenía en
// el censo del comicio desde el que se lee, si lo tenía, con la última fila de
// su libro; el ordinal en ese registro de cada acta que cambió y el número de
// cada contribución de ese comicio que cambió, cada una con su huella.
export function fraseDelActa(acta: DatosDelActa, lector: LectorDelRegistro): string {
  switch (acta.tipo) {
    case 'despliegue': return actaDelDespliegue(acta.casa, acta.fundador);
    case 'alta': return ACTA_DEL_ALTA;
    case 'cotejo': return acta.anterior === undefined ? actaDelCotejo(acta.sujeto, acta.vinculo)
      : actaDeLaCorreccion(acta.sujeto, acta.anterior, acta.vinculo);
    case 'codigo': return actaDelCodigo(acta.sujeto);
    case 'activacion': return ACTA_DE_LA_ACTIVACION;
    case 'codigo-agotado': return ACTA_DEL_CODIGO_AGOTADO;
    case 'declinacion': return actaDeLaDeclinacion(acta.sujeto, acta.motivo);
    case 'vuelta-a-la-cola': return actaDeLaVueltaALaCola(acta.sujeto);
    case 'cargo': return actaDelRol(acta.rol, acta.sujeto);
    case 'relevo': return actaDelRelevo(acta.sujeto, acta.motivo);
    case 'clave': return ACTA_DE_LA_CLAVE;
    case 'nombre-de-la-casa': return actaDelNombreDeLaCasa(acta.antes, acta.ahora);
    case 'visita': return acta.casa === undefined ? ACTA_DEL_FIN_DE_LA_VISITA : actaDeLaVisita(acta.casa, acta.motivo);
    case 'olvido': {
      const citas = (que: LoQueCambia['que'], filas: readonly FilaCitada[] = [], leida = (numero: number) => numero): LoQueCambia[] =>
        filas.map(f => ({ que, numero: leida(f.numero), huella: f.huella })).filter(c => c.numero > 0).sort((a, b) => a.numero - b.numero);
      return actaDelOlvido(numeroDelOlvido(acta, lector.comicio), acta.filas[lector.comicio] ?? 0,
        [...citas('acta', acta.actas, n => lector.ordinalDe?.(n) ?? 0), ...citas('contribucion', acta.contribuciones?.[lector.comicio])]);
    }
    case 'convocatoria': return actaDeLaConvocatoria(acta.nombre);
    case 'ambito': return acta.nombre === undefined ? actaDelAmbitoAlNacer(acta.descripcion) : actaDelAmbito(acta.nombre, acta.descripcion);
    case 'nombre-del-comicio': return actaDelNombre(acta.antes, acta.ahora);
    case 'enunciado': return actaDelEnunciado(acta.texto);
    case 'configuracion': return actaDeLaConfiguracion(acta.cambios);
    case 'configuracion-al-nacer': return actaDeLaConfiguracionAlNacer(acta.cifras);
    case 'calendario': return lector.compromiso;
    case 'semilla': return actaDeLaSemilla(acta.huella);
    case 'marco': return actaDelMarco(acta.cambios);
  }
}

// La fila de un acta como la publica un registro, con su frase: la que resume
// su hoja (`hojaDeLaFila`).
export const filaDelActa = (acta: Acta, frase: string): string[] =>
  [fechaDelDocumento(acta.fechada), horaDelDocumento(acta.fechada), acta.firma, frase];

// Y su hoja (`hojaDeLaFila`): la que guardó cuando un olvido la cambió o, si
// ninguno la ha cambiado, la de esa fila con su sal. Un acta sin sal (solo las
// fabrica una comprobación) cuenta con la vacía.
export const hojaDelActa = (acta: Acta, fila: readonly string[]): string => acta.hoja ?? hojaDeLaFila(acta.sal ?? '', fila);

// El sello de un registro en un hito de su comicio (`SelloDelRegistro`):
// cuántas actas llevaba antes, por su hora, que no retrocede, y el eslabón de
// la última.
export function selloDelRegistro(registro: readonly { readonly fechada: Instante; readonly eslabon: string }[], hito: Instante): SelloDelRegistro {
  const antes = registro.filter(a => a.fechada < hito);
  return { actas: antes.length, eslabon: antes.at(-1)?.eslabon ?? '' };
}

// El acta con que un comicio comprometió su semilla, en su registro (el que
// lee `actasDelComicio`), con su ordinal en él, que es el que publica su
// documento; o null, si no la tiene.
export function compromisoDeLaSemilla(registro: readonly Acta[]): { acta: Acta & { tipo: 'semilla' }; ordinal: number } | null {
  const i = registro.findIndex(a => a.tipo === 'semilla');
  return i < 0 ? null : { acta: registro[i] as Acta & { tipo: 'semilla' }, ordinal: i + 1 };
}

// El número que un acta del olvido lleva en un comicio, o 0 si es otra acta o
// en él va sin número.
export const numeroDelOlvido = (acta: DatosDelActa, comicio: ComicioId): number =>
  acta.tipo === 'olvido' && Object.hasOwn(acta.numeros, comicio) ? acta.numeros[comicio] : 0;

// Desde cuándo espera cada alta de la cola, por el nombre de su titular: el
// acta de su alta o la de su última vuelta a la cola, tras declinarse o con los
// intentos de su código agotados.
export const esperaEnLaCola = (registro: readonly Acta[]): Map<string, Instante> => new Map(registro.flatMap((a): [string, Instante][] =>
  a.tipo === 'alta' || a.tipo === 'codigo-agotado' ? [[a.firma, a.fechada]] : a.tipo === 'vuelta-a-la-cola' ? [[a.sujeto, a.fechada]] : []));

// Las actas que conciernen a una persona en el registro de su casa, para
// decírselas en su Inicio (`actasQueMeConciernen`):
//   - las que la nombran: su cargo (salvo el de Técnico, que la saca de la
//     casa y de su Inicio), su relevo de la anfitrionía, la corrección de su
//     vínculo y la vuelta de su alta a la cola;
//   - de cada comicio que la deja fuera por nombre (`excluidaDe`), la última
//     que declaró su ámbito, que es la que lo dice;
//   - por su cargo: al Gestor, que reparte la clave de alta, cada renovación
//     desde que lo es; al Anfitrión, de cada cifra con que un comicio abierto
//     de la casa se sale del marco (`fueraDelMarco`), la que la dejó fuera
//     (`elMarcoQueLaDejaFuera`);
//   - y a quien lee la casa (`lee`), el fin de cada visita de soporte: la casa
//     la ve mientras dura, y cada cual la lee después, la viera o no, con su
//     motivo y lo que el Técnico firmó en ella (`laVisitaQueCierra`).
// En el orden del registro. Las que firma ella misma no: ya las sabe.
export type ActaQueConcierne = Acta & { tipo: 'cargo' | 'relevo' | 'cotejo' | 'vuelta-a-la-cola' | 'clave' | 'ambito' | 'marco' | 'visita' };
export function actasQueConciernen(registro: readonly Acta[], nombre: string, rol: Rol,
  { excluidaDe = [], fueraDelMarco = [], lee = false }: { excluidaDe?: readonly ComicioId[]; fueraDelMarco?: readonly string[]; lee?: boolean } = {}): ActaQueConcierne[] {
  const ultima = (cumple: (a: Acta) => boolean): Acta | undefined => [...registro].reverse().find(cumple);
  const gestorDesde = rol === 'Gestor' ? ultima(a => a.tipo === 'cargo' && a.sujeto === nombre)?.n ?? 0 : Infinity;
  const ultimas = new Set<Acta | undefined>([
    ...excluidaDe.map(id => ultima(a => a.tipo === 'ambito' && a.comicio === id)),
    ...(rol === 'Anfitrión' ? fueraDelMarco.map(motivo => elMarcoQueLaDejaFuera(registro, motivo)) : [])
  ]);
  return registro.filter((a): a is ActaQueConcierne => a.firma !== nombre
    && (ultimas.has(a) || (a.tipo === 'clave' && a.n > gestorDesde) || (lee && finDeVisita(a)) || laNombra(a, nombre)));
}

// El acta que deja fuera del marco una cifra: la última que movió su margen
// (`mueveSuMargen`). Si dos cifras se salen por actas distintas, el aviso de
// cada una dice la suya y no la de la otra.
export const elMarcoQueLaDejaFuera = (registro: readonly Acta[], motivo: string): Acta | undefined =>
  [...registro].reverse().find(a => a.tipo === 'marco' && mueveSuMargen(a.cambios, [motivo]));

const finDeVisita = (acta: DatosDelActa): boolean => acta.tipo === 'visita' && acta.casa === undefined;

// Si un acta que concierne a alguien solo la firma el personal del servicio,
// siga o no en él quien la firmó: la visita, el relevo de la anfitrionía, el
// cargo de Anfitrión y el marco. Quien se queja de una escribe a la Dirección
// (`actasQueMeConciernen`).
export const laFirmaElPersonal = (acta: DatosDelActa): boolean =>
  acta.tipo === 'visita' || acta.tipo === 'relevo' || acta.tipo === 'marco' || (acta.tipo === 'cargo' && acta.rol === 'Anfitrión');

// La visita que cierra un acta de salida: su entrada, que es la última que el
// mismo Técnico firmó antes en el registro de la casa, y las actas que firmó
// entre una y otra, que son lo que hizo en ella. Sin entrada (no es una salida,
// o el registro no la tiene), null.
export function laVisitaQueCierra(registro: readonly Acta[], salida: Acta): { entrada: Acta & { tipo: 'visita'; casa: string }; firmadas: Acta[] } | null {
  if (!finDeVisita(salida)) return null;
  const antes = registro.filter(a => a.n < salida.n && a.firma === salida.firma);
  const entrada = [...antes].reverse().find((a): a is Acta & { tipo: 'visita'; casa: string } => a.tipo === 'visita' && a.casa !== undefined);
  return entrada ? { entrada, firmadas: antes.filter(a => a.n > entrada.n) } : null;
}

// El cargo que deja quien vuelve a Participante: el último que consta en el
// registro antes de esa acta. Si el acta no es esa vuelta, o el registro no
// recoge el nombramiento (el fundador nace Anfitrión), null.
export function cargoQueDeja(registro: readonly Acta[], acta: Acta): Rol | null {
  if (acta.tipo !== 'cargo' || acta.rol !== 'Participante') return null;
  const previo = registro.flatMap(a => a.n < acta.n && a.tipo === 'cargo' && a.sujeto === acta.sujeto ? [a.rol] : []).at(-1);
  return previo && previo !== 'Participante' ? previo : null;
}

// Si un acta nombra a alguien como su `sujeto` y le cambia algo que deba
// saber.
function laNombra(acta: DatosDelActa, nombre: string): boolean {
  switch (acta.tipo) {
    case 'cargo': return acta.sujeto === nombre && acta.rol !== 'Técnico';
    case 'cotejo': return acta.sujeto === nombre && acta.anterior !== undefined;
    case 'relevo':
    case 'vuelta-a-la-cola': return acta.sujeto === nombre;
    default: return false;
  }
}

// Un acta más en el registro de una casa: fechada en `fechada`, escrita con el
// reloj real en `escrita` y con su sal.
export const conActa = (registro: readonly Acta[], firma: string, datos: DatosDelActa,
  fechada: Instante, escrita: Instante, sal: string): Acta[] =>
  [...registro, { ...datos, n: siguienteOrdinal(registro.map(a => a.n)), fechada, firma, escrita, sal }];

// Lo que el derecho al olvido no tacha de un acta, porque no es texto libre:
// el tipo, el rol de un cargo, el identificador del comicio, la huella de la
// semilla, la sal y la hoja. La firma tampoco se tacha: se sustituye.
const NO_ES_TEXTO: ReadonlySet<string> = new Set(['tipo', 'rol', 'comicio', 'huella', 'firma', 'sal', 'hoja']);

// Un acta sin el nombre de quien se va: `tachar` lo saca de cada texto, y la
// suya queda firmada por `marca`.
export function actaTrasElOlvido(acta: Acta, nombre: string, marca: string, tachar: (texto: string) => string): Acta {
  const queda = Object.fromEntries(Object.entries(acta).map(([campo, valor]) =>
    [campo, typeof valor === 'string' && !NO_ES_TEXTO.has(campo) ? tachar(valor) : valor])) as Acta;
  return { ...queda, firma: acta.firma === nombre ? marca : acta.firma };
}
