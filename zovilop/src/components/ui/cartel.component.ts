import { Component, booleanAttribute, inject, input } from '@angular/core';
import { BotonDirective } from './boton.directive';
import { RouterLink } from '@angular/router';
import { Armazon } from './armazon';

// El cartel de una puerta cerrada o de una lista vacía, en el orden en que se
// pregunta: qué pasa, en el título; desde o hasta cuándo, en la primera frase,
// con fecha y hora; y qué hacer mientras, en el botón.
//
// Ranuras:
//   - [icono], de 24 px, en un sello neutro de 40 junto al título (el color es
//     estado);
//   - el texto;
//   - [nota], para lo que no cabe en una frase (la huella de una lista
//     congelada);
//   - [accion], el acto que la fase tiene abierto, con el nombre que le da
//     «Ahora». Por defecto, «Volver a Inicio», en secundario, salvo con
//     `sinAccion`.
// Un bloque `@if` va entero a una sola ranura: mejor un botón con rótulo
// condicionado que dos en un `@if`.
//
// El título necesita 11,5rem junto al sello, lo que mide su palabra más larga
// («comparaciones»); si no los tiene, pasa bajo el sello en vez de partirla.
//
// Sin caja, al ancho de lectura y alineado con el título de la pantalla.
@Component({
  selector: 'app-cartel',
  imports: [BotonDirective, RouterLink],
  host: { class: 'contents' },
  template: `
    <div class="max-w-lectura">
      <div class="flex flex-wrap items-start gap-3 mb-3">
        <div data-sello class="w-10 h-10 shrink-0 rounded-control flex items-center justify-center bg-superficie-hundida text-texto">
          <ng-content select="[icono]" />
        </div>
        <h2 class="min-w-0 flex-[1_1_11.5rem] mt-[calc((2.5rem_-_1lh)/2)] text-titulo-3 text-texto">{{ titulo() }}</h2>
      </div>
      <p class="text-texto-suave" [class.mb-6]="!sinAccion()"><ng-content /></p>
      <ng-content select="[nota]" />
      @if (!sinAccion()) {
        <ng-content select="[accion]">
          <a zvBoton="secundario" [routerLink]="armazon.inicio()">Volver a Inicio</a>
        </ng-content>
      }
    </div>
  `
})
export class CartelComponent {
  readonly titulo = input.required<string>();
  readonly sinAccion = input(false, { transform: booleanAttribute });

  readonly armazon = inject(Armazon);
}
