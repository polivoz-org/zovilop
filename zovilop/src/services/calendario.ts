// Calendario comprometido de un comicio: cuatro semanas locales, cierre al
// mediodía. No consulta el reloj, que lo da quien llama, ni la zona del
// navegador, salvo en las horas de las pantallas (`diaYHora`,
// `zonaConocidaDelNavegador`) y en el viaje de la DEMO (`masDiasNaturales`).
// Sus fases son las del reglamento (`Fase`, `reglas.ts`), sin una lista propia.
// Lo que se acordó y por qué está en `diseno/calendario.md`.
import { dosCifras, unidad, unidadEnLetra } from './cifras.ts';
import { lectorDe } from './texto.ts';
import { DIAS_DE_OLVIDO, FASES } from './reglas.ts';
import type { Fase } from './reglas.ts';

export interface InicioCalendario {
  readonly fecha: string;
  readonly huso: string;
  /** Día local de inicio y cierre: domingo = 0, sábado = 6. */
  readonly diaDeCierre: number;
}

// El día de inicio y cierre que se propone a quien convoca por primera vez,
// sin una convocatoria anterior de su casa de la que tomarlo: el domingo.
export const DIA_DE_CIERRE_PROPUESTO = 0;

// La antelación con que se propone el inicio: el Registro no se prorroga ni la
// convocatoria se retira, y el primer comicio de una casa nace Programado para
// que su fundador active su cuenta antes de que lleguen las altas. Con el
// inicio más próximo, el Registro podría abrirse minutos después. Los inicios
// más cercanos se siguen ofreciendo, pero no se proponen.
export const ANTELACION_DEL_INICIO_PROPUESTO_MS = 48 * 60 * 60 * 1000;

// El inicio que se propone entre los ofrecidos: el primero con esa antelación,
// o el primero sin más si ninguno la tiene.
export function inicioPropuesto<C extends Pick<CalendarioComicio, 'limites'>>(opciones: readonly C[], ahora: number): C | null {
  return opciones.find(c => limiteDe(c, 'inicio') - ahora >= ANTELACION_DEL_INICIO_PROPUESTO_MS) ?? opciones[0] ?? null;
}

export interface CalendarioComicio extends InicioCalendario {
  readonly version: 1;
  /** Instantes UTC fijados al convocar; no se recalculan al consultar una fase. */
  readonly limites: readonly [string, string, string, string, string];
  /** Desplazamientos horarios al convocar, en segundos al este de UTC. */
  readonly desfases: readonly [number, number, number, number, number];
}

// Un día de reloj en milisegundos. Los días se suman en UTC, donde todos duran
// esto (`fechaMasDias`).
export const DIA_MS = 86_400_000;
// Las cinco fases del calendario, las que empiezan en un límite: todas menos el
// Programado, que es la espera hasta la primera. Las pintan los hitos y la
// portada, y las recorren el acceso, las herramientas y las comprobaciones.
const [, ...delCalendario] = FASES;
export const FASES_DEL_CALENDARIO: Readonly<typeof delCalendario> = delCalendario;
export type FaseDelCalendario = typeof FASES_DEL_CALENDARIO[number];
// Las fases que empiezan en los cuatro primeros límites y duran una semana:
// todas menos la Clasificación, que empieza en el último y no termina.
export const FASES_CON_SEMANA = FASES_DEL_CALENDARIO.filter((f): f is Exclude<FaseDelCalendario, 'Clasificación'> => f !== 'Clasificación');
// Y en letra, como las cuentan las pantallas en una frase: «cuatro semanas»,
// «cinco fases».
export const SEMANAS_EN_LETRA = unidadEnLetra(FASES_CON_SEMANA.length, 'semana', 'semanas', 'femenino');
export const FASES_EN_LETRA = unidadEnLetra(FASES_DEL_CALENDARIO.length, 'fase', 'fases', 'femenino');

// Las cinco fronteras, por su nombre y en el orden en que se guardan
// (`limites`): el inicio, que abre el Registro, y los cuatro cambios de fase
// (`HitoDelComicio`). Cada una abre la fase de su mismo puesto en
// `FASES_DEL_CALENDARIO` (`faseQueAbre`). El resto de la aplicación las lee por
// su nombre, no por su puesto.
export const FRONTERAS = ['inicio', 'finRegistro', 'inicioPublicacion', 'finPublicacion', 'finVotacion'] as const;
export type Frontera = typeof FRONTERAS[number];
export type HitoDelComicio = Exclude<Frontera, 'inicio'>;
// Una frontera que no es de las cinco, como la pediría un guion desde la
// consola, no tiene puesto: da un error en vez de leer otro.
const puesto = (frontera: Frontera): number => {
  const i = FRONTERAS.indexOf(frontera);
  if (i < 0) throw new RangeError('Frontera inexistente.');
  return i;
};

// El instante de una frontera, y la fase que abre.
export const limiteDe = (c: Pick<CalendarioComicio, 'limites'>, frontera: Frontera): number => Date.parse(c.limites[puesto(frontera)]);
const faseQueAbre = (frontera: Frontera): FaseDelCalendario => FASES_DEL_CALENDARIO[puesto(frontera)];

// Cada fase del calendario entre la frontera que la abre y la que la cierra: la
// Clasificación no se cierra. Las recorren la agenda (`ics.ts`) y los hitos de
// las pantallas.
interface TramoDelCalendario { readonly fase: FaseDelCalendario; readonly abre: Frontera; readonly cierra: Frontera | null }
export const TRAMOS: readonly TramoDelCalendario[] = FASES_DEL_CALENDARIO.map((fase, i) =>
  ({ fase, abre: FRONTERAS[i], cierra: FRONTERAS[i + 1] ?? null }));

// El olvido programado de un comicio: sus documentos dejan de publicarse a los
// `DIAS_DE_OLVIDO` días naturales del cierre de la votación, el último límite,
// a las 12:00 de la zona del comicio, como cada frontera. Los días se cuentan
// en el calendario de la zona, como el viaje de la DEMO: con jornadas de 24
// horas, un cambio de hora por medio lo dejaría a las 11:00 o a las 13:00. Si
// ese mediodía no existe o se repite en la zona, cuentan jornadas de 24 horas.
// `olvidoCumplido` dice si ya pasó, con una fase y un instante del mismo reloj:
// en la Clasificación y desde ese instante.
export function instanteDelOlvidoDe(c: CalendarioComicio): number {
  const dia = fechaUTC(fechaMasDias(fechaDelLimite(c, 'finVotacion'), DIAS_DE_OLVIDO));
  return instanteDeHoraLocal(dia.getTime(), lectorDeZona(c.huso)) ?? limiteDe(c, 'finVotacion') + DIAS_DE_OLVIDO * DIA_MS;
}
export const olvidoCumplido = (c: CalendarioComicio, fase: Fase | null, ahora: number): boolean =>
  fase === 'Clasificación' && ahora >= instanteDelOlvidoDe(c);

// La semana que no dura 168 horas por un cambio de hora (una más o menos, o
// media), para avisar al convocar; null si las cuatro duran lo mismo.
export function semanaConCambioDeHora(c: CalendarioComicio): { fase: typeof FASES_CON_SEMANA[number]; horas: number } | null {
  for (let i = 1; i < 5; i++) {
    if (c.desfases[i] === c.desfases[i - 1]) continue;
    return { fase: FASES_CON_SEMANA[i - 1], horas: (Date.parse(c.limites[i]) - Date.parse(c.limites[i - 1])) / (DIA_MS / 24) };
  }
  return null;
}

function fechaUTC(fecha: string): Date {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    throw new RangeError('La fecha debe usar AAAA-MM-DD.');
  }
  const d = new Date(fecha + 'T12:00:00.000Z');
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== fecha
    || d.getUTCFullYear() < 1 || d.getUTCFullYear() > 9998) {
    throw new RangeError('Fecha inexistente o fuera del intervalo de 0001 a 9998.');
  }
  return d;
}

// Si un texto es una fecha que existe, en AAAA-MM-DD.
export const esFecha = (v: unknown): v is string => {
  try { fechaUTC(v as string); return true; } catch { return false; }
};

// La fecha que cae `dias` días después de `fecha` (antes, si son negativos), en
// AAAA-MM-DD.
export function fechaMasDias(fecha: string, dias: number): string {
  if (!Number.isInteger(dias)) throw new RangeError('Los días se suman enteros.');
  return new Date(fechaUTC(fecha).getTime() + dias * DIA_MS).toISOString().slice(0, 10);
}

// Los días de `desde` a `hasta`, dos fechas en AAAA-MM-DD (negativos si `hasta`
// va antes): la inversa de `fechaMasDias`. Con ella se mide el viaje de la DEMO.
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((fechaUTC(hasta).getTime() - fechaUTC(desde).getTime()) / DIA_MS);
}

// Un instante movido N días naturales de quien mira, a la misma hora local:
// el viaje de la DEMO. Si se sumaran jornadas de 24 horas, un cambio de hora
// intermedio desplazaría esa hora y, cerca de la medianoche, también el
// día. La zona es la del proceso, que en el navegador es la de quien mira.
export function masDiasNaturales(instante: number, dias: number): number {
  if (!Number.isInteger(dias)) throw new RangeError('Los días se suman enteros.');
  const d = new Date(instante);
  d.setDate(d.getDate() + dias);
  return d.getTime();
}

// El día y la hora de un instante como los escriben las pantallas, en la zona de
// quien mira: «05/12/2026 a las 10:00». En las plantillas, con su tubería
// (`ui/dia-y-hora.pipe.ts`).
export const diaYHora = (instante: number): string => {
  const d = new Date(instante);
  return `${dosCifras(d.getDate())}/${dosCifras(d.getMonth() + 1)}/${d.getFullYear()} a las ${dosCifras(d.getHours())}:${dosCifras(d.getMinutes())}`;
};

// Los días naturales que, sumados a un instante, alcanzan otro: el menor
// N con el que `masDiasNaturales` llega; 0 si ya se llegó. Un día natural
// dura de 23 a 25 horas, así que se empieza un día por debajo de la cuenta en
// jornadas y se sube.
export function diasNaturalesHasta(desde: number, hasta: number): number {
  if (hasta <= desde) return 0;
  let n = Math.max(0, Math.floor((hasta - desde) / DIA_MS) - 1);
  while (masDiasNaturales(desde, n) < hasta) n++;
  return n;
}

// Un lector por zona: construir un `Intl.DateTimeFormat` tarda, y la siembra
// pregunta cientos de veces por la misma. Una que no existe sigue dando error.
const LECTORES = new Map<string, Intl.DateTimeFormat>();

export function lectorDeZona(huso: string): Intl.DateTimeFormat {
  // Un «+02:00» suelto no sustituye a una zona con sus reglas horarias.
  if (typeof huso !== 'string' || !huso || /^[+-]/.test(huso)) {
    throw new RangeError('Se necesita una zona horaria IANA.');
  }
  let lector = LECTORES.get(huso);
  if (!lector) {
    lector = new Intl.DateTimeFormat('en-GB-u-ca-iso8601-nu-latn', {
      timeZone: huso, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    });
    LECTORES.set(huso, lector);
  }
  return lector;
}

// Las zonas que se ofrecen al convocar: las que conoce el navegador
// (`Intl.supportedValuesOf('timeZone')`), con UTC delante y una sola vez.
// Chromium no la incluye en su lista; Firefox y Safari, sí, y saldría dos veces
// entre las sugerencias, con la misma clave en el `@for`.
export const zonasOfrecidas = (delNavegador: readonly string[]): string[] => [...new Set(['UTC', ...delNavegador])];

// La zona del navegador, si la sabe e `Intl` la admite; si no, null. Si el
// sistema no tiene zona puesta, V8 dice «Etc/Unknown», que después rechaza; con
// una zona que no existe, no dice nada. Proponer lo que `Intl` no admite
// rompería la convocatoria.
export function zonaConocidaDelNavegador(): string | null {
  try {
    const zona = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!zona) return null;
    lectorDeZona(zona);
    return zona;
  } catch {
    return null;
  }
}

// La hora local de un instante, escrita como si fuera UTC: si se le resta el
// instante, queda el desfase de la zona.
export function horaLocalComoUTC(lector: Intl.DateTimeFormat, instante: number): number {
  const partes = Object.fromEntries(lector.formatToParts(instante).map(p => [p.type, p.value]));
  const d = new Date(0);
  d.setUTCFullYear(Number(partes['year']), Number(partes['month']) - 1, Number(partes['day']));
  d.setUTCHours(Number(partes['hour']), Number(partes['minute']), Number(partes['second']), 0);
  return d.getTime();
}

// El instante de una hora local (expresada como si fuera UTC), o null si en
// esa zona no existe o se repite.
function instanteDeHoraLocal(local: number, lector: Intl.DateTimeFormat): number | null {
  // El desplazamiento de cada día vecino da un candidato, que se comprueba con la
  // hora local exacta: no se normalizan fechas omitidas (Apia 2011-12-30) ni se
  // elige una hora ambigua.
  const candidatos = new Set<number>();
  for (const dias of [-2, -1, 0, 1, 2]) {
    const muestra = local + dias * DIA_MS;
    candidatos.add(local - (horaLocalComoUTC(lector, muestra) - muestra));
  }
  const exactos = [...candidatos].filter(c => horaLocalComoUTC(lector, c) === local);
  return exactos.length === 1 ? exactos[0] : null;
}

function mediodia(fecha: Date, lector: Intl.DateTimeFormat): string {
  const instante = instanteDeHoraLocal(fecha.getTime(), lector);
  if (instante === null) {
    throw new RangeError('El mediodía local no existe o es ambiguo en esta zona.');
  }
  return new Date(instante).toISOString();
}

// El calendario desde su inicio: cinco fronteras semanales, a mediodía de la
// zona. Da error si el inicio no vale o si un mediodía no existe o se repite.
export function crearCalendario(inicio: InicioCalendario): CalendarioComicio {
  const fecha = fechaUTC(inicio.fecha);
  if (fecha.getUTCDay() !== inicio.diaDeCierre) throw new RangeError('El inicio debe coincidir con el día de cierre elegido.');
  const lector = lectorDeZona(inicio.huso);
  const limites = Array.from({ length: 5 }, (_, semana) => {
    const local = new Date(fecha);
    // Fechas locales; el desplazamiento se resuelve en cada frontera.
    local.setUTCDate(local.getUTCDate() + semana * 7);
    return mediodia(local, lector);
  }) as [string, string, string, string, string];
  const desfases = limites.map((limite, semana) =>
    (fecha.getTime() + semana * 7 * DIA_MS - Date.parse(limite)) / 1000
  ) as [number, number, number, number, number];
  return Object.freeze({
    version: 1, fecha: inicio.fecha, huso: lector.resolvedOptions().timeZone,
    diaDeCierre: inicio.diaDeCierre, limites: Object.freeze(limites),
    desfases: Object.freeze(desfases)
  });
}

/**
 * Restaura un compromiso guardado sin recalcularlo con las reglas horarias
 * actuales: con los desplazamientos, cada instante se compara con su fecha
 * local aunque cambie tzdata. Valida coherencia, no autenticidad.
 */
export function restaurarCalendario(valor: unknown): CalendarioComicio {
  const error = () => new RangeError('Calendario guardado inválido o incompatible.');
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) throw error();
  const v = valor as Record<string, unknown>;
  const campos = ['version', 'fecha', 'huso', 'diaDeCierre', 'limites', 'desfases'];
  if (Object.keys(v).length !== campos.length || !campos.every(c => Object.hasOwn(v, c))
    || v['version'] !== 1 || typeof v['fecha'] !== 'string' || typeof v['huso'] !== 'string'
    || typeof v['diaDeCierre'] !== 'number' || !Array.isArray(v['limites']) || v['limites'].length !== 5
    || !Array.isArray(v['desfases']) || v['desfases'].length !== 5) throw error();
  const fecha = fechaUTC(v['fecha']);
  if (fecha.getUTCDay() !== v['diaDeCierre']) throw error();
  // Que la zona exista, sin usar sus reglas de hoy para mover los límites.
  lectorDeZona(v['huso']);
  const limites: string[] = [];
  const desfases: number[] = [];
  for (let i = 0; i < 5; i++) {
    const limite: unknown = v['limites'][i];
    const desfase: unknown = v['desfases'][i];
    if (typeof limite !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.000Z$/.test(limite)
      || typeof desfase !== 'number' || !Number.isSafeInteger(desfase) || Math.abs(desfase) >= 86400) throw error();
    const t = Date.parse(limite);
    if (!Number.isFinite(t) || new Date(t).toISOString() !== limite
      || t + desfase * 1000 !== fecha.getTime() + i * 7 * DIA_MS) throw error();
    limites.push(limite);
    desfases.push(desfase);
  }
  return Object.freeze({
    version: 1, fecha: v['fecha'], huso: v['huso'], diaDeCierre: v['diaDeCierre'],
    limites: Object.freeze(limites as [string, string, string, string, string]),
    desfases: Object.freeze(desfases as [number, number, number, number, number])
  });
}

/**
 * Fecha local (AAAA-MM-DD) de una frontera, la anunciada al convocar: sale del
 * desplazamiento guardado, no de las reglas horarias vigentes.
 */
export function fechaDelLimite(calendario: Pick<CalendarioComicio, 'limites' | 'desfases'>, frontera: Frontera): string {
  const i = puesto(frontera);
  return new Date(Date.parse(calendario.limites[i]) + calendario.desfases[i] * 1000)
    .toISOString().slice(0, 10);
}

/** Una fecha como se lee en pantalla y en las actas: DD/MM/AAAA. */
export const fechaLegible = (fecha: string): string => fecha.split('-').reverse().join('/');

/**
 * Una fecha corta: «14/10», o «14/10/2026» si no es del año de `hoy` (otra
 * fecha en AAAA-MM-DD). Sin el año, se leería como del que corre.
 */
export const fechaCorta = (fecha: string, hoy?: string): string =>
  `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}` + (hoy && hoy.slice(0, 4) !== fecha.slice(0, 4) ? `/${fecha.slice(0, 4)}` : '');

const DIA_DE_LA_SEMANA = new Intl.DateTimeFormat('es-ES', { weekday: 'short', timeZone: 'UTC' });
/**
 * El día de la semana de una fecha, «mié», como lo escribe `Intl`. Al
 * mediodía y en UTC: en la zona del navegador podría caer en la víspera.
 */
export const diaDeLaSemana = (fecha: string): string => DIA_DE_LA_SEMANA.format(Date.parse(fecha + 'T12:00:00Z'));

const DIA_ENTERO = new Intl.DateTimeFormat('es-ES', { weekday: 'long', timeZone: 'UTC' });
/**
 * El nombre entero del día, «miércoles»: el que se oye en lugar del abreviado,
 * que el lector de pantalla diría tal como se escribe, y el que va donde cabe.
 */
export const diaEntero = (fecha: string): string => DIA_ENTERO.format(Date.parse(fecha + 'T12:00:00Z'));

/**
 * Una fecha corta con su día, «mié, 14/10», como la chapa de la barra, porque
 * cada fase de un comicio se cierra el mismo día de la semana.
 */
export const fechaCortaConDia = (fecha: string, hoy?: string): string => `${diaDeLaSemana(fecha)}, ${fechaCorta(fecha, hoy)}`;

/** La fecha de una frontera: ese día, a las 12:00 de la zona del comicio, cambia la fase. */
export function fechaAnunciada(calendario: Pick<CalendarioComicio, 'limites' | 'desfases'>, frontera: Frontera): string {
  return fechaLegible(fechaDelLimite(calendario, frontera));
}

const fraseDelCalendario = (inicio: string, huso: string, cierre: string, enUTC: string): string =>
  `Fija el calendario: cuatro semanas desde el ${inicio} a las 12:00 (${huso}); `
    + `la votación cierra el ${cierre} a las 12:00, en UTC ${enUTC}`;

/**
 * El acta del compromiso al nacer el comicio: fechas anunciadas y cierre en UTC.
 * El arranque «Fija el calendario» dice en el registro de qué trata. El
 * instante lleva «en UTC» para que no parezca una errata tras la hora.
 */
export function actaDelCalendario(calendario: CalendarioComicio): string {
  return fraseDelCalendario(fechaAnunciada(calendario, 'inicio'), calendario.huso, fechaAnunciada(calendario, 'finVotacion'),
    calendario.limites[puesto('finVotacion')]);
}

const LEE_EL_ACTA_DEL_CALENDARIO = lectorDe(fraseDelCalendario,
  '\\d{2}/\\d{2}/\\d{4}', '[^()]+', '\\d{2}/\\d{2}/\\d{4}', '\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z');

/**
 * El acta del calendario leída de su prosa (`lectorDe`), como la lee quien
 * descarga el registro: la fecha anunciada del inicio y la zona, que dan el
 * instante en que se abre el Registro. Sin esa frase, null; con una zona o una
 * fecha que no existen, NaN.
 */
export function leerActaDelCalendario(accion: string): { inicio: number } | null {
  const leida = LEE_EL_ACTA_DEL_CALENDARIO.exec(accion);
  if (!leida) return null;
  const [, inicio, huso] = leida;
  let abre = NaN;
  try { abre = instanteEnZona(huso, inicio.split('/').reverse().join('-'), '12:00:00'); } catch { /* una zona o una fecha que no existen */ }
  return { inicio: abre };
}

const AREAS_CON_LUGAR = /^(Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Europe|Indian|Pacific)\//;
const ZONAS_UTC = new Set(['UTC', 'UCT', 'GMT', 'GMT0', 'Greenwich', 'Universal', 'Zulu']);
const NOMBRE_CORRIENTE: Readonly<Record<string, string>> = {
  Canary: 'Canarias', Mexico_City: 'Ciudad de México', Cancun: 'Cancún', Merida: 'Mérida', Mazatlan: 'Mazatlán',
  Bahia_Banderas: 'Bahía de Banderas', Ciudad_Juarez: 'Ciudad Juárez', Panama: 'Panamá', Havana: 'La Habana', Bogota: 'Bogotá',
  Galapagos: 'Galápagos', Easter: 'Isla de Pascua', Cordoba: 'Córdoba', Tucuman: 'Tucumán', Rio_Gallegos: 'Río Gallegos', Asuncion: 'Asunción',
  London: 'Londres', Paris: 'París', Lisbon: 'Lisboa', Brussels: 'Bruselas', Berlin: 'Berlín', Rome: 'Roma', Zurich: 'Zúrich', Vienna: 'Viena',
  New_York: 'Nueva York', Los_Angeles: 'Los Ángeles', Sao_Paulo: 'São Paulo'
};

/**
 * La zona con su nombre corriente, para la prosa: «hora de Madrid», «hora de
 * Buenos Aires», «hora UTC». El identificador (`Europe/Madrid`) queda para lo
 * que se reproduce en otro sitio, como el calendario descargable.
 *
 * Solo las zonas de un área geográfica acaban en un lugar. `Intl` admite
 * también las de desfase fijo, que se nombran por él: `Etc/GMT+3` va tres horas
 * por detrás de UTC, porque el signo de esas zonas va al revés, y se lee «hora
 * UTC−3». Las demás sin lugar (`EST5EDT` y, según el navegador, `CET`) cambian
 * de desfase con la estación, así que se nombran tal cual.
 *
 * El lugar se lee del identificador, que va en inglés y sin tildes: los de los
 * países de habla hispana que se escriben de otro modo, y algunos más, van con
 * su nombre en español (`NOMBRE_CORRIENTE`), por el último tramo, que no cambia
 * de un navegador a otro (`America/Cordoba` o `America/Argentina/Cordoba`).
 */
export function horaDeLaZona(huso: string): string {
  const sinEtc = huso.replace(/^Etc\//, '');
  const fija = /^GMT([+-])(\d{1,2})$/.exec(sinEtc);
  if (ZONAS_UTC.has(sinEtc) || (fija && Number(fija[2]) === 0)) return 'hora UTC';
  if (fija) return `hora UTC${fija[1] === '+' ? '−' : '+'}${Number(fija[2])}`;
  if (!AREAS_CON_LUGAR.test(huso)) return `hora ${huso}`;
  const lugar = huso.split('/').at(-1) ?? huso;
  return `hora de ${Object.hasOwn(NOMBRE_CORRIENTE, lugar) ? NOMBRE_CORRIENTE[lugar] : lugar.replaceAll('_', ' ')}`;
}

/** La fecha (AAAA-MM-DD) de un instante en una zona IANA. */
export function fechaEnZona(huso: string, instante: number): string {
  instanteValido(instante);
  return new Date(horaLocalComoUTC(lectorDeZona(huso), instante)).toISOString().slice(0, 10);
}

/** La hora local (HH:MM) de un instante en una zona IANA. */
export function horaEnZona(huso: string, instante: number): string {
  instanteValido(instante);
  return new Date(horaLocalComoUTC(lectorDeZona(huso), instante)).toISOString().slice(11, 16);
}

/**
 * El instante de una fecha y una hora locales (HH:MM:SS) en una zona.
 * Como en las fronteras, una hora saltada o repetida se rechaza.
 */
export function instanteEnZona(huso: string, fecha: string, hora: string): number {
  const partes = typeof hora === 'string' ? /^(\d{2}):(\d{2}):(\d{2})$/.exec(hora) : null;
  if (!partes || Number(partes[1]) > 23 || Number(partes[2]) > 59 || Number(partes[3]) > 59) {
    throw new RangeError('La hora debe usar HH:MM:SS.');
  }
  const local = fechaUTC(fecha);
  local.setUTCHours(Number(partes[1]), Number(partes[2]), Number(partes[3]), 0);
  const instante = instanteDeHoraLocal(local.getTime(), lectorDeZona(huso));
  if (instante === null) throw new RangeError('La hora local no existe o es ambigua en esta zona.');
  return instante;
}

// Hasta dónde se convoca: los doce próximos inicios del día de cierre elegido,
// doce semanas. Es la lista que ofrece el formulario y es regla del servicio,
// que no admite un inicio más lejano: uno convocado a un año, o a cincuenta,
// quedaría Programado sin forma de retirarlo. Se miden con la hora local de
// la zona, como la lista: en jornadas de 24 horas, un cambio de hora por medio
// dejaría fuera el último inicio que se ofrece.
export const INICIOS_CONVOCABLES = 12;
export const pasaDelHorizonte = (c: CalendarioComicio, desde: number): boolean =>
  fechaUTC(c.fecha).getTime() - horaLocalComoUTC(lectorDeZona(c.huso), desde) > INICIOS_CONVOCABLES * 7 * DIA_MS;

/**
 * Los próximos inicios convocables: fechas del día elegido cuyas 12:00, en la
 * zona del comicio (no la del navegador), no han llegado. Se omiten las que
 * tienen un mediodía inexistente o ambiguo en alguna frontera.
 */
export function iniciosPosibles(huso: string, diaDeCierre: number, ahora: number, cuantos = INICIOS_CONVOCABLES): CalendarioComicio[] {
  instanteValido(ahora);
  if (!Number.isInteger(diaDeCierre) || diaDeCierre < 0 || diaDeCierre > 6) {
    throw new RangeError('El día de cierre va de domingo (0) a sábado (6).');
  }
  if (!Number.isSafeInteger(cuantos) || cuantos < 1 || cuantos > 520) throw new RangeError('Cantidad inválida.');
  const lector = lectorDeZona(huso);
  const primero = new Date(horaLocalComoUTC(lector, ahora));
  primero.setUTCHours(12, 0, 0, 0);
  primero.setUTCDate(primero.getUTCDate() + (diaDeCierre - primero.getUTCDay() + 7) % 7);
  const inicios: CalendarioComicio[] = [];
  // Holgura para las fechas que no admiten compromiso.
  for (let semana = 0; inicios.length < cuantos && semana < cuantos + 8; semana++) {
    const fecha = new Date(primero);
    fecha.setUTCDate(fecha.getUTCDate() + semana * 7);
    let calendario: CalendarioComicio;
    try {
      calendario = crearCalendario({ fecha: fecha.toISOString().slice(0, 10), huso, diaDeCierre });
    } catch {
      continue;
    }
    if (limiteDe(calendario, 'inicio') > ahora) inicios.push(calendario);
  }
  return inicios;
}

/**
 * Puerta para los validadores de sesión: acepta el calendario entero o no lo
 * acepta. Tampoco acepta el de un comicio que caduca en un año que `fechaUTC`
 * no admite, porque sus pantallas dicen ese día.
 */
export function calendarioValido(valor: unknown): valor is CalendarioComicio {
  try {
    instanteDelOlvidoDe(restaurarCalendario(valor));
    return true;
  } catch {
    return false;
  }
}

function instanteValido(ahora: number): void {
  if (!Number.isFinite(ahora) || !Number.isFinite(new Date(ahora).getTime())) {
    throw new RangeError('El instante debe ser una marca de tiempo válida.');
  }
}

/** La fase en un instante: a las 12:00 exactas ya rige la siguiente. */
export function faseDelCalendario(calendario: CalendarioComicio, ahora: number): Fase {
  instanteValido(ahora);
  let fase: Fase = 'Programado';
  for (const frontera of FRONTERAS) {
    if (ahora < limiteDe(calendario, frontera)) break;
    fase = faseQueAbre(frontera);
  }
  return fase;
}

// Cuándo se cierra una fase: en la frontera que abre la siguiente. El
// Programado, en el inicio; la Clasificación, nunca, y da null.
export const cierreDeLaFase = (calendario: CalendarioComicio, fase: Fase): number | null =>
  fase === 'Clasificación' ? null : Date.parse(calendario.limites[FASES.indexOf(fase)]);

// Lo que se abre o se cierra en cada frontera. Al cerrarse la Verificación no
// se anuncia el cierre del cotejo: el censo se sella con la Votación, y quien
// leyera ese anuncio dejaría de cotejar una semana antes.
const EN_CADA_FRONTERA: Readonly<Record<Frontera, string>> = {
  inicio: 'el Registro se abrirá', finRegistro: 'se cerrará el alta de cuentas', inicioPublicacion: 'se abrirá la sala de publicación',
  finPublicacion: 'se cerrará la sala de publicación', finVotacion: 'se cerrará la sala de votación'
};

/**
 * Cuándo llega un límite, contado desde `ahora`: «dentro de 1 día y 19 horas»,
 * con días y horas, y minutos en el último día, o «en menos de un minuto». Va
 * tras el momento y una coma: las pantallas no llevan punto y coma.
 */
export function dentroDe(fin: number, ahora: number): string {
  const minutos = Math.floor((fin - ahora) / 60000);
  const dias = Math.floor(minutos / 1440);
  const horas = Math.floor((minutos % 1440) / 60);
  const partes: string[] = [];
  if (dias) partes.push(unidad(dias, 'día', 'días'));
  if (horas) partes.push(unidad(horas, 'hora', 'horas'));
  if (!dias && minutos % 60) partes.push(unidad(minutos % 60, 'minuto', 'minutos'));
  return partes.length ? `dentro de ${partes.join(' y ')}` : 'en menos de un minuto';
}

/**
 * Plazo legible del próximo hito: primero lo que ocurre y cuándo, que es lo
 * comprometido, y después lo que queda. Lo que queda se cuenta desde `desde`
 * (por omisión, `ahora`): un reloj retenido en un límite decide el hito
 * siguiente, pero el tiempo hasta él corre igual.
 */
export function resumenDelCalendario(calendario: CalendarioComicio, ahora: number, desde = ahora): string | null {
  instanteValido(ahora);
  instanteValido(desde);
  const proxima = FRONTERAS.find(frontera => limiteDe(calendario, frontera) > ahora);
  if (!proxima) return null;
  // El desplazamiento guardado conserva la fecha anunciada aunque cambie tzdata.
  // La zona, con su nombre corriente, como en la prosa.
  return `${EN_CADA_FRONTERA[proxima]} el ${fechaAnunciada(calendario, proxima)} a las 12:00, ${horaDeLaZona(calendario.huso)}, `
    + dentroDe(limiteDe(calendario, proxima), desde);
}

/** Un acto cabe si su espera termina antes del cierre, que es exclusivo. */
export function cabeActoEnCalendario(
  calendario: CalendarioComicio, fase: 'Publicación' | 'Votación', ahora: number, esperaMs: number
): boolean {
  instanteValido(ahora);
  if (!Number.isSafeInteger(esperaMs) || esperaMs < 0) throw new RangeError('Espera inválida.');
  const fin = limiteDe(calendario, fase === 'Publicación' ? 'finPublicacion' : 'finVotacion');
  return faseDelCalendario(calendario, ahora) === fase && ahora + esperaMs < fin;
}
