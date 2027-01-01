import { ApplicationRef, DestroyRef, Injector, WritableSignal, afterNextRender } from '@angular/core';
import { trasPintar } from './vista';
import { conSuVerbo } from '../../services/cifras';

// Las listas largas, por tramos:
//   - el foco en la primera fila nueva tras «Mostrar más»;
//   - el tramo que alcanza la fila con el foco al filtrar;
//   - la subida desde el tramo de una fila lejana;
//   - las filas que dan su anchura a las columnas;
//   - el recuento de lo que responde y de lo que se ve.

// Tras «Mostrar más», el foco va a la primera fila nueva: con el último tramo
// el botón desaparece y el foco caería al principio de la página. `tabla` es
// el contenedor, porque una sala puede tener dos tablas.
export function enfocarFilaNueva(tabla: HTMLElement | undefined, indice: number, inyector: Injector) {
  afterNextRender(() => enfocarFila(tabla, indice), { injector: inyector });
}

export function enfocarFila(tabla: HTMLElement | undefined, indice: number) {
  const fila = tabla?.querySelectorAll<HTMLElement>('tbody tr.fila-cuerpo')[indice];
  if (!fila) return;
  fila.tabIndex = -1;
  fila.focus();
}

// Al filtrar se vuelve al primer tramo, que se alarga lo justo para incluir
// la fila del control con el foco (`desde`); si no, el foco se perdería. La
// fila se reconoce por su atributo: por defecto, el `data-par` de Comparaciones
// y de su ejemplo; en el registro, `data-acta`. `ids` son los de las filas que
// se ven, en su orden.
export function tramoConLaFila(ids: readonly string[], desde: Element | null, tramo: number, atributo = 'par'): number {
  const id = desde?.closest<HTMLElement>(`tr[data-${atributo}]`)?.dataset[atributo];
  const i = id === undefined ? -1 : ids.indexOf(id);
  return (Math.floor(Math.max(i, 0) / tramo) + 1) * tramo;
}

// Pinta una tabla larga empezando por el tramo de una fila lejana. Pintar de
// una vez los cientos de filas de encima dejaría sin respuesta un cuarto de
// segundo el toque que filtra o deshace. Se pinta primero el tramo de la fila,
// desde `desde`, y el foco vuelve a ella; los de encima llegan de uno en uno,
// cada uno tras pintarse el anterior. `desde` es un `linkedSignal` del límite
// de la tabla y vuelve a 0 si el límite cambia: «Mostrar más», otro filtro o
// salir de la pantalla acaban la subida.
//
// La fila no se mueve en la vista. Donde el navegador no ancla el
// desplazamiento (Safari, o Chromium con la página arriba del todo), lo que
// crece encima la empujaría hacia abajo, así que la página se desplaza otro
// tanto. Cada tramo se pinta en el acto (`tick`), para que entre medir y pintar
// no quepa un desplazamiento de quien lee.
//
// Si el tramo de la fila es el último y se queda corto, se pinta un tramo
// entero hasta la última de las `filas`: con pocas filas la página no llenaría
// la ventana, y la fila saltaría hacia abajo al crecer lo de encima.
const subidas = new WeakMap<WritableSignal<number>, number>();
export function pintarDesdeSuTramo(desde: WritableSignal<number>, finDeSuTramo: number, filas: number, tramo: number,
    ancla: HTMLElement | null, inyector: Injector) {
  let esperado = Math.max(0, Math.min(finDeSuTramo, filas) - tramo);
  desde.set(esperado);
  const vuelta = (subidas.get(desde) ?? 0) + 1;
  subidas.set(desde, vuelta);
  if (!esperado) return;
  const app = inyector.get(ApplicationRef), tabla = inyector.get(DestroyRef);
  const paso = () => {
    if (subidas.get(desde) !== vuelta || desde() !== esperado || tabla.destroyed) return;
    const antes = ancla?.isConnected ? ancla.getBoundingClientRect().top : null;
    esperado = Math.max(0, esperado - tramo);
    desde.set(esperado);
    app.tick();
    const corrido = antes !== null && ancla?.isConnected ? ancla.getBoundingClientRect().top - antes : 0;
    if (Math.abs(corrido) >= 1) window.scrollBy({ top: corrido, behavior: 'instant' });
    if (esperado) trasPintar(paso);
  };
  afterNextRender(() => trasPintar(paso), { injector: inyector });
}

// Las filas que dan su anchura a cada columna desde la cabecera (`medida`,
// styles.css), para que no se muevan de lado al llegar los tramos: de cada
// medida, las tres mayores. Una tabla mide de cada columna lo que ocupa en un
// renglón y su palabra más larga. Aquí se cuentan en signos, y la letra es de
// ancho variable: entre tres va la más ancha, salvo empate de unas décimas.
export function masAnchas<T>(filas: readonly T[], ...medidas: ((fila: T) => number)[]): T[] {
  const elegidas = new Set<T>();
  for (const medir of medidas) {
    const mayores: { fila: T; m: number }[] = [];
    for (const fila of filas) {
      const m = medir(fila);
      if (mayores.length === 3 && m <= mayores[2].m) continue;
      mayores.push({ fila, m });
      mayores.sort((a, b) => b.m - a.m);
      if (mayores.length > 3) mayores.pop();
    }
    for (const { fila } of mayores) elegidas.add(fila);
  }
  return [...elegidas];
}
export const palabraMasLarga = (texto: string) => texto.split(/\s+/).reduce((m, p) => Math.max(m, p.length), 0);

// Recuento del buscador de una tabla por tramos. Si el tramo corta los
// resultados de una búsqueda o de un filtro (`acotada`), se dan las
// coincidencias y las visibles por separado; si no se ha buscado nada, nada
// responde, y bastan las visibles. El verbo concierta con la cifra, que el
// lector de pantalla anuncia: «Se ve 1 de 25».
export function recuentoPorTramos(responden: number, seVen: number, deCuantas: string, acotada: boolean): string {
  if (acotada && seVen < responden) return `${conSuVerbo(responden, 'Responde', 'Responden')} de ${deCuantas}.${cuantasSeVen(responden, seVen)}`;
  return `${conSuVerbo(seVen, 'Se ve', 'Se ven')} de ${deCuantas}${seVen < responden ? ', y el resto sale con «Mostrar más»' : ''}.`;
}

// Lo que se ve de una lista por tramos, si no se ve entera:
// ` Se ven N, y el resto sale con «Mostrar más».`, con su espacio delante; o
// nada.
export const cuantasSeVen = (responden: number, seVen: number): string =>
  seVen < responden ? ` ${conSuVerbo(seVen, 'Se ve', 'Se ven')}, y el resto sale con «Mostrar más».` : '';
