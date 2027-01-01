import { Directive, ElementRef, OnDestroy, afterNextRender, inject, input } from '@angular/core';
import { ENFOCABLE } from './foco';
import { anillo } from './vista';

// Un carril que se desplaza de lado ha de poder moverse con el teclado: sin nada
// enfocable dentro, Safari no lo permite. Mientras desborda, se deja enfocar
// y se anuncia como región con nombre; si cabe, sale del tabulador. Se mide con
// cada cambio de ancho, suyo o de su contenido.
//
// Si cabe, lleva `data-cabe` y deja de ser contenedor de desplazamiento, para
// que la cabecera de su tabla se clave al bajar y para que Chrome no cuente
// como salto lo que la página compensa (styles.css). Sin nombre solo mide: su
// tabla ya tiene botones con que moverlo. La que puede quedarse sin ellos lleva
// el nombre con que se deja enfocar entonces, si desborda (`carrilSinBotones`).
//
// Las cabeceras con globo (`pista`, como «ID») se alcanzan con el tabulador
// mientras se ven, para sacar el globo también con el teclado. En fichas su
// fila se aparta de la vista, y el foco caería en algo que no se ve.
//
// Lo enfocado con anillo visible no queda bajo la cabecera clavada (WCAG
// 2.4.11), que `scroll-padding-top` no descuenta: se baja lo justo para que
// asome con su anillo. Tampoco queda a medias por un borde del carril ni bajo
// la acción clavada a la derecha de su fila: se corre el carril de lado. Lo
// pulsado con el ratón no mueve nada. Vale también cuando el carril pasa a
// caber y su cabecera se clava sobre lo que ya tenía el foco, como al filtrar
// el registro por una persona.
//
// Devuelve con qué dejar de vigilar. Va suelto porque las tablas de los manuales
// salen del Markdown como HTML ya hecho.
export function vigilarCarril(el: HTMLElement, nombre: string, sinBotones = ''): () => void {
  // Lo de dentro que el tabulador alcanza y se ve: con el foco en ello, las
  // flechas mueven el carril.
  const conQueMoverlo = () => [...el.querySelectorAll<HTMLElement>(ENFOCABLE)]
    .some(e => e.tabIndex >= 0 && !e.matches(':disabled') && e.getClientRects().length > 0);
  // Lo enfocado, fuera de la cabecera clavada: se baja lo justo para que
  // asome con su anillo. En píxeles enteros y hacia arriba: la página se
  // desplaza de píxel en píxel, y con la letra muy grande, que deja las filas
  // en fracciones, el redondeo dejaría el anillo una décima bajo la cabecera.
  const fueraDeLaCabecera = (foco: HTMLElement, r = foco.getBoundingClientRect(), aro = anillo(foco)) => {
    const cabecera = el.querySelector(':scope > table > thead');
    if (!cabecera || cabecera.contains(foco) || getComputedStyle(cabecera).position !== 'sticky') return;
    const tapa = cabecera.getBoundingClientRect();
    if (r.top - aro < tapa.bottom && r.bottom > tapa.top) window.scrollBy(0, Math.floor(r.top - aro - tapa.bottom));
  };
  // Desborda lo que lleva dentro, no lo que flota encima: el globo de una pista
  // que asoma de una caja que cabe (y que no recorta) contaría en
  // `scrollWidth`, la caja pasaría a recortar y lo cortaría. Se mide el ancho
  // de su contenido, sin lo posicionado.
  const desbordaElContenido = () => {
    const dentro = el.firstElementChild;
    if (!dentro || el.children.length !== 1) return el.scrollWidth > el.clientWidth + 1;
    const cs = getComputedStyle(el);
    const ancho = dentro.getBoundingClientRect().width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    return ancho > el.clientWidth + 1;
  };
  const medir = () => {
    const desborda = desbordaElContenido(), cabia = el.hasAttribute('data-cabe');
    el.toggleAttribute('data-cabe', !desborda);
    const foco = document.activeElement;
    if (!desborda && !cabia && foco instanceof HTMLElement && foco !== el && el.contains(foco) && foco.matches(':focus-visible')) {
      fueraDeLaCabecera(foco);
    }
    const cabecera = el.querySelector(':scope > table > thead');
    const seVe = !!cabecera && cabecera.getBoundingClientRect().height > 1;
    cabecera?.querySelectorAll('th.pista').forEach(th => {
      if (seVe) th.setAttribute('tabindex', '0'); else th.removeAttribute('tabindex');
    });
    const rotulo = desborda ? nombre || (sinBotones && !conQueMoverlo() ? sinBotones : '') : '';
    if (rotulo) {
      el.tabIndex = 0;
      el.setAttribute('role', 'region');
      el.setAttribute('aria-label', rotulo);
    } else {
      el.removeAttribute('tabindex');
      el.removeAttribute('role');
      el.removeAttribute('aria-label');
    }
  };
  const destapar = (e: FocusEvent) => {
    const foco = e.target as HTMLElement;
    if (!foco.matches(':focus-visible')) return;
    const aro = anillo(foco);
    const r = foco.getBoundingClientRect();
    // A lo ancho, entre los bordes del carril, se corre lo justo para que
    // asome entero con su anillo: el navegador no desplaza lo que ya asoma a
    // medias (la cabecera «ID», con el carril corrido hasta el final). Por la
    // derecha, el borde es la acción clavada de su fila (`.accion-fija`), que
    // el navegador no descuenta: con otra fila que la ensancha (el motivo de
    // declinar), los botones del vínculo quedarían debajo. Lo que no cabe
    // entero asoma por su principio. El carril mismo, enfocado, no se mueve.
    if (foco !== el) {
      const izquierda = el.getBoundingClientRect().left + el.clientLeft;
      let derecha = izquierda + el.clientWidth;
      const clavada = foco.closest('tr')?.lastElementChild;
      if (clavada && !clavada.contains(foco) && getComputedStyle(clavada).position === 'sticky') {
        derecha = Math.min(derecha, clavada.getBoundingClientRect().left);
      }
      const desde = r.left - aro, hasta = r.right + aro;
      if (desde < izquierda) el.scrollLeft -= izquierda - desde;
      else if (hasta > derecha) el.scrollLeft += Math.min(hasta - derecha, desde - izquierda);
    }
    fueraDeLaCabecera(foco, r, aro);
  };
  // Lo que decide cambia el carril (recortado o desplazable, y con él su
  // tabla): al fotograma siguiente, fuera del reparto de medidas. Dentro, el
  // cambio aplazaría las suyas («ResizeObserver loop completed with undelivered
  // notifications»), como al pasar el teléfono a 1024 px en Permisos.
  let pedido = 0;
  const observador = new ResizeObserver(() => { pedido ||= requestAnimationFrame(() => { pedido = 0; medir(); }); });
  observador.observe(el);
  if (el.firstElementChild) observador.observe(el.firstElementChild);
  el.addEventListener('focusin', destapar);
  medir();
  return () => { observador.disconnect(); cancelAnimationFrame(pedido); el.removeEventListener('focusin', destapar); };
}

@Directive({ selector: '[appCarril]' })
export class CarrilDirective implements OnDestroy {
  /** Nombre de la región para el teclado. Sin él, el carril solo se mide. */
  readonly appCarril = input('');
  /** Sin `appCarril`, el nombre con que se deja enfocar si desborda sin nada
   * dentro que enfocar. */
  readonly carrilSinBotones = input('');

  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private soltar?: () => void;

  constructor() {
    afterNextRender(() => { this.soltar = vigilarCarril(this.raiz, this.appCarril(), this.carrilSinBotones()); });
  }

  ngOnDestroy() {
    this.soltar?.();
  }
}
