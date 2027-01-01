import { Component, DestroyRef, ElementRef, Injector, afterRenderEffect, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { NavigationStart, Router, RouterLink } from '@angular/router';
import { Armazon } from './armazon';
import { IconoComponent } from './icono.component';
import { plegarSiSaleElFoco } from './dialogo.directive';
import { alBotonSiCae } from './foco';

// Destinos del rol abajo, mientras la barra no los lleva (64rem en la letra de
// la página y sitio para ellos, `armazon.ts`): los mismos que la barra del
// escritorio, buzón incluido.
//
// Caben cinco, y se reparten la barra a partes iguales: cada uno es una
// casilla que se pulsa entera, y que no baja de su rótulo más 6 px por lado
// (mínimo 44). Si no caben, solo se rotula el destino en curso, y si tampoco,
// ninguno; y si ni así (a 320 px con la letra del navegador a 24 px), las
// casillas bajan de su mínimo. El nombre accesible se conserva (`styles.css`,
// `.navegacion-inferior`). El corte depende de rótulos, letra y espaciado, así
// que se mide en vez de fijarse. El Anfitrión, con seis, deja Permisos y
// Transparencia en «Más».
//
// No sale en el modo concentrado (votar y publicar). El armazón reserva su
// alto, con la zona segura, con `--reserva-abajo`. El fondo llega a los
// bordes y los destinos respetan la zona segura. En pantalla baja, la barra de
// guardar clavada la aparta y ocupa su sitio (`navegacionApartada`).
@Component({
  selector: 'app-navegacion-inferior',
  imports: [RouterLink, IconoComponent],
  host: { '(document:click)': 'clicFuera($event)', '(document:pointerup)': 'clicFuera($event)', '(keydown.escape)': 'escape($event)' },
  template: `
    @if (armazon.abajo()) {
      <nav aria-label="Principal" class="fixed inset-x-0 bottom-0 z-30 bg-fondo border-t border-texto pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] print:hidden"
        [class.invisible]="armazon.navegacionApartada()" [attr.inert]="armazon.navegacionApartada() ? '' : null">
        <ul #lista class="navegacion-inferior mx-auto max-w-formulario h-(--alto-navegacion) px-1 flex items-stretch">
          @for (d of principales(); track d.ruta) {
            <li>
              <a [routerLink]="d.ruta" class="destino-inferior" [attr.aria-current]="armazon.esActual(d) ? 'page' : null"
                [attr.mensajeria]="d.buzon ? '' : null" [attr.aria-label]="d.buzon ? armazon.nombreDelBuzon() : null">
                <span class="destino-icono"><app-icono [nombre]="d.icono" [tamano]="20" /></span>
                <span class="destino-rotulo">{{ d.rotulo }}</span>
              </a>
              <!-- Fuera del enlace: la cuenta ya va en su nombre accesible. Va
                   en la celda del icono de la casilla, y lo sigue también en
                   pantallas bajas, con el rótulo al lado (styles.css). -->
              @if (d.buzon && armazon.cuentaDelBuzon(); as n) {
                <span data-insignia-nuevos aria-hidden="true" class="insignia">{{ n }}</span>
              }
            </li>
          }
          @if (enMas().length) {
            <!-- Sacar el foco de «Más» y su lista la cierra, como el menú de la
                 cuenta: abierta, taparía lo que se enfoca después. Subirlo a
                 una ventana encima (la lista de atajos) no la cierra: la
                 ventana se lo devuelve. -->
            <li #zonaMas (focusout)="focoFuera($event, zonaMas)">
              <!-- Nombra la lista solo mientras está en la página, como los
                   menús de la barra. -->
              <button #mas type="button" class="destino-inferior" [attr.aria-expanded]="abierto()" [attr.aria-controls]="abierto() ? 'destinos-mas' : null"
                [attr.data-actual]="masEnCurso() ? '' : null" (click)="abierto.set(!abierto())">
                <span class="destino-icono"><app-icono nombre="puntos" [tamano]="20" /></span>
                <span class="destino-rotulo">Más</span>
              </button>
              <!-- Como el menú de la cuenta, no más ancha que la ventana: con
                   la letra grande en un teléfono estrecho, 14rem se saldría
                   por la izquierda. -->
              @if (abierto()) {
                <ul id="destinos-mas" (click)="elegido()"
                  class="absolute bottom-full right-0 mb-2 w-[min(14rem,calc(100vw-2rem))] py-2 bg-superficie text-texto border border-borde rounded-tarjeta shadow-2 animate-fade-in">
                  @for (d of enMas(); track d.ruta) {
                    <li><a [routerLink]="d.ruta" class="entrada-menu" [attr.aria-current]="armazon.esActual(d) ? 'page' : null"><app-icono [nombre]="d.icono" [tamano]="20" />{{ d.rotulo }}</a></li>
                  }
                </ul>
              }
            </li>
          }
        </ul>
      </nav>
    }
  `
})
export class NavegacionInferiorComponent {
  readonly armazon = inject(Armazon);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly principales = computed(() => this.armazon.destinos().filter(d => !d.enMas));
  readonly enMas = computed(() => this.armazon.destinos().filter(d => d.enMas));
  // «Más» se marca si el destino en curso está dentro.
  readonly masEnCurso = computed(() => this.enMas().some(d => this.armazon.esActual(d)));
  readonly abierto = signal(false);

  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');
  private readonly mas = viewChild<ElementRef<HTMLButtonElement>>('mas');
  // Si cambia la lista (ancho o letra), se reparte en el acto para no pintar un
  // fotograma descolocado. Si cambia un rótulo (el espaciado de quien lee, WCAG
  // 1.4.12), al fotograma siguiente: el reparto altera los rótulos y hacerlo
  // durante la medición provocaría un bucle de ResizeObserver.
  private readonly observador = new ResizeObserver(cambios => {
    if (cambios.some(c => c.target === this.lista()?.nativeElement)) this.repartir();
    else if (!this.pedido) this.pedido = requestAnimationFrame(() => { this.pedido = 0; this.repartir(); });
  });
  private pedido = 0;

  constructor() {
    inject(Router).events.subscribe(e => { if (e instanceof NavigationStart) this.abierto.set(false); });
    // Apartada la navegación, «Más» se cierra, para que no quede abierto sobre
    // la barra. También cuando la navegación se va, con los destinos ya en la
    // barra de arriba: al volver la ventana al ancho del teléfono, la hoja
    // saldría abierta encima de lo enfocado y, como el foco no ha estado en
    // ella, no la cerraría al salir (como la hoja del día).
    effect(() => { if (this.armazon.navegacionApartada() || !this.armazon.abajo()) untracked(() => this.abierto.set(false)); });
    // Se reparte al pintar o cambiar el destino en curso, al cambiar de tamaño
    // y otra vez con la letra cargada.
    afterRenderEffect(() => {
      const ul = this.lista()?.nativeElement;
      for (const d of this.principales()) this.armazon.esActual(d);
      this.masEnCurso();
      this.observador.disconnect();
      if (!ul) return;
      this.observador.observe(ul);
      ul.querySelectorAll('.destino-rotulo').forEach(r => this.observador.observe(r));
      this.repartir();
    });
    document.fonts.ready.then(() => this.repartir());
    inject(DestroyRef).onDestroy(() => { this.observador.disconnect(); cancelAnimationFrame(this.pedido); });
  }

  // Prueba los tres repartos, de más a menos rotulado, y se queda con el
  // primero que cabe. Cada uno se mide aplicado, no con el anterior, y todo en
  // el mismo fotograma: las casillas llenan la fila, y piden más que ella solo
  // si alguna no cabe en lo suyo. Si no cabe ninguno, bajan de su mínimo
  // (`justo`), que siempre cabe.
  private repartir() {
    const ul = this.lista()?.nativeElement;
    if (!ul) return;
    const estilo = getComputedStyle(ul);
    const sitio = ul.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
    for (const reparto of ['entero', 'apretado', 'sin-rotulos']) {
      ul.dataset['reparto'] = reparto;
      const pide = [...ul.children].reduce((n, li) => n + li.getBoundingClientRect().width, 0);
      if (pide <= sitio + 0.5) return;
    }
    ul.dataset['reparto'] = 'justo';
  }

  // También al soltar el puntero, por Safari en iPhone (`menu.component.ts`).
  clicFuera(e: MouseEvent) {
    if (this.abierto() && !this.raiz.nativeElement.contains(e.target as Node)) this.abierto.set(false);
  }

  escape(e: Event) {
    if (!this.abierto()) return;
    e.stopPropagation();
    this.abierto.set(false);
    this.mas()?.nativeElement.focus();
  }

  // Elegir un destino cierra la lista y se lleva el enlace enfocado. Si es la
  // sala en curso no hay navegación que lleve el foco al título: vuelve a
  // «Más», como en el menú de la cuenta (`alBotonSiCae`).
  private readonly inyector = inject(Injector);
  elegido() {
    this.abierto.set(false);
    alBotonSiCae(() => this.mas()?.nativeElement, this.inyector);
  }

  // El foco que sale de «Más» y su lista la pliega (`plegarSiSaleElFoco`).
  focoFuera(e: FocusEvent, zona: HTMLElement) {
    if (this.abierto()) plegarSiSaleElFoco(e, zona, () => this.abierto.set(false));
  }
}
