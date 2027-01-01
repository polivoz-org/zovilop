import { Component, booleanAttribute, computed, input } from '@angular/core';
import { diaDeLaSemana, diaEntero, fechaCorta, fechaLegible } from '../../services/calendario';

// Una fecha con su día de la semana abreviado, «jue, 17/12», como la escriben
// el calendario, las chapas del Inicio y el día de la DEMO. La abreviatura no
// se oye: el lector de pantalla la diría tal como se escribe. En su lugar, lee
// el día entero, «jueves», como en las cabeceras abreviadas de las tablas.
//
// `fecha` va en AAAA-MM-DD. Con `entera`, lleva el año («mar, 15/12/2026»); si
// no, la fecha corta lo lleva solo si no es el de `hoy` (`fechaCorta`).
@Component({
  selector: 'app-dia',
  // La coma va con cada forma del día: si fuera suelta, entre la que se oye y
  // la fecha, el lector de pantalla pondría un espacio delante de ella.
  template: `<span aria-hidden="true">{{ abreviado() }}, </span><span class="sr-only">{{ entero() }}, </span>{{ escrita() }}`
})
export class DiaComponent {
  readonly fecha = input.required<string>();
  readonly hoy = input<string | undefined>(undefined);
  readonly entera = input(false, { transform: booleanAttribute });

  readonly abreviado = computed(() => diaDeLaSemana(this.fecha()));
  readonly entero = computed(() => diaEntero(this.fecha()));
  readonly escrita = computed(() => this.entera() ? fechaLegible(this.fecha()) : fechaCorta(this.fecha(), this.hoy()));
}
