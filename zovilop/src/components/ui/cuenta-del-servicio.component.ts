import { Component, computed, input } from '@angular/core';
import { unidad } from '../../services/cifras';

// La cuenta del servicio: lo facturado, que es un hecho, y la estimación de los
// comicios abiertos, que aún puede cambiar (en tono suave). Cada importe va unido
// a su moneda, y su letra baja si no cabe en el renglón (styles.css). La
// enseñan el Inicio de la Dirección, con lo guardado, y el formulario del
// servicio, con lo que se previsualiza: una pieza, para que no se separen.
// Es la fila misma (`div[app-cuenta-del-servicio]`), con las dos cifras de
// hijas y sin caja; el margen lo pone quien la usa.
@Component({
  selector: 'div[app-cuenta-del-servicio]',
  host: { class: '@container flex flex-wrap gap-x-6 gap-y-4' },
  template: `
    <p class="flex-1 min-w-min">
      <span data-cifra="facturado" class="block font-serif text-titulo-2 cifra-de-total text-texto tabular-nums whitespace-nowrap" [style.--signos]="facturado().length">{{ facturado() }}</span>
      <span class="block mt-0.5 text-pequeno text-texto">facturados</span>
      <span class="block mt-0.5 text-micro text-texto-suave">{{ concluidos() }}</span>
    </p>
    <p class="flex-1 min-w-min">
      <span data-cifra="en-curso" class="block font-serif text-titulo-2 cifra-de-total text-texto-suave tabular-nums whitespace-nowrap" [style.--signos]="enCurso().length">{{ enCurso() }}</span>
      <span class="block mt-0.5 text-pequeno text-texto">en curso</span>
      <span class="block mt-0.5 text-micro text-texto-suave">{{ abiertos() }}</span>
    </p>
  `
})
export class CuentaDelServicioComponent {
  /** Los dos importes, ya escritos con su moneda. */
  readonly facturado = input.required<string>();
  readonly enCurso = input.required<string>();
  /** Cuántos comicios han concluido y cuántos siguen abiertos. */
  readonly liquidados = input.required<number>();
  readonly enMarcha = input.required<number>();
  readonly concluidos = computed(() => unidad(this.liquidados(), 'comicio concluido', 'comicios concluidos'));
  readonly abiertos = computed(() => this.enMarcha() ? `${unidad(this.enMarcha(), 'comicio abierto', 'comicios abiertos')}, una estimación` : 'ningún comicio abierto');
}
