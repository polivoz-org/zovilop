import { Component, input } from '@angular/core';
import { cifraConRotulo } from '../../services/cifras';
import type { CifraConRotulo } from '../../services/cifras';
import { PLURAL_DEL_ROL } from '../../services/tipos';
import type { Rol } from '../../services/tipos';

// Cifras en columnas, como las de un balance: cada una en grande y, debajo, el
// rótulo que concuerda con ella (`cifraConRotulo`), en color de aviso si es una
// falta. Va dentro de la lista de cada sala (`ul[app-cifras]`), que pone su
// rejilla y su marca.
@Component({
  selector: 'ul[app-cifras]',
  host: { role: 'list' },
  template: `
    @for (c of cifras(); track $index) {
      <li class="min-w-0">
        <span data-cifra class="block font-serif text-titulo-2 tabular-nums" [class]="c.falta ? 'text-aviso' : 'text-texto'">{{ c.cuantos }}</span>
        <span class="block mt-0.5 text-pequeno text-texto">{{ c.rotulo }}</span>
      </li>
    }
  `
})
export class CifrasComponent {
  readonly cifras = input.required<readonly CifraConRotulo[]>();
}

// Cuántos tienen un rol, en singular o en plural según la cifra: «1 Técnico»,
// «0 Gestores».
export const cifraDelRol = (cuantos: number, rol: Rol, falta = false): CifraConRotulo =>
  cifraConRotulo(cuantos, rol, PLURAL_DEL_ROL[rol], falta);
