import { Component, afterNextRender, booleanAttribute, input, signal } from '@angular/core';

// Interruptor sobre un `<button role="switch">`: el botón conserva su papel y
// su nombre; la pieza añade carril, bola y estado. Es componente y no
// directiva porque contiene la bola.
//
// El carril y la bola pasan de 3:1 en los dos estados y en los dos temas.
//
// El botón cubre toda la fila como objetivo táctil: la fila ha de llevar
// `relative`.
//
// La animación se activa tras pintarse la primera vez, para que el estado
// guardado no parezca un cambio al entrar.
@Component({
  selector: 'button[zvInterruptor]',
  host: {
    type: 'button',
    role: 'switch',
    class: 'interruptor',
    '[class.interruptor-animado]': 'animado()',
    '[attr.aria-checked]': 'zvInterruptor() ? "true" : "false"'
  },
  template: `<span aria-hidden="true"></span>`
})
export class InterruptorComponent {
  readonly zvInterruptor = input.required({ transform: booleanAttribute });

  protected readonly animado = signal(false);

  constructor() {
    afterNextRender(() => this.animado.set(true));
  }
}
