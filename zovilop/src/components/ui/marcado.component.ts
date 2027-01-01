import { Component, computed, input } from '@angular/core';
import { resaltar } from './busqueda';

// Texto con los términos buscados marcados; sin términos, tal cual.
@Component({
  selector: 'app-marcado',
  template: `@for (t of trozos(); track $index) {@if (t.marca) {<mark class="marca-busqueda">{{ t.texto }}</mark>} @else {{{ t.texto }}}}`
})
export class MarcadoComponent {
  readonly texto = input.required<string>();
  readonly terminos = input<readonly string[]>([]);
  readonly trozos = computed(() => resaltar(this.texto(), this.terminos()));
}
