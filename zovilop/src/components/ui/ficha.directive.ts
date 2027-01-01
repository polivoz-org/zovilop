import { Directive, ElementRef, booleanAttribute, computed, inject, input } from '@angular/core';

// Ficha de un número: persona del censo, contribución, puesto en la
// clasificación, orden de una fila del libro o del registro, casa en Espacios.
//
// La clase se distingue por la forma, no por el color (que es estado): círculo
// la persona, cuadrado redondeado lo demás. Neutra si solo se lee; con contorno
// y cifra en acento si se pulsa; maciza en acento la de quien mira. Mide
// 24 × 24 (WCAG 2.5.8).
//
// Directiva y no componente: el elemento (`<span>`, `<a>`, `<button>`) conserva
// su papel y su nombre para las comprobaciones. `data-ficha` dice la clase, y
// la usa la hoja de impresión.
//
// En una frase, ficha y signo siguiente van en un `whitespace-nowrap`
// («…del censo, [8].»): tras una caja el navegador puede cortar antes del punto.
type ClaseDeFicha = 'persona' | 'contribucion' | 'puesto' | 'orden' | 'casa';

@Directive({
  selector: '[zvFicha]',
  host: {
    '[attr.data-ficha]': 'zvFicha()',
    '[class]': 'clases()'
  }
})
export class FichaDirective {
  readonly zvFicha = input.required<ClaseDeFicha>();
  readonly propia = input(false, { transform: booleanAttribute });

  // Es pulsable si el elemento es un enlace o un botón.
  private readonly pulsable = ['A', 'BUTTON'].includes(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName);

  readonly clases = computed(() =>
    (this.zvFicha() === 'persona' ? 'ficha ficha-persona ' : 'ficha ficha-cosa ')
      + (this.propia() ? 'ficha-propia' : this.pulsable ? 'ficha-enlazada' : 'ficha-neutra'));
}
