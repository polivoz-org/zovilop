import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FichaDirective } from '../ui/ficha.directive';
import { MarcaPropiaComponent } from '../ui/marca-propia.component';

// La celda «Firma» de una fila de Contribuciones o de Referentes: el número de
// quien firma y, si es quien mira, su marca. Va sobre el `<td>` de cada tabla
// (`td[app-firma]`), que conserva sus atributos.
//
// Con `enlaza`, el número lleva al censo ya filtrado. No en el ejemplo: cita
// un censo inventado y llevaría al de este comicio.
@Component({
  selector: 'td[app-firma]',
  imports: [FichaDirective, RouterLink, MarcaPropiaComponent],
  template: `
    @if (enlaza()) {
      <a zvFicha="persona" [propia]="propia()" routerLink="/auditoria" [queryParams]="{ censo: autor() }" fragment="participantes"
        [attr.aria-label]="autor() + ': ver en el censo a quien firma'">{{ autor() }}</a>
    } @else {
      <span zvFicha="persona" [propia]="propia()">
          {{ autor() }}
      </span>
    }
    @if (propia()) { <app-marca-propia /> }
  `
})
export class FirmaDeLaFilaComponent {
  readonly autor = input.required<string | number>();
  readonly propia = input(false);
  readonly enlaza = input(false);
}
