import { Component, booleanAttribute, input, output } from '@angular/core';
import { FichaDirective } from '../ui/ficha.directive';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { CarrilDirective } from '../ui/carril.directive';
import { MarcaPropiaComponent, FILA_PROPIA } from '../ui/marca-propia.component';
import type { FiltroDelLibro } from './libro-por-tramos';

// El libro de votos: una fila por duelo. Pulsar un distintivo pide filtrar;
// filtrar lo decide el componente que usa la tabla.
//
// Con `sinFiltro` (la portada, que enseña la fila de un voto), los distintivos
// no son botones: uno que no hace nada sería una parada de tabulador de más.
export interface FilaLibro {
  /** El ID de su emparejamiento en el libro, que filtrar no cambia. */
  n: number;
  /** Clave del emparejamiento: une sus dos anotaciones en el documento. */
  par: string;
  /** Cuándo: el instante del emparejamiento, como lo guarda el libro. */
  fechada: number;
  contendientes: readonly string[];
  /** La contribución que ganó, o vacío si el emparejamiento no llegó a votarse. */
  gana: string;
  /** Si quien la hizo ejerció el derecho al olvido: ya no dice qué se comparó. */
  anulada?: boolean;
  /** Quien votó: su número del censo, el que se pinta y por el que se filtra. */
  votante: string;
  /** Si votó quien mira la tabla. No es del documento: es de la pantalla. */
  propia?: boolean;
}

// Lo que da su anchura a cada columna: de la lista entera, no solo de lo
// pintado. La tabla reparte el ancho por lo que lleva, y al llegar el tramo con
// la fila más ancha (la marca «Tú», una cifra más) movería de lado sus
// columnas: al subir los tramos encima de una fila lejana
// (`pintarDesdeSuTramo`) o con «Mostrar más». Cada cabecera lleva, sin verse ni
// ocupar alto (`medida`, styles.css), una fila de cada forma: las cifras son de
// ancho fijo (`tabular-nums`), así que el ancho lo dice cuántas lleva, no
// cuáles.
interface MedidasDelLibro {
  /** El mayor ID: el que más cifras lleva. */
  readonly n: number;
  readonly comparaciones: readonly Pick<FilaLibro, 'contendientes' | 'gana' | 'anulada'>[];
  readonly votantes: readonly Pick<FilaLibro, 'votante' | 'propia'>[];
}

export function medidasDelLibro(filas: Iterable<Pick<FilaLibro, 'n' | 'contendientes' | 'gana' | 'anulada' | 'votante' | 'propia'>>): MedidasDelLibro {
  let n = 0;
  const comparaciones = new Map<string, Pick<FilaLibro, 'contendientes' | 'gana' | 'anulada'>>();
  const votantes = new Map<string, Pick<FilaLibro, 'votante' | 'propia'>>();
  for (const f of filas) {
    n = Math.max(n, f.n);
    const forma = [...f.contendientes.map(c => c.length), f.anulada ? 'anulada' : f.gana ? f.gana.length : 'sin votar'].join('|');
    if (!comparaciones.has(forma)) comparaciones.set(forma, { contendientes: f.contendientes, gana: f.gana, anulada: f.anulada });
    const suya = `${f.votante.length}|${!!f.propia}`;
    if (!votantes.has(suya)) votantes.set(suya, { votante: f.votante, propia: f.propia });
  }
  return { n, comparaciones: [...comparaciones.values()], votantes: [...votantes.values()] };
}

@Component({
  selector: 'app-tabla-comparaciones',
  imports: [FichaDirective, DatePipe, NgTemplateOutlet, MarcaPropiaComponent, CarrilDirective],
  host: { class: 'block' },
  template: `
    <div class="marco-tabla tabla-en-fichas" appCarril>
        <table role="table" [attr.aria-label]="nombre()">
        <thead role="rowgroup">
            <tr role="row" class="fila-cabecera">
                <!-- El ID de su emparejamiento en el CSV del libro: filtrar no
                     renumera, y su voto es la fila que lleva el mismo par.
                     Cada cabecera lleva debajo, sin verse, lo más ancho de su
                     columna («MedidasDelLibro»); fecha y hora miden siempre
                     igual. -->
                <th role="columnheader" aria-label="Identificador del emparejamiento" data-pista="Identificador del emparejamiento" class="pista celda-cabecera text-center">ID@if (medidas(); as m) {<div class="medida" aria-hidden="true"><span zvFicha="orden">{{ m.n }}</span></div>}</th>
                <!-- Con su huso, como en el registro («con-huso», styles.css). -->
                <th role="columnheader" class="celda-cabecera text-center con-huso">Fecha (UTC)</th>
                <th role="columnheader" class="celda-cabecera text-center con-huso">Hora (UTC)</th>
                <th role="columnheader" class="celda-cabecera text-center">Comparación@if (medidas(); as m) {<div class="medida" aria-hidden="true">@for (v of m.comparaciones; track $index) {<div><ng-container *ngTemplateOutlet="comparacion; context: { $implicit: v, pulsable: false }" /></div>}</div>}</th>
                <th role="columnheader" class="celda-cabecera text-center">Votante@if (medidas(); as m) {<div class="medida whitespace-nowrap" aria-hidden="true">@for (v of m.votantes; track $index) {<div><ng-container *ngTemplateOutlet="votante; context: { $implicit: v, pulsable: false }" /></div>}</div>}</th>
            </tr>
        </thead>
        <tbody role="rowgroup" class="filas-separadas">
            <!-- Por su número, único en el libro: el par sale de lo publicado,
                 con la hora al segundo, y no se le pide que distinga. -->
            @for (v of filas(); track v.n) {
            <!-- «data-par»: quien filtra deja a la vista la fila de origen. -->
            <tr role="row" class="fila-cuerpo" [class]="v.propia ? FILA_PROPIA : ''" [attr.data-par]="v.par">
                <td role="rowheader" class="text-center">
                    <span zvFicha="orden">{{ v.n }}</span>
                </td>
                <td role="cell" data-en-linea class="text-center text-texto-suave tabular-nums text-micro">
                    {{ v.fechada | date:'dd/MM/yyyy':'UTC' }}
                </td>
                <!-- En la ficha, con su huso detrás («data-huso», styles.css).
                     En un renglón: un espacio antes del cierre se vería delante
                     del huso. -->
                <td role="cell" data-en-linea data-huso="UTC" class="text-center text-texto-suave tabular-nums text-micro">{{ v.fechada | date:'HH:mm:ss':'UTC' }}</td>
                <td role="cell" data-en-linea class="text-center select-none">
                    <ng-container *ngTemplateOutlet="comparacion; context: { $implicit: v, pulsable: !sinFiltro() }" />
                </td>
                <!-- En la ficha, en el renglón de la comparación si cabe. -->
                <td role="cell" data-rotulo="Votante" data-en-linea class="text-center select-none whitespace-nowrap">
                    <ng-container *ngTemplateOutlet="votante; context: { $implicit: v, pulsable: !sinFiltro() }" />
                </td>
            </tr>
            } @empty {
            <tr role="row">
                <td role="cell" colspan="5" data-sin-filas><p class="ancho-del-carril">{{ vacio() }}</p></td>
            </tr>
            }
        </tbody>
        </table>
    </div>

    <!-- Lo de cada celda, también para medir su columna en la cabecera. -->
    <ng-template #comparacion let-v let-pulsable="pulsable">
        <span class="inline-flex items-center justify-center gap-2">
            @for (c of v.contendientes; track $index) {
                @if (!$first) {
                    <!-- La abreviatura, al oído, por lo que dice. -->
                    <span aria-hidden="true" class="text-texto-suave text-micro font-semibold">vs.</span><span class="sr-only">contra</span>
                }
                @if (!pulsable) {
                    <span zvFicha="contribucion">{{ c }}</span>
                } @else {
                    <button zvFicha="contribucion" type="button" (click)="filtrarContribucion.emit(c)" [attr.aria-pressed]="filtra('contribucion', c)" [attr.aria-label]="c + ': ver sus duelos'">{{ c }}</button>
                }
            }
            @if (v.anulada) {
                <span class="text-micro font-semibold text-texto-suave">anulado por derecho al olvido</span>
            } @else if (v.gana) {
                <span class="ml-1 text-micro font-semibold text-exito tabular-nums">gana {{ v.gana }}</span>
            } @else {
                <span class="ml-1 text-micro font-semibold text-texto-suave">sin votar</span>
            }
        </span>
    </ng-template>
    <ng-template #votante let-v let-pulsable="pulsable">
        @if (!pulsable) {
            <span zvFicha="persona" [propia]="!!v.propia">{{ v.votante }}</span>
        } @else {
            <button zvFicha="persona" [propia]="!!v.propia" type="button" (click)="filtrarVotante.emit(v.votante)" [attr.aria-pressed]="filtra('votante', v.votante)" [attr.aria-label]="v.votante + ': ver sus votos'">
                {{ v.votante }}
            </button>
        }
        @if (v.propia) { <app-marca-propia /> }
    </ng-template>
  `
})
export class TablaComparacionesComponent {
  readonly filas = input.required<readonly FilaLibro[]>();
  /** Cómo se llama al oído: el documento o, si no lo es, lo que enseña. */
  readonly nombre = input('Comparaciones');
  /** Lo más ancho de cada columna en la lista entera (`medidasDelLibro`). */
  readonly medidas = input<MedidasDelLibro | null>(null);
  readonly vacio = input('');
  readonly sinFiltro = input(false, { transform: booleanAttribute });
  /** El filtro puesto: volver a pulsar su distintivo lo quita, y se oye. */
  readonly filtro = input<FiltroDelLibro | null>(null);
  filtra(tipo: FiltroDelLibro['tipo'], valor: string) { return this.filtro()?.tipo === tipo && this.filtro()?.valor === valor; }
  readonly filtrarContribucion = output<string>();
  readonly filtrarVotante = output<string>();
  readonly FILA_PROPIA = FILA_PROPIA;
}
