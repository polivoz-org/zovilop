import { Component, input } from '@angular/core';
import { FirmaDeLaFilaComponent } from './firma-de-la-fila.component';
import { NumeroDeContribucionComponent } from './numero-de-contribucion.component';
import { CarrilDirective } from '../ui/carril.directive';
import { FILA_PROPIA } from '../ui/marca-propia.component';
import { MarcadoComponent } from '../ui/marcado.component';

// Tabla de contribuciones, con el autor como número del censo. Separada del
// documento para que el ejemplo plegado use la misma tabla.
interface FilaContribucion {
  id: string | number;
  texto: string;
  /** El número del censo de quien firma, no su nombre. */
  autor: string | number;
  /** Si la firmó quien mira la tabla. No es del documento: es de la pantalla. */
  propia?: boolean;
  /** Si aparece en algún duelo del libro: sin ninguno, su número no enlaza. */
  enElLibro?: boolean;
}

@Component({
  selector: 'app-tabla-contribuciones',
  imports: [CarrilDirective, MarcadoComponent, FirmaDeLaFilaComponent, NumeroDeContribucionComponent],
  host: { class: 'block' },
  template: `
    <div class="marco-tabla tabla-en-fichas" appCarril="Tabla de contribuciones">
        <table role="table" [attr.aria-label]="nombre()">
        <thead role="rowgroup">
            <tr role="row" class="fila-cabecera">
                <th role="columnheader" aria-label="Identificador" data-pista="Identificador" class="pista celda-cabecera text-center">ID</th>
                <th role="columnheader" class="celda-cabecera">Contribución</th>
                <th role="columnheader" class="celda-cabecera text-center">Firma</th>
            </tr>
        </thead>
        <tbody role="rowgroup" class="filas-separadas">
            @for (contribucion of filas(); track contribucion.id) {
            <tr role="row" class="fila-cuerpo" [class]="contribucion.propia ? FILA_PROPIA : ''">
                <td role="rowheader" [attr.aria-label]="contribucion.id" class="text-center">
                    <!-- Enlaza a sus duelos solo si los tiene: con poca
                         participación, el sorteo puede no sacarla nunca, y el
                         enlace llevaría al libro entero. Al oído, la fila se
                         llama por su número, y no por el nombre del enlace. -->
                    <app-numero-de-contribucion [numero]="contribucion.id" [enlaza]="enlaza() && contribucion.enElLibro !== false" />
                </td>
                <td role="cell" class="text-texto-suave select-all wrap-anywhere"><app-marcado [texto]="contribucion.texto" [terminos]="terminos()" /></td>
                <td role="cell" app-firma [autor]="contribucion.autor" [propia]="!!contribucion.propia" [enlaza]="enlaza()"
                  data-rotulo="Firma" data-en-linea class="text-center select-none whitespace-nowrap"></td>
            </tr>
            } @empty {
            <tr role="row">
                <td role="cell" colspan="3" data-sin-filas><p class="ancho-del-carril">{{ vacio() }}</p></td>
            </tr>
            }
        </tbody>
        </table>
    </div>
  `
})
export class TablaContribucionesComponent {
  readonly filas = input.required<readonly FilaContribucion[]>();
  /** Cómo se llama al oído: el documento o, si no lo es, lo que enseña. */
  readonly nombre = input('Contribuciones');
  readonly vacio = input('');
  // Lo buscado en la sala que pone la tabla, para marcarlo donde sale.
  readonly terminos = input<readonly string[]>([]);
  readonly FILA_PROPIA = FILA_PROPIA;
  /**
   * Si la tabla enlaza a los otros documentos publicados: el número de quien
   * firma, a su fila del censo, y el de la contribución, a sus duelos en el
   * libro. No en el ejemplo, cuyas cifras son inventadas.
   */
  readonly enlaza = input(false);
}
