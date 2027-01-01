import { Component, input } from '@angular/core';
import { FichaDirective } from '../ui/ficha.directive';
import { FirmaDeLaFilaComponent } from './firma-de-la-fila.component';
import { NumeroDeContribucionComponent } from './numero-de-contribucion.component';
import { CarrilDirective } from '../ui/carril.directive';
import { FILA_PROPIA } from '../ui/marca-propia.component';
import { ConMillaresPipe } from '../ui/con-millares.pipe';
import { DosDecimalesPipe } from '../ui/dos-decimales.pipe';

// La clasificación ya puntuada y ordenada. (F+1)/(C+1) se calcula en
// `nucleo.ts`; el cuarto que se publica lo decide el servicio, porque es parte
// del recuento.
interface FilaReferente {
  id: string | number;
  /** El puesto que ocupa, contado por quien ordenó las filas. */
  puesto: number;
  puntos: number;
  vistas: number;
  texto: string;
  autor: string | number;
  /** Si la firmó quien mira la tabla. No es del documento: es de la pantalla. */
  propia?: boolean;
}

@Component({
  selector: 'app-tabla-referentes',
  imports: [FichaDirective, ConMillaresPipe, DosDecimalesPipe, CarrilDirective, FirmaDeLaFilaComponent, NumeroDeContribucionComponent],
  host: { class: 'block' },
  template: `
    <div class="marco-tabla tabla-en-fichas" appCarril="Tabla de la clasificación">
        <table role="table" [attr.aria-label]="nombre()">
        <thead role="rowgroup">
            <tr role="row" class="fila-cabecera">
                <th role="columnheader" aria-label="Puesto" data-pista="Puesto" class="pista celda-cabecera text-center">#</th>
                <!-- Rótulos abreviados: el nombre entero va en la pista y en
                     «aria-label». -->
                <th role="columnheader" aria-label="Puntuación" data-pista="Puntuación" class="pista celda-cabecera text-right">Pts</th>
                <th role="columnheader" aria-label="Visualizaciones" data-pista="Visualizaciones" class="pista celda-cabecera text-right">Vis</th>
                <th role="columnheader" class="celda-cabecera">Contribución</th>
                <th role="columnheader" class="celda-cabecera text-center">Firma</th>
            </tr>
        </thead>
        <tbody role="rowgroup" class="filas-separadas">
            @for (contribucion of filas(); track contribucion.id) {
            <tr role="row" class="fila-cuerpo" [class]="contribucion.propia ? FILA_PROPIA : ''">
                <td role="rowheader" class="text-center">
                    <span zvFicha="puesto">{{ contribucion.puesto }}</span>
                </td>
                <!-- En la ficha, las tres cifras en fila con su rótulo encima. -->
                <td role="cell" data-rotulo="Puntuación" data-cifra data-en-linea class="text-right text-texto-suave text-micro tabular-nums">{{ contribucion.puntos | dosDecimales }}</td>
                <!-- Duelos del libro en que salió (§9.3.4, Apéndice G),
                     votados o no: no es «favorables más contrarias». -->
                <td role="cell" data-rotulo="Visualizaciones" data-cifra data-en-linea class="text-right text-texto-suave text-micro tabular-nums">{{ contribucion.vistas | conMillares }}</td>
                <!-- El número, delante del texto, sin columna propia: sin
                     enlace, se nombra para el oído. -->
                <td role="cell" data-principal class="text-texto-suave wrap-anywhere">
                    <app-numero-de-contribucion class="mr-2" [numero]="contribucion.id" [enlaza]="enlaza() && contribucion.vistas > 0" nombrada />
                    <!-- El texto se copia como en Contribuciones: de un clic, entero. -->
                    <span class="select-all">{{ contribucion.texto }}</span>
                </td>
                <td role="cell" app-firma [autor]="contribucion.autor" [propia]="!!contribucion.propia" [enlaza]="enlaza()"
                  data-rotulo="Firma" data-cifra data-en-linea class="text-center select-none whitespace-nowrap"></td>
            </tr>
            } @empty {
            <tr role="row">
                <td role="cell" colspan="5" data-sin-filas><p class="ancho-del-carril">{{ vacio() }}</p></td>
            </tr>
            }
        </tbody>
        </table>
    </div>
  `
})
export class TablaReferentesComponent {
  readonly filas = input.required<readonly FilaReferente[]>();
  /** Cómo se llama al oído: el documento o, si no lo es, lo que enseña. */
  readonly nombre = input('Referentes');
  readonly vacio = input('');
  readonly FILA_PROPIA = FILA_PROPIA;
  /**
   * Si la tabla enlaza a los otros documentos publicados: el número de quien
   * firma, a su fila del censo, y el de la contribución, a sus duelos en el
   * libro, si los tiene. No en el ejemplo, cuyas cifras son inventadas.
   */
  readonly enlaza = input(false);
}
