// Reglas del alta: su clave, sus tres pasos (cuenta, cotejo y activación), el
// código personal y qué lee cada cual de la cuenta de otra persona.
//
// Sin Angular: el servicio reúne los hechos y este módulo decide. Lo comprueba
// `reglas`, sin navegador.
import { unidadEnLetra } from './cifras.ts';
import { comoLoEscribeLaCasa, vinculoInadmisible } from './comicios.ts';
import type { VinculoInadmisible } from './comicios.ts';
import { indiceAlAzar } from './nucleo.ts';
import { motivoInadmisible, perteneceAlAmbito } from './reglas.ts';
import type { Censado, Instante } from './reglas.ts';
import { esDelServicio } from './roles.ts';
import { IDENTIDAD_OLVIDADA, ROLES } from './tipos.ts';
import type { CuentaServida, Alta, AltaConCodigo, Comicio, EstadoDelAlta, Rol, RolYEstado } from './tipos.ts';

// ---- La clave de alta de una casa ----
//
// No es secreta (`veLaClave`), pero sin ella nadie crea su cuenta, así que
// nadie de fuera llena la cola.
//
// Sin 0/O ni 1/I/L, que se confunden al dictarla en una mesa de altas.
export const ALFABETO_CLAVE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LARGO_CLAVE = 6;

// Una clave que no tenga ya otra casa: si coincidieran, la de una daría
// entrada a la otra.
//
// El azar sale de `indiceAlAzar` (`crypto.getRandomValues`, sin sesgo), no de
// `Math.random()`, predecible. Llega como argumento para probar con azar fijo.
export function claveNueva(usadas: ReadonlySet<string>, azar: (n: number) => number = indiceAlAzar): string {
  let clave = '';
  for (let intento = 0; intento < 20; intento++) {
    clave = '';
    for (let i = 0; i < LARGO_CLAVE; i++) clave += ALFABETO_CLAVE[azar(ALFABETO_CLAVE.length)];
    if (!usadas.has(clave)) break;
  }
  return clave;
}

// Se copia a mano: valen espacios, guiones y minúsculas.
export const normalizaClave = (clave: string): string =>
  clave.replace(/[\s-]/g, '').toUpperCase();

// Una casa sin clave no admite ninguna, tampoco la vacía.
export const claveCorrecta = (buena: string, escrita: string): boolean =>
  buena.length > 0 && normalizaClave(escrita) === buena;

// Quién la ve: cualquiera, mientras la casa admite altas, porque la enseñan la
// puerta del alta (nadie ha recibido la de una casa ficticia) y el Inicio de
// los Gestores, que la reparten; y siempre su Anfitrión, que la renueva en su
// configuración.
export const veLaClave = (rol: Rol | null, enSuCasa: boolean, admiteAltas: boolean): boolean =>
  admiteAltas || (rol === 'Anfitrión' && enSuCasa);

// ---- La puerta del Participante ----
//
// La cuenta es de la casa y vale para todos sus comicios: las altas caben
// mientras alguno está en Registro, sea cual sea el comicio por el que se
// entre; fuera de eso solo se retoma una cuenta creada a tiempo. Se mira la
// cuenta antes que la casa: en el orden inverso, el Registro ofrecería «Crear
// cuenta» a quien ya la tiene.
export type PuertaDelParticipante = 'crear' | 'activar' | 'entrar' | 'cerrado';

export function puertaDelParticipante(cuenta: RolYEstado | undefined, casaEnRegistro: boolean): PuertaDelParticipante {
  if (cuenta) return cuenta.estado === 'VERIFICADA' ? 'entrar' : 'activar';
  return casaEnRegistro ? 'crear' : 'cerrado';
}

// Por qué no se crea (o retoma) la cuenta por esa puerta: la cuenta de la DEMO
// es hoy del personal del servicio, el comicio no existe, la puerta está
// cerrada, o el alta trae una clave errónea, o un vínculo demasiado largo o
// escrito como el acta de un ámbito (`vinculoInadmisible`). En ese orden: lo
// que dice cada motivo supone que no se da el anterior.
export type MotivoSinCrearCuenta = 'del-servicio' | 'sin-comicio' | 'cerrada' | 'clave' | 'vinculo-largo' | 'vinculo-reservado';

// Lo que sabe el servicio de quien llama a la puerta: si la cuenta de la DEMO
// es del personal, qué le ofrece la puerta de la casa del comicio por el que
// entra (null si el comicio no existe), si la clave escrita es la de esa casa y
// el vínculo que declara.
interface LlamadaALaPuerta {
  delServicio: boolean;
  puerta: PuertaDelParticipante | null;
  claveCorrecta: boolean;
  vinculo: string;
}

export function motivoSinCrearCuenta({ delServicio, puerta, claveCorrecta, vinculo }: LlamadaALaPuerta): MotivoSinCrearCuenta | null {
  if (delServicio) return 'del-servicio';
  if (puerta === null) return 'sin-comicio';
  if (puerta === 'cerrado') return 'cerrada';
  // El alta exige la clave; retomar una cuenta, no.
  if (puerta === 'crear' && !claveCorrecta) return 'clave';
  // Un vínculo vacío se declara «General»; no vale uno largo, que no se recorta
  // en silencio, ni uno que el acta de un ámbito leería como otra cosa.
  const delVinculo = puerta === 'crear' ? vinculoInadmisible(vinculo) : null;
  if (delVinculo === 'largo') return 'vinculo-largo';
  if (delVinculo === 'reservado') return 'vinculo-reservado';
  return null;
}

// ---- El cotejo ----
//
// El vínculo decide en qué comicios entra cada cual, así que se coteja en el
// mismo acto que la identidad: si valiera lo escrito, bastaría cambiarlo la
// víspera para entrar en un censo ajeno.
//
// Los nombres van en el tipo, para que la misma lista diga también en qué
// menús se ofrece la sala de Verificación (`app.routes.ts`).
export const ROLES_QUE_COTEJAN = ['Gestor', 'Anfitrión'] as const satisfies readonly Rol[];

export const coteja = (rol: Rol | null): boolean => ROLES_QUE_COTEJAN.some(r => r === rol);

// A quién se acude para el cotejo en una casa: a sus Gestores o, si no tiene
// ninguno, a su Anfitrión, con su grupo del directorio. `otro`, si quien acude
// es también Gestor: se le dice «otro Gestor», porque «un Gestor» parecería ser
// él mismo. Las pantallas lo dicen igual (`alguienQueCoteja`).
export interface QuienCoteja {
  rol: 'Gestor' | 'Anfitrión';
  grupo: 'gestores' | 'anfitrion';
  otro: boolean;
}

export const quienCoteja = (hayGestor: boolean): QuienCoteja => hayGestor
  ? { rol: 'Gestor', grupo: 'gestores', otro: false }
  : { rol: 'Anfitrión', grupo: 'anfitrion', otro: false };

// Quien ya coteja: hasta que activa su propia cuenta no coteja la de nadie
// (`motivoSinAlcance`). Al Gestor se le puede nombrar antes (`roles.ts`), y el
// fundador nace sin activarla: el puesto no basta para decir quién lleva la
// cola.
export const yaCoteja = (cuenta: RolYEstado | undefined): boolean => !!cuenta && coteja(cuenta.rol) && cuenta.estado === 'VERIFICADA';
export const gestorQueCoteja = (cuenta: RolYEstado | undefined): boolean => cuenta?.rol === 'Gestor' && yaCoteja(cuenta);

// Si devolver a un Gestor a Participante deja la cola de Verificación al
// Anfitrión, según la cuenta de ese Gestor y las demás de la casa: 'sin-gestor'
// si la casa se queda sin ningún Gestor; 'sin-activar' si los que quedan aún no
// cotejan (`gestorQueCoteja`) y él sí. Si queda otro que coteja, o si él aún no
// cotejaba y quedan otros, nada cambia. Devolver a quien no es Gestor no le
// quita nada a la cola.
export type ColaSinGestor = 'sin-gestor' | 'sin-activar';
export function colaAlDevolverAlGestor(suya: RolYEstado | undefined, demas: readonly (RolYEstado | undefined)[]): ColaSinGestor | null {
  if (suya?.rol !== 'Gestor') return null;
  const gestores = demas.filter(c => c?.rol === 'Gestor');
  if (!gestores.length) return 'sin-gestor';
  return gestorQueCoteja(suya) && !gestores.some(gestorQueCoteja) ? 'sin-activar' : null;
}

// Al Anfitrión sin un Gestor activado lo coteja el servicio: quien desplegó su
// casa hizo de Gestor, y otro código se lo emite cualquiera de su personal,
// Técnico o Dirección (`fundadorSinQuienLeCoteje`). No se nombra a quien la
// desplegó: también despliega la Dirección, y el código anulado ya no lo dice.
export interface DelServicio {
  rol: 'Técnico';
  grupo: 'tecnicos';
  otro: false;
}

const DEL_SERVICIO: DelServicio = { rol: 'Técnico', grupo: 'tecnicos', otro: false };

// A quién acude cada cual para su propio cotejo: a un Gestor activado que no
// sea él (`motivoSinAlcance`); si no lo hay, al Anfitrión, y el Anfitrión, al
// servicio. `quienCoteja` lo dice de la casa entera.
export function quienMeCoteja(yo: string, censo: readonly { nombre: string }[],
  estados: Readonly<Record<string, RolYEstado>>): QuienCoteja | DelServicio {
  const gestor = censo.some(({ nombre }) => nombre !== yo && gestorQueCoteja(estados[nombre]));
  const rol = estados[yo]?.rol;
  if (!gestor && rol === 'Anfitrión') return DEL_SERVICIO;
  return gestor && rol === 'Gestor' ? { ...quienCoteja(true), otro: true } : quienCoteja(gestor);
}

// Comprobación común a los cuatro actos de cotejo (vínculo, código, declinar,
// devolver a la cola). Si se repitiera en cada uno, alguno acabaría sin mirar
// «propio».
export type MotivoSinAlcance = 'sin-alcance' | 'sin-activar' | 'propio' | 'sin-censo';

interface FichaAjena {
  rol: Rol | null;     // el puesto de quien actúa; sin sesión, ninguno
  activada: boolean;   // si activó su propia cuenta
  yo: string;          // y su nombre
  nombre: string;      // sobre quién
  enElCenso: boolean;  // si tiene fila en el censo de la casa
}

export function motivoSinAlcance({ rol, activada, yo, nombre, enElCenso }: FichaAjena): MotivoSinAlcance | null {
  if (!coteja(rol)) return 'sin-alcance';
  // Avala la identidad de otros solo quien ya consta: hasta que activa su
  // cuenta, no consta que sea de quien la usa. Es la misma vara que
  // para administrar la casa (`comicios.ts`).
  if (!activada) return 'sin-activar';
  // Nadie coteja lo suyo, como nadie juzga su propia contribución.
  if (nombre === yo) return 'propio';
  // Sin fila en el censo de la casa, el acta del registro administrativo
  // nombraría a alguien de fuera. Tampoco se coteja la identidad olvidada, que
  // puede nombrar a varias bajas.
  if (nombre === IDENTIDAD_OLVIDADA || !enElCenso) return 'sin-censo';
  return null;
}

// Cotejar o corregir un vínculo pide uno que se admita (`vinculoInadmisible`,
// en `comicios.ts`), y cabe también si su titular figura en un censo publicado:
// ese censo guarda el vínculo que tenía al fijarse (`censo.ts`), y el nuevo
// cuenta en los comicios cuyo censo aún no se ha fijado. Lo que no cabe es
// que el nuevo saque a su titular del ámbito de un comicio en el que ya firmó
// su contribución: la lista que se congela llevaría una firma sin fila en el
// censo que se publica con ella.
export type MotivoSinCotejar = MotivoSinAlcance | 'firma-en-la-lista' | VinculoInadmisible;

export function motivoSinCotejar(alcance: MotivoSinAlcance | null, vinculo: string,
  dejaUnaFirmaSinFila: boolean, deLaCasa?: readonly string[]): MotivoSinCotejar | null {
  if (alcance) return alcance;
  return vinculoInadmisible(vinculo, deLaCasa) ?? (dejaUnaFirmaSinFila ? 'firma-en-la-lista' : null);
}

// Si el vínculo, escrito como ya lo escribe la casa (`comoLoEscribeLaCasa`),
// sacaría la fila del ámbito de un comicio aún sin congelar en el que su
// titular ya firmó.
export function dejaUnaFirmaSinFila(fila: Censado, vinculo: string, deLaCasa: readonly string[],
  comicios: readonly Pick<Comicio, 'congelacion' | 'contribuciones' | 'ambito'>[]): boolean {
  const corregida = { ...fila, vinculo: comoLoEscribeLaCasa(vinculo, deLaCasa) };
  return comicios.some(c =>
    !c.congelacion && c.contribuciones.some(p => p.estado === 'vigente' && p.firmante === fila.nombre)
      && perteneceAlAmbito(fila, c.ambito) && !perteneceAlAmbito(corregida, c.ambito));
}

// ---- El código personal ----
//
// Secreto. Seis cifras con el mismo azar que la clave; la primera nunca es cero,
// que se perdería al dictarlo como número.
export const LARGO_DEL_CODIGO = 6;
// Y en letra («seis cifras»), para las frases que lo dicen: si cambia la regla,
// cambian con ella.
export const CODIGO_EN_LETRA = unidadEnLetra(LARGO_DEL_CODIGO, 'cifra', 'cifras', 'femenino');

export function codigoPersonal(azar: (n: number) => number = indiceAlAzar): string {
  return String(1 + azar(9)) + Array.from({ length: LARGO_DEL_CODIGO - 1 }, () => azar(10)).join('');
}

// Además de exigir el alcance, no se emite:
//   - a una cuenta activada, que volvería a CODIGO_EMITIDO y se quedaría sin
//     voto;
//   - a quien es del personal del servicio, que entraría en el censo de una
//     casa cliente, donde no tiene voto ni cargo (`roles.ts`);
//   - a una declinada, que se activaría sin volver a la cola.
// A quien pierde su código se le emite otro.
//
// Emitirlo coteja también el vínculo que declaró quien aún no tiene ninguno
// cotejado: si ese no cabe (`cotejo`, con la regla de `motivoSinCotejar`), antes
// un Gestor o el Anfitrión ha de cotejarle otro. Le pasa, por ejemplo, al que
// un olvido alarga más allá del tope.
export type MotivoSinCodigo = MotivoSinAlcance | 'ya-verificada' | 'del-servicio' | 'declinada' | MotivoSinCotejar;

// Ese vínculo: el que se le escribe con el código o, a quien aún no tiene
// ninguno cotejado, el que declaró. A quien ya lo tiene, ninguno.
export const vinculoDelCodigo = (fila: Censado | undefined, escrito?: string): string | undefined =>
  escrito ?? (!fila || fila.vinculo ? undefined : fila.vinculoDeclarado ?? '');

// Los hechos de un código por emitir: si quien lo emite alcanza a la cuenta, en
// qué estado está, si su titular es del personal del servicio y si cabe el
// vínculo que el código cotejaría (`null` si cabe o no coteja ninguno).
interface EmisionDelCodigo {
  alcance: MotivoSinAlcance | null;
  estado: EstadoDelAlta;
  delServicio: boolean;
  cotejo: MotivoSinCotejar | null;
}

export function motivoSinCodigo({ alcance, estado, delServicio, cotejo }: EmisionDelCodigo): MotivoSinCodigo | null {
  if (alcance) return alcance;
  if (estado === 'VERIFICADA') return 'ya-verificada';
  if (delServicio) return 'del-servicio';
  if (estado === 'RECHAZADA') return 'declinada';
  return cotejo;
}

// ---- Declinar un alta ----
//
// Declinar ordena la cola: separa lo no mirado de lo que no cuadraba. No
// defiende el censo, donde una cuenta sin cotejar nunca entra. Exige un motivo
// en una línea, con la regla de `reglas.ts`, y solo cabe en la cola:
//   - Un alta cotejada ya está firmada, y quien activó su cuenta tiene el
//     derecho al olvido.
//   - Quien figura en un censo publicado no se declina, aunque haya vuelto a la
//     cola al agotar su código: se le emite otro. El censo es un compromiso.
export type MotivoSinDeclinar = MotivoSinAlcance | 'vacio' | 'largo' | 'no-pendiente' | 'censo-publicado' | 'con-cargo';

// Y solo se devuelve a la cola un alta declinada.
export type MotivoSinDevolver = MotivoSinAlcance | 'no-declinada';
export const motivoSinDevolver = (alcance: MotivoSinAlcance | null, estado: EstadoDelAlta | undefined): MotivoSinDevolver | null =>
  alcance ?? (estado === 'RECHAZADA' ? null : 'no-declinada');

// Un rol de confianza pide una cuenta cotejada (`roles.ts`), y declinar el alta
// de quien lo tiene dejaría a un Gestor o a un Anfitrión con el alta declinada:
// antes vuelve a Participante, con su propia acta.
//
// Los hechos de un alta por declinar: si quien declina alcanza a la cuenta, el
// motivo escrito, en qué estado está, si figura en un censo publicado y si su
// titular tiene un rol de confianza. Sin motivo (`undefined`), se pregunta solo
// si cabe, como en un nombramiento (`motivoSinNombrar`).
interface Declinacion {
  alcance: MotivoSinAlcance | null;
  motivo?: string;
  estado: EstadoDelAlta;
  enUnCensoPublicado: boolean;
  conCargo: boolean;
}

export function motivoSinDeclinar({ alcance, motivo, estado, enUnCensoPublicado, conCargo }: Declinacion): MotivoSinDeclinar | null {
  if (alcance) return alcance;
  const sinMotivo = motivo === undefined ? null : motivoInadmisible(motivo);
  if (sinMotivo) return sinMotivo;
  if (estado !== 'PENDIENTE') return 'no-pendiente';
  if (enUnCensoPublicado) return 'censo-publicado';
  if (conCargo) return 'con-cargo';
  return null;
}

// ---- Los pasos, como cambios de estado ----
//
// PENDIENTE ⇄ CODIGO_EMITIDO → VERIFICADA, y PENDIENTE ⇄ RECHAZADA. Cada paso
// devuelve el alta en su nuevo estado (`Alta`), con lo que anota, y del
// anterior solo quedan `codigoAnulado` y, en la activada, quién la cotejó. El
// puesto no es del alta: lo conserva quien la escribe en la cuenta. La hora
// (`hora`) es la del acta del paso, y la da quien lo escribe.

// Cuándo se anuló su código por intentos fallidos, que sigue a la vista en la
// cola mientras no se le emita otro, también si entretanto se declina.
const anulado = (alta: Alta): { codigoAnulado?: Instante } =>
  'codigoAnulado' in alta && alta.codigoAnulado !== undefined ? { codigoAnulado: alta.codigoAnulado } : {};

// Un código nuevo empieza con sus intentos enteros y sin el rastro del que se
// anuló: no conserva nada del estado anterior del alta.
export const conCodigo = (codigo: string, quien: string, hora: Instante): AltaConCodigo =>
  ({ estado: 'CODIGO_EMITIDO', codigo, emitidoPor: quien, emitido: hora });

export const declinada = (alta: Alta, quien: string, hora: Instante, motivo: string): Alta =>
  ({ estado: 'RECHAZADA', ...anulado(alta), declinadaPor: quien, declinada: hora, motivo });

// Devuelta a la cola sin los datos del rechazo.
export const devueltaALaCola = (alta: Alta): Alta =>
  ({ estado: 'PENDIENTE', ...anulado(alta) });

// Activar es acertar el código emitido, sin contar blancos en los bordes. El
// emitido nunca va vacío: lo genera `codigoPersonal`, y una sesión cargada con
// uno sin esa forma no entra (`sesion.ts`).
export const codigoAcertado = (alta: Alta, escrito: string): boolean =>
  alta.estado === 'CODIGO_EMITIDO' && escrito.trim() === alta.codigo;

// Queda activada a nombre de quien la cotejó, y sin el código: usado ya no
// abre nada (`codigoAcertado` pide uno emitido), y guardarlo dejaría viajar un
// secreto sin función en el estado y en el fichero de la sesión. Quién lo
// emitió y cuándo lo dice su acta.
export const activada = (alta: AltaConCodigo, hora: Instante): Alta =>
  ({ estado: 'VERIFICADA', cotejadaPor: alta.emitidoPor, activada: hora });

// ---- Los intentos ----
//
// Seis cifras son 900.000 combinaciones: sin tope se recorren en medio segundo,
// y quien abrió la cuenta a nombre de otra persona la activaría sin recibir el
// código, que es lo que ata el cotejo en persona a la cuenta. Al quinto fallo,
// el código se anula y el alta vuelve a la cola.
export const INTENTOS_DEL_CODIGO = 5;

// Por qué no se activa una cuenta: sin sesión, sin código emitido,
// o con uno que no es; si ese fallo era el último, el código queda anulado.
export type MotivoSinActivar = 'sin-sesion' | 'sin-codigo' | 'codigo-erroneo' | 'codigo-anulado';

// Antes de probar el código: con sesión, y con un código emitido para la cuenta
// (ni pendiente de cotejo, ni activada, ni declinada). Con `null`, se prueba.
export function motivoSinProbarElCodigo(haySesion: boolean, estado: EstadoDelAlta | undefined): 'sin-sesion' | 'sin-codigo' | null {
  if (!haySesion) return 'sin-sesion';
  if (estado !== 'CODIGO_EMITIDO') return 'sin-codigo';
  return null;
}

export function trasUnFallo(alta: Alta, hora: Instante): Alta {
  if (alta.estado !== 'CODIGO_EMITIDO') return alta;
  const fallos = (alta.fallos ?? 0) + 1;
  return fallos < INTENTOS_DEL_CODIGO
    ? { estado: 'CODIGO_EMITIDO', codigo: alta.codigo, emitidoPor: alta.emitidoPor, emitido: alta.emitido, fallos }
    : { estado: 'PENDIENTE', codigoAnulado: hora };
}

// Los que le quedan al código vigente; sin código, ninguno.
export const intentosQueQuedan = (alta: Alta | undefined): number =>
  alta?.estado === 'CODIGO_EMITIDO' ? Math.max(0, INTENTOS_DEL_CODIGO - (alta.fallos ?? 0)) : 0;

// ---- El fundador, sin quien lo coteje ----
//
// Quien despliega una casa hace de Gestor de su fundador: coteja su identidad y
// le emite el código (`desplegar`). Hasta que el fundador activa su cuenta, en
// su casa no coteja nadie, así que mientras tanto un código nuevo también lo
// emite el servicio. Cabe con el código anulado, si agotó los intentos, y con
// el código sin usar: si quien lo emitió deja el servicio sin entregarlo, o el
// fundador lo pierde, nadie podría atender «Anfitrión sin activar». Como en una
// casa, el nuevo anula el anterior (`conCodigo`).
export const fundadorSinQuienLeCoteje = (cuenta: RolYEstado | undefined, hayQuienCoteje: boolean): boolean =>
  cuenta?.rol === 'Anfitrión' && (cuenta.estado === 'PENDIENTE' || cuenta.estado === 'CODIGO_EMITIDO') && !hayQuienCoteje;

// Por qué no se le reemite el código. Que sea del personal del servicio lo
// impide, como al emitirlo (`motivoSinCodigo`).
export type MotivoSinReemitir = 'sin-alcance' | 'propio' | 'con-quien-coteje' | 'del-servicio';

// Los hechos de esa reemisión: el puesto y el nombre de quien emite, el
// fundador y su cuenta, si su casa ya tiene quien coteje con la cuenta
// activada y si el fundador es del personal del servicio.
interface ReemisionAlFundador {
  rol: Rol | null;
  yo: string;
  fundador: string;
  cuenta: RolYEstado | undefined;
  hayQuienCoteje: boolean;
  fundadorDelServicio: boolean;
}

export function motivoSinReemitirAlFundador({ rol, yo, fundador, cuenta, hayQuienCoteje, fundadorDelServicio }: ReemisionAlFundador):
  MotivoSinReemitir | null {
  if (!esDelServicio(rol)) return 'sin-alcance';
  if (fundador === yo) return 'propio';
  if (!fundadorSinQuienLeCoteje(cuenta, hayQuienCoteje)) return 'con-quien-coteje';
  if (fundadorDelServicio) return 'del-servicio';
  return null;
}

// ---- Quién ve el código ----
//
// Lo ven su titular (en la DEMO, en su Inicio), quienes cotejan en su casa y
// quien lo emitió desde el servicio (el del Anfitrión fundador). Cotejar pide
// la cuenta activada (`motivoSinAlcance`): un Gestor que no activó la suya no
// emite códigos ni los ve. Toda cuenta que sale entera pasa por aquí.
export interface QuienMira {
  yo: string;
  rol: Rol | null;     // sin sesión, ninguno
  activada: boolean;   // si activó su propia cuenta
  mismaCasa: boolean;  // si la cuenta es de la casa en que está la sesión
}

export function sinSecreto(nombre: string, cuenta: CuentaServida, quien: QuienMira): CuentaServida {
  if (cuenta.codigo === undefined) return cuenta;
  const suyo = nombre === quien.yo;
  const laCoteja = quien.mismaCasa && coteja(quien.rol) && quien.activada;
  const loEmitio = esDelServicio(quien.rol) && cuenta.emitidoPor === quien.yo;
  return suyo || laCoteja || loEmitio ? cuenta : { ...cuenta, codigo: undefined };
}

// ---- Qué se ve de la cuenta de otra persona ----
//
// Entera (sin el código, si no puede verlo) la ven su titular y quien la coteja
// en su casa. Quien lee la casa sin cotejar en ella ve el rol y el estado, como
// en el directorio y Permisos. Quien aún no está cotejado no la lee, y solo ve
// los de quienes cotejan (`estadoDeLaCuenta`). Por lo demás, quien no lee la
// casa recibe, pida el nombre que pida, la cuenta de quien no tiene ficha en
// ella, igual para todos.

// La cuenta de quien no tiene ficha en la casa, como el personal del servicio:
// activada, sin atribuir el cotejo a nadie.
export const CUENTA_DE_FUERA: RolYEstado = { rol: 'Participante', estado: 'VERIFICADA' };

export const rolYEstado = ({ rol, estado }: RolYEstado): RolYEstado => ({ rol, estado });

export function cuentaServida(nombre: string, cuenta: CuentaServida, quien: QuienMira, leeLaCasa: boolean): CuentaServida {
  if (nombre === quien.yo || (leeLaCasa && quien.mismaCasa && coteja(quien.rol))) return sinSecreto(nombre, cuenta, quien);
  return leeLaCasa ? rolYEstado(cuenta) : CUENTA_DE_FUERA;
}

// Qué cuentas ve cada cual. En la casa en que está, quien coteja las ve todas.
// El Técnico de visita, también, porque nombra otro Anfitrión en Permisos.
// Quien participa, la suya y las de quienes cotejan, a quienes acude incluso
// antes del cotejo.
export const leeSuCuenta = (puesto: Rol | null, esSuya: boolean, suRol: Rol): boolean =>
  puesto !== 'Participante' || esSuya || coteja(suRol);

// Y en todo el servicio, según el rol de cada cuenta. La Dirección ve a todos;
// el Técnico, a sus compañeros y a los responsables de cada casa, a quienes
// escribe sin visitarla: una carta no necesita la visita, que se anuncia y se
// firma. Los demás, a los Técnicos, que son del servicio y a quienes escribe
// cualquiera.
export const rolesQueLee = (puesto: Rol | null): readonly Rol[] => puesto === null ? []
  : puesto === 'Propietario' ? ROLES : puesto === 'Técnico' ? ['Técnico', ...ROLES_QUE_COTEJAN] : ['Técnico'];
