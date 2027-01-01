// La congelación de un comicio: lo que publica al abrirse su Votación, escrito
// entonces y leído desde entonces.
//
// Sin Angular. El censo y la lista se ordenan y se barajan, y el puesto en el
// barajado numera cada fila (README, «El sorteo, paso a paso»):
//   - el censo, con la huella de su documento, que se publica numerado;
//   - la lista, con la semilla del comicio, secreta hasta que concluye.
// Hasta la Votación esa cuenta es provisional y se rehace con cada cambio; al
// abrirse se escribe (`Comicio.congelacion`), y el número de cada persona y de
// cada contribución deja de calcularse: se lee. Un olvido posterior vacía
// campos y no mueve a nadie; si se lleva una contribución antes del cierre,
// puede bajar el techo de votos desde su acta (`tramosDelTecho`). `reglas` lo
// comprueba sin navegador.
import { numeroDelOlvido } from './actas.ts';
import type { Acta } from './actas.ts';
import { barajadoDeLaLista, barajarConSemilla, csvDe, listaCongeladaDe, numerarPorBarajado, ordenReproducible, semillaDeHuella, sha256 } from './nucleo.ts';
import { conListaCongelada, encuentrosEsperados, techoDeVotos } from './reglas.ts';
import type { Censado, ConfigDelComicio, Fase, Instante } from './reglas.ts';
import { IDENTIDAD_OLVIDADA } from './tipos.ts';
import type { ComicioId, Congelacion, Contribucion, FilaCongelada, SelloDelRegistro } from './tipos.ts';

// El documento del censo: el número, el nombre y el vínculo de cada fila, en el
// orden dado.
export const documentoDelCenso = (filas: readonly { numero: number; nombre: string; vinculo: string }[]): string =>
  csvDe(['ID', 'Nombre y apellidos', 'Vínculo'], filas.map(u => [u.numero.toString(), u.nombre, u.vinculo]));

// Congela un censo y una lista de contribuciones, con la semilla del comicio y
// las cifras de la configuración que quedan fijadas: la ratio de votos, de la
// que salen el techo con las vigentes (`techoDeVotos`) y los encuentros
// previstos (`encuentrosEsperados`), y el umbral de participación.
//
// El censo se ordena por nombre, por el código de cada carácter
// (`ordenReproducible`): así el número de cada cual no depende de las tablas
// del navegador, y el barajado se rehace fuera de él. La huella de ese censo
// alfabético siembra el barajado, así que no puede llevar el número público:
// no se descarga, y la huella que se publica es la del censo numerado.
//
// La lista se ordena por la hoja de cada contribución (`hojaDeLaFila`). Su
// huella es el compromiso que se publica, y la baraja el flujo de la numeración
// con esa huella y la semilla del comicio: mientras la semilla siga secreta, el
// número de cada contribución no se deduce de la huella.
//
// Y el registro administrativo, que se publica al día, queda sellado: cuántas
// actas llevaba al abrirse la Votación y el eslabón de la última (`registro`).
export function congelar(censo: readonly Censado[], contribuciones: readonly Contribucion[],
  cifras: { readonly ratio: number; readonly umbral: number }, semillaDelComicio: string,
  registro: SelloDelRegistro): Congelacion {
  const filas = numerarElCenso(censo);
  const candidatos = contribuciones.filter(p => p.estado === 'vigente').length;
  const { orden, lista } = numerarLaLista(contribuciones, semillaDelComicio);
  return {
    censo: filas.map(({ fila, vinculo, numero }) => ({ fila, vinculo, numero })),
    contribuciones: Object.fromEntries(orden.map((id, i) => [id, i + 1])),
    huellas: { lista, censo: sha256(documentoDelCenso(filas)), registro },
    candidatos,
    encuentros: encuentrosEsperados(censo.length, cifras.ratio, candidatos),
    ratio: cifras.ratio,
    umbral: cifras.umbral
  };
}

// La ratio de votos y el umbral de participación que rigen: los que fijó la
// congelación, que son los que escribe la cabecera de los documentos, o, hasta
// entonces, los de la configuración. Cambiarla después no mueve el techo de
// nadie ni el veredicto.
export const cifrasQueRigen = (fijadas: Congelacion | null, config: ConfigDelComicio | undefined): { ratio: number; umbral: number } =>
  ({ ratio: fijadas?.ratio ?? config?.votosPorParticipante ?? 0, umbral: fijadas?.umbral ?? config?.umbralParticipacion ?? 0 });

// El censo numerado, como se congela: cada fila con su vínculo, su nombre y su
// número, el puesto en el barajado del censo ordenado por nombre, sembrado con
// la huella de ese censo ordenado. Ese número da a cada votante su flujo del
// sorteo, también en la siembra (`datos-demo.ts`).
export function numerarElCenso(censo: readonly Censado[]): { fila: number; vinculo: string; numero: number; nombre: string }[] {
  const porNombre = [...censo].sort((a, b) => ordenReproducible(a.nombre, b.nombre));
  const semilla = semillaDeHuella(sha256(documentoDelCenso(
    porNombre.map((u, i) => ({ numero: i + 1, nombre: u.nombre, vinculo: u.vinculo })))));
  return numerarPorBarajado(porNombre, barajarConSemilla(porNombre.length, semilla),
    (u, numero) => ({ fila: u.id, vinculo: u.vinculo, numero, nombre: u.nombre }));
}

// La lista numerada, como se congela: los ID de sus contribuciones por su
// número, el puesto en el barajado de la lista ordenada por hoja, y la huella
// de esa lista. El sorteo recorre este orden, también en la siembra.
export function numerarLaLista(contribuciones: readonly Pick<Contribucion, 'id' | 'hoja'>[], semilla: string): { orden: string[]; lista: string } {
  const porHoja = [...contribuciones].sort((a, b) => a.hoja < b.hoja ? -1 : a.hoja > b.hoja ? 1 : 0);
  const lista = sha256(listaDeHojas(porHoja));
  return { orden: numerarPorBarajado(porHoja, barajadoDeLaLista(porHoja.length, semilla, lista), p => p.id), lista };
}

// Un comicio se congela al abrirse la Votación; un viaje de la DEMO hacia
// atrás lo descongela. Devuelve la congelación que se escribe, `null` si se
// descongela o `undefined` si nada cambia. El comicio que ya vota no llega a
// descongelarse: su reloj no baja de la apertura de su Votación (`instanteDe`).
export function congelacionTras(fase: Fase, escrita: Congelacion | null,
  vigente: () => Congelacion): Congelacion | null | undefined {
  const publicada = conListaCongelada(fase);
  if (publicada && !escrita) return vigente();
  if (!publicada && escrita) return null;
  return undefined;
}

// El censo congelado: las filas de la casa que figuran en él, como están hoy
// pero con el vínculo que tenían al congelarse. Una corrección posterior cuenta
// en los comicios con el censo aún sin congelar y no toca ninguno publicado.
// La fila de quien ejerció el olvido va como la deja la casa, sin nombre ni
// vínculo.
export function censoCongelado(censo: readonly Censado[], congeladas: readonly FilaCongelada[]): Censado[] {
  const entonces = new Map(congeladas.map(f => [f.fila, f.vinculo]));
  return censo.filter(p => entonces.has(p.id)).map(p =>
    p.nombre === IDENTIDAD_OLVIDADA || entonces.get(p.id) === p.vinculo ? p : { ...p, vinculo: entonces.get(p.id)! });
}

// Esas filas con su número (`id`) y en su orden: el censo como se publica.
export function censoNumerado<T extends { fila: number }>(filas: readonly T[],
  congeladas: readonly FilaCongelada[]): (T & { id: number })[] {
  const numero = new Map(congeladas.map(f => [f.fila, f.numero]));
  return filas.flatMap(u => numero.has(u.fila) ? [{ id: numero.get(u.fila)!, ...u }] : [])
    .sort((a, b) => a.id - b.id);
}

// La lista con el número de cada contribución y en su orden: como se publica.
// Todas lo tienen: congelada, la lista no admite firmas, y la que retira un
// olvido conserva el suyo.
export const listaNumerada = (lista: readonly Contribucion[], { contribuciones }: Congelacion): { numero: number; contribucion: Contribucion }[] =>
  lista.map(contribucion => ({ numero: contribuciones[contribucion.id], contribucion })).sort((a, b) => a.numero - b.numero);

// La lista de hojas (`listaCongeladaDe`): una por contribución, también por la
// retirada y por la que perdió un nombre, que conservan la suya. Su huella
// es el compromiso de la congelación, y la de hoy se compara con ella: un
// olvido no la mueve. Una contribución sin hoja (solo las fabrica una
// comprobación: lo guardado la exige) cuenta con la hoja vacía.
export const listaDeHojas = (lista: readonly Pick<Contribucion, 'hoja'>[]): string =>
  listaCongeladaDe(lista.map(p => p.hoja ?? ''));

// Tras un olvido en la casa, los vínculos de cada censo congelado pierden el
// nombre de quien se va: el de su fila se vacía, y en los demás se tacha como
// en sus filas de la casa (`queda`).
export function congelacionTrasElOlvido(congelacion: Congelacion, filaOlvidada: number | undefined,
  queda: (vinculo: string) => string): Congelacion {
  return {
    ...congelacion,
    censo: congelacion.censo.map(f => {
      const vinculo = f.fila === filaOlvidada ? '' : queda(f.vinculo);
      return vinculo === f.vinculo ? f : { ...f, vinculo };
    })
  };
}

// El techo de votos que rigió desde que se abrió la Votación, por tramos:
//   - el de la ratio fijada, con las vigentes de entonces;
//   - tras cada olvido que se llevó una contribución antes del cierre, el que
//     quedó, si cambió, con el acta que lo bajó: su ordinal en el registro del
//     comicio y su hora.
// Un olvido que no cambia el techo no abre tramo, pero cuenta para el
// siguiente. Lo escribe la cabecera del libro, para comparar con él los votos
// de cada cual sin preguntar al servicio. Del registro llegan las actas que
// cuenta el sello del cierre, y no cuantas lleven una hora anterior: con el día
// de la DEMO movido atrás, una firmada después también puede llevarla.
export type TramoDelTecho = { desde: { ordinal: number; fechada: Instante } | null; vigentes: number; techo: number };

export function tramosDelTecho(congelacion: Congelacion, contribuciones: readonly Contribucion[],
  hastaElCierre: readonly Acta[], comicio: ComicioId): TramoDelTecho[] {
  const filaDe = new Map(congelacion.censo.map(f => [f.numero, f.fila]));
  const retiradas = new Set(contribuciones.flatMap(p => p.estado === 'retirada' && p.fila !== undefined ? [p.fila] : []));
  let vigentes = congelacion.candidatos;
  const tramos: TramoDelTecho[] = [{ desde: null, vigentes, techo: techoDeVotos(congelacion.ratio, vigentes) }];
  hastaElCierre.forEach((acta, i) => {
    const numero = numeroDelOlvido(acta, comicio);
    if (!numero || !retiradas.has(filaDe.get(numero) ?? -1)) return;
    vigentes--;
    const techo = techoDeVotos(congelacion.ratio, vigentes);
    if (techo !== tramos[tramos.length - 1].techo) tramos.push({ desde: { ordinal: i + 1, fechada: acta.fechada }, vigentes, techo });
  });
  return tramos;
}
