import { Component } from '@angular/core';
import { IconoComponent } from './icono.component';

// Envuelve un `<select>` y le superpone un ángulo propio (`lista`, en la
// hoja), que no atrapa el clic: cada navegador dibuja una flecha distinta. El
// `<select>` y su lista del sistema no cambian.
//
// También sirve para `<input list>`: la flecha nativa, que abre la lista,
// queda debajo y oculta.
@Component({
  selector: 'app-lista',
  imports: [IconoComponent],
  host: { class: 'lista' },
  template: `<ng-content /><app-icono nombre="angulo-abajo" [tamano]="16" />`
})
export class ListaComponent {}
