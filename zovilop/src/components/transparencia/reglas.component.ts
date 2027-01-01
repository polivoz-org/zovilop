import { Component, input } from '@angular/core';
import { IconoComponent } from '../ui/icono.component';

// Una regla que se comprueba con un documento publicado: lo que dice si se
// cumple, lo que dice si falla, y el resultado.
export interface Regla { readonly regla: string; readonly falla: string; readonly cumple: boolean }

// Lo que se comprueba con un documento, al pie de su sello: cada regla en
// verde con un visto, o lo que falla, en rojo con un aspa. Las reglas van
// sueltas (`contents`) en la fila de quien las pone, que da su marca, su filete
// y lo que va con ellas (la descarga de la lista congelada, la cuenta del
// libro).
//
// Al oído, cada regla acaba en su punto, oculto a la vista: sin él, el lector
// las diría de corrido, como una sola frase («Ningún duelo repetido Nadie juzgó
// la suya…»), porque el icono que las separa a la vista no se oye.
//
// Con `plegables`, las que se cumplen se pliegan: en el teléfono, mientras no
// estén `abiertas` (Comparaciones las cuenta en un botón, para que su sello no
// crezca con cada regla), y en papel, donde quien las pone las cuenta en una
// línea (`data-cumple`, en la hoja de impresión). Las que fallan, siempre a la
// vista.
@Component({
  selector: 'app-reglas',
  imports: [IconoComponent],
  host: { class: 'contents' },
  template: `
    @for (c of reglas(); track c.regla) {
        <!-- Si no cabe ni sola, se parte dentro de su palabra: con la letra
             grande, «emparejamiento» desplazaría la página. -->
        <span [attr.data-regla]="plegables() ? '' : null" [attr.data-cumple]="plegables() && c.cumple ? '' : null"
          class="icono-delante gap-1.5 wrap-anywhere" [class]="c.cumple ? 'text-exito' : 'text-peligro'"
          [class.max-sm:hidden]="plegables() && c.cumple && !abiertas()">
            <app-icono [nombre]="c.cumple ? 'visto' : 'cerrar'" [tamano]="14" clase="shrink-0" />
            {{ c.cumple ? c.regla : c.falla }}<span class="sr-only">.</span>
        </span>
    }
  `
})
export class ReglasComponent {
  readonly reglas = input.required<readonly Regla[]>();
  readonly plegables = input(false);
  readonly abiertas = input(false);
}
