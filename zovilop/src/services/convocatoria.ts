// La convocatoria de un comicio, para difundirla fuera de la aplicación: por
// correo, en un tablón o en un grupo de mensajería. La copian quienes reparten
// la clave de alta, Gestor y Anfitrión, mientras el comicio espera su Registro
// o está en él (`ofreceLaConvocatoria`). El Gestor, además, solo con la clave a
// la vista: su Inicio la enseña mientras algún comicio de la casa está en
// Registro.
//
// Dice lo que una persona de la casa necesita para llegar a tiempo, en el orden
// en que le importa: el comicio y su casa, qué pregunta y a quién concierne;
// que su contribución y su voto llevarán su nombre, y cuándo se publica cada
// cosa; los tres pasos de la entrada (cuenta, cotejo y activación), cada uno
// con su plazo, y a quién acudir para el cotejo; y, al final, cuándo se abre
// cada fase y lo poco que pide votar. No dice «nada se publica hasta el
// cierre», que vale para las contribuciones y los votos: el censo sale antes,
// al abrirse la Votación.
//
// Texto plano, en renglones: se pega en programas que no entienden de formato.
// Las excepciones del ámbito se dicen sin nombres: la convocatoria sale de la
// casa, y los nombres se quedan en ella, en su registro.
import { coteja } from './alta.ts';
import { fechaAnunciada, horaDeLaZona } from './calendario.ts';
import { conMillares } from './cifras.ts';
import { enumeracion } from './nucleo.ts';
import { tiempoDeVotar } from './reglas.ts';
import type { QuienCoteja } from './alta.ts';
import type { CalendarioComicio, Frontera } from './calendario.ts';
import type { Ambito, Fase } from './reglas.ts';
import type { Rol } from './tipos.ts';

// Si se le ofrece a quien mira: si reparte la clave de alta y el comicio espera
// su Registro o está en él. Después ya no se crean cuentas por ese comicio.
export const ofreceLaConvocatoria = (rol: Rol | null, fase: Fase | null): boolean =>
  coteja(rol) && (fase === 'Programado' || fase === 'Registro');

interface DatosDeLaConvocatoria {
  casa: string;
  comicio: string;
  // Su enunciado, si lo tiene; vacío, el tema es libre.
  enunciado: string;
  ambito: Ambito;
  calendario: Pick<CalendarioComicio, 'limites' | 'desfases' | 'huso'>;
  claveDeAlta: string;
  // Lo más que juzga cada cual, la ratio de su configuración: si se firman
  // pocas contribuciones, caben menos (`techoDeVotos`).
  votos: number;
  // Quién coteja en la casa: un Gestor o, si no tiene ninguno, su Anfitrión
  // (`quienCoteja`).
  coteja: QuienCoteja;
  // La dirección de la aplicación, si se sabe (sin navegador, no).
  enlace?: string;
}

// A quién concierne, como lo declaró su Anfitrión, con sus excepciones dichas
// sin nombres.
export function aQuienConcierne(a: Ambito): string {
  if (a.vinculos === null) return `Concierne a toda la organización${a.excluidos.length ? ', salvo a quienes el comicio excluye por su nombre' : ''}.`;
  const dentro = a.incluidos.length ? ', y a quienes el comicio incluye por su nombre' : '';
  const fuera = a.excluidos.length ? `, salvo a quienes ${dentro ? '' : 'el comicio '}excluye por su nombre` : '';
  return `Concierne a quienes tienen en la organización el vínculo ${enumeracion(a.vinculos.map(v => `«${v}»`), 'o')}${dentro}${fuera}.`;
}

// Cuántas parejas juzga cada cual, como mucho, y cuánto tiempo piden.
const loQuePideVotar = (votos: number): string => votos === 1 ? `Cada cual juzga una pareja: ${tiempoDeVotar(1)}.`
  : `Cada cual juzga hasta ${conMillares(votos)} parejas: ${tiempoDeVotar(votos)}, en una vez o en varias.`;

export function convocatoriaParaDifundir(d: DatosDeLaConvocatoria): string {
  const dia = (f: Frontera) => fechaAnunciada(d.calendario, f);
  // El plazo vence a las 12:00 de ese día, cuando cambia la fase, y no la
  // víspera: un «antes del 20/09» a secas se leería como el 19.
  const antesDel = (f: Frontera) => `antes del ${dia(f)} a las 12:00`;
  const gestor = d.coteja.rol === 'Gestor';
  return [
    `Convocatoria de «${d.comicio}», en ${d.casa}`,
    '',
    ...(d.enunciado ? [`Se plantea: ${d.enunciado}`] : ['El tema es libre: cada cual contribuye con lo que quiera.']),
    aQuienConcierne(d.ambito),
    '',
    'La contribución que firmes y cada voto que des llevarán tu nombre: no hay urna secreta. El censo, con sus nombres, se publica al abrirse la Votación, y las contribuciones y los votos, al cerrarse.',
    '',
    'Para participar:',
    `1. Si aún no tienes cuenta en ${d.casa}, créala en ${d.enlace ?? 'Zovilop'} con la clave de alta ${d.claveDeAlta}, desde el ${dia('inicio')} a las 12:00 y ${antesDel('finRegistro')}. Si ya la tienes, entra con ella: no hace falta otra.`,
    `2. ${gestor ? 'Un Gestor' : 'El Anfitrión'} de la organización coteja tu identidad y te entrega tu código personal. Ha de ser ${antesDel('finPublicacion')}: al abrirse la Votación, se fija el censo.`,
    `3. Activa tu cuenta con ese código: para firmar, ${antesDel('finPublicacion')}, y para votar, ${antesDel('finVotacion')}.`,
    '',
    `Para el cotejo, acude ${gestor ? 'a un Gestor' : 'al Anfitrión'} de la organización, en persona o con un documento delante: tu Inicio te da un botón para escribirle.`,
    '',
    `Cada fase se abre a las 12:00, ${horaDeLaZona(d.calendario.huso)}. Las fechas:`,
    `- Registro, del ${dia('inicio')} al ${dia('finRegistro')}: se crean las cuentas.`,
    `- Verificación, hasta el ${dia('inicioPublicacion')}: se completa el cotejo de las altas.`,
    `- Publicación, hasta el ${dia('finPublicacion')}: cada cual puede firmar una contribución.`,
    `- Votación, hasta el ${dia('finVotacion')}: se comparan las contribuciones de dos en dos. ${loQuePideVotar(d.votos)}`,
    `- El ${dia('finVotacion')} se publicará la clasificación.`
  ].join('\n');
}
