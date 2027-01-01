import { Component, DestroyRef, ElementRef, Injector, afterRenderEffect, inject, input, model, viewChild } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { IconoComponent } from './icono.component';
import { BotonDirective } from './boton.directive';
import { plegarSiSaleElFoco } from './dialogo.directive';
import { alBotonSiCae } from './foco';
import { remEnPx } from './vista';

// Menú del avatar: botón con las iniciales que despliega lo de la cuenta
// (perfil, ayuda, manual del rol, modo, cerrar sesión). El contenido se
// proyecta; la pieza solo abre y cierra.
//
// Es una revelación y no `role="menu"`: contiene enlaces que se recorren con el
// tabulador, y un menú de ARIA exigiría flechas. Escape y clic fuera cierran y
// devuelven el foco al botón; salir con el tabulador cierra sin moverlo, y
// subir a una ventana encima (la lista de atajos) no cierra: el foco vuelve a
// él. El panel solo existe abierto, y el botón lo nombra (`aria-controls`) solo
// entonces, para no señalar un id ausente. Elegir algo cierra; si no hay
// navegación (el perfil desde el perfil), el foco vuelve al botón.
//
// Con `texto` en vez de `iniciales`, el botón es secundario con rótulo
// («Comicios de la casa»), y tras él lo que se proyecte con `marca` (cuántos
// esperan algo); si no caben en un renglón, la marca y la flecha bajan al
// siguiente: en uno solo, a 320 px, el botón se saldría 15 px con la letra del
// navegador a 24 px, y 125 a 32 px. El panel se alinea a la izquierda en el
// teléfono y a la derecha desde 640 px, 8 px bajo su botón, que es lo que mide
// el menú (`inline-flex`): en línea mediría su letra, y el panel taparía el
// borde del botón. Con `detalle`, el de las iniciales lo enseña a su lado (el
// rol de la cuenta), y debajo, si la hay, la `nota` (el modo participación): en
// el teléfono, en la letra menuda, y solo si le cabe a la barra
// (`data-rol-en-la-barra`, barra-aplicacion.component.ts).
let menus = 0;

// Iniciales del nombre y del último apellido («Julián Bravo», JB), sin
// partículas como «de» («Lucía Méndez de la Vega», LV). Las partículas se saltan
// por su lista y no por la minúscula: el nombre del fundador se guarda como se
// escribió al desplegar, y en minúsculas también tiene iniciales.
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'i', 'da', 'das', 'do', 'dos', 'van', 'von', 'der', 'den']);
export function inicialesDe(nombre: string): string {
  const conLetra = nombre.split(/\s+/).filter(p => /^\p{L}/u.test(p));
  const sinParticulas = conLetra.filter(p => !PARTICULAS.has(p.toLocaleLowerCase('es')));
  // Un nombre hecho solo de partículas («De la») las conserva.
  const palabras = sinParticulas.length ? sinParticulas : conLetra;
  if (!palabras.length) return '?';
  const [primera, ultima] = [palabras[0], palabras[palabras.length - 1]];
  return (primera[0] + (palabras.length > 1 ? ultima[0] : '')).toUpperCase();
}

@Component({
  selector: 'app-menu',
  imports: [IconoComponent, BotonDirective],
  host: {
    class: 'relative inline-flex',
    '(document:click)': 'clicFuera($event)',
    '(document:pointerup)': 'clicFuera($event)',
    '(keydown.escape)': 'escape($event)',
    '(focusout)': 'focoFuera($event)',
    '(window:resize)': 'encajar()'
  },
  template: `
    @if (texto()) {
      <button #boton type="button" [attr.aria-expanded]="abierto()" [attr.aria-controls]="abierto() ? id : null"
        (click)="abierto.set(!abierto())" zvBoton="secundario" [tamano]="36" class="flex-wrap">
        {{ texto() }}
        <ng-content select="[marca]" />
        <app-icono [nombre]="abierto() ? 'angulo-arriba' : 'angulo-abajo'" [tamano]="16" clase="text-texto-suave" />
      </button>
    } @else {
      <button #boton type="button" [attr.aria-expanded]="abierto()" [attr.aria-controls]="abierto() ? id : null"
        [attr.aria-label]="rotulo()" (click)="abierto.set(!abierto())"
        class="flex items-center gap-1 rounded-control p-0.5 sm:pr-1.5 dedo:min-w-diana dedo:min-h-diana dedo:justify-center encima:bg-superficie-hundida transition-colors">
        <span class="w-9 h-9 rounded-full bg-primario text-sobre-primario flex items-center justify-center text-micro font-semibold">{{ iniciales() }}</span>
        @if (detalle()) {
          &ngsp;<span data-rol-en-la-barra class="flex flex-col items-start pl-1 max-sm:pr-1 text-left whitespace-nowrap">
            <span class="text-micro sm:text-pequeno font-semibold sm:font-medium text-texto">{{ detalle() }}</span>
            @if (nota()) {
              &ngsp;<span class="text-micro text-texto-suave">{{ nota() }}</span>
            }
          </span>
        }
        <app-icono [nombre]="abierto() ? 'angulo-arriba' : 'angulo-abajo'" [tamano]="16" clase="text-texto-suave max-sm:hidden" />
      </button>
    }
    <!-- El de rótulo (los comicios de la casa), de 26rem, para que nombre y
         ámbito de cada comicio no se partan en varios renglones. Ninguno pasa
         de la ventana menos el aire de la medida («marco»), 1rem por lado en el
         teléfono: si no, con la letra grande, los 18rem del de la cuenta se
         saldrían por la izquierda a 320 px. -->
    @if (abierto()) {
      <div #panel [id]="id" (click)="elegido($event)" [class]="texto()
          ? 'absolute left-0 sm:left-auto sm:right-0 top-full mt-2 z-30 w-[min(26rem,calc(100vw-2rem))] p-2 bg-superficie text-texto border border-borde rounded-tarjeta shadow-2 animate-fade-in'
          : 'cae-de-la-barra absolute right-0 top-full mt-2 w-[min(18rem,calc(100vw-2rem))] py-2 bg-superficie text-texto border border-borde rounded-tarjeta shadow-2 animate-fade-in'">
        <ng-content />
      </div>
    }
  `
})
export class MenuComponent {
  // Nombre del botón; debe contener lo visible: las iniciales y, si lo hay, el
  // detalle y su nota (WCAG 2.5.3). Entre ellos va un espacio (&ngsp;) que el
  // flex no pinta: sin él, quien lee el texto de corrido (axe) leería
  // «JBGestor», que no está en el nombre.
  readonly rotulo = input('');
  readonly iniciales = input('');
  readonly detalle = input('');
  readonly nota = input('');
  readonly texto = input('');

  readonly abierto = model(false);
  readonly id = `menu-${++menus}`;
  private readonly boton = viewChild.required<ElementRef<HTMLButtonElement>>('boton');
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly inyector = inject(Injector);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  constructor() {
    afterRenderEffect(() => { if (this.panel()) this.encajar(); });
    // Ir atrás o adelante con él abierto lo pliega, como «Más» y la hoja del
    // día. No basta con que el foco vaya al título de la otra pantalla: en
    // Safari, el botón pulsado no lo toma, y no hay foco que salga de aquí.
    const oyente = inject(Router).events.subscribe(e => { if (e instanceof NavigationStart) this.abierto.set(false); });
    inject(DestroyRef).onDestroy(() => oyente.unsubscribe());
  }

  // El panel, dentro de la ventana con 1rem de aire. Va alineado con su botón
  // por un lado, el que suele tener sitio. Si se sale por ese lado, se alinea
  // con el botón por el otro, sin pasar del aire: el selector de comicios, a la
  // derecha desde 640 px, queda a la izquierda cuando la cabecera parte su
  // renglón (la letra muy grande a 768 px), y su panel saldría 250 px por la
  // izquierda. Se coloca al abrirse y al cambiar la ventana.
  encajar() {
    const panel = this.panel()?.nativeElement;
    if (!panel) return;
    panel.style.translate = '';
    const aire = remEnPx();
    const ancho = document.documentElement.clientWidth;
    const r = panel.getBoundingClientRect(), boton = this.raiz.nativeElement.getBoundingClientRect();
    const corrimiento = r.left < aire ? Math.max(Math.min(boton.left, ancho - aire - r.width), aire) - r.left
      : r.right > ancho - aire ? Math.max(boton.right - r.width, aire) - r.left : 0;
    if (Math.abs(corrimiento) >= 1) panel.style.translate = `${Math.round(corrimiento)}px 0`;
  }

  // Si se cierra al pulsar en la página, el foco vuelve sin moverla: quien
  // pulsa está leyendo ahí, y el botón del selector de comicios puede quedar
  // arriba, fuera de la vista.
  cerrar(devolverFoco: boolean, desplazar = true) {
    if (!this.abierto()) return;
    this.abierto.set(false);
    if (devolverFoco) this.boton().nativeElement.focus({ preventScroll: !desplazar });
  }

  escape(e: Event) {
    if (!this.abierto()) return;
    // Que no llegue a la pantalla: en la votación, Escape deshace la elección.
    e.stopPropagation();
    this.cerrar(true);
  }

  // También al soltar el puntero: al tocar un texto en el iPhone o el iPad,
  // Safari no manda `click`, porque ahí no hay nada que pulsar.
  clicFuera(e: MouseEvent) {
    if (!this.abierto() || this.raiz.nativeElement.contains(e.target as Node)) return;
    // El foco vuelve al botón solo si no ha pasado a otro control.
    const foco = document.activeElement;
    this.cerrar(!foco || foco === document.body || this.raiz.nativeElement.contains(foco), false);
  }

  focoFuera(e: FocusEvent) {
    if (this.abierto()) plegarSiSaleElFoco(e, this.raiz.nativeElement, () => this.cerrar(false));
  }

  // Lo pliega un enlace o un botón, salvo el que solo dice algo antes de
  // actuar (`data-no-pliega`): el primer clic de «Cerrar sesión» con algo a
  // medias (`CierreDeSesion`).
  elegido(e: MouseEvent) {
    if (!(e.target as Element).closest('a, button:not([data-no-pliega])')) return;
    this.cerrar(false);
    alBotonSiCae(() => this.boton().nativeElement, this.inyector);
  }
}
