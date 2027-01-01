import { DestroyRef, Directive, ElementRef, afterNextRender, effect, inject, input } from '@angular/core';
import { Armazon } from './armazon';
import { anillo } from './vista';

// Lo que se clava abajo dentro de una pantalla (la barra de guardar de los
// ajustes y la de confirmar de la votación) publica su alto en
// `--reserva-barra`, que suma `scroll-padding-bottom` (styles.css): así el
// control que recibe el foco queda encima de ella (WCAG 2.4.11). Lo vigila
// `tapado`.
//
// Cuenta mientras `clavada()` es verdadero y la hoja de estilos clava la barra
// (la de confirmar, no en pantalla baja y apaisada). `separacion` la aparta del
// borde de abajo, sin contar lo que ya reserva el armazón (`--reserva-abajo`).
//
// Mientras va pegada al borde, y no en su sitio de la página, lleva
// `data-pegada`: la de confirmar solo entonces se pinta como franja.
//
// Con `enSitioDeLaNavegacion`, en pantalla baja la barra ocupa el sitio de la
// navegación de abajo mientras va clavada sobre su formulario, y el foco
// reserva el mayor de los dos altos, no la suma.
//
// Si pasa de media ventana, no se clava: lleva `data-alta` y se queda en su
// sitio, al pie de lo suyo (styles.css), porque clavada taparía casi toda la
// vista y el foco quedaría debajo. No vuelve a clavarse hasta que baja de dos
// quintos, y no de la mitad, para no ir y venir cuando su alto ronda el límite.
//
// Con `destapaElFoco`, si se clava o crece encima de lo que tiene el foco, que
// es lo que se acaba de cambiar, lo trae lo justo para verlo entero. El
// navegador lo hace al teclear, pero no con las flechas de una cifra ni al
// elegir una opción. En Safari, lo que se pulsa no toma el foco: vale entonces
// lo último pulsado. Con el ratón en una de esas flechas (`app-cifra`), solo si
// la tapa: movida la página bajo el puntero, el clic siguiente daría en la
// contraria.
//
// Se llama desde el constructor de quien la lleva y devuelve la medida, para
// quien necesita el alto antes de que lo vea el observador (la votación, al
// enfocar la pareja nueva).
export function reservarAlto(el: HTMLElement, { clavada, separacion, enSitioDeLaNavegacion = false, destapaElFoco = false }: {
  clavada: () => boolean; separacion: string; enSitioDeLaNavegacion?: boolean; destapaElFoco?: boolean;
}): () => void {
  const armazon = inject(Armazon);
  const raiz = document.documentElement;
  const baja = matchMedia('(height < 30rem)');
  let pedido = 0, soltar = 0, tapaba = 0, pulsado: Element | null = null;
  const medir = (enElObservador = false) => {
    const alta = clavada() && el.getBoundingClientRect().height > innerHeight * (el.hasAttribute('data-alta') ? 0.4 : 0.5);
    if (alta !== el.hasAttribute('data-alta')) {
      // Dentro del observador, lo que cambia el alto de lo observado aplaza sus
      // medidas («ResizeObserver loop completed…»): al fotograma siguiente.
      if (!enElObservador) el.toggleAttribute('data-alta', alta);
      else soltar ||= requestAnimationFrame(() => { soltar = 0; medir(); });
    }
    const estilo = getComputedStyle(el);
    const pegajosa = clavada() && estilo.position === 'sticky';
    const enSuSitio = pegajosa && enSitioDeLaNavegacion && baja.matches;
    const caja = el.getBoundingClientRect();
    const pegada = pegajosa && Math.abs(caja.bottom - (innerHeight - parseFloat(estilo.bottom))) < 1;
    el.toggleAttribute('data-pegada', pegada);
    armazon.navegacionApartada.set(enSuSitio && pegada);
    const aparte = enSuSitio ? 'calc(-1 * var(--reserva-abajo, 0px))' : separacion;
    raiz.style.setProperty('--reserva-barra', pegajosa ? `max(0px, calc(${caja.height}px + ${aparte}))` : '0px');
    const tapa = pegajosa ? caja.height : 0;
    const cambiado = [document.activeElement, pulsado].find(e => e && !e.contains(el) && !el.contains(e));
    if (destapaElFoco && tapa > tapaba && cambiado) {
      const { top, bottom } = cambiado.getBoundingClientRect(), flecha = document.querySelector('[data-pasos] > :hover')?.getBoundingClientRect();
      const aMano = !!flecha && flecha.top + flecha.height / 2 < caja.top;
      if (!aMano && bottom + anillo(cambiado) > caja.top && top < caja.bottom) cambiado.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    }
    tapaba = tapa;
  };
  const alDesplazar = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; medir(); }); };
  const alCambiarLaVentana = () => medir();
  const alPulsar = (e: Event) => { pulsado = (e.target as Element).closest?.('button, input'); };
  // La barra cambia de alto con lo que dice, y de sitio con lo que tiene
  // encima (otra pareja, otro texto): se mira ella y se mira la página.
  const observador = new ResizeObserver(() => medir(true));
  afterNextRender(() => {
    observador.observe(el);
    observador.observe(document.body);
    addEventListener('resize', alCambiarLaVentana, { passive: true });
    addEventListener('scroll', alDesplazar, { passive: true });
    if (destapaElFoco) addEventListener('click', alPulsar, true);
  });
  effect(() => { clavada(); queueMicrotask(medir); });
  inject(DestroyRef).onDestroy(() => {
    observador.disconnect();
    cancelAnimationFrame(pedido);
    cancelAnimationFrame(soltar);
    removeEventListener('resize', alCambiarLaVentana);
    removeEventListener('scroll', alDesplazar);
    removeEventListener('click', alPulsar, true);
    raiz.style.removeProperty('--reserva-barra');
    el.removeAttribute('data-pegada');
    el.removeAttribute('data-alta');
    armazon.navegacionApartada.set(false);
  });
  return alCambiarLaVentana;
}

// La barra de guardar, que se clava con cambios o un resultado.
@Directive({ selector: '[zvReservaBarra]' })
export class ReservaBarraDirective {
  readonly zvReservaBarra = input.required<boolean>();

  constructor() {
    reservarAlto(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
      { clavada: this.zvReservaBarra, separacion: '0.75rem', enSitioDeLaNavegacion: true, destapaElFoco: true });
  }
}
