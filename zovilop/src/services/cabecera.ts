// Las cabeceras de dos documentos:
//   - el libro de Comparaciones: cómo se sorteó (la semilla, el acta del
//     registro que la comprometía, la huella de la lista congelada y la
//     cadencia de los pesos, con sus entradas), cuándo y con qué techo se votó,
//     la huella del censo que numera a los votantes y los sellos del registro
//     administrativo;
//   - Referentes: su participación, su umbral con su veredicto, las cuentas
//     que tenían voto y el índice de libertad de expresión.
// El servicio las escribe con estas frases, y Transparencia las lee con
// expresiones sacadas de ellas (`lectorDe`): retocar una frase no rompe su
// lectura.
//
// Sin Angular: lo leen también las unitarias, que arman la cabecera con estas
// mismas frases.
import { conMillares, unidad } from './cifras.ts';
import { enumeracion } from './nucleo.ts';
import { lectorDe } from './texto.ts';

// Cada frase, con sus huecos ya escritos como texto.
const semilla = (huella: string) => `semilla del sorteo: ${huella}`;
const compromiso = (acta: string, cuando: string, huella: string) =>
  `su huella SHA-256, comprometida al convocarse el comicio en el acta ${acta} del registro administrativo (${cuando}): ${huella}`;
const lista = (huella: string) => `huella de la lista congelada, que entra en cada extracción: ${huella}`;
const cadencia = (votos: string) => `los pesos del sorteo se rehacen cada ${votos} (§9.1 del diseño)`;
const techo = (techo: string, ratio: string, vigentes: string) =>
  `techo de votos por votante, común a todo el censo: ${techo}, con la ratio de ${ratio} fijada al abrirse la Votación y ${vigentes}`;
const baja = (acta: string, fecha: string, hora: string, vigentes: string, techo: string) =>
  `desde el acta ${acta} del registro administrativo (${fecha} ${hora} UTC), con ${vigentes}, el techo baja a ${techo}`;

const votacion = (abre: string, cierra: string) => `la Votación se abrió el ${abre} y se cerró el ${cierra}`;
const censo = (huella: string) => `huella del censo congelado al abrirse la Votación, que da su número a cada votante: ${huella}`;
const encuentros = (vigentes: string, previstos: string, personas: string, techo: string) =>
  `la cadencia sale de ${vigentes} y ${previstos}: ${personas} del censo por un techo de ${techo}`;
const sello = (actas: string, cuando: string, eslabon: string) =>
  `el registro administrativo llevaba ${actas} ${cuando}; el eslabón de la última era ${eslabon}`;

// Las de Referentes, sin decir quiénes votaron: eso está en el libro.
const participacion = (votantes: string, conVoto: string, pct: string) => `participación: ${votantes} de ${conVoto}, el ${pct} %, truncado`;
const umbral = (cifra: string, veredicto: string) => `umbral de participación, fijado al abrirse la Votación: ${cifra} %, ${veredicto}`;
const conVoto = (numeros: string) => `cuentas con voto, por su número del censo: ${numeros}`;
const visibilidad = (vigentes: string, suelo: string, apartadas: string, minimo: string) =>
  `índice de libertad de expresión, sobre ${vigentes}: el 95 % ha recibido al menos ${suelo}, con ${apartadas}, y la menos vista, ${minimo}`;
// El veredicto solo compara la participación con el umbral que fijó la casa:
// no califica la clasificación.
export const ALCANZADO = 'que la participación alcanza';
const NO_ALCANZADO = 'que la participación no alcanza';

const vigentes = (n: number) => unidad(n, 'contribución vigente', 'contribuciones vigentes');

// Las líneas, como las escribe el servicio. Las fechas y las horas, como las
// de las filas (`fechaDelDocumento`, `horaDelDocumento`).
//
// Qué es y de dónde: el archivo puede llegar con otro nombre.
export const lineaDelLibro = (comicio: string, casa: string): string => `comparaciones · ${comicio} · ${casa}`;
// Cuántas filas lleva y de qué clase (`cuentaDelLibro`), que Comparaciones dice
// igual. Las anuladas no son actos, y se cuentan para que la suma cuadre.
export const desgloseDelLibro = (c: { emparejamientos: number; votos: number; anonimizadas: number }): string => enumeracion([
  unidad(c.emparejamientos, 'emparejamiento propuesto', 'emparejamientos propuestos'), unidad(c.votos, 'voto emitido', 'votos emitidos'),
  c.anonimizadas ? unidad(c.anonimizadas, 'fila anulada por derecho al olvido', 'filas anuladas por derecho al olvido') : ''
]);
export const lineaDeLasFilas = (c: { filas: number } & Parameters<typeof desgloseDelLibro>[0]): string =>
  `${unidad(c.filas, 'acción ordenada', 'acciones ordenadas')} cronológicamente: ${desgloseDelLibro(c)}`;
export const lineaDeLaSemilla = (huella: string): string => semilla(huella);
export const lineaDelCompromiso = (acta: number, fecha: string, hora: string, huella: string): string =>
  compromiso(String(acta), `${fecha} ${hora} UTC`, huella);
export const SIN_COMPROMISO = 'su huella SHA-256 no se comprometió en el registro administrativo';
export const lineaDeLaLista = (huella: string): string => lista(huella);
export const lineaDeLaCadencia = (m: number): string => cadencia(unidad(m, 'voto', 'votos'));
export const lineaDelTecho = (techoDeVotos: number, ratio: number, contribuciones: number): string =>
  techo(String(techoDeVotos), String(ratio), vigentes(contribuciones));
export const lineaDeLaBaja = (acta: number, fecha: string, hora: string, contribuciones: number, techoDeVotos: number): string =>
  baja(String(acta), fecha, hora, vigentes(contribuciones), String(techoDeVotos));
// Cuándo se abrió y se cerró la Votación: ninguna fila cae fuera.
export const lineaDeLaVotacion = (abre: { fecha: string; hora: string }, cierra: { fecha: string; hora: string }): string =>
  votacion(`${abre.fecha} ${abre.hora} UTC`, `${cierra.fecha} ${cierra.hora} UTC`);
// La huella del censo congelado, el que da a cada votante su número.
export const lineaDelCenso = (huella: string): string => censo(huella);
// Las entradas de la cadencia (`tamanoDeBloque`): las vigentes y los encuentros
// previstos, que son las personas del censo por el techo.
export const lineaDeLosEncuentros = (contribuciones: number, personas: number, techoDeVotos: number): string =>
  encuentros(vigentes(contribuciones), unidad(personas * techoDeVotos, 'encuentro previsto', 'encuentros previstos'),
    unidad(personas, 'persona', 'personas'), String(techoDeVotos));
// Un sello del registro (`SelloDelRegistro`): cuántas actas llevaba al abrirse
// la Votación o al concluir, y el eslabón de la última.
type MomentoDelSello = 'al abrirse la Votación' | 'al cerrarse la votación';
export const lineaDelSello = (cuando: MomentoDelSello, registro: { actas: number; eslabon: string }): string =>
  sello(unidad(registro.actas, 'acta', 'actas'), cuando, registro.eslabon);

// La participación de Referentes (`participacionDe`): cuántas cuentas con voto
// votaron, de cuántas, las dos con sus millares, y el porcentaje truncado.
export const lineaDeLaParticipacion = (votantes: number, verificados: number, pct: number): string =>
  participacion(conMillares(votantes), unidad(verificados, 'cuenta con voto', 'cuentas con voto'), String(pct));
// Del libro, los emparejamientos que nadie llegó a votar, con sus millares.
export const lineaDeLosSinVotar = (sinVotar: number): string => `nadie llegó a votar ${conMillares(sinVotar)} de esos emparejamientos`;
// El umbral, con su veredicto (`umbralAlcanzado`), y las cuentas con voto, por
// su número del censo.
export const lineaDelUmbral = (cifra: number, alcanzado: boolean): string =>
  umbral(String(cifra), alcanzado ? ALCANZADO : NO_ALCANZADO);
export const lineaDeLasCuentasConVoto = (numeros: readonly number[]): string => conVoto(numeros.join(', ') || 'ninguna');
// El índice de libertad de expresión (§9.3.4), sobre todas las vigentes y no
// solo el cuarto publicado: el suelo del 95 %, las que se apartan para decirlo
// y el mínimo (`sueloDel95`, en el reglamento).
const vistas = (n: number) => unidad(n, 'visualización', 'visualizaciones');
export const lineaDeLaVisibilidad = (contribuciones: number, suelo: number, apartadas: number, minimo: number): string =>
  visibilidad(vigentes(contribuciones), vistas(suelo), unidad(apartadas, 'apartada', 'apartadas'), vistas(minimo));

// La frase con que empieza lo que se añade a la cabecera del libro que ya no da
// la huella publicada al cierre.
export const PUBLICADA_AL_CIERRE = 'huella SHA-256 publicada al cierre: ';

// Cómo se leen, con las mismas frases: sobre cada lector, lo que captura, en
// orden. Las cifras que cuentan algo llevan los millares con punto (`unidad`).
const HUELLA = '[0-9a-f]{64}', ORDINAL = '\\d+', CUENTA = '[\\d.]+';
const CUANDO = '\\d{2}/\\d{2}/\\d{4} \\d{2}:\\d{2}:\\d{2} UTC';
const VIGENTES = `${CUENTA} contribuci(?:ón vigente|ones vigentes)`, VISTAS = `${CUENTA} visualizaci(?:ón|ones)`;
export const EN_LA_CABECERA = {
  // La semilla.
  semilla: lectorDe(semilla, HUELLA),
  // El ordinal del acta, cuándo se firmó y la huella que dice.
  compromiso: lectorDe(compromiso, ORDINAL, '[^)]*', HUELLA),
  // La huella de la lista.
  lista: lectorDe(lista, HUELLA),
  // Cada cuántos votos se rehacen los pesos, con su nombre.
  cadencia: lectorDe(cadencia, `${CUENTA} votos?`),
  // El techo, la ratio y las contribuciones vigentes al abrirse la Votación.
  techo: lectorDe(techo, ORDINAL, ORDINAL, VIGENTES),
  // El acta que lo bajó, su fecha y su hora, las vigentes y el techo nuevo.
  baja: lectorDe(baja, ORDINAL, '\\d{2}/\\d{2}/\\d{4}', '\\d{2}:\\d{2}:\\d{2}', VIGENTES, ORDINAL),
  // La apertura y el cierre de la Votación.
  votacion: lectorDe(votacion, CUANDO, CUANDO),
  // La huella del censo congelado.
  censo: lectorDe(censo, HUELLA),
  // Las vigentes, los encuentros previstos, las personas y el techo.
  encuentros: lectorDe(encuentros, VIGENTES, `${CUENTA} encuentros? previstos?`, `${CUENTA} personas?`, ORDINAL),
  // Las actas, el momento y el eslabón de la última.
  sello: lectorDe(sello, `${CUENTA} actas?`, 'al abrirse la Votación|al cerrarse la votación', HUELLA)
} as const;
export const EN_REFERENTES = {
  // Los votantes, las cuentas con voto y el porcentaje.
  participacion: lectorDe(participacion, CUENTA, `${CUENTA} cuentas? con voto`, ORDINAL),
  // El umbral y su veredicto.
  umbral: lectorDe(umbral, ORDINAL, `${ALCANZADO}|${NO_ALCANZADO}`),
  // Los números del censo de las cuentas con voto, o ninguna.
  conVoto: lectorDe(conVoto, `ninguna|${ORDINAL}(?:, ${ORDINAL})*`),
  // Las vigentes, el suelo, las apartadas y el mínimo.
  visibilidad: lectorDe(visibilidad, VIGENTES, VISTAS, `${CUENTA} apartadas?`, VISTAS)
} as const;

// La cifra de un hueco que la lleva escrita con su nombre («3 votos»).
export const cifraDe = (escrita: string): number => Number(escrita.replace(/\D/g, ''));
