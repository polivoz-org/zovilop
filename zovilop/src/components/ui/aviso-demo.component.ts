import { Component, ElementRef, afterNextRender, computed, signal, viewChild } from '@angular/core';
import { DialogoDirective } from './dialogo.directive';
import { IconoComponent } from './icono.component';
import { cuentaAtras } from './espera';
import { CODIGO_DE_LA_DEMO, DISENO_DE_POLIVOZ } from './direcciones';
import { CLAVE_AVISO_VISTO, guardarEn, leerGuardado } from '../../services/sesion';

// Si la pestaña ya lo enseñó: la marca de `sessionStorage` o, si el navegador
// no deja guardar, la de la memoria de la pestaña, que dura hasta recargar.
let vistoSinAlmacen = false;
const yaVisto = () => vistoSinAlmacen || leerGuardado(CLAVE_AVISO_VISTO, (g) => g === true, false);
const marcarVisto = () => { if (!guardarEn(CLAVE_AVISO_VISTO, true)) vistoSinAlmacen = true; };

// El aviso de que esto es una DEMO, y no la plataforma (el §10 del diseño
// renuncia a la implementación). Sale en la portada, una vez por pestaña, y no
// se puede cerrar hasta pasados tres segundos. Quien vuelve a la portada desde
// el manifiesto, la metodología o el logotipo ya lo leyó: no espera otra vez.
//
// Un <dialog> modal con `zvDialogo`. Lleva la capa visual de la DEMO.
//
// Escape llega como `cancel`, que solo se puede rechazar tras un gesto de quien
// mira, y una vez por gesto: a quien acaba de llegar, el primer Escape ya le
// cerraría el aviso. Por eso, durante la cuenta, el diálogo no atiende Escape
// (`closedby="none"`); el `cancel` rechazado queda para el navegador que no
// conozca ese atributo.
@Component({
  selector: 'app-aviso-demo',
  imports: [DialogoDirective, IconoComponent],
  template: `
    <!-- Siempre puesto y abierto con «showModal()», no con «@if»:
         «viewChild.required» lo necesita en el primer pintado. Solo se pinta
         abierto: un «flex» a secas anularía el «display: none» y dejaría una
         caja invisible que se traga los clics (lo vigila «aviso.mjs»). Ni el
         clic de fuera ni Escape, ni dos seguidos, cierran durante la cuenta. -->
    <dialog #dialogo zvDialogo [cerrarFuera]="false" (fuera)="cerrar()"
      aria-labelledby="aviso-demo-texto"
      [attr.closedby]="quedan() > 0 ? 'none' : null"
      (cancel)="escape($event)">

      <!-- La tarjeta va dentro del diálogo para distinguir el clic de
           fuera. Toma el foco («autofocus») en vez del botón, aún inútil, y
           el lector de pantalla lee el aviso entero. Sin anillo: con
           «tabindex="-1"» no es un control. -->
      <div data-tarjeta-aviso class="relative my-auto shrink-0 w-full max-w-lectura bg-superficie border border-demo-borde rounded-dialogo shadow-2 px-6 py-8 sm:px-9 sm:py-10 animate-fade-in"
           tabindex="-1" autofocus>

        <p class="mb-6"><span class="recuadro-marca text-demo">DEMO</span></p>

        <!-- Un solo botón para 3, 2, 1 y el aspa, para no perder el foco;
             por eso «aria-disabled» y no «disabled». La cifra va con
             «aria-hidden»: ya la dice su nombre. -->
        <button type="button"
          class="absolute top-4 right-4 w-10 h-10 dedo:w-diana dedo:h-diana rounded-control flex items-center justify-center font-semibold tabular-nums transition-colors"
          [class]="quedan() > 0
            ? 'bg-superficie-hundida text-texto-suave cursor-default text-base'
            : 'bg-primario text-sobre-primario encima:opacity-90 cursor-pointer text-titulo-3 leading-none'"
          [attr.aria-disabled]="quedan() > 0 ? 'true' : null"
          [attr.aria-label]="quedan() > 0
            ? 'Espera ' + (quedan() === 1 ? '1 segundo' : quedan() + ' segundos') + ' para cerrar este aviso'
            : 'Cerrar el aviso'"
          (click)="cerrar()">
          <span aria-hidden="true">{{ quedan() > 0 ? quedan() : '×' }}</span>
        </button>

        <!-- Los enlaces abren en otra pestaña (si el navegador no deja
             guardar datos a la página, en esta se perdería la sesión), con
             «rel="noopener"» y la flecha en diagonal en línea, pegada a su
             última palabra para que no abra renglón sola.
             Por debajo de 640 px va a 14 px: el título del diseño es largo. -->
        <p id="aviso-demo-texto" class="text-pequeno sm:text-base text-texto pr-8">
          Esto es una <a href="https://es.wikipedia.org/wiki/Demo_(inform%C3%A1tica)" target="_blank" rel="noopener" [class]="ENLACE"><span class="whitespace-nowrap">demo<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-4 h-4 sm:w-5 sm:h-5 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a>
          de la plataforma propuesta en
          <a [href]="DISENO" target="_blank" rel="noopener" [class]="ENLACE + ' font-serif italic'">Polivoz: diseño para un diálogo democratizador mediante comparación por <span class="whitespace-nowrap">pares<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-4 h-4 sm:w-5 sm:h-5 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a>.
          Cualquier implementación real necesitará un servidor completo, más desarrollado.
          El código se entrega sin condiciones, como un prototipo inacabado y sin
          garantías, y está publicado en
          <a [href]="CODIGO" target="_blank" rel="noopener" [class]="ENLACE"><span class="whitespace-nowrap">GitHub<app-icono nombre="flecha-fuera" clase="flecha hacia-fuera inline w-4 h-4 sm:w-5 sm:h-5 ml-0.5 align-[-0.125em]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a>.
        </p>
      </div>
    </dialog>
  `
})
export class AvisoDemoComponent {
  // La espera, en segundos.
  static readonly ESPERA = 3;

  private dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  // Cuándo se abrió, o `null` antes: la cuenta empieza con el diálogo, y lo que
  // queda se calcula con la hora, como en la sala (`cuentaAtras`).
  private readonly abierto = signal<number | null>(null);
  private readonly cuenta = cuentaAtras((ahora) => {
    const desde = this.abierto();
    return desde === null ? 0 : Math.max(0, desde + AvisoDemoComponent.ESPERA * 1000 - ahora);
  });
  // Los segundos que quedan, hacia arriba: con medio segundo aún no se cierra.
  readonly quedan = computed(() => this.abierto() === null ? AvisoDemoComponent.ESPERA
    : Math.ceil(this.cuenta.restanteMs() / 1000));
  readonly ENLACE = 'enlace text-texto font-medium';
  readonly DISENO = DISENO_DE_POLIVOZ;
  readonly CODIGO = CODIGO_DE_LA_DEMO;

  constructor() {
    afterNextRender(() => {
      // Una vez por pestaña: se marca al abrirlo, así que tampoco vuelve al
      // recargar mientras corre la cuenta.
      if (yaVisto()) return;
      marcarVisto();

      this.dialogo().nativeElement.showModal();
      this.abierto.set(Date.now());
      this.cuenta.enHora();
    });
  }

  // Durante la cuenta se rechaza el `cancel` de Escape.
  escape(e: Event) {
    if (this.quedan() > 0) e.preventDefault();
  }

  cerrar() {
    if (this.quedan() > 0) return;
    this.dialogo().nativeElement.close();
  }
}
