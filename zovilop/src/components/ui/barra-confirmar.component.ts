import { Component, ElementRef, booleanAttribute, computed, inject, input, output } from '@angular/core';
import { DeslizadorComponent } from './deslizador.component';
import { reservarAlto } from './reserva-barra.directive';

// La barra que confirma un acto firmado, una sola para todo lo que se elige
// encima (las dos tarjetas del duelo). Alto fijo, para que nada salte al
// elegir: 56 px más 12 por lado, y lo que lleve encima y debajo. Solo crece si
// su texto no cabe, por la letra o el espaciado de quien lee.
//
// Sin elección ocupa su sitio la ranura `[reposo]` (la pista que pide elegir en
// el duelo; firmar, editar y retirar en la sala de publicación); con elección,
// la barra deslizante, bloqueada mientras dure la espera. La cuenta de la
// espera va siempre a la vista: `[encima]` en el duelo, para que la barra
// clavada no se mueva al cumplirse, y debajo en la sala de publicación.
//
// Con `clavada`, va abajo cuando lo que firma no cabe, para que la espera quede
// a la vista. Entonces va a sangre, deja lo tocable en la zona segura
// (`--reserva-abajo`), queda sobre los avisos de la raíz (`--reserva-avisos`) y
// publica su alto para que el foco no quede debajo (`reservarAlto`). Solo es
// franja mientras va pegada (`data-pegada`). Va al pie en pantalla baja y
// apaisada, donde clavada taparía las tarjetas, y cuando pasa de media ventana
// (`data-alta`). En vertical, no: la pantalla es baja por la letra grande, y
// las tarjetas van apiladas; con la barra al pie de las dos, elegir la primera
// llevaría hasta ella, con la otra a la vista y la elegida fuera.
//
// Sin `clavada` queda al pie de lo que firma: en la sala de publicación una
// franja fija quitaría pantalla al texto. `data-confirmar` separa «dentro» de
// «fuera» para el gesto que deshace.
@Component({
  selector: 'app-barra-confirmar',
  imports: [DeslizadorComponent],
  host: {
    'data-confirmar': '',
    '[class]': 'claseHost()'
  },
  template: `
    <div [class.max-w-lectura]="clavada()" [class.mx-auto]="clavada()">
      <ng-content select="[encima]" />
      @if (activa()) {
        <app-deslizador [acto]="rotulo()" [tono]="tono()" [bloqueado]="bloqueado()" [motivoBloqueo]="motivoBloqueo()"
          [descritoPor]="descritoPor()" (confirmada)="confirmada.emit()" />
      } @else {
        <ng-content select="[reposo]" />
      }
      <ng-content />
    </div>
  `
})
export class BarraConfirmarComponent {
  /** Si hay algo elegido: entonces se pinta la barra deslizante. */
  readonly activa = input(false);
  /** Lo que confirma, «Gana 27»: abre su nombre accesible. */
  readonly rotulo = input('');
  readonly tono = input<'peligro' | 'firma'>('firma');
  readonly bloqueado = input(false);
  readonly motivoBloqueo = input('');
  /** Id de un texto que se lee con la barra (sala de publicación). */
  readonly descritoPor = input<string | null>(null);
  readonly clavada = input(true, { transform: booleanAttribute });
  readonly confirmada = output<void>();

  // En papel no sale: es el acto, y en la hoja no se firma ni se espera.
  protected readonly claseHost = computed(() => this.clavada()
    ? 'block sticky bottom-[var(--reserva-avisos,0px)] z-20 a-sangre pt-3 pb-[calc(0.75rem+var(--reserva-abajo,0px))] border-t border-transparent data-pegada:bg-fondo/95 data-pegada:backdrop-blur-sm data-pegada:border-borde data-alta:static landscape:baja:static landscape:baja:pb-3 print:hidden'
    : 'block print:hidden');

  // El relleno de abajo ya lleva lo que reserva el armazón: no se cuenta dos
  // veces. `medirAlto` publica el alto de ahora, sin esperar al observador.
  readonly medirAlto = reservarAlto(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    { clavada: this.clavada, separacion: 'calc(-1 * var(--reserva-abajo, 0px))' });
}
