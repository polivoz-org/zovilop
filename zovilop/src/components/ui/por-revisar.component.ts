import { Component, computed, input } from '@angular/core';
import { IconoComponent } from './icono.component';
import { desplazamiento } from './vista';

export interface CampoPorRevisar {
  /** Cómo se nombra en la frase, con su artículo: «el ámbito». */
  readonly rotulo: string;
  /** El selector de lo que recibe el foco: el campo, o el primer botón del grupo. */
  readonly campo: string;
  /** Si solo falta (un campo vacío, una casilla sin marcar) y no está mal. */
  readonly falta?: boolean;
}

// Explica, junto al botón apagado, qué impide guardar: los campos en el orden
// de la pantalla («Para guardar, revisa el nombre y el ámbito»), y cada nombre
// lleva al campo y le da el foco. Lo que no depende de un campo se proyecta en
// lugar de la lista, tras «Para guardar,».
//
// Si nada está mal, la frase no va en rojo, para que un formulario vacío no
// empiece en error: «Para convocar, faltan el nombre…». Con algo mal va entera
// en rojo, y lo que está mal, delante. `para` es la acción del botón.
//
// No es región viva: cambia con cada tecla y el campo ya se anuncia inválido.
// El botón la enlaza con `aria-describedby` (el `id` lo pone quien la usa).
// Atributo: `data-por-revisar`, y `data-grave` mientras algo está mal.
@Component({
  selector: 'app-por-revisar',
  imports: [IconoComponent],
  host: {
    'data-por-revisar': '',
    '[attr.data-grave]': 'grave() ? "" : null',
    class: 'flex items-start gap-2 text-pequeno',
    '[class.text-peligro]': 'grave()',
    '[class.text-texto-suave]': '!grave()'
  },
  template: `
    <app-icono [nombre]="grave() ? 'peligro' : 'info'" [tamano]="16" clase="mt-0.5 shrink-0" />
    <!-- La puntuación va dentro del botón, pegada a la última palabra para
         que no abra renglón sola, y oculta al oído. El botón se parte por
         dentro si no cabe. -->
    <span>Para {{ para() }}, <ng-content>@for (c of frase(); track c.campo) {<span>{{ c.antes }}<button
      type="button" class="enlace font-semibold text-left" [class.text-texto]="!grave()" (click)="llevar(c.campo)">{{ c.cabeza }}<span
      class="whitespace-nowrap">{{ c.cola }}@if (c.signo) {<span class="inline-block" aria-hidden="true">{{ c.signo }}</span>}</span></button></span>}</ng-content></span>
  `
})
export class PorRevisarComponent {
  readonly campos = input<readonly CampoPorRevisar[]>([]);
  readonly para = input('guardar');

  // En rojo si algo está mal, o si no hay lista (contenido proyectado).
  readonly grave = computed(() => !this.campos().length || this.campos().some(c => !c.falta));

  // «revisa A, B y C» y «falta D» / «faltan D y E», unidas por «, y» y con
  // punto final.
  readonly frase = computed(() => {
    const campos = this.campos();
    const grupos = [
      { verbo: () => 'revisa', campos: campos.filter(c => !c.falta) },
      { verbo: (n: number) => n === 1 ? 'falta' : 'faltan', campos: campos.filter(c => c.falta) }
    ].filter(g => g.campos.length);
    return grupos.flatMap((g, k) => g.campos.map((c, i) => {
      const quedan = g.campos.length - 1 - i;
      const ultimo = k === grupos.length - 1;
      const corte = c.rotulo.lastIndexOf(' ') + 1;
      return {
        ...c,
        antes: i === 0 ? (k === 0 ? '' : ' y ') + g.verbo(g.campos.length) + ' ' : quedan === 0 ? ' y ' : ' ',
        cabeza: c.rotulo.slice(0, corte),
        cola: c.rotulo.slice(corte),
        signo: quedan === 0 ? (ultimo ? '.' : ',') : quedan === 1 ? '' : ','
      };
    }));
  });

  // Centrado, para no quedar bajo la barra de arriba ni la de guardar; sin
  // animación con movimiento reducido.
  //
  // Un selector que no encuentra nada es un error de quien lo escribe, y el
  // enlace se quedaría mudo: lo dice la consola, donde lo oyen las
  // comprobaciones. Que cada uno exista en su plantilla lo mira `compila`.
  llevar(selector: string) {
    const campo = document.querySelector<HTMLElement>(selector);
    if (!campo) {
      console.warn(`«Para ${this.para()}»: «${selector}» no lleva a ningún campo de la página.`);
      return;
    }
    campo.scrollIntoView({ block: 'center', behavior: desplazamiento() });
    campo.focus({ preventScroll: true });
  }
}
