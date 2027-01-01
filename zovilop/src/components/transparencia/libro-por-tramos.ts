import { ElementRef, Injector, Signal, WritableSignal, computed, inject, linkedSignal, signal } from '@angular/core';
import { Impresion } from '../ui/impresion';
import { devolverFoco } from '../ui/foco';
import { enfocarFilaNueva, pintarDesdeSuTramo, tramoConLaFila } from '../ui/tramos';

// Una lista larga de Transparencia, por tramos de sesenta y filtrable desde una
// de sus filas. Filtrar o quitar el filtro lleva al tramo de la fila desde la
// que se pidió, que se pinta antes que los de encima, y le devuelve el foco
// (`filtrarDesdeLaFila`, `quitarFiltroDesdeLaFila`); «Mostrar más» lo lleva a
// la primera fila nueva. En papel va entera (`impresion.ts`). Cada fila se
// reconoce por su `data-<atributo>`, con el valor que da `clave`.
//
// Qué se filtra lo pone cada lista: el libro de Comparaciones (abajo) y el
// registro de la casa (`administracion.component.ts`). Se crea al construir
// la pantalla (pide `inject`) con sus filas, ya filtradas.
export class ListaPorTramos<F> {
  static readonly TRAMO = 60;
  private readonly impresion = inject(Impresion);
  private readonly inyector = inject(Injector);
  private readonly raiz: HTMLElement = inject(ElementRef).nativeElement;
  readonly limite = signal(ListaPorTramos.TRAMO);
  // Desde qué fila se pinta: la primera, salvo mientras llegan los tramos de
  // encima de una fila lejana (`pintarDesdeSuTramo`).
  readonly desde = linkedSignal({ source: this.limite, computation: () => 0 });
  // Las del tramo que se ve, las pintadas de ellas y si quedan más.
  readonly visibles = computed(() => this.filas().slice(0, this.impresion.tope(this.limite())));
  readonly pintadas = computed(() => this.visibles().slice(this.impresion.inicio(this.desde())));
  readonly hayMas = computed(() => this.filas().length > this.impresion.tope(this.limite()));
  private origen: HTMLElement | null = null;

  constructor(private readonly filas: () => readonly F[], private readonly clave: (fila: F) => string,
              private readonly tabla: () => HTMLElement | undefined, private readonly atributo = 'par') {}

  // `cambiar` pone el filtro, desde la fila del botón pulsado, si la hay.
  filtrarDesdeLaFila(cambiar: () => void) {
    this.recordarOrigen();
    cambiar();
    this.llegarALaFila(this.origen);
    devolverFoco(this.origen, this.inyector);
  }

  // `quitar` lo quita: el foco vuelve al distintivo que filtró o, si no se
  // filtró desde la lista, a donde diga `siNo`.
  quitarFiltroDesdeLaFila(quitar: () => void, siNo: () => void) {
    const origen = this.origen;
    this.origen = null;
    quitar();
    this.llegarALaFila(origen);
    devolverFoco(origen, this.inyector, siNo);
  }

  // Para un filtro que no se pidió desde una fila, como «Ver solo mis 9 votos»:
  // al quitarlo, el foco no vuelve a ninguna.
  olvidarElOrigen() { this.origen = null; }

  verMas() {
    const primera = this.visibles().length;
    this.limite.update(n => n + ListaPorTramos.TRAMO);
    enfocarFilaNueva(this.tabla(), primera, this.inyector);
  }

  // Hasta el tramo de la fila de `origen`, que se pinta antes que los de encima.
  private llegarALaFila(origen: HTMLElement | null) {
    const filas = this.filas();
    const fin = tramoConLaFila(filas.map(f => this.clave(f)), origen, ListaPorTramos.TRAMO, this.atributo);
    this.limite.set(fin);
    pintarDesdeSuTramo(this.desde, fin, filas.length, ListaPorTramos.TRAMO, origen, this.inyector);
  }

  // El botón es el del clic en curso, y no el que tiene el foco: Safari no se
  // lo da al pulsarlo y, sin fila a la que volver, la página encogería con la
  // vista por debajo de lo que queda.
  private recordarOrigen() {
    const a = (window.event?.target as Element | undefined)?.closest?.('button') ?? document.activeElement;
    this.origen = a instanceof HTMLElement && this.raiz.contains(a) ? a : null;
  }
}

// Lo que el filtro y los tramos leen de una fila del libro: su emparejamiento,
// sus dos contendientes y quien votó, por su número del censo.
interface FilaDelLibro { par: string; contendientes: readonly string[]; votante: string }
// Y del filtro, qué filtra: una contribución o un votante. Comparaciones le
// añade la etiqueta de su barra.
export interface FiltroDelLibro { tipo: 'contribucion' | 'votante'; valor: string }

// El libro de Comparaciones como se lee en pantalla, el del documento y su
// ejemplo plegado (`muestra.component.ts`): filtrable por contribución o por
// votante, y volver a pulsar el mismo distintivo deshace el filtro. Cada fila
// se reconoce por su emparejamiento (`data-par`).
//
// Cada pantalla lo crea al construirse con sus filas y su tabla, y pone lo
// suyo: el filtro con su etiqueta, su resumen y adónde va el foco al quitarlo
// si no se pidió desde el libro.
export class LibroPorTramos<F extends FilaDelLibro, Q extends FiltroDelLibro = FiltroDelLibro> extends ListaPorTramos<F> {
  readonly filtro: WritableSignal<Q | null>;
  // Las que responden al filtro, todas.
  readonly filtradas: Signal<readonly F[]>;

  constructor(todas: () => readonly F[], tabla: () => HTMLElement | undefined) {
    const filtro = signal<Q | null>(null);
    const filtradas = computed(() => {
      const f = filtro(), filas = todas();
      if (!f) return filas;
      return f.tipo === 'contribucion'
        ? filas.filter(v => v.contendientes.includes(f.valor))
        : filas.filter(v => v.votante === f.valor);
    });
    super(filtradas, f => f.par, tabla);
    this.filtro = filtro;
    this.filtradas = filtradas;
  }

  // Filtra como pide `nuevo`; volver a pulsar el mismo distintivo lo deshace.
  filtrar(nuevo: Q) {
    this.filtrarDesdeLaFila(() => {
      const f = this.filtro();
      this.filtro.set(f?.tipo === nuevo.tipo && f.valor === nuevo.valor ? null : nuevo);
    });
  }

  // Al quitar la barra, el foco vuelve al distintivo que filtró o, si no se
  // filtró desde el libro, a donde diga `siNo`.
  quitarFiltro(siNo: () => void) {
    this.quitarFiltroDesdeLaFila(() => this.filtro.set(null), siNo);
  }
}
