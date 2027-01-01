import { Component, booleanAttribute, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FichaDirective } from '../ui/ficha.directive';

// El número de una contribución en Contribuciones y en Referentes: el de la
// lista congelada, no la posición, porque una retirada conserva su hueco. Con
// `enlaza`, lleva a sus duelos en el libro de Comparaciones; cada tabla decide
// cuándo (no en el ejemplo, cuyo libro es inventado).
//
// Sin enlace, `nombrada` le antepone «Contribución» para el oído, donde el
// número no tiene columna propia que lo diga: en Referentes va delante del
// texto.
@Component({
  selector: 'app-numero-de-contribucion',
  imports: [FichaDirective, RouterLink],
  template: `
    @if (enlaza()) {
      <a zvFicha="contribucion" routerLink="/auditoria" [queryParams]="{ duelos: numero() }" fragment="comparaciones" data-duelos
        [attr.aria-label]="numero() + ': ver sus duelos'">{{ numero() }}</a>
    } @else {
      <span zvFicha="contribucion">@if (nombrada()) {<span class="sr-only">Contribución </span>}{{ numero() }}</span>
    }
  `
})
export class NumeroDeContribucionComponent {
  readonly numero = input.required<string | number>();
  readonly enlaza = input(false);
  readonly nombrada = input(false, { transform: booleanAttribute });
}
