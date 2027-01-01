import { Component, input } from '@angular/core';
import { ConMillaresPipe } from './con-millares.pipe';

// El rótulo del botón de una tabla por tramos: «Mostrar más · van 100 de
// 12.500». Si no cabe en un renglón, se parte tras el punto, que va dentro de
// la caja de delante para no abrir renglón, y la cuenta baja entera; y si no le
// cabe ni sola, se parte entre sus palabras. Va en un solo elemento porque el
// botón es flexible, y sus hijos no se partirían como texto.
@Component({
  selector: 'app-mostrar-mas',
  imports: [ConMillaresPipe],
  template: `<span class="inline-block max-w-full">Mostrar más{{ de() ? ' de «' + de() + '»' : '' }}&nbsp;&middot;</span>&ngsp;<span class="inline-block max-w-full">van {{ van() | conMillares }} de {{ total() | conMillares }}</span>`
})
export class MostrarMasComponent {
  readonly van = input.required<number>();
  readonly total = input.required<number>();
  /** Lo que se muestra, si la sala tiene varias tablas por tramos: la casa en
   * Permisos del servicio. */
  readonly de = input('');
}
