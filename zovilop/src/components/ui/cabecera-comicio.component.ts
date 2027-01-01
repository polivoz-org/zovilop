import { Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { PolivozService } from '../../services/polivoz.service';
import { CambioDeModoComponent } from './cambio-de-modo.component';
import { ComiciosCasaComponent } from './comicios-casa.component';
import { EncabezadoComponent } from './encabezado.component';
import { invitacionAlModo } from './avisos';

// La cabecera de un Inicio: el comicio de título, la casa de miga (cuando la
// barra no la lleva a la vista), el selector, si hay varios comicios, y,
// debajo, el enunciado, si lo tiene. La comparten quien participa, el Gestor y
// el Anfitrión; este la lleva `sinSelector`, porque sus comicios van en una
// lista a la vista. A Gestor y Anfitrión les ofrece el cambio de modo: en el
// teléfono, junto a la miga o, si no caben los dos, bajo ella, con aire para no
// rozar el título; desde 640 px, en las acciones.
//
// El enunciado va tras el encabezado entero, y no como su frase: en el
// teléfono, la frase empujaría el selector y el cambio de modo hacia abajo, y
// lo que se pulsa no ha de moverse con lo que pregunta cada comicio. Va en
// tinta, y no en el gris de una frase: no explica la pantalla, sino que dice
// lo que el comicio pregunta. En el teléfono, donde el selector queda entre él y
// el título, se separa de los dos lo mismo.
//
// Sin la fase ni su plazo: la fase la dice el calendario, una vez, y el plazo,
// entero, «Ahora». Atributo: `data-fuera-del-censo`.
@Component({
  selector: 'app-cabecera-comicio',
  imports: [CambioDeModoComponent, ComiciosCasaComponent, EncabezadoComponent],
  host: { class: 'block' },
  template: `
    <app-encabezado [titulo]="servicio.nombreDelComicio()" [miga]="{ rotulo: servicio.nombreDeLaCasa() }" migaEnLaBarra>
      @if (servicio.tieneModoParticipacion()) {
        <app-cambio-de-modo junto-a-la-miga class="sm:hidden my-1" />
      }
      @if (conSelector()) {
        <app-comicios-casa acciones como="selector" />
      }
      @if (servicio.tieneModoParticipacion()) {
        <app-cambio-de-modo acciones class="max-sm:hidden" />
      }
    </app-encabezado>
    @if (servicio.enunciadoDelComicio(); as enunciado) {
      <p data-frase [class.max-sm:mt-4]="conSelector()" class="mt-2 text-entradilla text-texto max-w-lectura">{{ enunciado }}</p>
    }
    <!-- A quien no está en el censo, el modo participación no le abre nada:
         es su estado, y se dice a la vista, no solo en el botón. -->
    @if (servicio.tieneModoParticipacion() && !servicio.enModoParticipacion() && servicio.motivoSinParticipar() === 'fuera-del-censo') {
      <p data-fuera-del-censo class="mt-2 text-pequeno text-texto max-w-lectura">{{ invitacion() }}</p>
    }
  `
})
export class CabeceraComicioComponent {
  readonly servicio = inject(PolivozService);
  readonly sinSelector = input(false, { transform: booleanAttribute });
  readonly conSelector = computed(() => !this.sinSelector() && this.servicio.comiciosDeLaCasa().length > 1);
  // Lo que ofrece el modo participación cambia con la fase: se pinta con una
  // derivada, que solo cambia con el latido.
  readonly invitacion = computed(() => invitacionAlModo(this.servicio.queOfreceElModo(), this.servicio.contribucionesVivas(), this.servicio.bloqueSorteo().emitidos));
}
