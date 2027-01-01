// Reglas del duelo: qué comparaciones se han servido a cada cual, cuál toca
// sortearle, cuál se le debe al volver a la sala y qué voto vale.
//
// Sin Angular. El sorteo es de `nucleo.ts` y el recuento, de `reglas.ts`; este
// módulo cubre lo que va entre los dos: pesar con el último bloque cerrado, no
// repetir par, no elegir duelo saliendo y volviendo, y no votar lo no sorteado,
// también para quien llame al servicio sin pasar por la sala. Lo comprueba
// `reglas`, sin navegador.
import { puntuacion, sortearPar } from './nucleo.ts';
import { contarVotos, esperaCumplida, parejasDistintas, votosDe } from './reglas.ts';
import type { Emparejamiento, FilaDelLibro, Instante, Votos, VotoDelLibro } from './reglas.ts';

// Si una fila del libro es un voto.
export const esVoto = (fila: FilaDelLibro): fila is VotoDelLibro => fila.tipo === 'voto';

// Un par sin orden: A contra B es el mismo duelo que B contra A (§9.1).
export const parSinOrden = (a: string, b: string): string => [a, b].sort().join('|');

// Los duelos que ya cerró un voto, por el ordinal que el voto hereda de su
// emparejamiento: entre propuesta y voto puede haber filas de otras personas.
export const duelosVotados = (libro: readonly FilaDelLibro[]): Set<number> =>
  new Set(libro.filter(esVoto).map(fila => fila.duelo));

// Los pares ya servidos a alguien entre contribuciones del bombo, votados o no:
// no se vuelven a sortear (regla de no repetición).
export function paresServidosA(votante: string, libro: readonly FilaDelLibro[], bombo: ReadonlySet<string>): Set<string> {
  const servidos = new Set<string>();
  for (const fila of libro) {
    if (fila.tipo === 'emparejamiento' && fila.votante === votante && fila.contendientes.every(id => bombo.has(id))) {
      servidos.add(parSinOrden(...fila.contendientes));
    }
  }
  return servidos;
}

// El recuento con que se sortea: el de los primeros `corte` votos del libro, ya
// ordenado, que son los de los bloques cerrados (`bloqueDelSorteo`). Los del
// bloque en curso aún no pesan (§9.1).
export function recuentoHasta(libro: readonly FilaDelLibro[], corte: number): ReadonlyMap<string, Votos> {
  const prefijo: FilaDelLibro[] = [];
  let votos = 0;
  for (const fila of libro) {
    if (esVoto(fila)) {
      if (votos === corte) break;
      votos++;
    }
    prefijo.push(fila);
  }
  return contarVotos(prefijo);
}

// El bombo de quien vota, también en la siembra: las vigentes que no son suyas.
// Se aparta del diseño de origen (divergencia «propia» del README): con pocas
// candidatas la propia saldría a menudo y el conflicto de interés sería
// estructural.
export const bomboDe = <C extends { readonly firmante: string; readonly retirada?: boolean }>(votante: string, lista: readonly C[]): C[] =>
  lista.filter(c => !c.retirada && c.firmante !== votante);

// El duelo que toca a quien vota, el mismo en la sala y en la siembra: un par
// de su bombo (los identificadores estables, en el orden de la lista) que el
// libro aún no le ha servido, sorteado con los pesos (F+1)/(C+1) del recuento
// (`sortearPar`). Devuelve los dos índices, en el orden en que se enseñan, o
// null sin gastar azar si ya no le queda ningún par.
export function sortearDuelo(votante: string, libro: readonly FilaDelLibro[], bombo: readonly string[],
  recuento: ReadonlyMap<string, Votos>, azar: () => number): [number, number] | null {
  const servidos = paresServidosA(votante, libro, new Set(bombo));
  if (servidos.size >= parejasDistintas(bombo.length)) return null;
  const pesos = bombo.map(id => {
    const { aFavor, enContra } = votosDe(recuento, id);
    return puntuacion(aFavor, enContra);
  });
  return sortearPar(pesos, (i, j) => servidos.has(parSinOrden(bombo[i], bombo[j])), azar);
}

// Emparejamientos servidos y sin votar, del más reciente al más antiguo.
function abiertosDe(votante: string, libro: readonly FilaDelLibro[]): Emparejamiento[] {
  const cerrados = duelosVotados(libro);
  const abiertos: Emparejamiento[] = [];
  for (let i = libro.length - 1; i >= 0; i--) {
    const fila = libro[i];
    if (fila.tipo === 'emparejamiento' && fila.votante === votante && !cerrados.has(fila.duelo)) abiertos.push(fila);
  }
  return abiertos;
}

// El duelo debido al volver: el emparejamiento abierto más reciente con las dos
// contribuciones en el bombo, en su orden. No consume azar ni añade fila. Si una
// retirada lo invalida, se busca el anterior.
export function dueloPendiente<P>(votante: string, libro: readonly FilaDelLibro[], bombo: ReadonlyMap<string, P>): [P, P] | null {
  for (const { contendientes: [a, b] } of abiertosDe(votante, libro)) {
    const primera = bombo.get(a);
    const segunda = bombo.get(b);
    if (primera && segunda && primera !== segunda) return [primera, segunda];
  }
  return null;
}

// El duelo como se sirve: el número público y el texto de cada contribución, y
// nada más. Van sin las dos firmas, que el antifaz tapa hasta que se cumple la
// espera (una regla de la DEMO que guarda el servicio: divergencia «antifaz»
// del README). Tampoco llevan su número estable ni su hora: revelarían el orden
// de llegada y, a quien sepa cuándo firmó cada cual, la autoría. Se copia campo a
// campo, para que un campo nuevo de la contribución no salga sin decidirlo.
export interface ContribucionEnDuelo { readonly id: string; readonly texto: string }
export const comoSeSirve = ([a, b]: readonly [ContribucionEnDuelo, ContribucionEnDuelo]): [ContribucionEnDuelo, ContribucionEnDuelo] =>
  [{ id: a.id, texto: a.texto }, { id: b.id, texto: b.texto }];

// Desde cuándo corre la espera de un duelo: cuándo se sirvió, con el reloj real
// (`escrita`). Una fila sin esa marca, como las sembradas, se sirvió a la hora
// que dice.
export const inicioDeLaEspera = (fila: FilaDelLibro): Instante => fila.escrita ?? fila.fechada;

// El emparejamiento abierto para ese par, en cualquier orden: el voto hereda su
// duelo.
export function emparejamientoAbierto(votante: string, libro: readonly FilaDelLibro[], a: string, b: string): FilaDelLibro | null {
  const clave = parSinOrden(a, b);
  return abiertosDe(votante, libro).find(({ contendientes }) => parSinOrden(...contendientes) === clave) ?? null;
}

// Los votos que lleva dados: sus filas de voto. Un duelo abandonado no gasta
// ninguno, y una retirada ajena no devuelve los ya emitidos.
export const votosDados = (votante: string, libro: readonly FilaDelLibro[]): number =>
  libro.filter(fila => esVoto(fila) && fila.votante === votante).length;

// Las comparaciones que le quedan a una cuenta bajo el techo, que es común a
// todo el censo. Nunca negativas: una retirada baja el techo, pero no devuelve
// votos.
export const quedanPorJuzgar = (techo: number, votados: number): number => Math.max(0, techo - votados);

// Qué duelo se sirve a quien entra en la sala, o por qué ninguno. Las
// condiciones son las de un voto, en su orden: momento, persona y techo. Con él
// agotado, una propuesta quedaría abierta para siempre. Volver o recargar
// recupera la propuesta pendiente sin consumir azar ni añadir fila, también si
// ya no cabe otra espera antes del cierre: lo que no se sortea es uno nuevo que
// no se podría votar. Y uno nuevo sale del flujo de quien vota, por su número
// del censo, que ha de tener.
type MotivoSinDuelo = 'fuera-de-plazo' | 'sin-participar' | 'sin-cupo' | 'sin-tiempo' | 'sin-numero';

interface EntradaEnLaSala {
  enVotacion: boolean;
  participa: boolean;
  porJuzgar: number;     // las comparaciones que le quedan bajo el techo
  pendiente: boolean;    // si tiene un duelo servido sin votar
  cabeLaEspera: boolean; // si una espera entera cabe aún en la Votación
  numero: number;        // su número del censo, o 0
}

export function dueloQueToca(e: EntradaEnLaSala): 'pendiente' | 'nuevo' | MotivoSinDuelo {
  if (!e.enVotacion) return 'fuera-de-plazo';
  if (!e.participa) return 'sin-participar';
  if (e.porJuzgar <= 0) return 'sin-cupo';
  if (e.pendiente) return 'pendiente';
  if (!e.cabeLaEspera) return 'sin-tiempo';
  return e.numero > 0 ? 'nuevo' : 'sin-numero';
}

// Por qué no vale un voto, o null si vale. Las condiciones se miran en orden:
// momento, persona, techo, par y espera.
export type MotivoSinVotar =
  | 'fuera-de-plazo'  // la Votación no está abierta: un voto después del cierre corregiría el resultado
  | 'sin-participar'  // la sesión no participa: sin cuenta activada, fuera del censo, o del servicio
  | 'sin-cupo'        // agotó el techo de votos, que es común a todo el censo
  | 'par-invalido'    // un identificador vacío, o una contribución contra sí misma
  | 'no-juzgable'     // la propia, una retirada o una que no existe
  | 'sin-proponer'    // ningún sorteo le sirvió ese par, o ya lo votó
  | 'espera';         // el duelo no lleva treinta segundos servido

interface Voto {
  enVotacion: boolean;
  participa: boolean;
  votados: number;                    // los votos que ya emitió
  techo: number;                      // el techo común de votos
  gana: string;                       // identificadores estables
  pierde: string;
  juzgables: ReadonlySet<string>;     // el bombo de quien vota: sin la suya ni las retiradas
  abierto: FilaDelLibro | null;       // su emparejamiento abierto para ese par
  ahora: Instante;                    // con el reloj real, el de la espera
}

export function motivoSinVotar(v: Voto): MotivoSinVotar | null {
  if (!v.enVotacion) return 'fuera-de-plazo';
  // Vota quien ha activado su cuenta y está en el censo del comicio, no quien
  // solo la tiene.
  if (!v.participa) return 'sin-participar';
  if (v.votados >= v.techo) return 'sin-cupo';
  // Un voto vacío o de una contribución contra sí misma no forma un par. Las
  // guardas siguientes también lo pararían, con otro motivo.
  if (!v.gana || !v.pierde || v.gana === v.pierde) return 'par-invalido';
  // Ni la propia ni una retirada: si solo lo impidiera el sorteo, repetir el
  // duelo a mano subiría cualquier contribución al primer puesto.
  if (!v.juzgables.has(v.gana) || !v.juzgables.has(v.pierde)) return 'no-juzgable';
  // Solo lo propuesto: un par votado o no servido no tiene emparejamiento
  // abierto.
  if (!v.abierto) return 'sin-proponer';
  // La espera se cuenta desde que el libro sirvió el emparejamiento, no con un
  // cronómetro de la pantalla, y con el reloj real (`inicioDeLaEspera`).
  if (!esperaCumplida(inicioDeLaEspera(v.abierto), v.ahora)) return 'espera';
  return null;
}
