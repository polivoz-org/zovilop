import { Directive, Injector, TemplateRef, ViewContainerRef, afterNextRender, effect, inject, input, untracked } from '@angular/core';

// Lo que se dice otra vez: rehace su contenido cada vez que cambia el valor que
// se le da, el número de intentos de un acto que falla. Un aviso repetido con el
// mismo texto no cambiaría la región, y el lector de pantalla callaría ante el
// segundo intento fallido; con el nodo nuevo, lo vuelve a decir. Va sobre el
// aviso entero (`*zvOtraVez="intentos()"`), dentro de la condición que lo pone.
//
// Y se trae a la vista: nace junto al botón que se pulsó, encima o debajo, y
// con él al borde de la ventana quedaría bajo la barra o la navegación, y
// pulsarlo parecería no hacer nada. El de la barra de guardar no se trae: va en
// ella, y la directiva, sobre un `<ng-container>`, que no es un elemento.
//
// `Aviso` resuelve lo mismo para una región que está siempre puesta: la vacía y
// la repone un instante después.
@Directive({ selector: '[zvOtraVez]' })
export class OtraVezDirective {
  readonly zvOtraVez = input.required<unknown>();

  constructor() {
    const vista = inject(ViewContainerRef), plantilla = inject(TemplateRef), injector = inject(Injector);
    effect(() => {
      this.zvOtraVez();
      untracked(() => {
        vista.clear();
        const [aviso] = vista.createEmbeddedView(plantilla).rootNodes as Node[];
        if (aviso instanceof Element) afterNextRender(() => aviso.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' }), { injector });
      });
    });
  }
}
