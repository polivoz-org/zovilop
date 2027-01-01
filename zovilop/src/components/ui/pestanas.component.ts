import { Component, Directive, inject, input } from '@angular/core';
import { BarraPestanasDirective } from './barra-pestanas.directive';

// Pestañas de una sala (documentos de Transparencia, vistas, grupos del
// directorio).
//
// Dos formas, para que se distingan dos filas juntas:
//
// - Raya, para las vistas de una pantalla y los documentos de Transparencia.
//   Repite a su escala la marca del destino en curso de la barra, y se
//   desplaza de lado si no cabe, con la pestaña en curso a la vista
//   (`appBarraPestanas`).
// - Casilla, para los grupos que se eligen dentro de una vista, con la que está
//   en curso recuadrada en tinta. Parte renglón entre pestañas: son pocas y
//   cortas, y así se ven todas.
//
// Lo recibido y lo enviado del buzón se eligen igual, en casillas sueltas
// (`pestana`, styles.css): son botones, y no navegan.
//
// Sin `role="tablist"`: son enlaces con `aria-current="page"` o botones con
// `aria-pressed`, no pestañas de panel con flechas. El estado lo pone cada
// enlace o botón; `zvPestana` solo lo pinta.
//
// El `p-1.5 -m-1.5` evita que el desplazamiento recorte por arriba y por abajo
// el anillo de foco, que con más contraste sale hasta 5 px de su caja; el
// `flow-root` del elemento anfitrión impide que ese margen se funda con el
// suyo. La fila es contenedor (`@container`): la pestaña que no cabe ni sola
// parte renglón en su ancho (`pestana`, styles.css).
@Component({
  selector: 'app-pestanas',
  imports: [BarraPestanasDirective],
  host: { class: 'flow-root min-w-0' },
  template: `
    <div appBarraPestanas class="@container overflow-x-auto -m-1.5 p-1.5">
      <nav [attr.aria-label]="etiqueta()" [class]="forma() === 'raya' ? 'flex gap-6 min-w-max border-b border-borde' : 'flex flex-wrap gap-1'">
        <ng-content />
      </nav>
    </div>
  `
})
export class PestanasComponent {
  readonly etiqueta = input.required<string>();
  readonly forma = input<'casilla' | 'raya'>('casilla');
}

@Directive({
  selector: 'a[zvPestana], button[zvPestana]',
  host: { '[class]': "fila?.forma() === 'raya' ? 'pestana-raya' : 'pestana'" }
})
export class PestanaDirective {
  // La fila contenedora, que decide la forma.
  protected readonly fila = inject(PestanasComponent, { optional: true });
}
