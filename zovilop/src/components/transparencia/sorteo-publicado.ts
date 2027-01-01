// El reparto del libro de Comparaciones, rehecho con lo publicado: cada
// emparejamiento ha de salir del sorteo del servicio (`sortearPar`), con el
// flujo de su votante y los votos que pesaban entonces, y cada contribución en
// el lado en que se enseñó (README, «El sorteo, paso a paso»). No salen una
// pareja escogida a propósito ni lo que sigue a un voto cambiado.
//
// Un olvido anula filas, y lo que decían ya no consta. El emparejamiento
// anulado sale del sorteo, como los demás. Del voto anulado se prueban los dos
// sentidos cuando empieza a pesar, y vale el que reproduce el resto del libro:
// es una búsqueda en profundidad, en la que cada rama llega hasta el primer
// emparejamiento que no sale.
//
// Sin Angular: lo leen también las unitarias.
import { extraccionDelSorteo, puntuacion, sortearPar } from '../../services/nucleo.ts';
import { TEXTO_RETIRADO } from '../../services/tipos.ts';
import type { LibroPublicado, OlvidoPublicado } from './libro-publicado.ts';
import type { ContribucionPublicada } from './lista-publicada.ts';

// Cuántos sorteos se rehacen como mucho, además de los del libro: con muchos
// votos anulados en un mismo bloque, sus sentidos posibles son demasiados para
// una pantalla.
const TOPE_DE_SORTEOS = 10_000;

// La primera fila que no sale del sorteo, por su número, en la rama que llega
// más lejos; 0, si salen todas; y nulo, si el tope no ha dejado decidirlo.
export function filaFueraDelSorteo({ filas, semilla, lista, m }: Pick<LibroPublicado, 'filas' | 'semilla' | 'lista' | 'm'>,
  contribuciones: readonly ContribucionPublicada[], olvidos: readonly OlvidoPublicado[], tope = TOPE_DE_SORTEOS): number | null {
  // Las contribuciones por su número público, el orden del bombo; y quién se
  // había ido ya en una fila: su acta dice tras cuál, y desde la siguiente no
  // cuentan ni sus votos ni lo que firmó.
  const bombo = [...contribuciones].sort((a, b) => Number(a.id) - Number(b.id));
  const seHaIdo = (numero: string, r: number) => olvidos.some(o => !!numero && o.numero === numero && o.fila <= r);

  // Lo que no depende de lo que dijera una fila anulada. De cada fila, la
  // primera de su par, la de su emparejamiento (`suDuelo`). Y de cada
  // emparejamiento, los anteriores de su votante, las contribuciones que se le
  // podían servir y los votos que pesaban: los primeros bloques enteros de los
  // que quedaban. Lo que se le podía servir solo cambia con un olvido.
  const primera = new Map<string, number>(), servidos = new Map<string, number[]>(), suDuelo: number[] = [];
  const emparejamientos: { r: number; antes: readonly number[]; suyas: readonly number[]; pesan: readonly number[] }[] = [];
  let quedan: number[] = [], pesan: number[] = [], lasDe = new Map<string, readonly number[]>();
  filas.forEach((f, r) => {
    const seFue = olvidos.some(o => !!o.numero && o.fila === r);
    if (seFue) {
      quedan = quedan.filter(v => !seHaIdo(filas[v].votante, r));
      lasDe = new Map();
    }
    const corte = Math.floor(quedan.length / m) * m;
    if (seFue || corte !== pesan.length) pesan = quedan.slice(0, corte);
    suDuelo[r] = primera.get(f.par) ?? r;
    if (suDuelo[r] !== r) {
      if (!seHaIdo(f.votante, r)) quedan.push(r);
      return;
    }
    primera.set(f.par, r);
    const antes = servidos.get(f.votante) ?? [];
    servidos.set(f.votante, [...antes, r]);
    const suyas = lasDe.get(f.votante)
      ?? bombo.flatMap((c, i) => c.firma === f.votante || (c.texto === TEXTO_RETIRADO && seHaIdo(c.firma, r)) ? [] : [i]);
    lasDe.set(f.votante, suyas);
    emparejamientos.push({ r, antes, suyas, pesan });
  });

  // Lo que se va rehaciendo, por su fila: la pareja que sale, con lo que lleva
  // gastado del flujo su votante, y de cada voto anulado que ya pesa, si ganó la
  // primera. Volver atrás es escribirlo otra vez.
  const parejas: { i: number; j: number; gastadas: number }[] = [], ganoLaPrimera: (boolean | undefined)[] = [];
  const flujos = new Map<string, number[]>();
  const extraer = (votante: string, k: number) => {
    let flujo = flujos.get(votante);
    if (!flujo) flujos.set(votante, flujo = []);
    return flujo[k] ??= extraccionDelSorteo(semilla, lista, Number(votante), k);
  };
  let sorteos = 0, masLejos = 0;
  const agotado = () => sorteos > emparejamientos.length + tope;
  const noSale = (r: number) => { masLejos = Math.max(masLejos, r + 1); return false; };

  function salenDesde(e: number): boolean {
    if (agotado()) return false;
    let pesados: readonly number[] | null = null, aFavor: number[] = [], enContra: number[] = [];
    for (; e < emparejamientos.length; e++) {
      const { r, antes, suyas, pesan } = emparejamientos[e], f = filas[r];
      if (f.tipo === 'voto' || seHaIdo(f.votante, r)) return noSale(r);
      if (pesan !== pesados) {
        pesados = pesan;
        aFavor = bombo.map(() => 0);
        enContra = bombo.map(() => 0);
        for (const v of pesan) {
          const voto = filas[v], { i, j } = parejas[suDuelo[v]];
          const laPrimera = voto.tipo === 'voto' ? voto.gana === bombo[i].id : ganoLaPrimera[v];
          if (laPrimera === undefined) {
            for (const sentido of [true, false]) {
              ganoLaPrimera[v] = sentido;
              if (salenDesde(e)) return true;
            }
            ganoLaPrimera[v] = undefined;
            return false;
          }
          aFavor[laPrimera ? i : j]++;
          enContra[laPrimera ? j : i]++;
        }
      }
      sorteos++;
      let gastadas = antes.length ? parejas[antes[antes.length - 1]].gastadas : 0;
      const yaServida = (a: number, b: number) => antes.some(d => {
        const { i, j } = parejas[d];
        return (i === suyas[a] && j === suyas[b]) || (i === suyas[b] && j === suyas[a]);
      });
      const par = sortearPar(suyas.map(i => puntuacion(aFavor[i], enContra[i])), yaServida, () => extraer(f.votante, ++gastadas));
      if (!par) return noSale(r);
      const [i, j] = par.map(k => suyas[k]);
      parejas[r] = { i, j, gastadas };
      if (f.tipo === 'emparejamiento' && (bombo[i].id !== f.contendientes[0] || bombo[j].id !== f.contendientes[1])) return noSale(r);
    }
    return true;
  }
  return salenDesde(0) ? 0 : agotado() ? null : masLejos;
}
