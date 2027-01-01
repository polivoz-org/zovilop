import { Component } from '@angular/core';
import { ChapaDirective } from './chapa.directive';

// «Tú» junto a lo propio en Transparencia, que cita por número del censo, y en
// Permisos y Verificación. Solo de pantalla: no va al CSV ni a la huella.
//
// Va tras lo que marca, a un espacio que lleva dentro (`aparte`, styles.css):
// si no cabe en su renglón, el espacio se queda en él y la marca baja a ras.
@Component({
  selector: 'app-marca-propia',
  imports: [ChapaDirective],
  host: { class: 'aparte' },
  template: `&ngsp;<span zvChapa="propia" class="align-middle">Tú</span>`
})
export class MarcaPropiaComponent {}

// Tinte de la fila marcada. El texto suave de las tablas guarda más de 5:1
// encima en los dos temas.
export const FILA_PROPIA = 'bg-info-fondo';
