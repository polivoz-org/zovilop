import { Component, Injector, afterNextRender, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecuadroComponent } from './recuadro.component';
import { BotonDirective } from './boton.directive';
import { AvisoDeLaCasaComponent } from './aviso-de-la-casa.component';
import { PolivozService } from '../../services/polivoz.service';
import { enfocarElContenido } from './foco';

// Los avisos de la casa que quien mira aún no ha leído (`avisosPorLeer`), en su
// Inicio: lo que su Anfitrión dice a todos, entero, para que nadie tenga que ir
// a buscarlo. Como las actas que le conciernen: «Entendido» los da por leídos y
// se lleva el recuadro, y el foco va al título de la pantalla
// (`enfocarElContenido`). Quedan en Comunicación, con los anteriores.
@Component({
  selector: 'app-avisos-por-leer',
  imports: [RecuadroComponent, BotonDirective, RouterLink, AvisoDeLaCasaComponent],
  template: `
    @let avisos = servicio.avisosPorLeer();
    @if (avisos.length) {
      <app-recuadro data-avisos-por-leer tono="info" class="mt-10 max-w-lectura"
        [titulo]="avisos.length === 1 ? 'Un aviso nuevo de la casa' : avisos.length + ' avisos nuevos de la casa'">
        <ul role="list" class="mt-1 max-w-lectura space-y-4">
          @for (a of avisos; track a.id) {
            <li><app-aviso-de-la-casa [aviso]="a" /></li>
          }
        </ul>
        <button accion type="button" data-entendido-avisos zvBoton="secundario" [tamano]="36" (click)="entendido()">Entendido</button>
        <a accion routerLink="/comunicacion" fragment="avisos" class="enlace diana font-semibold">Todos los avisos</a>
      </app-recuadro>
    }
  `
})
export class AvisosPorLeerComponent {
  servicio = inject(PolivozService);
  private readonly inyector = inject(Injector);

  entendido() {
    this.servicio.darPorLeidosLosAvisos();
    afterNextRender(() => enfocarElContenido(), { injector: this.inyector });
  }
}
