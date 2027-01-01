import { Component, ElementRef, booleanAttribute, computed, effect, inject, input, output, signal } from '@angular/core';
import { IconoComponent } from './icono.component';
import { BotonDirective } from './boton.directive';
import { ReservaBarraDirective } from './reserva-barra.directive';
import { OtraVezDirective } from './otra-vez.directive';
import { Armazon } from './armazon';
import { duracionDe } from './aviso.component';

// Cómo acabó un intento de guardar, con lo que dice la barra: lo guardado, que
// puede ser solo una parte (`parcial`), lo que no se pudo, o que no había nada
// que guardar. Es uno solo de los cuatro.
export interface Guardado {
  tipo: 'guardado' | 'parcial' | 'error' | 'nada';
  texto: string;
  // Con `nada`, si la barra estaba clavada al pulsar, como tras guardar: ahí se
  // queda, porque soltarla se la llevaría de la vista, con la respuesta.
  clavada?: boolean;
}

// La barra de guardar de los dos formularios con «Guardar»: la configuración
// del comicio y el marco del servicio (`que`, que marca la barra, su resultado,
// su borrador y su botón para las comprobaciones). Mientras hay cambios o un
// resultado se fija abajo (`clavada`), para que el aviso no quede fuera de la
// vista, y permite volver a lo guardado. En pantalla baja va en el sitio de la
// navegación, y se lo devuelve cuando ya no quedan cambios y ha dado tiempo a
// leer el resultado.
//
// El resultado va en una región de estado siempre presente, porque una que
// aparece con su texto no suele anunciarse. El botón es siempre el mismo
// elemento, para que el foco no se pierda al guardar, y solo va macizo, como el
// acto de la pantalla, si hay algo que guardar. Lo que impide guardar va
// proyectado debajo, aun sin cambios (lo guardado puede quedar fuera de un
// marco más estrecho): un `app-por-revisar` con el id `por-revisar-` y lo que
// guarda, que describe el botón desactivado y, en el teléfono, lo sustituye.
@Component({
  selector: 'app-barra-guardar',
  imports: [OtraVezDirective, IconoComponent, BotonDirective, ReservaBarraDirective],
  host: { class: 'contents' },
  template: `
    <div [attr.data-barra]="que()" class="barra-guardar" [attr.data-clavada]="seClava() ? '' : null"
      [zvReservaBarra]="seClava()">
      <div class="min-w-0 flex-1 basis-64">
        <div role="status" [attr.data-resultado]="que()">
          <!-- Cada intento de guardar se dice, aunque diga lo mismo: pulsar
               otra vez sin cambios vuelve a decir «Nada que guardar». -->
          <ng-container *zvOtraVez="intento()">
            @if (resultado(); as r) {
              @if (r.tipo === 'error') {
                <p class="flex items-start gap-2 text-pequeno font-semibold text-peligro"><app-icono nombre="peligro" [tamano]="16" clase="mt-0.5 shrink-0" />{{ r.texto }}</p>
              } @else if (r.tipo === 'nada') {
                <p class="flex items-start gap-2 text-pequeno text-texto-suave"><app-icono nombre="info" [tamano]="16" clase="mt-0.5 shrink-0" />{{ r.texto }}</p>
              } @else {
                <p class="flex items-start gap-2 text-pequeno font-semibold" [class]="r.tipo === 'parcial' ? 'text-aviso' : 'text-exito'"><app-icono [nombre]="r.tipo === 'parcial' ? 'aviso' : 'visto'" [tamano]="16" clase="mt-0.5 shrink-0" />{{ r.texto }}</p>
              }
            }
          </ng-container>
          @if (congelado()) {
            <p class="flex items-start gap-2 text-pequeno font-semibold text-aviso"><app-icono nombre="aviso" [tamano]="16" clase="mt-0.5 shrink-0" />{{ congelado() }}</p>
          }
        </div>
        <!-- Con el dedo, a 12 px: la diana de «Volver a lo guardado», que
             descarta los cambios, no llega a los campos por revisar. -->
        <div class="space-y-1.5 dedo:space-y-3">
          @if (sinGuardar()) {
            <p [attr.data-borrador]="que()" class="flex flex-wrap items-baseline gap-x-1.5 text-pequeno text-texto">
              <strong class="font-semibold">Cambios sin guardar.</strong>
              @if (recuperado()) { <span class="text-texto-suave">Los dejaste a medias {{ donde() }}.</span> }
              <button type="button" data-no-imprimir (click)="volver.emit()" class="enlace diana font-semibold">Volver a lo guardado</button>
            </p>
          } @else if (!resultado() && valido()) {
            <p class="text-pequeno text-texto-suave">Sin cambios por guardar.</p>
          }
          <ng-content />
        </div>
      </div>
      <button type="button" [attr.data-guardar]="que()" (click)="valido() && guardar.emit($event)" [attr.aria-disabled]="valido() ? null : 'true'" [attr.aria-describedby]="valido() ? null : 'por-revisar-' + que()" [zvBoton]="sinGuardar() ? 'primario' : 'secundario'" [hidden]="preguntando()" class="max-sm:w-full max-sm:aria-disabled:hidden">{{ rotulo() }}</button>
    </div>
  `
})
export class BarraGuardarComponent {
  readonly que = input.required<'comicio' | 'marco'>();
  readonly rotulo = input.required<string>();
  // Dónde se dejaron los cambios que se recuperan: «en este comicio».
  readonly donde = input.required<string>();
  readonly clavada = input(false, { transform: booleanAttribute });
  readonly valido = input(false, { transform: booleanAttribute });
  readonly sinGuardar = input(false, { transform: booleanAttribute });
  readonly recuperado = input(false, { transform: booleanAttribute });
  // Con una pregunta abierta encima, solo guarda su «Sí»: el botón se aparta.
  readonly preguntando = input(false, { transform: booleanAttribute });
  // Cómo acabó el último intento de guardar, si lo hubo (`Guardado`).
  readonly resultado = input<Guardado | null>(null);
  // Cuántas veces se ha intentado guardar: cada una rehace el resultado.
  readonly intento = input(0);
  // Lo que ya no se puede cambiar: lo dice la fase, no el intento.
  readonly congelado = input('');
  readonly guardar = output<Event>();
  readonly volver = output<void>();

  // En pantalla baja, clavada aparta la navegación, y con el comicio ya
  // guardado no habría por dónde salir. Por eso, si no quedan cambios, se
  // suelta cuando ha dado tiempo a leer lo que dice, como un aviso
  // (`duracionDe`). Si lleva dentro el anillo del foco, espera a que se vaya:
  // el botón enfocado saldría de la vista.
  private readonly armazon = inject(Armazon);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly leido = signal(false);
  readonly seClava = computed(() => this.clavada() && !(this.leido() && this.armazon.baja() && !this.sinGuardar()));

  constructor() {
    effect(alCambiar => {
      this.intento();
      const dicho = `${this.resultado()?.texto ?? ''} ${this.congelado()}`.trim();
      this.leido.set(false);
      if (!dicho) return;
      const plazo = setTimeout(() => {
        const foco = this.raiz.querySelector(':focus-visible');
        if (foco) foco.addEventListener('focusout', () => this.leido.set(true), { once: true });
        else this.leido.set(true);
      }, duracionDe(dicho));
      alCambiar(() => clearTimeout(plazo));
    });
  }
}
