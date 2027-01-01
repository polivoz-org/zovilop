import { Component, Injector, afterNextRender, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecuadroComponent } from './recuadro.component';
import { BotonDirective } from './boton.directive';
import { DiaYHoraPipe } from './dia-y-hora.pipe';
import { PolivozService } from '../../services/polivoz.service';
import { avisoDelActa } from './avisos';
import { enfocarElContenido } from './foco';

// Las actas que otros firmaron en el registro de la casa y conciernen a quien
// mira (`actasQueMeConciernen`), en su Inicio: quién y cuándo, qué hizo, qué
// le cambia y a quién escribir si algo no le cuadra. El registro las publica a
// toda la casa, pero nadie tiene por qué leerlo entero: aquí se le dicen a
// quien conciernen, hasta que las da por leídas.
//
// «Entendido» se lleva el recuadro y el foco que tenía, que va al título de la
// pantalla (`enfocarElContenido`). El recuadro lleva `max-w-lectura`, como el
// del soporte, y la lista, el suyo: su letra es menor, y la medida se calcula
// en ella.
@Component({
  selector: 'app-actas-que-te-conciernen',
  imports: [RecuadroComponent, BotonDirective, DiaYHoraPipe, RouterLink],
  template: `
    @let actas = servicio.actasQueMeConciernen();
    @if (actas.length) {
      <app-recuadro data-actas-que-te-conciernen tono="info" class="mt-10 max-w-lectura"
        [titulo]="actas.length === 1 ? 'Un acta del registro administrativo te concierne' : actas.length + ' actas del registro administrativo te conciernen'">
        <ul role="list" class="mt-1 max-w-lectura space-y-3 text-pequeno">
          @for (a of actas; track a.acta.n) {
            @let dice = avisoDe(a);
            <li data-acta-que-te-concierne [attr.data-tipo]="a.acta.tipo">
              <p><strong class="font-semibold">{{ a.acta.firma }}</strong>, el {{ a.acta.fechada | diaYHora }}: {{ dice.frase }}</p>
              <p class="mt-1">
                {{ dice.cambia }}
                @if (a.escribir; as e) {
                  Si algo no te cuadra, <a data-escribir-por-el-acta routerLink="/comunicacion" [queryParams]="{ para: e.para }" [fragment]="e.grupo" class="enlace font-semibold">escribe {{ e.grupo === 'propietario' ? 'a la Dirección' : e.para === a.acta.firma ? 'a ' + e.para : 'al Anfitrión' }}</a>.
                }
              </p>
            </li>
          }
        </ul>
        <button accion type="button" zvBoton="secundario" [tamano]="36" (click)="entendido()">Entendido</button>
        @if (servicio.leeLaCasa() && enEsteRegistro()) {
          <a accion routerLink="/auditoria" fragment="administracion" class="enlace diana font-semibold">Registro administrativo</a>
        }
      </app-recuadro>
    }
  `
})
export class ActasQueTeConciernenComponent {
  servicio = inject(PolivozService);
  private readonly inyector = inject(Injector);
  readonly avisoDe = avisoDelActa;
  // El enlace abre el registro de este comicio, y no se ofrece si ese registro
  // no lleva ninguna de las que se dicen: la del ámbito de otro comicio está en
  // el suyo, y así lo dice su frase.
  readonly enEsteRegistro = computed(() => this.servicio.actasQueMeConciernen().some(a => a.enEsteRegistro));

  entendido() {
    this.servicio.darPorLeidasLasActas();
    afterNextRender(() => enfocarElContenido(), { injector: this.inyector });
  }
}
