// Las formas que se guardan y viajan: una contribución, un acta, un comicio,
// una casa, una cuenta con su alta.
//
// Fuera de `polivoz.service.ts` para que nombrarlas no obligue a importar el
// servicio con Angular. Van con sus constantes y con lo justo para leerlas
// (`ROLES`, `textoDe`): las decisiones están en `reglas.ts` y otros módulos, y
// los cálculos, en `nucleo.ts`. El servicio las reexporta para las pantallas.
import type { Acta, ActaQueConcierne, MateriaDeActa } from './actas.ts';
import type { CalendarioComicio } from './calendario.ts';
import type { Ambito, Censado, Fase, FilaDelLibro, Instante, Marco, ConfigDelComicio, Votos } from './reglas.ts';
import type { Liquidacion } from './factura.ts';

// Un identificador con la marca de su entidad. Los de las casas y los de los
// comicios son ordinales que coinciden (la primera casa y su primer comicio son
// el «1»): con su marca, pasar un comicio donde se espera una casa no compila.
// Lo que llega de fuera como texto (una dirección, un fichero) se busca antes
// en el almacén, y de ahí sale ya con su marca.
type Id<M extends string> = string & { readonly marca: M };
export type CasaId = Id<'casa'>;
export type ComicioId = Id<'comicio'>;

// Un fichero que la pantalla descarga (`ui/descarga.ts`): lo que lleva, de qué
// tipo es y cómo se llama.
export interface Fichero {
  readonly contenido: string;
  readonly tipo: string;
  readonly nombre: string;
}

// Lo que se guarda de una contribución, según su `estado`: vigente, con su
// texto y quien la firma, o retirada por un derecho al olvido con la lista ya
// congelada. La retirada conserva su identificador y su número, pero no el
// texto ni la firma, y guarda la fila estable del censo de quien la firmó, como
// una fila anulada del libro (`FilaDelLibro`, `indiceDelCenso`). Sin votos: el
// recuento se deriva del libro (`_contribucionesNumeradas`). El rótulo de la
// retirada lo pone quien la pinta o escribe su documento (`TEXTO_RETIRADO`).
//
// Las dos guardan su hoja (`hojaDeLaFila`), que es la huella del nombre de
// quien firmó y del texto, con su sal. Es lo que la lista congelada compromete
// de ellas. La vigente guarda también la sal. Si un olvido le tacha un nombre,
// la hoja sigue siendo la de lo que se firmó, y la sal es otra, con la que la
// cita el acta del olvido; o ninguna, si la tachó antes de tener número con que
// citarla (`contribucionesTrasElOlvido`).
export type Contribucion = { id: string; firmada: Instante; hoja: string } & (
  | { estado: 'vigente'; firmante: string; texto: string; sal?: string }
  | { estado: 'retirada'; fila?: number });

// Lo que ocupa el sitio de una contribución retirada con la lista congelada, y
// lo que se lee de cualquiera: su texto y su firma, o los rótulos de la
// retirada. Así las escriben los documentos y las sirve el servicio.
export const TEXTO_RETIRADO = '[Retirada por su autor]';
export const textoDe = (c: Contribucion): string => c.estado === 'vigente' ? c.texto : TEXTO_RETIRADO;
export const firmanteDe = (c: Contribucion): string => c.estado === 'vigente' ? c.firmante : IDENTIDAD_OLVIDADA;

// Quién firma una fila del libro, en la forma que recibe `numeroEnElCenso`: su
// nombre o, en la anulada, la identidad olvidada con su fila estable.
export const firmaDeLaFila = (f: FilaDelLibro): { nombre: string; filaOlvidada?: number } =>
  f.tipo === 'anulado' ? { nombre: IDENTIDAD_OLVIDADA, filaOlvidada: f.fila } : { nombre: f.votante };
// Lo mismo de una contribución como se sirve: su firma y, en la retirada, la
// fila que tenía.
export const firmaDeLaContribucion = (p: Pick<ContribucionServida, 'firmante' | 'filaOlvidada'>): { nombre: string; filaOlvidada?: number } =>
  ({ nombre: p.firmante, filaOlvidada: p.filaOlvidada });

// Una contribución como se sirve, con los campos de la guardada: el número
// público como identificador, el texto y la firma que se leen (los de la
// retirada, sus rótulos) y lo que se recalcula del libro (sus votos y sus
// apariciones).
export interface ContribucionServida extends Votos {
  id: string;
  texto: string;
  firmante: string; // su nombre; en una retirada, el rótulo
  retirada?: boolean; // texto y firma retirados por derecho al olvido; el número permanece
  // Fila estable del censo de quien la firmó, si se retiró.
  filaOlvidada?: number;
  // En cuántos duelos salió, votados o no.
  vistas?: number;
  propia?: boolean;
}

// Una fila del censo numerado, como se sirve. La actividad, si firmó y cuántos
// votos dio, solo llega con los resultados (`participantes`).
export interface FilaDelCenso {
  id: number;
  // La fila estable, la de `indiceDelCenso`: el `id` cambia con el barajado.
  fila: number;
  nombre: string;
  vinculo: string;
  firmo?: boolean;
  votosDados?: number;
}

// Una fila del censo de la casa (`censoDeLaCasa`), sin número: no es un censo
// publicable. Con la cuenta de cada cual; su código, solo si puede verlo
// quien la recibe (`sinSecreto`).
export interface FilaDeLaCasa {
  nombre: string;
  vinculo: string;
  vinculoDeclarado?: string;
  cuenta: CuentaServida;
}

// La fila de una persona en el censo del servicio (`censoDelServicio`): una por
// persona y casa, con la casa y su nombre.
export type FilaDelServicio = Omit<FilaDeLaCasa, 'vinculoDeclarado'> & { casa: CasaId; organizacion: string };

// Una persona de la pestaña de Participantes del directorio. El estado de su
// alta solo se sirve a quien coteja en la casa, que también escribe a las
// personas sin cotejar.
export interface FilaDelDirectorio {
  nombre: string;
  vinculo: string;
  vinculoDeclarado?: string;
  estado?: EstadoDelAlta;
}

// Un acta que otro firmó en el registro de la casa y concierne a quien mira
// (`actasQueMeConciernen`), con lo que la explica: el comicio que excluye a
// quien mira; en la del marco, los comicios abiertos de la casa que deja fuera
// y en qué; en la del fin de una visita, su entrada (desde cuándo y por qué) y
// lo que el Técnico firmó mientras duraba. Y a quién escribir si algo no le
// cuadra, por su grupo del directorio, o null si no hay nadie.
export interface ActaQueMeConcierne {
  acta: ActaQueConcierne;
  // Si el registro del comicio de la sesión la lleva (`actasDelComicio`): la
  // del ámbito de otro comicio de la casa solo está en el suyo.
  enEsteRegistro: boolean;
  comicio?: string;
  fuera?: readonly { comicio: string; motivos: readonly string[] }[];
  visita?: { desde: Instante; motivo: string; firmadas: readonly string[] };
  // Al volver a Participante, el cargo que deja, si consta en el registro.
  cargoQueDeja?: Rol;
  escribir: { para: string; grupo: GrupoDelDirectorio } | null;
}

// Un acta del registro de un comicio como se sirve: lo que publica su
// documento (su ordinal, su hora, quién la firma y su frase, compuesta al
// servirla) y su materia. Lo guardado es un `Acta` (`actas.ts`).
export interface ActaServida {
  id: string;
  // La hora del acta, la que publica el documento.
  fechada: Instante;
  actor: string;  // identidad pública del responsable
  accion: string; // descripción del acto
  materia: MateriaDeActa;
  // Lo que la encadena (`hojaDeLaFila`, `eslabonDeLaHoja`): su sal, su hoja y
  // su eslabón en este registro.
  sal: string;
  hoja: string;
  eslabon: string;
}

// El sello del registro de un comicio en un hito: cuántas actas llevaba, al
// menos las de su nacimiento, y el eslabón de la última. Lo escriben la
// congelación y el cierre, y con él se comprueba después que lo de antes sigue
// igual.
export interface SelloDelRegistro { actas: number; eslabon: string }

export interface ActividadPropia {
  votosDados: number;
  firmadas: number;
}

// Los grupos del directorio de Comunicación, en el orden de la cadena de
// confianza, de arriba abajo. Cada mensaje lleva el de su conversación
// (`canalDeLaConversacion`).
export const GRUPOS_DEL_DIRECTORIO = ['propietario', 'tecnicos', 'anfitrion', 'gestores', 'participantes'] as const;
export type GrupoDelDirectorio = typeof GRUPOS_DEL_DIRECTORIO[number];

export const esGrupo = (f: string | null | undefined): f is GrupoDelDirectorio =>
  (GRUPOS_DEL_DIRECTORIO as readonly string[]).includes(f ?? '');

// Cada parte de un mensaje, quien lo escribe y quien lo recibe, y en calidad
// de qué: como miembro de la casa de la conversación o como personal del
// servicio. Es lo que era al escribirse, no lo que diga hoy su rol, que un
// nombramiento o un relevo cambian: de ello dependen dónde se guarda el mensaje
// y lo que tacha el olvido (`entreElPersonal`).
export type Parte = { miembro: string } | { personal: string };

// Un mensaje interno entre roles (canal de contacto y de denuncia, Apéndice F.6
// del diseño), como se guarda: en el correo de su casa o, si se lo cruzan dos
// del personal, en el del servicio.
export interface Mensaje {
  id: string;
  de: Parte;
  para: Parte;
  grupo: GrupoDelDirectorio;   // el de su conversación, el de una de sus dos partes
  cuerpo: string;
  enviado: Instante;
  // La hora real en que se escribió, como en las actas y los avisos: los
  // sembrados no la llevan, y el buzón los da por leídos.
  escrita?: Instante;
  // El mensaje al que contesta, si se escribió con «Responder»: el buzón lo
  // cita, como el redactor. Por su identificador y no por su texto, para que
  // el olvido, que tacha un nombre en el original, alcance también la cita.
  respondeA?: string;
}

// Un mensaje como se sirve a los buzones (`mensajeServido`): el guardado, con
// cada parte por su nombre.
export interface MensajeServido extends Omit<Mensaje, 'de' | 'para'> {
  de: string;    // identidad pública de quien lo escribe
  para: string;  // nombre de quien lo recibe
}

// La visita del Técnico a una casa, visible para la casa mientras dura, con el
// motivo que recoge su acta de entrada. Solo la hace el Técnico, a un comicio
// que existe, y dice por qué, salvo si cambia de comicio en la misma casa.
export interface VisitaDeSoporte { tecnico: string; desde: Instante; motivo: string }
export type MotivoSinVisitar = 'sin-alcance' | 'comicio-inexistente'
  | 'sin-motivo'      // la casa ve por qué entra: sin motivo no se abre la visita
  | 'motivo-largo';   // breve, como el de declinar un alta o relevar

// Un aviso de la casa: lo que su Anfitrión dice a todos a la vez, firmado y
// fechado, como en un tablón. Puede tratar de toda la casa (`comicio` null) o
// de uno de sus comicios y, concluido este con clasificación, ser la respuesta
// de la casa a sus Referentes (`referentes`): qué hará con lo que más consenso
// reunió. No es un acta: no cambia nada de nadie. `escrita`, como en las actas,
// la hora real en que se publicó; los sembrados no la llevan, y el Inicio los
// da por leídos.
export interface AvisoDeLaCasa {
  id: string;
  firma: string;
  enviado: Instante;
  cuerpo: string;
  comicio: ComicioId | null;
  referentes: boolean;
  escrita?: Instante;
}
// Un aviso como se sirve a la casa: con el nombre de hoy del comicio de que
// trata, si trata de uno.
export interface AvisoServido extends AvisoDeLaCasa { sobre: string | null }
// Por qué no sale un aviso: quién lo publica, lo escrito y de qué trata.
export type MotivoSinAvisar = 'sin-alcance' | 'sin-activar'
  | 'vacio' | 'largo'          // como un mensaje (`LARGO_DE_UN_MENSAJE`)
  | 'sin-comicio'              // trata de un comicio, y no lo hay
  | 'sin-clasificacion';       // responde a unos Referentes que no se publican

// Una casa (organización), entera y en un solo sitio. Son suyos, y no de un
// comicio:
//   - sus miembros (la fila del censo y la cuenta de cada cual, con su rol) y
//     la clave de alta: el alta y el cotejo se hacen una vez;
//   - la visita del Técnico, que se ve desde todos sus comicios;
//   - su correo, del que cada miembro lee lo suyo esté en el comicio que esté,
//     y sus avisos, que leen todos;
//   - su registro administrativo, con cada acta de la casa y de sus comicios
//     una vez: el de cada comicio se lee de él (`actasDelComicio`).
export interface Casa {
  id: CasaId;
  nombre: string;
  claveDeAlta: string;                      // ver `claveDeCasa`
  miembros: Miembro[];                      // por su fila, en el orden en que entraron
  visita: VisitaDeSoporte | null;
  correo: Mensaje[];
  avisos: AvisoDeLaCasa[];                  // en el orden en que se publicaron
  registro: Acta[];
}

// Las dos fronteras de un comicio que publican algo, escritas cuando se
// cruzan (`alDia`) y leídas desde entonces. Las valida `sesion.ts`.

// Una fila del censo congelado: la de la casa, con el vínculo que tenía
// entonces, que es el que lleva el documento aunque la casa lo corrija después,
// y su número público. El olvido vacía el vínculo de quien se va.
export interface FilaCongelada { fila: number; vinculo: string; numero: number }

// La congelación, al abrirse la Votación (`congelacion.ts`):
//   - el censo y el número público de cada contribución, por su identificador
//     estable;
//   - las huellas de la lista de hojas y del censo, y el sello del registro;
//   - las dos cifras de la cadencia del sorteo (`bloqueSorteo`): los encuentros
//     previstos y las contribuciones vigentes (`candidatos`), de las que sale
//     el techo que se factura (`cupoFacturable`);
//   - las cifras de la configuración que quedan fijadas: la ratio de votos, de
//     la que sale el techo con las vigentes, y el umbral de participación.
// Desde que se escribe, el número de cada cual, la ratio y el umbral se leen de
// aquí: un olvido vacía campos y no mueve a nadie.
export interface Congelacion {
  censo: FilaCongelada[];
  contribuciones: Record<string, number>;
  huellas: { lista: string; censo: string; registro: SelloDelRegistro };
  candidatos: number;
  encuentros: number;
  ratio: number;
  umbral: number;
}

// Quiénes tienen voto y quiénes votaron, por fila del censo de la casa (el
// olvido tacha el nombre).
export interface ParticipacionContada { conVoto: number[]; votaron: number[] }

// Un Referente como se publicó, por su identificador estable. Su texto no se
// guarda aquí: se lee de la lista, que un olvido tacha.
export interface ReferenteAlCierre { estable: string; aFavor: number; enContra: number; vistas: number }

// El cierre, al concluir:
//   - la liquidación, que es la factura;
//   - la participación, de la que sale el veredicto de un comicio concluido;
//   - las huellas publicadas de Contribuciones, del libro de Comparaciones y de
//     Referentes, y el sello del registro;
//   - lo que el libro llevaba entonces en su cabecera y entre sus filas (los
//     nombres de la casa y del comicio, y las filas ya anuladas), y si un
//     olvido tachó después uno de esos nombres, para decir qué cambió
//     (`cambiosEnElLibro`);
//   - los Referentes que se publicaron, en su orden y con sus votos y sus
//     visualizaciones de entonces: un olvido posterior cambia la clasificación,
//     y Referentes enseña las dos.
export interface Cierre {
  liquidacion: Liquidacion;
  participacion: ParticipacionContada;
  huellas: { comparaciones: string; contribuciones: string; referentes: string; registro: SelloDelRegistro };
  casa: string;
  comicio: string;
  anuladas: number;
  nombreTachado?: boolean;
  referentes: ReferenteAlCierre[];
}

// Un comicio (espacio de diálogo), entero y en un solo sitio: nace y se guarda
// de una vez, con su calendario, su configuración, su ámbito, sus salas de
// publicación, sus contribuciones y su libro. Los miembros y el registro son
// los de su casa. La fase no se guarda: se deriva del calendario. Tampoco su
// Anfitrión: es el de su casa, y quién lo convocó lo dice su acta.
export interface Comicio {
  id: ComicioId;
  casa: CasaId;
  nombre: string;
  // La pregunta, el encargo o el tema que plantea a quien contribuye y a quien
  // compara, en una línea; en blanco, el tema es libre (`motivoSinEnunciar`).
  enunciado: string;
  convocado: Instante;
  calendario: CalendarioComicio;
  config: ConfigDelComicio;
  ambito: Ambito;
  // Cuándo abrió cada cual la sala de publicación, por su nombre: de ahí sale
  // la espera de la firma (`firma.ts`).
  salasDeFirma: Record<string, Instante>;
  contribuciones: Contribucion[];
  libro: FilaDelLibro[];
  // La semilla del sorteo, sacada al azar al nacer (`semillaNueva`): secreta
  // hasta que concluye, cuando la publica la cabecera del libro; su huella
  // queda desde que nace en un acta del registro de su casa. Con la huella de
  // la lista congelada da cada extracción del sorteo y el número de cada
  // contribución.
  semilla: string;
  // Cuántas extracciones del sorteo ha gastado cada votante de su flujo, por su
  // número del censo: se reanuda con eso, la semilla y la huella de la lista.
  extracciones: Readonly<Record<string, number>>;
  // Lo que publicó al abrirse su Votación y al concluir; nulos hasta entonces.
  congelacion: Congelacion | null;
  cierre: Cierre | null;
}

// Ámbito que no excluye a nadie de la organización.
export const AMBITO_TODA_LA_ORGANIZACION: Ambito = { vinculos: null, incluidos: [], excluidos: [] };

// Un comicio, como se sirve al personal del servicio: sin su ámbito, cuyas
// excepciones nombran a personas de la casa, ni su liquidación, que es la
// cuenta de la Dirección. Con el Anfitrión de su casa.
export interface ComicioDelServicio {
  id: ComicioId;
  casa: CasaId;
  nombre: string;
  anfitrion: string;
}

// Quien mira sin sesión: nadie, el mismo valor al arrancar y al salir. Es la
// cadena vacía, que ningún censo admite como nombre, y así `nombreReservado`
// no tiene que reservar otro: alguien sí podría llamarse «Anónimo».
export const NADIE = '';

// Etiqueta de una identidad que ejerció el derecho al olvido: su nombre se
// borra y, si figuraba en un censo publicado, queda su número. Está aquí porque
// la lee `sesion.ts`, que el servicio importa.
export const IDENTIDAD_OLVIDADA = 'Identidad olvidada';

// El nombre del propio servicio: firma el acta que compromete la semilla de
// cada comicio, que no es de ninguna persona y que, por eso, ningún olvido
// toca, y rotula el correo que se cruza su personal. Ninguna persona ni casa
// se llama así (`nombreReservado`).
export const FIRMA_DEL_SERVICIO = 'Servicio Zovilop';

// La cuenta que encarna quien visita la DEMO como Participante. Está aquí
// porque la nombra la siembra (`datos-demo.ts`), que el servicio importa.
export const CUENTA_DEMO = 'Juan Bonito Bueno';

// Los cinco roles, escritos una vez: el tipo y su guarda salen de la lista
// (como `string`, «Anfitrion» sin tilde compilaría). Dos son del servicio, que
// no es de ninguna casa, y los otros tres se ejercen en una; de la lista de los
// dos salen sus tipos y sus guardas (`esDelServicio` y `esRolDeCasa`, en
// `roles.ts`).
export const ROLES = ['Participante', 'Gestor', 'Anfitrión', 'Técnico', 'Propietario'] as const;
export type Rol = typeof ROLES[number];
export const ROLES_DEL_SERVICIO = ['Técnico', 'Propietario'] as const satisfies readonly Rol[];
export type RolDelServicio = typeof ROLES_DEL_SERVICIO[number];
export type RolDeCasa = Exclude<Rol, RolDelServicio>;

// La sesión: existe o no. Sin ella no hay nadie ni puesto que leer por
// descuido. En un comicio solo está quien es de su casa o la visita: la sesión
// de un miembro lo lleva siempre; la de la Dirección, que administra desde
// fuera, nunca, y la del Técnico, mientras visita la casa de ese comicio.
export type Sesion =
  | { nombre: string; puesto: RolDeCasa; comicio: ComicioId; modoParticipacion: boolean }
  | { nombre: string; puesto: RolDelServicio; comicio: ComicioId | null };

// Lo que tendría el servidor: el marco, las casas, los comicios, el correo
// entre el personal, que no es de ninguna casa, y las cuentas que apagaron los
// avisos por correo (persona y casa; sin casa, el personal del servicio).
export interface Servicio {
  marco: Marco;
  casas: Record<CasaId, Casa>;
  comicios: Record<ComicioId, Comicio>;
  correo: Mensaje[];
  avisosApagados: { casa: string; nombre: string }[];
}

// Lo guardado, en tres capas: lo del servicio, la sesión y el reloj de la DEMO
// (cuántos días se ha movido el día, o `null` si no se ha movido, y si el viaje
// dejó rastro). La versión, lo primero (`sesion.ts`). Lo de la pestaña
// (borradores, marcas de lectura, la sala de publicación montada) va aparte.
export interface Estado {
  version: number;
  servicio: Servicio;
  sesion: Sesion | null;
  demo: { desfaseDias: number | null; conEfectos: boolean };
}

// Si un texto de fuera, como el de un desplegable, es uno de los roles.
export const esRol = (x: string): x is Rol => (ROLES as readonly string[]).includes(x);

// Y cada uno en plural, también una vez: «solo los Gestores», «2 Técnicos».
export const PLURAL_DEL_ROL: Readonly<Record<Rol, string>> = {
  'Participante': 'Participantes', 'Gestor': 'Gestores', 'Anfitrión': 'Anfitriones', 'Técnico': 'Técnicos', 'Propietario': 'Propietarios'
};

// El alta de una cuenta: su `estado` y lo que anotó el acto que la dejó en él,
// y nada de los demás, salvo `codigoAnulado` y `cotejadaPor`. Tiene tres pasos:
//   1. PENDIENTE: la cuenta existe, pero no participa. Si vuelve a la cola por
//      agotar los intentos de su código, con el instante en que se anuló.
//   2. CODIGO_EMITIDO: quien coteja comprueba la identidad y emite el código
//      personal; quién y cuándo, y los intentos fallidos con él.
//   3. VERIFICADA: la persona introduce el código; queda a nombre de quien la
//      cotejó, sin el código, que usado ya no abre nada.
// Y RECHAZADA, el alta declinada: quién, cuándo y por qué.
// Cada «cuándo» es el instante del acta de su paso, el mismo que lleva el
// registro: el día lo pone quien lo pinta, en su zona, como las demás fechas.
// Guardado como día, diría el de la zona del navegador que hizo el acto.
export type Alta =
  | { estado: 'PENDIENTE'; codigoAnulado?: Instante }
  | { estado: 'CODIGO_EMITIDO'; codigo: string; emitidoPor: string; emitido: Instante; fallos?: number }
  | { estado: 'VERIFICADA'; cotejadaPor: string; activada: Instante }
  | { estado: 'RECHAZADA'; declinadaPor: string; declinada: Instante; motivo: string; codigoAnulado?: Instante };
export type EstadoDelAlta = Alta['estado'];
// La que espera su activación, con su código.
export type AltaConCodigo = Extract<Alta, { estado: 'CODIGO_EMITIDO' }>;

// Lo que se guarda de quien pertenece a una casa: su fila en el censo y su
// cuenta, que nacen juntas (`crearCuenta`, `desplegar`) y se van juntas.
// La fila (`id`) es estable: la citan los censos congelados, las contribuciones
// retiradas y las filas anuladas del libro. Por eso quien ejerce el olvido tras
// figurar en un censo publicado deja la suya, sin nombre, vínculos, rol ni alta
// (`MiembroOlvidado`): el rótulo «Identidad olvidada» y el vínculo «—» los pone
// quien la lee (`miembros.ts`).
export interface MiembroInscrito extends Censado {
  rol: Rol;
  alta: Alta;
}
export interface MiembroOlvidado { id: number; olvidado: true }
export type Miembro = MiembroInscrito | MiembroOlvidado;

// La cuenta de un miembro, como la leen las reglas (`cuentasDeLaCasa`, en
// `miembros.ts`): su rol en la casa y su alta. El tipo no admite una cuenta
// «verificada» sin quién ni cuándo, ni una pendiente con código.
export type Cuenta = { rol: Rol } & Alta;

// Lo que dice toda cuenta, guardada o servida: su rol y el estado de su alta. Es
// todo lo que miran las reglas del puesto, del cotejo y del voto; las del código
// leen el alta (`Alta`).
export interface RolYEstado {
  rol: Rol;
  estado: EstadoDelAlta;
}

// Una cuenta como se sirve (`cuentaServida`, en `alta.ts`): el rol y el
// estado, y de lo demás, lo que toca ver a quien mira. El código, solo a quien
// puede verlo (`sinSecreto`); a quien lee la casa sin cotejar en ella, solo el
// rol y el estado (`rolYEstado`).
export interface CuentaServida extends RolYEstado {
  codigo?: string;    // el código personal
  emitidoPor?: string;  // quien cotejó la identidad y emitió el código
  emitido?: Instante;
  cotejadaPor?: string; // quien responde del cotejo: quien emitió el código con que se activó
  activada?: Instante; // la hora de su activación con el código
  declinadaPor?: string; // quien declinó el alta
  declinada?: Instante;
  motivo?: string;     // por qué se declinó
  fallos?: number;     // intentos fallidos con el código vigente (`alta.ts`)
  codigoAnulado?: Instante; // cuándo se anuló el código por intentos fallidos
}

// Por qué no participa una sesión (`motivoSinParticipar`, en `roles.ts`).
export type MotivoSinParticipar =
  | 'sin-sesion'
  | 'sin-alcance'      // un rol que no participa: el Técnico de visita, la Dirección
  | 'fuera-del-censo'  // el censo del comicio no la incluye
  | 'sin-verificar';   // la cuenta aún no está activada

// Qué ofrece el modo participación (`ofertaDelModo`, en `roles.ts`). Lo redacta
// la pantalla.
export type OfertaDelModo =
  | 'fuera-del-censo'                       // el censo del comicio no la incluye
  | 'nada' | 'consultar'                    // Clasificación: caducada o con los resultados
  | 'sin-votacion' | 'todo-juzgado' | 'voto-que-no-cabe'
  | 'firmada' | 'firma-que-no-cabe'         // Publicación, en sus últimos minutos
  | 'activar'                               // sin la cuenta activada
  | 'editar' | 'firmar' | 'votar' | 'esperar';

// El estado de un comicio y de su casa, como lo vigila el servicio
// (`vigilancia.ts`).
export interface DiagnosticoDelComicio {
  id: string;
  nombre: string;   // la organización
  comicio: string;  // el nombre del comicio
  fase: Fase;
  sinAnfitrion: boolean;
  anfitrionSinActivar: boolean; // lo hay, pero aún no activó su cuenta
  sinGestor: boolean;          // sin Gestor que coteje
  gestorSinActivar: boolean;   // hay alguno, pero ninguno ha activado su cuenta
  censoInsuficiente: boolean;
  comicioInviable: boolean;
  participacionBaja: boolean;
  participacionPct: number | null;  // nulo fuera de Clasificación
  umbral: number;
  incidencias: number;
  // Cuándo se cierra su fase, el cambio de fase siguiente; nulo en la
  // Clasificación, que no se cierra. Ordena el parte de guardia.
  vence: Instante | null;
}

// Una incidencia, redactada una vez para todas las pantallas que la enseñan.
export interface MotivoIncidencia {
  etiqueta: string;
  grave: boolean;   // deja la casa sin poder funcionar, frente a lo que solo la estorba
  porque: string;   // la explicación larga, a la vista junto a la etiqueta
}
