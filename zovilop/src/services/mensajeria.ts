// Reglas del correo interno: quién lee qué, qué es nuevo y por qué no
// sale un mensaje o un aviso de la casa.
//
// Sin Angular: el servicio reúne los mensajes y este módulo decide qué se ve y,
// sobre todo, qué no: el correo de otra casa (incluida la denuncia) y, para el
// Técnico, lo que se dice dentro de una casa. Lo comprueba `reglas`, sin
// navegador.
import { caracteresDe, enRenglones } from './texto.ts';
import { esDelServicio, esRolDeCasa } from './roles.ts';
import { FIRMA_DEL_SERVICIO, IDENTIDAD_OLVIDADA, esGrupo } from './tipos.ts';
import type { MensajeServido, GrupoDelDirectorio, Mensaje, MotivoSinAvisar, Parte, Rol } from './tipos.ts';

// El nombre con que entra, firma y recibe su correo el Propietario del
// servicio: en el directorio, la última instancia, y a quien se lleva una queja
// sobre un Técnico.
export const DIRECCION_SERVICIO = 'Dirección de Zovilop';

// Quién lee lo que se escribe a `para`, dicho dentro de una frase («Solo lo
// leeréis tú y …»): cada buzón es de su titular (`correoDeCasa`,
// `correoDelServicio`), y el de la Dirección, que no es una persona, lleva su
// artículo.
export const quienLoLee = (para: string): string =>
  para === DIRECCION_SERVICIO ? `la ${DIRECCION_SERVICIO}` : para;

// El rótulo del correo del propio servicio, entre su personal: el Técnico sin
// visita tiene su cuenta en una casa, pero no es de ella. Es el nombre del
// servicio, el que firma sus actas (`FIRMA_DEL_SERVICIO`).
export const ROTULO_DEL_SERVICIO = FIRMA_DEL_SERVICIO;

// Tope de un mensaje, en caracteres (`caracteresDe`), en el redactor y en el
// servicio.
export const LARGO_DE_UN_MENSAJE = 500;

// ---- Los avisos de la casa ----
//
// De qué trata cada uno (`AvisoDeLaCasa`): de toda la casa, del comicio de la
// sesión o de sus Referentes. Lo publica quien administra la casa
// (`motivoSinAdministrar`), y el cuerpo va como el de un mensaje
// (`enRenglones`), con su tope.
export type AlcanceDelAviso = 'casa' | 'comicio' | 'referentes';

export function motivoSinAvisar(administra: 'sin-alcance' | 'sin-activar' | null, cuerpo: string, alcance: AlcanceDelAviso,
  comicio: { clasificado: boolean } | null): MotivoSinAvisar | null {
  if (administra) return administra;
  const texto = enRenglones(cuerpo);
  if (!texto) return 'vacio';
  if (caracteresDe(texto) > LARGO_DE_UN_MENSAJE) return 'largo';
  if (alcance !== 'casa' && !comicio) return 'sin-comicio';
  if (alcance === 'referentes' && !comicio?.clasificado) return 'sin-clasificacion';
  return null;
}

const recientesPrimero = <M extends MensajeServido>(filas: readonly M[]): M[] =>
  [...filas].sort((a, b) => b.enviado - a.enviado);

const suyo = (yo: string) => (m: MensajeServido): boolean => m.para === yo || m.de === yo;

// Los dos correos reciben sus filas como función y solo las piden si quien mira
// puede leerlas.
//
// El correo de todas las casas, para el personal del servicio: de cada una,
// solo lo que envía o recibe quien mira. Dirigir el servicio no da a leer lo
// que se dice dentro de una casa ni lo que una casa escribe a un Técnico.
export function correoDelServicio<M extends MensajeServido>(rol: Rol | null, yo: string, filas: () => readonly M[]): M[] {
  if (!esDelServicio(rol)) return [];
  return recientesPrimero(filas().filter(suyo(yo)));
}

// El correo de un miembro: el de su casa, que guarda cada conversación suya
// sea cual sea el comicio por el que entre. Solo lo que envía o recibe.
export function correoDeCasa<M extends MensajeServido>(rol: Rol | null, yo: string, filas: () => readonly M[]): M[] {
  if (!esRolDeCasa(rol)) return [];
  return recientesPrimero(filas().filter(suyo(yo)));
}

// Recibidos: lo dirigido a quien mira.
export const buzonDe = <M extends MensajeServido>(yo: string, correo: readonly M[]): M[] => correo.filter(m => m.para === yo);

// Lo leído se guarda por cuenta, con el alcance del buzón: la casa para un
// miembro, el servicio entero para Dirección y Técnico. Sin su cargo en la
// casa, porque el buzón es el mismo: quien cambia de cargo no vuelve a ver como
// nuevo lo que ya leyó. De quién es cada marca y con qué alcance son campos
// suyos (`MarcaDeLectura`).
export const ALCANCE_DEL_SERVICIO = 'servicio';
export interface BuzonLeido { de: string; alcance: string }
export const buzonLeido = (yo: string, rol: Rol, casa: string): BuzonLeido =>
  ({ de: yo, alcance: esDelServicio(rol) ? ALCANCE_DEL_SERVICIO : casa });
export const esDeEseBuzon = (buzon: BuzonLeido) => (marca: BuzonLeido): boolean =>
  marca.de === buzon.de && marca.alcance === buzon.alcance;

// Cada parte de un mensaje, como se guarda: quien es del personal del servicio
// al escribirse lo escribe o lo recibe como tal, esté donde esté; los demás,
// como miembros de la casa de la conversación.
export const comoParte = (nombre: string, delPersonal: boolean): Parte =>
  delPersonal ? { personal: nombre } : { miembro: nombre };
export const esDelPersonal = (parte: Parte): parte is { personal: string } => 'personal' in parte;
export const nombreDeLaParte = (parte: Parte): string => esDelPersonal(parte) ? parte.personal : parte.miembro;

// Si un mensaje va entre el personal del servicio: lo que eran sus dos partes
// al escribirse, que un relevo o un nombramiento no cambian. Ese correo no es de
// ninguna casa: lo guarda el servicio.
export const entreElPersonal = (m: Pick<Mensaje, 'de' | 'para'>): boolean => esDelPersonal(m.de) && esDelPersonal(m.para);

// Un mensaje como lo leen los buzones y estas reglas: cada parte, por su
// nombre.
export const mensajeServido = (m: Mensaje): MensajeServido => ({
  id: m.id, de: nombreDeLaParte(m.de), para: nombreDeLaParte(m.para), grupo: m.grupo, cuerpo: m.cuerpo, enviado: m.enviado,
  ...(m.escrita === undefined ? {} : { escrita: m.escrita }), ...(m.respondeA === undefined ? {} : { respondeA: m.respondeA })
});

// Marca de lectura: la hora del mensaje más reciente visto, no la del reloj, que
// en la DEMO se mueve y daría por nuevo lo ya leído.
export const marcaDeLectura = (buzon: readonly MensajeServido[]): number =>
  buzon.reduce((hasta, m) => Math.max(hasta, m.enviado), 0);

// Nuevo: escrito en la DEMO (`escrita`), después de la última lectura y por
// otra persona. Lo sembrado es la historia de la casa, y llega leído.
export const esNuevo = (m: Pick<MensajeServido, 'enviado' | 'escrita' | 'de'>, leidoHasta: number, yo: string): boolean =>
  m.escrita !== undefined && m.enviado > leidoHasta && m.de !== yo;

export const nuevosDesde = (buzon: readonly MensajeServido[], leidoHasta: number, yo: string): number =>
  buzon.filter(m => esNuevo(m, leidoHasta, yo)).length;

// El grupo del directorio de cada rol.
export const GRUPO_DEL_ROL: Readonly<Record<Rol, GrupoDelDirectorio>> = {
  Propietario: 'propietario', 'Técnico': 'tecnicos', 'Anfitrión': 'anfitrion', Gestor: 'gestores', Participante: 'participantes'
};

// El canal de un mensaje es el grupo de una de sus dos partes, por este orden:
//   - el que propone la pantalla (el de la pestaña, o el del mensaje que se
//     contesta), si es de una de ellas;
//   - el de quien lo recibe;
//   - si no se le conoce puesto, o si solo participa y le contesta el personal
//     del servicio, el de quien escribe: el de los Participantes es entre
//     miembros de la casa, y el personal no lo es.
// Así el buzón no rotula una conversación con un grupo ajeno a las dos.
export function canalDeLaConversacion(propuesto: string, remitente: readonly Rol[],
  destinatario: readonly Rol[]): GrupoDelDirectorio {
  const grupos = [...destinatario, ...remitente].map(r => GRUPO_DEL_ROL[r]);
  if (esGrupo(propuesto) && grupos.includes(propuesto)) return propuesto;
  const suyo = remitente.some(esDelServicio) ? grupos.find(g => g !== 'participantes') : grupos[0];
  return suyo ?? 'participantes';
}

// La casa donde se guarda una conversación, tal como la ve el servicio, y si
// allí puede leerla el destinatario: lo guardado en una casa lo leen sus
// miembros (`correoDeCasa`) y el personal del servicio (`correoDelServicio`).
export interface CasaDeLaConversacion {
  deMiCasa: boolean;           // es la casa de quien escribe
  destinoEnLaCasa: boolean;    // quien lo recibe tiene fila en el censo de esa casa
  destinoDelServicio: boolean; // o es la Dirección, o Técnico en alguna casa
  cotejado: boolean;           // quien escribe tiene allí la cuenta cotejada
  destinoCoteja: boolean;      // quien lo recibe coteja en esa casa: Gestor o Anfitrión
  destinoParticipa: boolean;   // quien lo recibe solo participa en esa casa, sin cargo
  leEscribio: boolean;         // quien lo recibe ya escribió a quien escribe, en esa casa
}

// Por qué no sale un mensaje interno (`motivoSinEnviar`).
export type MotivoSinEnviar =
  | 'sin-sesion'           // nadie lo firmaría
  | 'vacio'
  | 'largo'                // pasa del tope (`LARGO_DE_UN_MENSAJE`)
  | 'a-uno-mismo'          // en recibidos parecería de otra persona
  | 'a-quien-ya-no-esta'   // una identidad olvidada ya no tiene buzón
  | 'casa-inexistente'     // la conversación no tiene dónde guardarse
  | 'otra-casa'            // un miembro escribe en su casa, se entre por el comicio que se entre
  | 'a-quien-no-lo-leeria' // quien lo recibe no es de esa casa ni del servicio
  | 'sin-iniciar'          // el personal del servicio no abre conversación con un Participante
  | 'sin-cotejar';         // sin cotejo, a quien no coteja ni es del servicio ni le escribió

// Por qué no saldría un mensaje, o null si sale. Un `rol` null significa que no
// hay sesión; una `casa` null, que la conversación no tiene casa donde
// guardarse: no existe, o quien escribe no está en ninguna ni dice cuál. Se
// mira primero quién firma y después, en el orden del redactor, lo escrito y,
// con `motivoSinDestino`, a quién y dónde.
//
// La mensajería no se apaga: es el canal de denuncia, y no es una casilla de la
// configuración de un comicio ni del marco del servicio.
export function motivoSinEnviar(para: string, cuerpo: string, yo: string, rol: Rol | null,
  casa: CasaDeLaConversacion | null): MotivoSinEnviar | null {
  // Sin sesión no hay remitente: saldría firmado por nadie (`NADIE`).
  if (rol === null) return 'sin-sesion';
  // Como se guardaría (`enRenglones`): vacío también si solo lleva lo que no
  // se ve, y lo que no se ve no cuenta para el tope.
  const texto = enRenglones(cuerpo);
  if (!texto) return 'vacio';
  if (caracteresDe(texto) > LARGO_DE_UN_MENSAJE) return 'largo';
  return motivoSinDestino(para, yo, rol, casa);
}

// Los motivos que no dependen de lo escrito.
export type MotivoSinDestino = Exclude<MotivoSinEnviar, 'vacio' | 'largo'>;

// Por qué no le llegaría a `para` un mensaje desde esa casa, diga lo que diga,
// o null si le llega: se puede preguntar antes de escribirlo. Se mira a
// quién y dónde; al final, si allí lo leería quien lo recibe y, sin cotejo, si
// puede escribirle. El personal del servicio escribe desde cualquier casa y no
// pasa por el cotejo, pero a quien solo participa no le escribe primero.
export function motivoSinDestino(para: string, yo: string, rol: Rol | null,
  casa: CasaDeLaConversacion | null): MotivoSinDestino | null {
  if (rol === null) return 'sin-sesion';
  // Un mensaje a la propia cuenta aparecería en recibidos como si fuera de otra
  // persona.
  if (para === yo) return 'a-uno-mismo';
  // Una identidad olvidada ya no tiene buzón: su correo se quedó en los de los
  // demás, sin su nombre (`correoTrasElOlvido`).
  if (para === IDENTIDAD_OLVIDADA) return 'a-quien-ya-no-esta';
  if (!casa) return 'casa-inexistente';
  if (esRolDeCasa(rol) && !casa.deMiCasa) return 'otra-casa';
  // Un nombre mal escrito, o de alguien de otra casa, no lo leería nadie: el
  // mensaje se daría por enviado sin llegar.
  if (!casa.destinoEnLaCasa && !casa.destinoDelServicio) return 'a-quien-no-lo-leeria';
  // El personal del servicio se dirige a una casa por sus responsables, que la
  // administran y cotejan sus altas; a quien solo participa le contesta, si le
  // escribió. Quien gestiona el servicio no abre conversación con quien vota.
  if (esDelServicio(rol) && casa.destinoParticipa && !casa.leEscribio) return 'sin-iniciar';
  // Sin cotejo, la cuenta puede ser un alta inventada con la clave, que no es
  // secreta, o una que se declinó. Escribe a quien coteja en la casa y al
  // servicio, que resuelven su caso o reciben su denuncia, y contesta a quien le
  // escribió; al resto de la casa, no.
  if (esRolDeCasa(rol) && !casa.cotejado && !casa.destinoCoteja && !casa.destinoDelServicio
    && !casa.leEscribio) return 'sin-cotejar';
  return null;
}
