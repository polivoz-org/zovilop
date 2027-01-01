// Los rótulos que varias salas dan al mismo acto, y cómo nombran a quien
// coteja: escritos una vez, para que no se desdigan.
import { enLetra } from '../../services/cifras.ts';
import { ENTRE_VINCULOS, MARCAS_DE_LAS_EXCEPCIONES } from '../../services/reglas.ts';
import type { DelServicio, QuienCoteja } from '../../services/alta.ts';

// El acto de juzgar, con el nombre que le da «Ahora»: empezar si aún no se ha
// votado, seguir si ya.
export const rotuloDeVotar = (votados: number): string => votados > 0 ? 'Seguir votando' : 'Empezar a votar';

// El de firmar, igual: seguir con el borrador si quedó algo sin firmar, también
// cambios de lo ya firmado; si no, releerla si se firmó, o escribirla.
export const rotuloDePublicar = (firmadas: number, conBorrador = false): string =>
  conBorrador ? 'Seguir con mi borrador' : firmadas > 0 ? 'Releer mi contribución' : 'Escribir mi contribución';

// Quien coteja: «un Gestor» o, a quien también lo es, «otro Gestor»; «el
// Anfitrión», y al Anfitrión sin Gestor que lo coteje, «el personal del
// servicio».
export const alguienQueCoteja = (quien: QuienCoteja | DelServicio): string =>
  quien.rol === 'Técnico' ? 'el personal del servicio'
    : quien.rol === 'Anfitrión' ? 'el Anfitrión'
      : quien.otro ? 'otro Gestor' : 'un Gestor';

// El de nombrar a quien coteje en una casa sin Gestor.
export const NOMBRAR_UN_GESTOR = { texto: 'Nombrar un Gestor', ruta: '/permisos' };

// El de dar la respuesta de la casa a sus Referentes: un aviso a la casa con
// ese alcance.
export const PUBLICAR_LA_RESPUESTA = { texto: 'Publicar la respuesta', ruta: '/comunicacion', fragmento: 'avisos', consulta: { sobre: 'referentes' } };

// La salida a Referentes tras el cierre: verlos o, pasados sus días de
// publicación, por qué ya no se publican.
export const rotuloDeReferentes = (caducados: boolean): string => caducados ? 'Por qué ya no se publica' : 'Ver los Referentes';

// Por qué Transparencia no se abre al alta sin cotejar.
export const TRANSPARENCIA_SIN_COTEJO = 'Transparencia es de quienes son de la casa, y se te abre cuando cotejen tu identidad';

// Por qué la autoría pública pide la cuenta activada: cada sala le pone su acto
// delante.
export const CENSO_FIABLE = 'porque la autoría pública exige un censo fiable, sin bots ni anonimato';

// Lo esencial de «Antes de convocar, piensa en quién decide sobre quién», del
// manual del Anfitrión: el voto con nombre pesa más donde unos deciden sobre
// otros.
export const QUIEN_DECIDE_SOBRE_QUIEN = 'Los votos se publican con el nombre de quien vota, y quien decida sobre el empleo, el sueldo o la evaluación de otros podrá ver cómo votó cada cual.';

// Bajo el campo de un motivo que se publica, el de un relevo o el de un alta
// declinada: no es una nota privada, y se dice quién lo leerá y hasta cuándo.
export const NOTA_DEL_MOTIVO = 'Que se entienda solo, sin el contexto de hoy: queda firmado con tu nombre en el registro administrativo, que lee toda la casa y que no caduca.';

// El nombre reservado, y el inicio que ya no vale (`inicioLejano`, el que aún
// no se ofrece), al convocar un comicio, al desplegar una casa y al renombrarla:
// cada pantalla les pone su principio («No se ha convocado:»).
export const NOMBRE_DEL_SERVICIO = 'ese nombre lo usa el propio servicio. Elige otro.';
export const INICIO_PASADO = 'su inicio ha pasado mientras lo preparabas. Elige otro.';
export const inicioLejano = (convocables: number): string =>
  `su inicio cae más allá de los ${enLetra(convocables)} próximos. Elige uno de ellos.`;

// Lo que un vínculo, o el nombre de un fundador, lleva del acta del ámbito
// (`delActaDelAmbito`), dicho tras su sujeto («el vínculo», «ese nombre»). Cada
// pantalla le pone su principio.
export const conLoDelActaDelAmbito = (sujeto: string, signo: string): string =>
  signo === ENTRE_VINCULOS ? `${sujeto} lleva una coma seguida de espacio, y en el acta de un ámbito se leería como dos`
    : MARCAS_DE_LAS_EXCEPCIONES.some(marca => marca.trim() === signo) ? `${sujeto} lleva «${signo}», y en el acta de un ámbito se leería como una excepción`
      : `«${signo}» no sirve de vínculo, porque así se llama el ámbito de un comicio para toda la casa`;

// Un acto que el servicio rechaza se avisa diciendo primero que no se hizo,
// como en todas las salas, y después su motivo: «No se ha declinado el alta de
// Ana Ruiz: nadie declina su propia alta.» El motivo sigue en minúscula tras
// los dos puntos, salvo que abra con un nombre propio (`nombres`); si ya lleva
// los suyos, va en su propia oración, tras un punto.
export const noSeHizo = (acto: string, motivo: string, nombres: readonly string[] = []): string =>
  motivo.includes(': ') ? `${acto}. ${motivo}`
    : `${acto}: ${nombres.some(n => n && motivo.startsWith(n)) ? motivo : motivo.charAt(0).toLowerCase() + motivo.slice(1)}`;
// Y el que cabía y no se ha podido guardar (`'sin-guardar'`): qué no se ha
// podido hacer, por qué, cómo estaría al recargar, lo que se conserva, si se
// da, y qué hacer. Como se ha deshecho, se repite.
export const noSeGuardo = (acto: string, estaria: string, seConserva = ''): string =>
  [`No se ha podido ${acto}: este navegador no deja guardar, y ${estaria} al recargar.`, seConserva, 'Repítelo cuando se pueda guardar.'].filter(Boolean).join(' ');

// Lo que buscar, filtrar o ver por tramos deja intacto: la descarga de un
// documento de Transparencia. Va en su sello, junto a la descarga, y es la
// descripción del botón de descarga, con las mismas palabras en cada documento
// que se puede consultar así, para que nadie cuente filas y crea que faltan.
export const LA_DESCARGA_VA_ENTERA = 'Buscar, filtrar o ver por tramos no altera lo que se descarga: va siempre entero y en su orden, con esta huella.';

// La pista del atajo «/», la misma en el buscador de las salas y en el que el
// manual monta a mano.
export const PISTA_DEL_BUSCADOR = 'Pulsa / para buscar desde cualquier parte';
