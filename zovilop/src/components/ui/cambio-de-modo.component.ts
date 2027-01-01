import { Component, computed, inject, signal } from '@angular/core';
import { PolivozService } from '../../services/polivoz.service';
import { BotonDirective } from './boton.directive';
import { Armazon, ICONO_DEL_MODO_PARTICIPACION } from './armazon';
import { IconoComponent } from './icono.component';
import { segundoClic } from './atajo';
import { invitacionAlModo } from './avisos';

let cambios = 0;

// El cambio de modo en la cabecera del Inicio del Anfitrión o de un Gestor, que
// también es miembro de la casa y firma y vota: «Cambiar al modo participación»
// en el suyo y «Volver al modo Gestor» en el de quien participa. Es un botón y
// no un enlace, porque cambia el modo antes de navegar, y dice adónde lleva. El
// menú de la cuenta ofrece lo mismo, con el mismo icono.
//
// Su descripción es lo que el modo ofrece hoy (`queOfreceElModo`, dicho por
// `invitacionAlModo`); a quien no está en el censo se lo dice además la
// cabecera, a la vista.
//
// El modo cambia al pulsar; la pantalla, cuando llega su trozo. Mientras tanto
// sigue el mismo botón, que solo cambia de rótulo: si se sustituyera, se iría
// con el foco dentro, el foco esperaría en el cuerpo a la pantalla nueva (más
// de un segundo con la red lenta) y quien siguiera con Tab empezaría desde
// arriba. Así, si otra navegación se cruza y la pantalla no cambia (el
// logotipo, que lleva al Inicio del modo ya cambiado, o volver antes de que
// llegue el trozo), el rótulo cambia sin que el foco se pierda.
//
// Va solo en su renglón cuando no cabe junto a la miga; si ni así le cabe
// «participación», se parte dentro de la palabra.
@Component({
  selector: 'app-cambio-de-modo',
  imports: [BotonDirective, IconoComponent],
  template: `
    <button type="button" (click)="cambiar(!participando(), $event)" zvBoton="secundario" [tamano]="36" class="wrap-anywhere"
      [attr.aria-describedby]="!participando() && invitacion() ? id : null">
      @if (participando()) {
        <app-icono nombre="flecha-izquierda" [tamano]="16" clase="flecha hacia-atras" />
        Volver al modo {{ servicio.miRol() }}
      } @else {
        <app-icono [nombre]="iconoDelModoParticipacion" [tamano]="16" />
        Cambiar al modo participación
      }
    </button>
    @if (!participando() && invitacion(); as frase) {
      <span [id]="id" hidden>{{ frase }}</span>
    }
  `
})
export class CambioDeModoComponent {
  readonly servicio = inject(PolivozService);
  readonly iconoDelModoParticipacion = ICONO_DEL_MODO_PARTICIPACION;
  readonly id = `invitacion-${++cambios}`;
  private readonly armazon = inject(Armazon);

  readonly invitacion = computed(() => invitacionAlModo(this.servicio.queOfreceElModo(), this.servicio.contribucionesVivas(), this.servicio.bloqueSorteo().emitidos));

  // El modo que enseña el botón: el de antes de pulsar mientras se va al otro
  // Inicio; si no, el de la sesión.
  private readonly deCamino = signal<boolean | null>(null);
  readonly participando = computed(() => this.deCamino() ?? this.servicio.enModoParticipacion());
  private viajes = 0;

  // Solo la última navegación del botón le devuelve el rótulo del modo: pulsado
  // otra vez mientras llega, la primera se cancela al empezar la segunda.
  // Y el segundo clic de un doble clic no lo deshace: el otro Inicio lleva en
  // el mismo sitio el botón contrario.
  cambiar(participar: boolean, evento?: Event) {
    if (segundoClic(evento)) return;
    const viaje = ++this.viajes;
    this.deCamino.set(!participar);
    this.armazon.cambiarDeModo(participar).then(() => { if (viaje === this.viajes) this.deCamino.set(null); });
  }
}
