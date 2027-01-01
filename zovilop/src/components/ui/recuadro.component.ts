import { Component, input } from '@angular/core';
import { IconoComponent } from './icono.component';

// Recuadro de aviso por tono: información, aviso, peligro. El de DEMO lleva la
// marca «DEMO» y contorno a trazos, para lo que no existiría en una instalación
// real.
//
// El tono no depende solo del color: lo dicen el título y el icono
// (`aria-hidden`). Con `anuncio`, es una alerta: solo si aparece tras una
// acción, no si ya estaba al llegar.
//
// Texto en la ranura por defecto y acción en [accion]. Atributo: `data-tono` en
// el elemento anfitrión. El texto se limita a `max-w-lectura` y pide 10rem
// junto a la marca o el icono; si no los tiene, baja debajo, a lo ancho de la
// caja.
type TonoRecuadro = 'info' | 'aviso' | 'peligro' | 'demo';

const CAJA: Record<TonoRecuadro, string> = {
  info: 'recuadro recuadro-info',
  aviso: 'recuadro recuadro-aviso',
  peligro: 'recuadro recuadro-peligro',
  demo: 'recuadro recuadro-demo'
};

@Component({
  selector: 'app-recuadro',
  imports: [IconoComponent],
  host: { class: 'block', '[attr.data-tono]': 'tono()' },
  template: `
    <div [attr.role]="anuncio()" [class]="caja()">
      <!-- Cada tono lleva el icono de su nombre, y el de la DEMO, su marca. -->
      @let icono = tono();
      @if (icono === 'demo') {
        <span class="recuadro-marca">DEMO</span>
      } @else {
        <app-icono [nombre]="icono" [tamano]="20" clase="shrink-0 mt-px" />
      }
      <div class="min-w-0 flex-[1_1_10rem] max-w-lectura">
        @if (titulo()) {
          <p class="font-semibold">{{ titulo() }}</p>
        }
        <ng-content />
        <div class="mt-3 flex flex-wrap items-center gap-2 dedo:gap-y-3 empty:hidden"><ng-content select="[accion]" /></div>
      </div>
    </div>
  `
})
export class RecuadroComponent {
  readonly tono = input.required<TonoRecuadro>();
  readonly titulo = input('');
  readonly anuncio = input<'alert' | null>(null);

  caja() { return CAJA[this.tono()]; }
}
