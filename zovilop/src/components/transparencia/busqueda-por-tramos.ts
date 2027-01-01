import { DestroyRef, Injector, Signal, WritableSignal, computed, inject, linkedSignal, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Historial, delRetrato, esBusqueda, esTramo } from '../ui/historial';
import { estorbo, mismosTerminos, terminosDe } from '../ui/busqueda';
import type { Estorbo } from '../ui/busqueda';
import { enfocarTrasPintar } from '../ui/foco';
import { enfocarFilaNueva } from '../ui/tramos';
import { Impresion } from '../ui/impresion';

// Lo que comparten el censo y las contribuciones de Transparencia: una lista
// publicada que se busca entera y se pinta por tramos de cien, para que mil
// filas se pinten rápido. Cada pantalla la crea al construirse (pide
// `inject`) y pone lo suyo: qué filas tiene, cuándo responde una y qué
// parámetro trae la búsqueda hecha.
//
// - El parámetro (`?censo=18`, `?contribucion=7`) trae buscado el número, como
//   «#18»: un 18 suelto casaría con «Escalera 18». Se lee una vez: las
//   pestañas no arrastran el parámetro.
// - Con «atrás», «adelante» o al recargar vuelve como se dejó (`Historial`): la
//   búsqueda, aunque se vaciara la que trajo la dirección, y el tramo, para que
//   el sitio guardado caiga donde estaba.
// - Una búsqueda nueva vuelve al primer tramo; en papel va entera
//   (`impresion.ts`).
export class BusquedaPorTramos<T> {
  private static readonly TRAMO = 100;
  private readonly impresion = inject(Impresion);
  private readonly inyector = inject(Injector);
  private readonly dejado = inject(Historial).retratarse(() => ({ consulta: this.consulta(), tramo: this.limite() }), inject(DestroyRef));
  readonly consulta: WritableSignal<string>;
  readonly terminos: Signal<readonly string[]>;
  // Todas las filas que responden a la búsqueda; sin lista publicada, ninguna.
  readonly responden: Signal<readonly T[]>;
  // La palabra que vacía la búsqueda, si es una (`estorbo`).
  readonly estorbo: Signal<Estorbo | null>;
  private readonly limite: WritableSignal<number>;

  // `lista`, la lista entera, o `null` mientras no se publica; `responde`, si
  // una fila responde a unos términos: la lista y su estorbo preguntan lo
  // mismo.
  constructor(lista: () => readonly T[] | null, responde: (terminos: readonly string[], fila: T) => boolean, parametro: string) {
    const numero = inject(ActivatedRoute).snapshot.queryParamMap.get(parametro);
    this.consulta = signal(delRetrato(this.dejado, 'consulta', esBusqueda) ?? (numero && /^\d+$/.test(numero) ? '#' + numero : ''));
    this.terminos = computed(() => terminosDe(this.consulta()), { equal: mismosTerminos });
    this.responden = computed(() => {
      const filas = lista();
      if (!filas) return [];
      const terminos = this.terminos();
      return filas.filter(fila => responde(terminos, fila));
    });
    this.estorbo = computed(() => {
      const filas = lista();
      return filas ? estorbo(filas, this.terminos(), responde) : null;
    });
    this.limite = linkedSignal({ source: () => this.terminos().join(' '), computation: () => BusquedaPorTramos.TRAMO });
    const tramo = delRetrato(this.dejado, 'tramo', esTramo);
    if (tramo) this.limite.set(tramo);
  }

  // Las del tramo que se ve, o todas en papel.
  delTramo<U>(filas: readonly U[]): U[] {
    return filas.slice(0, this.impresion.tope(this.limite()));
  }

  // Un tramo más, con el foco en su primera fila: `primera`, cuántas se veían.
  verMas(tabla: HTMLElement | undefined, primera: number) {
    this.limite.update(n => n + BusquedaPorTramos.TRAMO);
    enfocarFilaNueva(tabla, primera, this.inyector);
  }

  // El atajo a la fila propia desaparece al usarse: el foco pasa al buscador,
  // que puede ir fuera de la tabla.
  alBuscador(id: string) {
    enfocarTrasPintar(document.body, this.inyector, `#${CSS.escape(id)}`);
  }
}
