// Reglas del censo de un comicio: quién está, cuándo se fija y quién tiene voto.
//
// Sin Angular. Hasta que se abre la Votación, el censo se calcula en cada
// momento (cuentas cotejadas dentro del ámbito); desde entonces es el congelado
// en ese momento (`congelacion.ts`), y lo cotejado después solo cuenta para los
// comicios que aún no lo hayan fijado. `reglas` lo comprueba sin navegador.
import { comoLoEscribeLaCasa } from './comicios.ts';
import { perteneceAlAmbito } from './reglas.ts';
import type { Ambito, Censado, FilaDelLibro } from './reglas.ts';
import { cotejada, esRolDeCasa } from './roles.ts';
import { IDENTIDAD_OLVIDADA } from './tipos.ts';
import type { Comicio, FilaCongelada, ParticipacionContada, RolYEstado } from './tipos.ts';
import { esVoto } from './votacion.ts';

type Cuentas = Readonly<Record<string, RolYEstado>>;

// El censo al día: cuentas cotejadas dentro del ámbito. Sin cotejo firmado no
// se entra en ningún censo. Tampoco entra la fila que deja un olvido, que ya no
// tiene cuenta y solo sigue en los censos que la tenían al congelarse. El
// diseño no pide censo (divergencia «censo» del README).
export function censoVivo(censo: readonly Censado[], cuentas: Cuentas, ambito: Ambito): Censado[] {
  return censo.filter(p => cotejada(cuentas[p.nombre]) && perteneceAlAmbito(p, ambito));
}

// Si una fila del censo de la casa figura en el que ya publicó alguno de sus
// comicios, que es un compromiso: no se declina su alta (`motivoSinDeclinar`),
// y un olvido deja la fila, sin nombre, porque ese censo la cita por su número.
export const enUnCensoPublicado = (fila: number, comicios: readonly Pick<Comicio, 'congelacion'>[]): boolean =>
  comicios.some(c => c.congelacion?.censo.some(f => f.fila === fila));

// El vínculo con que se cotejaría un alta: el que ya tiene cotejado o, si no
// tiene ninguno, el que declaró, escrito como ya lo escribe la casa
// (`comoLoEscribeLaCasa`), que es el que le pondría quien la coteje.
// `entraAlCotejarse` dice si con él entraría en un ámbito: lo que se promete a
// la cuenta en la cola y lo que el Anfitrión prevé al escoger el ámbito.
type FilaQueSeCoteja = Pick<Censado, 'nombre' | 'vinculo' | 'vinculoDeclarado'>;
export const vinculoAlCotejarse = (fila: FilaQueSeCoteja, deLaCasa: readonly string[]): string =>
  fila.vinculo || comoLoEscribeLaCasa(fila.vinculoDeclarado ?? '', deLaCasa);
export const entraAlCotejarse = (fila: FilaQueSeCoteja, ambito: Ambito, deLaCasa: readonly string[]): boolean =>
  perteneceAlAmbito({ ...fila, vinculo: vinculoAlCotejarse(fila, deLaCasa) }, ambito);

// Por qué una cuenta cotejada no está en el censo de un comicio: su ámbito la
// deja fuera, o el censo se congeló sin ella al abrirse la Votación, aunque hoy
// su vínculo esté en el ámbito. El segundo motivo no distingue si llegó tarde
// el cotejo o la corrección del vínculo. Confundir los dos culparía al ámbito
// en un comicio de «toda la organización».
//
// Es lo que la pantalla necesita para decírselo a quien mira: si el ámbito lo
// deja fuera por nombre o, si es por vínculo, cuál es el suyo y cuáles incluye.
// El suyo va porque quien lo cotejó pudo darle uno distinto del que declaró, y
// sin él parecería que el ámbito se contradice. Las excepciones no van: de
// ellas solo cuenta la suya.
export type FueraDelCenso =
  | { porque: 'censo-fijado' }
  | { porque: 'por-nombre' }
  | { porque: 'ambito'; vinculo: string; vinculos: Ambito['vinculos'] };

// El porqué del ámbito, el mismo para el censo y para la cola: su nombre,
// entre las excepciones, o su vínculo, que el ámbito no incluye.
const porElAmbito = (nombre: string, vinculo: string, ambito: Ambito): AmbitoSinCotejo =>
  ambito.excluidos.includes(nombre) ? { porque: 'por-nombre' } : { porque: 'ambito', vinculo, vinculos: ambito.vinculos };

export function motivoFueraDelCenso(nombre: string, fila: Censado | undefined, ambito: Ambito,
  congeladas: readonly FilaCongelada[] | undefined): FueraDelCenso {
  return fila && congeladas && !congeladas.some(f => f.fila === fila.id) && perteneceAlAmbito(fila, ambito)
    ? { porque: 'censo-fijado' } : porElAmbito(nombre, fila?.vinculo ?? '', ambito);
}

// Y lo que se anticipa a quien espera en la cola con un vínculo que el ámbito
// no alcanza: el que le daría el cotejo y los que admite el ámbito. Nada si con
// él entra (`entraAlCotejarse`), o si no tiene ninguno.
export type AmbitoSinCotejo = Exclude<FueraDelCenso, { porque: 'censo-fijado' }>;

export function fueraAlCotejarse(fila: FilaQueSeCoteja, ambito: Ambito, deLaCasa: readonly string[]): AmbitoSinCotejo | null {
  const vinculo = vinculoAlCotejarse(fila, deLaCasa);
  return !vinculo || entraAlCotejarse(fila, ambito, deLaCasa) ? null : porElAmbito(fila.nombre, vinculo, ambito);
}

// Tiene voto la cuenta activada de un rol de la casa, salvo la de quien es del
// personal del servicio, aunque lo sea en otra casa. La fila que deja un olvido
// no tiene cuenta (`cuentasDeLaCasa`), y tampoco voto. Es la misma puerta que
// `motivoSinParticipar`, y de ella salen la cifra de la participación y la del
// «Censo corto» de la guardia.
export const tieneVoto = (cuenta: RolYEstado | undefined, delServicio: boolean): boolean =>
  cuenta?.estado === 'VERIFICADA' && esRolDeCasa(cuenta.rol) && !delServicio;

// Ocupa un asiento de la factura (Apéndice G) quien figura en el censo con su
// cuenta, la haya activado o no, salvo quien es del personal del servicio,
// aunque lo sea en otra casa, como en `tieneVoto`. La fila que deja un olvido,
// sin cuenta, no lo ocupa.
export const ocupaAsiento = (cuenta: RolYEstado | undefined, delServicio: boolean): boolean =>
  !!cuenta && esRolDeCasa(cuenta.rol) && !delServicio;

// Quiénes tienen voto y quiénes votaron (`ParticipacionContada`). Lo guarda el
// cierre al concluir.
export function participacionEnVivo(censo: readonly Censado[], cuentas: Cuentas,
  libro: readonly FilaDelLibro[], delServicio: (nombre: string) => boolean): ParticipacionContada {
  const conVoto = censo.filter(u => tieneVoto(cuentas[u.nombre], delServicio(u.nombre)));
  const emitieron = new Set(libro.filter(esVoto).map(l => l.votante));
  return { conVoto: conVoto.map(u => u.id), votaron: conVoto.filter(u => emitieron.has(u.nombre)).map(u => u.id) };
}

// Concluido el comicio, manda la participación que guardó el cierre: si se
// recalculara, cada activación posterior sumaría al denominador y podría
// cambiar un veredicto cerca del umbral. Solo la mueve el olvido, que se lleva
// fila y voto.
export function participacionAlCierre(alCierre: ParticipacionContada,
  censoDeLaCasa: readonly Censado[]): ParticipacionContada {
  const vivas = new Set(censoDeLaCasa.filter(u => u.nombre !== IDENTIDAD_OLVIDADA).map(u => u.id));
  return { conVoto: alCierre.conVoto.filter(f => vivas.has(f)), votaron: alCierre.votaron.filter(f => vivas.has(f)) };
}

// ---------------------------------------------------------------------------
// ¿Qué fila del censo firma esta fila del libro?
//
// En el censo el nombre es clave única (`crearCuenta`), pero, con dos bajas
// llamadas «Identidad olvidada», buscar por nombre daría siempre la primera, y
// le atribuiría las filas de la otra. Por eso de quien se va se anota su fila
// estable, no el número público, que sale del barajado. El 0 es una identidad
// ajena al censo.
//
// El censo se indexa una vez y se consulta por cada fila del libro, como hacen
// los documentos. Devuelve la consulta: el número de la primera fila con ese
// nombre o con esa fila estable.
export function indiceDelCenso(
  censo: readonly { readonly id: number; readonly fila: number; readonly nombre: string }[]
): (nombre: string, filaOlvidada: number | undefined) => number {
  const porNombre = new Map<string, number>();
  const porFila = new Map<number, number>();
  for (const { id, fila, nombre } of censo) {
    if (!porNombre.has(nombre)) porNombre.set(nombre, id);
    if (!porFila.has(fila)) porFila.set(fila, id);
  }
  return (nombre, filaOlvidada) =>
    (filaOlvidada === undefined ? porNombre.get(nombre) : porFila.get(filaOlvidada)) ?? 0;
}
