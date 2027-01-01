import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BotonDirective } from './boton.directive';
import { IconoComponent } from './icono.component';
import { DesplegableComponent } from './desplegable.component';
import type { Salida } from './salida';

// Lo que toca hacer ahora, bajo la cabecera de Inicio.
//
// Con acto, el único acto principal de la pantalla y su única caja: título,
// frase del acto con su plazo (primero el cierre y después lo que queda) y
// botón. Lo que lo explica va plegado tras «Por qué», que se oye con el
// título. El filete del acento, arriba, dice «en curso»; es un borde, y en
// colores forzados sigue ahí, con la caja. Una cifra como «2 por cotejar» va
// en la ranura [insignia], junto al título y no dentro, para no anunciarse con
// él.
//
// Sin acto es un estado: un renglón sin caja ni título («Nada que cotejar
// hasta el…»). Lo que lo explica va plegado tras «Por qué», que se oye con el
// renglón. No es una región: lo lee quien llega tras el título.
//
// La fase no la dice: la dice el calendario, debajo. Atributos: `data-ahora`
// en la sección o el renglón y `data-siguiente-paso` en el botón.

// Lo que cada Inicio le da: con acto, título, frase y acto (una salida, como la
// de las barras: su rótulo y adónde lleva); sin él, la frase del renglón; y en
// los dos, si hace falta, lo que la explica.
export interface Ahora {
  titulo?: string;
  texto: string;
  acto: Salida | null;
  explica?: string;
}

// Lo que toca fuera de un comicio: nada. Lo dan los Inicios de un comicio en
// el instante en que la sesión lo deja, antes de retirarse.
export const NADA_QUE_HACER: Ahora = { acto: null, texto: '' };

let ahoras = 0;

@Component({
  selector: 'app-ahora',
  imports: [RouterLink, BotonDirective, IconoComponent, DesplegableComponent],
  host: { class: 'block' },
  template: `
    @if (ahora().acto; as a) {
      <section data-ahora data-acto [attr.aria-labelledby]="id" class="ahora">
        <p class="epigrafe flex items-center gap-2">Ahora</p>
        <div class="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h2 [id]="id" class="min-w-0 text-titulo-3 text-texto">{{ ahora().titulo }}</h2>
              <ng-content select="[insignia]" />
            </div>
            <p class="mt-1.5 text-base text-texto max-w-lectura">{{ ahora().texto }}</p>
            @if (ahora().explica) {
              <app-desplegable nota="plegada" [de]="id" class="mt-1">
                <p>{{ ahora().explica }}</p>
              </app-desplegable>
            }
          </div>
          <a data-siguiente-paso [routerLink]="a.ruta" [fragment]="a.fragmento" [queryParams]="a.consulta" zvBoton [tamano]="52" class="shrink-0 self-start sm:self-auto">
            {{ a.texto }}
            <app-icono nombre="flecha-derecha" [tamano]="20" clase="flecha" />
          </a>
        </div>
      </section>
    } @else {
      <div data-ahora class="max-w-lectura">
        <p [id]="id" class="text-base text-texto">{{ ahora().texto }}</p>
        @if (ahora().explica) {
          <app-desplegable nota="plegada" [de]="id" class="mt-1">
            <p>{{ ahora().explica }}</p>
          </app-desplegable>
        }
      </div>
    }
  `
})
export class AhoraComponent {
  // Lo que da el Inicio, entero, como lo calcula (`Ahora`).
  readonly ahora = input.required<Ahora>();
  readonly id = `ahora-${++ahoras}`;
}
