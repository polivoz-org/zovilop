import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';

// Mantiene a la vista la pestaña en curso en una fila que se desplaza de lado:
// la de raya, como la de Transparencia en el teléfono (la de casilla parte
// renglón y no se desplaza). Si la de `aria-current` no se ve entera, o entra
// en el borde que se desvanece, la centra al llegar, al cambiar de pestaña y al
// cambiar de tamaño.
@Directive({ selector: '[appBarraPestanas]' })
export class BarraPestanasDirective {
  constructor() {
    const barra = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      // El borde que esconde pestañas se desvanece (`data-desborda` en la hoja
      // de estilos), para que una pestaña cortada no parezca un fallo.
      const bordes = () => {
        const izq = barra.scrollLeft > 1;
        const der = barra.scrollLeft + barra.clientWidth < barra.scrollWidth - 1;
        const lado = izq && der ? 'ambos' : izq ? 'izq' : der ? 'der' : null;
        if (lado) barra.setAttribute('data-desborda', lado); else barra.removeAttribute('data-desborda');
        return { izq, der };
      };
      // La que está en curso se lee entera: ni cortada por la fila ni a medias
      // en el borde que se desvanece, que le apagaría las últimas letras y el
      // final de su raya. El ancho de ese borde es el margen de la fila
      // (`scroll-padding`), que solo lo tiene mientras desborda.
      const centrar = () => {
        const activa = barra.querySelector<HTMLElement>('[aria-current="page"]');
        if (!activa || !barra.clientWidth) return;
        const { izq, der } = bordes();
        const borde = parseFloat(getComputedStyle(barra).scrollPaddingLeft) || 0;
        const p = activa.getBoundingClientRect(), b = barra.getBoundingClientRect();
        if (p.left >= b.left + (izq ? borde : 0) && p.right <= b.right - (der ? borde : 0)) return;
        barra.scrollLeft += (p.left + p.width / 2) - (b.left + b.width / 2);
      };
      barra.addEventListener('scroll', bordes, { passive: true });
      // La pestaña enfocada con el tabulador se trae entera, con su anillo y
      // fuera del borde desvanecido (`scroll-padding`); Chrome se conforma con
      // verla a medias. Con ratón o dedo no, o el clic caería en la de al lado.
      // La que no cabe entre los dos bordes (la letra muy grande en un teléfono
      // estrecho, con el espaciado de quien lee) se trae solo con su anillo, y
      // la fila no se desvanece mientras la tiene (`data-ancha`): apartada del
      // borde izquierdo, su final se saldría de la fila.
      const alEnfocar = (e: FocusEvent) => {
        const p = e.target;
        if (!(p instanceof HTMLElement) || !p.matches(':focus-visible')) return;
        const s = getComputedStyle(p);
        const anillo = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
        const borde = parseFloat(getComputedStyle(barra).scrollPaddingLeft) || 0;
        const q = p.getBoundingClientRect(), b = barra.getBoundingClientRect();
        const ancha = q.width + 2 * (anillo + borde) > b.width;
        barra.toggleAttribute('data-ancha', ancha);
        const margen = anillo + (ancha ? 0 : borde);
        if (q.left < b.left + margen) barra.scrollLeft -= b.left + margen - q.left;
        else if (q.right > b.right - margen) barra.scrollLeft += q.right - (b.right - margen);
      };
      const alSalir = () => barra.removeAttribute('data-ancha');
      barra.addEventListener('focusin', alEnfocar);
      barra.addEventListener('focusout', alSalir);
      const centrarYMarcar = () => { centrar(); bordes(); };
      const cambios = new MutationObserver(centrarYMarcar);
      cambios.observe(barra, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
      // Con otro ancho se parte del principio, para que la posición de la fila
      // no dependa de los anchos anteriores.
      const medidas = new ResizeObserver(() => { barra.scrollLeft = 0; centrarYMarcar(); });
      medidas.observe(barra);
      centrarYMarcar();
      destruir.onDestroy(() => {
        cambios.disconnect(); medidas.disconnect();
        barra.removeEventListener('scroll', bordes); barra.removeEventListener('focusin', alEnfocar); barra.removeEventListener('focusout', alSalir);
      });
    });
  }
}
