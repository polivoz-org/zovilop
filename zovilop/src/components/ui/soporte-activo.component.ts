import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecuadroComponent } from './recuadro.component';
import { DiaYHoraPipe } from './dia-y-hora.pipe';
import { PolivozService } from '../../services/polivoz.service';
import { escribirA } from '../vistas-de-comunicacion';

// Aviso de soporte técnico en curso en los Inicios de la casa. La visita no se
// autoriza ni se revoca, solo se anuncia: si se pudiera revocar, alguien no
// elegido podría dejar sin ayuda a su casa. A cambio, dice quién entra, desde
// cuándo y por qué, dónde queda firmada y a quién se escribe si preocupa: a la
// Dirección, que nombra a los Técnicos y los releva. Al terminar, cada miembro
// la lee en su Inicio (`app-actas-que-te-conciernen`).
@Component({
  selector: 'app-soporte-activo',
  imports: [RecuadroComponent, DiaYHoraPipe, RouterLink],
  template: `
    @if (servicio.soporteEnCurso(); as soporte) {
      <app-recuadro tono="info" titulo="Soporte técnico en curso en esta casa" class="mt-10 max-w-lectura">
          <p class="mt-1">
            {{ soporte.tecnico }}, del servicio, está de visita desde el {{ soporte.desde | diaYHora }} por este motivo: <span data-motivo-de-la-visita>«{{ soporte.motivo }}»</span>. Puede consultar los documentos públicos, el
            registro administrativo y los avisos de la casa, y nombrar otro Anfitrión, que releva al que haya.
          </p>
          <p class="mt-1">
            No alcanza las contribuciones sin publicar, los votos en curso ni la correspondencia de nadie, ni la configuración del comicio
            ni el cotejo de cuentas. Su entrada y su salida quedan firmadas en ese registro.
          </p>
          @if (deLaCasa()) {
            <p class="mt-2">
              Si algo de esta visita no te cuadra, escribe a la Dirección, que nombra a los Técnicos, con el acta delante:
              <a routerLink="/auditoria" fragment="administracion" class="enlace font-semibold">Registro administrativo</a> ·
              <a routerLink="/comunicacion" fragment="propietario" class="enlace font-semibold">{{ escribirALaDireccion }}</a>
            </p>
          }
        </app-recuadro>
    }
  `
})
export class SoporteActivoComponent {
  servicio = inject(PolivozService);
  // Transparencia, adonde lleva la vía de queja, no se abre a un alta sin
  // cotejar.
  readonly deLaCasa = computed(() => this.servicio.leeLaCasa());
  readonly escribirALaDireccion = escribirA('propietario');
}
