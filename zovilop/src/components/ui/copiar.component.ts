import { Component, DestroyRef, effect, inject, input } from '@angular/core';
import { Aviso } from './aviso.component';

// Copia un texto al portapapeles y anuncia el resultado.
//
// La región de estado está siempre presente y solo cambia su texto, como en el
// aviso flotante: si aparecen a la vez región y contenido, no se anuncia. Vacía
// no se oculta (saldría del árbol de accesibilidad): se aparta con `sr-only`,
// que tampoco ocupa el hueco de la fila.
@Component({
  selector: 'app-copiar',
  host: { class: 'contents' },
  template: `
    <button type="button" data-copiar data-no-imprimir (click)="copiar()" [attr.aria-label]="que() ? rotulo() + ' ' + que() : null"
      class="enlace text-pequeno font-semibold text-texto dedo:min-h-diana dedo:min-w-diana">{{ rotulo() }}</button>
    <span role="status" aria-live="polite" class="min-w-0 text-pequeno text-texto-suave wrap-anywhere empty:sr-only">{{ aviso.texto() }}</span>
  `
})
export class CopiarComponent {
  readonly texto = input.required<string>();
  readonly rotulo = input('Copiar');
  /** Lo que lo visible da por sabido, que se oye tras el rótulo: qué se copia. */
  readonly que = input('');
  /** Lo que se dice al conseguirlo: «Clave copiada.» */
  readonly hecho = input('Copiado.');

  // Lo dicho se queda junto al botón. El mismo texto otra vez no cambiaría la
  // región, y el lector callaría ante la segunda copia: `Aviso.di` la vacía y
  // la repone un instante después.
  readonly aviso = Object.assign(new Aviso(), { seQueda: true });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.aviso.calla());
    // Si lo que se copia cambia (la clave que se renueva, la convocatoria que
    // la lleva), el portapapeles se queda con lo de antes, y «Clave copiada.»
    // junto a la nueva sería falso.
    effect(() => { this.texto(); this.aviso.calla(); });
  }

  async copiar() {
    try {
      await navigator.clipboard.writeText(this.texto());
      this.aviso.di(this.hecho());
    } catch {
      this.aviso.di('No se ha podido copiar: selecciónalo y cópialo a mano.');
    }
  }
}
