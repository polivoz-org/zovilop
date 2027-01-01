// El calendario de un comicio, para llevárselo a la agenda propia.
//
// Un fichero iCalendar (RFC 5545) lo abre cualquier agenda sin cuentas ni
// permisos, y no sale nada del navegador. Cada fase dice cuándo se abre y se
// cierra, en la hora de la zona del comicio, y, a quien lo descarga con su
// puesto en la casa, lo suyo en ella y dónde se hace. Avisa al abrirse las
// fases que le piden algo y la víspera de su cierre.
//
// Los instantes van en UTC, como se fijaron al convocar; cada agenda los muestra
// en la hora local.
import { coteja } from './alta.ts';
import { TRAMOS, fechaAnunciada, limiteDe } from './calendario.ts';
import type { CalendarioComicio, FaseDelCalendario, Frontera } from './calendario.ts';
import { comicioEnFichero } from './comicios.ts';
import { QUE_ESTA_ABIERTO } from './reglas.ts';
import { esDelServicio } from './roles.ts';
import type { Rol } from './tipos.ts';

export interface DatosDelCalendario {
  // Los cinco instantes del comicio (el inicio y los cuatro cambios de fase), y
  // el desfase de la zona en cada uno, que da su fecha en ella.
  limites: CalendarioComicio['limites'];
  desfases: CalendarioComicio['desfases'];
  huso: string;
  comicio: string;
  organizacion: string;
  // El puesto en la casa de quien lo descarga, si lo tiene: cada fase le dice
  // entonces lo suyo en ella (`LO_SUYO`), y le avisa al abrirse las que le piden
  // algo. Sin él, lo de quien participa.
  rol?: Rol;
  // Si en este comicio no se le abre ninguna sala, porque queda fuera de su
  // censo o tiene el alta declinada: la Publicación y la Votación no le piden
  // nada.
  sinSala?: boolean;
  // La dirección del servicio, si se sabe: cada evento lleva el enlace de la
  // sala en que se hace lo suyo (`SALA`).
  enlace?: string;
  // Su enunciado, si lo tiene: lo dicen la Publicación, en que se le
  // responde, y la Votación, en que se juzga por él (`CON_EL_ENUNCIADO`).
  enunciado?: string;
  // Hace únicos los eventos, con la huella de la semilla: al reimportar, la
  // agenda los actualiza en vez de duplicarlos. Por sí solo se repite en otra
  // copia de la DEMO, y la agenda tomaría un comicio por el otro.
  id: string;
  ahora: Date;
  // Cuándo dejan de publicarse los documentos del comicio (el olvido
  // programado), si se sabe.
  olvido?: string;
  // La huella SHA-256 con que el comicio comprometió al nacer la semilla de su
  // sorteo, si la tiene: la que la semilla ha de dar cuando se publique. Así
  // queda también en la agenda de cada cual, fuera del servicio.
  semilla?: string;
}

// Lo de cada puesto en cada fase, si le toca algo: quien coteja (Gestor y
// Anfitrión) recibe las altas en el Registro y completa el cotejo antes de que
// la Votación fije el censo; todos los de la casa firman y votan, si su cuenta
// está cotejada y el comicio les abre sus salas (`sinSala`). A quien participa
// sin cotejo aún se le dice que lo pida a tiempo a quien coteja en su casa, sin
// nombrar el rol: el fichero se queda en la agenda, y la casa puede nombrar o
// perder Gestores después.
export type Puesto = 'coteja' | 'participa';
// Firmar y votar, lo de todos, se escribe una vez para los dos puestos.
const LO_DE_TODOS: Partial<Record<FaseDelCalendario, string>> = {
  'Publicación': 'Lo tuyo: firmar tu contribución, si quieres proponer algo.',
  'Votación': 'Lo tuyo: juzgar los duelos que te salgan, cada uno entre dos contribuciones.'
};
const LO_SUYO: Record<Puesto, Partial<Record<FaseDelCalendario, string>>> = {
  coteja: {
    'Registro': 'Lo tuyo: cotejar las altas que lleguen y entregar a cada cual su código.',
    'Verificación': 'Lo tuyo: completar el cotejo de las altas pendientes, porque el censo se fija al abrirse la Votación.',
    ...LO_DE_TODOS
  },
  participa: {
    'Registro': 'Lo tuyo: si tu alta espera su cotejo, acudir a quien coteja en tu casa.',
    'Verificación': 'Lo tuyo: si tu alta aún espera su cotejo, acudir a quien coteja en tu casa antes de que la Votación fije el censo.',
    ...LO_DE_TODOS
  }
};

// Los avisos de cada puesto: al abrirse las fases en que tiene algo que hacer y
// la víspera de su cierre. Cada fase con duración va de la frontera que la abre
// a la que la cierra (`TRAMOS`). Los mismos serían los del correo, que la DEMO
// no envía (`fasesQueAvisan`, en `recordatorios.ts`).
const SE_ABRE_PARA_TODOS: Partial<Record<FaseDelCalendario, string>> = {
  'Publicación': 'Hoy se abre la Publicación: ya se puede firmar.',
  'Votación': 'Hoy se abre la Votación: ya se puede votar.'
};
export const AL_ABRIRSE: Record<Puesto, Partial<Record<FaseDelCalendario, string>>> = {
  coteja: { 'Registro': 'Hoy se abre el Registro: llegan las altas que cotejar.', ...SE_ABRE_PARA_TODOS },
  participa: { ...SE_ABRE_PARA_TODOS }
};
// El censo se fija al abrirse la Votación, con el cierre de la Publicación: a
// quien coteja se le avisa la víspera de ese cierre, y no la del cierre de la
// Verificación, tras la que el cotejo sigue abierto.
export const LA_VISPERA: Record<Puesto, Partial<Record<FaseDelCalendario, string>>> = {
  coteja: {
    'Publicación': 'Mañana se cierra la publicación y la Votación fija el censo: coteja las altas que queden.',
    'Votación': 'Mañana se cierra la votación: queda un día para votar.'
  },
  participa: {
    'Publicación': 'Mañana se cierra la publicación: queda un día para firmar.',
    'Votación': 'Mañana se cierra la votación: queda un día para votar.'
  }
};

// La sala de cada fase, para cada puesto; la clasificación y el final de lo
// publicado, en Transparencia. Con el enrutado de la aplicación, tras «#».
const SALA: Record<Puesto, Record<FaseDelCalendario, string>> = {
  coteja: { 'Registro': 'verificacion', 'Verificación': 'verificacion', 'Publicación': 'publicar', 'Votación': 'votar', 'Clasificación': 'auditoria' },
  participa: { 'Registro': 'inicio', 'Verificación': 'inicio', 'Publicación': 'publicar', 'Votación': 'votar', 'Clasificación': 'auditoria' }
};

export const puestoDe = (rol: Rol | undefined): Puesto => coteja(rol ?? null) ? 'coteja' : 'participa';

// Las fases que dicen el enunciado del comicio: en una se le responde, y en la
// otra, cada duelo se juzga por él.
const CON_EL_ENUNCIADO: readonly FaseDelCalendario[] = ['Publicación', 'Votación'];

// Un aviso en la agenda: al empezar el evento o un día antes de que acabe.
const alarma = (texto: string, disparo: string): string[] =>
  ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(texto)}`, disparo, 'END:VALARM'];

// Lo que dice la agenda de la semilla, delante de su huella.
export const HUELLA_DE_LA_SEMILLA_EN_LA_AGENDA =
  'Con la clasificación, se publica la semilla del sorteo, que se comprometió al convocarse el comicio: su huella SHA-256 ha de ser';

const enUTC = (instante: number) => new Date(instante).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

// Comas, puntos y comas, barras invertidas y saltos de línea van escapados.
export const escapar = (texto: string) =>
  texto.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Ningún renglón pasa de 75 octetos; la continuación empieza por un espacio. Se
// cuentan octetos («ó» son dos) sin partir una letra.
export function plegar(linea: string): string {
  const cod = new TextEncoder();
  const trozos: string[] = [];
  let actual = '';
  let octetos = 0;
  for (const letra of linea) {
    const n = cod.encode(letra).length;
    const tope = trozos.length ? 74 : 75;
    if (octetos + n > tope) { trozos.push(actual); actual = ''; octetos = 0; }
    actual += letra; octetos += n;
  }
  trozos.push(actual);
  return trozos.join('\r\n ');
}

// Cuándo se cruza una frontera, en la zona del comicio: «el 20/09/2026 a las
// 12:00». Todas se cruzan a mediodía.
const momento = (d: DatosDelCalendario, frontera: Frontera): string =>
  `el ${fechaAnunciada(d, frontera)} a las 12:00`;

export function calendarioIcs(d: DatosDelCalendario): string {
  const sello = enUTC(d.ahora.getTime());
  const uid = (que: number | string, cuando: number): string =>
    `UID:zovilop-${d.id}-${que}-${enUTC(cuando)}${d.semilla ? `-${d.semilla.slice(0, 16)}` : ''}`;
  const titulo = `${d.comicio} · ${d.organizacion}`;
  // El personal del servicio no es de la casa: va sin `LO_SUYO` y sin avisos.
  const puesto = puestoDe(d.rol), deLaCasa = !esDelServicio(d.rol ?? null);
  // A quien no se le abre su sala (`sinSala`), las fases de firmar y votar le
  // van sin lo suyo ni avisos, y con el enlace de su Inicio, que dice por qué.
  const cerrada = (fase: FaseDelCalendario): boolean => !!d.sinSala && fase in LO_DE_TODOS;
  // El enlace de la sala de una fase, y cómo lo dice la descripción.
  const sala = (fase: FaseDelCalendario): string => d.enlace ? `${d.enlace}#/${cerrada(fase) ? 'inicio' : SALA[puesto][fase]}` : '';
  const conEnlace = (fase: FaseDelCalendario): string[] => d.enlace ? [`URL:${sala(fase)}`] : [];
  const yEnlace = (fase: FaseDelCalendario): string => d.enlace ? `\nEnlace: ${sala(fase)}` : '';
  const eventos = TRAMOS.flatMap(({ fase, abre, cierra }, i) => {
    if (cierra === null) return [];
    const suyo = deLaCasa && !cerrada(fase) ? LO_SUYO[puesto][fase] : undefined;
    const alAbrirse = deLaCasa && !cerrada(fase) ? AL_ABRIRSE[puesto][fase] : undefined;
    // La víspera de que se fije el censo sigue siendo cosa de quien coteja.
    const laVispera = deLaCasa && (!cerrada(fase) || (puesto === 'coteja' && fase === 'Publicación')) ? LA_VISPERA[puesto][fase] : undefined;
    return [
      'BEGIN:VEVENT',
      uid(i, limiteDe(d, abre)),
      `DTSTAMP:${sello}`,
      `DTSTART:${enUTC(limiteDe(d, abre))}`,
      `DTEND:${enUTC(limiteDe(d, cierra))}`,
      `SUMMARY:${escapar(`${fase} — ${titulo}`)}`,
      `DESCRIPTION:${escapar(`${QUE_ESTA_ABIERTO[fase]} Se abre ${momento(d, abre)} y se cierra ${momento(d, cierra)} (${d.huso}).`
        + (suyo ? `\n${suyo}` : '') + (d.enunciado && CON_EL_ENUNCIADO.includes(fase) ? `\nEnunciado: ${d.enunciado}` : '') + yEnlace(fase))}`,
      ...conEnlace(fase),
      'TRANSP:TRANSPARENT',
      ...(alAbrirse ? alarma(alAbrirse, 'TRIGGER;RELATED=START:PT0S') : []),
      ...(laVispera ? alarma(laVispera, 'TRIGGER;RELATED=END:-P1D') : []),
      'END:VEVENT'
    ];
  });
  // La clasificación, sin duración, con la huella de la semilla que se publica
  // con ella.
  const fin = enUTC(limiteDe(d, 'finVotacion'));
  const resultados = [
    'BEGIN:VEVENT',
    uid('resultados', limiteDe(d, 'finVotacion')),
    `DTSTAMP:${sello}`,
    `DTSTART:${fin}`,
    `SUMMARY:${escapar(`Se publica la clasificación — ${titulo}`)}`,
    `DESCRIPTION:${escapar(`Se cierra la votación ${momento(d, 'finVotacion')} (${d.huso}), y los resultados se publican en Transparencia.`
      + (d.semilla ? ` ${HUELLA_DE_LA_SEMILLA_EN_LA_AGENDA} ${d.semilla}` : '') + yEnlace('Clasificación'))}`,
    ...conEnlace('Clasificación'),
    'END:VEVENT'
  ];
  // Y el final de lo publicado, también sin duración.
  const olvido = d.olvido ? [
    'BEGIN:VEVENT',
    uid('olvido', Date.parse(d.olvido)),
    `DTSTAMP:${sello}`,
    `DTSTART:${enUTC(Date.parse(d.olvido))}`,
    `SUMMARY:${escapar(`Dejan de publicarse sus documentos — ${titulo}`)}`,
    `DESCRIPTION:${escapar('El censo, las contribuciones, las comparaciones y los referentes dejan de publicarse. El registro administrativo sigue.' + yEnlace('Clasificación'))}`,
    ...conEnlace('Clasificación'),
    'END:VEVENT'
  ] : [];
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Zovilop//Calendario del comicio//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapar(titulo)}`,
    `X-WR-CALDESC:${escapar(`Las fases del comicio «${d.comicio}», de ${d.organizacion}. Cada una cambia a las 12:00 (${d.huso}).`)}`,
    `X-WR-TIMEZONE:${escapar(d.huso)}`,
    ...eventos,
    ...resultados,
    ...olvido,
    'END:VCALENDAR'
  ].map(plegar).join('\r\n') + '\r\n';
}

// El nombre del fichero: el del comicio, como sus documentos (`comicios.ts`).
export const ficheroDelCalendario = (comicio: string): string => `${comicioEnFichero(comicio)}.ics`;
