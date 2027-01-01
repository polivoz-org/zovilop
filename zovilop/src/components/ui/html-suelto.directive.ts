import { DestroyRef, Directive, ElementRef, SecurityContext, effect, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

// Un trozo de HTML que no escribe la aplicación (el cuerpo de una sección de un
// manual), pintado entre sus hermanos y no dentro de una caja. El manual es una
// columna de bloques, cada uno una fila de su rejilla (`.manual`, styles.css), y
// sus reglas van de bloque en bloque («una raya antes de cada sección», «la
// primera frase, la entradilla»): una caja por sección las rompería. Pasa por el
// mismo saneado que `[innerHTML]`. Va en un `<ng-container>`: su comentario
// marca el sitio, y lo pintado queda delante de él.
//
// Lo pintado no es de Angular: si la vista que lo lleva se moviera, no se movería
// con ella. Por eso la lista que lo repite (las secciones del manual) se sigue por
// la sección misma, y un manual nuevo las pinta de nuevo.
@Directive({ selector: 'ng-container[zvHtmlSuelto]' })
export class HtmlSueltoDirective {
  readonly zvHtmlSuelto = input.required<string>();

  constructor() {
    const sitio: Comment = inject(ElementRef).nativeElement;
    const saneado = inject(DomSanitizer);
    let puestos: ChildNode[] = [];
    const quitar = () => {
      for (const nodo of puestos) nodo.remove();
      puestos = [];
    };
    effect(() => {
      const html = saneado.sanitize(SecurityContext.HTML, this.zvHtmlSuelto()) ?? '';
      quitar();
      const plantilla = sitio.ownerDocument.createElement('template');
      plantilla.innerHTML = html;
      puestos = [...plantilla.content.childNodes];
      sitio.before(...puestos);
    });
    inject(DestroyRef).onDestroy(quitar);
  }
}
