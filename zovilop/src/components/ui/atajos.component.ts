import { Component, Injector, inject, viewChild } from '@angular/core';
import { DialogoDirective } from './dialogo.directive';
import { BotonDirective } from './boton.directive';
import { IconoComponent } from './icono.component';
import { InterruptorComponent } from './interruptor.component';
import { EN_UN_MAC, atajosActivos, esAtajo, ponerAtajos } from './atajo';
import { PolivozService } from '../../services/polivoz.service';
import { seguirAlBoton } from './vista';

// «?» abre la lista de atajos de teclado, salvo si están apagados, si se
// escribe en un campo o si hay otro diálogo abierto (`esAtajo`). Es un <dialog>
// con `zvDialogo`; el botón del pie lo abre con el evento VER_ATAJOS.
//
// Las teclas de flecha llevan la flecha del repertorio y su nombre para el
// oído, porque la letra de las teclas no tiene ese carácter. La de enviar un
// mensaje es la que dice el redactor: Control, o ⌘ en un Mac.
//
// En la lista, como en el perfil, se apagan los atajos de una tecla («/» y
// «?»), que pueden saltar sin querer (WCAG 2.1.4); sus filas dicen si lo están.
// Si el navegador no deja guardar nada, el apagado dura lo que la pestaña sin
// recargar, y la nota lo dice, como la del perfil.
//
// El foco entra en el título, para que Intro o Espacio al abrirla no cambien
// el interruptor ni la cierren, y se lea desde el principio.
export const VER_ATAJOS = 'zovilop-ver-atajos';

@Component({
  selector: 'app-atajos',
  imports: [DialogoDirective, BotonDirective, IconoComponent, InterruptorComponent],
  host: { '(document:keydown)': 'alPulsar($event)', '(document:zovilop-ver-atajos)': 'abrir()' },
  template: `
    <dialog zvDialogo #dialogo="zvDialogo" aria-labelledby="titulo-atajos" data-atajos>
      <!-- No lleva pie: no tiene acto. Se abre con el foco en el título y no
           en el aspa, que sacaría su globo encima de la lista. -->
      <div class="@container dialogo-tarjeta max-w-formulario p-5 sm:p-6">
        <div class="flex items-start justify-between gap-4">
          <h2 id="titulo-atajos" tabindex="-1" autofocus class="min-w-0 text-titulo-3 text-texto outline-none">Atajos de teclado</h2>
          <button type="button" (click)="dialogo.cerrar()" zvBoton="sutil" [tamano]="36" class="aspa -my-1 pista" aria-label="Cerrar" data-pista="Cerrar">
            <app-icono nombre="cerrar" [tamano]="20" />
          </button>
        </div>
        <dl class="mt-4 atajos-lista text-pequeno">
          <dt><kbd class="tecla">/</kbd></dt><dd>Ir al buscador de la pantalla, donde lo hay.@if (!activos()) {&ngsp;<span data-apagado class="text-texto-suave">Apagado.</span>}</dd>
          <dt><kbd class="tecla">Escape</kbd></dt><dd>Vaciar un buscador, cerrar una ventana o un menú, o desistir de lo que espera confirmación, como la elección en la sala de votación.</dd>
          <dt><kbd class="tecla">@if (enUnMac) {<span aria-hidden="true">⌘</span><span class="sr-only">Comando</span>} @else {Control}</kbd><span class="mx-1">+</span><kbd class="tecla">Intro</kbd></dt><dd>Al escribir un mensaje, enviarlo.</dd>
          <dt><kbd class="tecla"><app-icono nombre="flecha-derecha" [tamano]="14" clase="inline-block" /><span class="sr-only">Flecha derecha</span></kbd>&ngsp;<kbd class="tecla"><app-icono nombre="flecha-izquierda" [tamano]="14" clase="inline-block" /><span class="sr-only">Flecha izquierda</span></kbd></dt><dd>En la barra de confirmar, avanzar o retroceder un décimo.</dd>
          <dt><kbd class="tecla">Fin</kbd></dt><dd>En la barra de confirmar, confirmar de una vez.</dd>
          <dt><kbd class="tecla">Inicio</kbd></dt><dd>En la barra de confirmar, volver a empezar.</dd>
          <dt><kbd class="tecla">?</kbd></dt><dd>Abrir esta lista.@if (!activos()) {&ngsp;<span data-apagado class="text-texto-suave">Apagado.</span>}</dd>
        </dl>
        <!-- Como en el perfil, el interruptor cubre su fila («relative»). -->
        <div class="relative mt-6 pt-5 border-t border-borde flex items-start justify-between gap-6">
          <div class="min-w-0">
            <h3 class="text-base font-semibold text-texto">Atajos de una tecla</h3>
            <p id="nota-atajos" class="text-texto-suave text-pequeno">«/» y «?» actúan solos, sin Control. Si saltan sin querer, por ejemplo al dictar, apágalos{{ soloEnMemoria ? '. Este navegador no deja guardarlo: vale en esta pestaña hasta que la recargues.' : ': se quedan así en este navegador.' }}</p>
          </div>
          <button [zvInterruptor]="activos()" (click)="alternar($event)" aria-label="Atajos de una tecla" aria-describedby="nota-atajos"></button>
        </div>
      </div>
    </dialog>
  `
})
export class AtajosComponent {
  private readonly dialogo = viewChild.required<DialogoDirective>('dialogo');
  readonly enUnMac = EN_UN_MAC;
  readonly activos = atajosActivos;
  readonly soloEnMemoria = inject(PolivozService).soloEnMemoria;
  private readonly inyector = inject(Injector);

  alPulsar(evento: KeyboardEvent) {
    if (!esAtajo('?', evento)) return;
    evento.preventDefault();
    this.abrir();
  }

  abrir() {
    this.dialogo().abrir();
  }

  // Al apagarlos, las filas de encima ganan «Apagado.» y empujan el
  // interruptor hacia abajo: en un diálogo que ya se desplaza, saldría de la
  // vista con su anillo. Tras el cambio vuelve a ella, como la barra de
  // confirmar en la sala de publicación.
  alternar(evento: Event) {
    ponerAtajos(!this.activos());
    seguirAlBoton(evento.currentTarget as HTMLElement, this.inyector);
  }
}
