import { Component, input } from '@angular/core';
import { FichaDirective } from '../ui/ficha.directive';
import { RouterLink } from '@angular/router';
import { CarrilDirective } from '../ui/carril.directive';
import { MarcaPropiaComponent, FILA_PROPIA } from '../ui/marca-propia.component';
import { MarcadoComponent } from '../ui/marcado.component';

// Tabla del censo, compartida por el documento y el ejemplo plegado para que no
// diverjan. Recibe filas ya resueltas y no inyecta el servicio: las del ejemplo
// no salen de él.
interface FilaCenso {
  id: number;
  nombre: string;
  vinculo: string;
  /** Si firmó una contribución; con los resultados. La tabla lo dice con «SÍ» o «NO». */
  firmo?: boolean;
  /** La contribución que firmó, si se publica en Contribuciones; para llevar a ella. */
  contribucion?: string | null;
  /** Cuántos votos emitió; con los resultados, como `firmo`. */
  votosDados?: number;
  /** Si es la fila de quien mira la tabla. No es del documento: es de la pantalla. */
  propia?: boolean;
}

@Component({
  selector: 'app-tabla-participantes',
  imports: [FichaDirective, CarrilDirective, MarcaPropiaComponent, RouterLink, MarcadoComponent],
  host: { class: 'block' },
  template: `
    <div class="marco-tabla tabla-en-fichas" appCarril="Tabla del censo">
        <table role="table" [attr.aria-label]="nombre()">
        <thead role="rowgroup">
            <tr role="row" class="fila-cabecera">
                <th role="columnheader" aria-label="Identificador" data-pista="Identificador" class="pista celda-cabecera text-center">ID</th>
                <th role="columnheader" class="celda-cabecera">Nombre y apellidos</th>
                <th role="columnheader" class="celda-cabecera">Vínculo</th>
                @if (conResultados()) {
                <th role="columnheader" class="celda-cabecera text-center">¿Ha publicado?</th>
                <th role="columnheader" class="celda-cabecera text-right">Votos</th>
                }
            </tr>
        </thead>
        <tbody role="rowgroup" class="filas-separadas">
            @for (persona of filas(); track persona.id) {
            <tr role="row" class="fila-cuerpo" [class]="persona.propia ? FILA_PROPIA : ''">
                <td role="cell" class="text-center">
                    <!-- El identificador de la fila, no la posición del bucle:
                         la huella sella el identificador, y uno recalculado no
                         revelaría un censo rebarajado. -->
                    <span zvFicha="persona" [propia]="!!persona.propia">{{ persona.id }}</span>
                </td>
                <!-- En la ficha, nombre y vínculo en un renglón si caben. Van
                     de una pieza hasta su tope y luego se parten, para que uno
                     largo no ensanche la tabla. -->
                <td role="rowheader" data-en-linea class="text-texto font-normal"><span class="de-una-pieza"><app-marcado [texto]="persona.nombre" [terminos]="terminos()" />@if (persona.propia) { <app-marca-propia /> }</span></td>
                <td role="cell" data-rotulo="Vínculo" data-en-linea class="text-texto-suave">
                  <app-marcado class="de-una-pieza" [texto]="persona.vinculo" [terminos]="terminos()" />
                </td>
                @if (conResultados()) {
                <!-- El «SÍ» enlaza a lo que publicó en Contribuciones. -->
                @let publicada = persona.firmo ? 'SÍ' : 'NO';
                <td role="cell" data-rotulo="¿Ha publicado?" data-en-linea class="text-center" [class.select-none]="!persona.contribucion">
                    @if (persona.contribucion) {
                      <a routerLink="/auditoria" [queryParams]="{ contribucion: persona.contribucion }" fragment="contribuciones" data-publicada
                        [attr.aria-label]="publicada + ': ver en Contribuciones la ' + persona.contribucion + ', del ' + persona.id"
                        class="enlace diana font-sans text-pequeno font-semibold text-texto-suave">{{ publicada }}</a>
                    } @else {
                    <span class="font-sans text-pequeno font-semibold text-texto-suave">
                        {{ publicada }}
                    </span>
                    }
                </td>
                <!-- La cifra enlaza a sus votos en Comparaciones, si los hay.
                     Es lo primero que se oye, como el «SÍ» de al lado. -->
                <td role="cell" data-rotulo="Votos" data-en-linea class="text-right text-texto-suave tabular-nums font-medium">
                    @if (enlaza() && (persona.votosDados ?? 0) > 0) {
                      <a routerLink="/auditoria" [queryParams]="{ votante: persona.id }" fragment="comparaciones" data-votos
                        [attr.aria-label]="persona.votosDados + ': ver en el libro de Comparaciones ' + (persona.votosDados === 1 ? 'el voto' : 'los votos') + ' del ' + persona.id"
                        class="enlace diana">{{ persona.votosDados }}</a>
                    } @else {
                      {{ persona.votosDados }}
                    }
                </td>
                }
            </tr>
            } @empty {
            <tr role="row">
                <td role="cell" [attr.colspan]="conResultados() ? 5 : 3" data-sin-filas><p class="ancho-del-carril">{{ vacio() }}</p></td>
            </tr>
            }
        </tbody>
        </table>
    </div>
  `
})
export class TablaParticipantesComponent {
  readonly filas = input.required<readonly FilaCenso[]>();
  /** Cómo se llama al oído: el documento o, si no lo es, lo que enseña. */
  readonly nombre = input('Participantes');
  /** Si se enseñan las dos columnas que solo existen al cerrarse la votación. */
  readonly conResultados = input.required<boolean>();
  readonly vacio = input('');
  // Lo buscado en la sala que pone la tabla, para marcarlo donde sale.
  readonly terminos = input<readonly string[]>([]);
  readonly FILA_PROPIA = FILA_PROPIA;
  /** Si la cifra de votos lleva a esos votos en el libro publicado. */
  readonly enlaza = input(false);
}
