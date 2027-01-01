import { Component, booleanAttribute, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import type { AvisoServido } from '../../services/tipos';
import { DiaYHoraPipe } from './dia-y-hora.pipe';

// De qué trata un aviso de la casa, en el renglón bajo su firma: de toda la
// casa, de un comicio o, con la clasificación publicada, la respuesta de la
// casa a sus Referentes. Con el nombre de hoy del comicio (`sobre`).
function alcanceDelAviso({ referentes, sobre }: Pick<AvisoServido, 'referentes' | 'sobre'>): string {
  if (sobre === null) return 'A toda la casa';
  return referentes ? `Respuesta a los Referentes de «${sobre}»` : `Sobre «${sobre}»`;
}

// Un aviso de la casa, como lo leen todos (`AvisoDeLaCasa`): quién lo firma y
// cuándo, de qué trata y lo que dice. Sin acciones: lo publicado queda, y lo
// que cambie se dice en otro. Con `sinAlcance` no dice de qué trata: la página
// que lo aloja ya nombra su comicio.
//
// Como un mensaje del buzón: la firma a la izquierda, la fecha a la derecha y
// el cuerpo con sus renglones.
@Component({
  selector: 'app-aviso-de-la-casa',
  imports: [DatePipe, DiaYHoraPipe],
  host: { class: 'block', 'data-aviso-de-la-casa': '' },
  template: `
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <p data-firma-del-aviso class="min-w-0 text-pequeno font-semibold text-texto"><span class="firma">{{ aviso().firma }}</span></p>
      <p class="text-micro text-texto-suave">
        <time data-cuando [attr.datetime]="iso()" [title]="aviso().enviado | date:'dd/MM/yyyy HH:mm:ss'" class="tabular-nums">{{ aviso().enviado | diaYHora }}</time>
      </p>
    </div>
    @if (!sinAlcance()) {
      <p data-alcance class="mt-0.5 text-micro font-semibold text-texto-suave">{{ alcance() }}</p>
    }
    <p data-cuerpo class="mt-1.5 max-w-lectura text-pequeno text-texto whitespace-pre-wrap wrap-anywhere">{{ aviso().cuerpo }}</p>
  `
})
export class AvisoDeLaCasaComponent {
  readonly aviso = input.required<AvisoServido>();
  readonly sinAlcance = input(false, { transform: booleanAttribute });

  readonly alcance = computed(() => alcanceDelAviso(this.aviso()));
  readonly iso = computed(() => new Date(this.aviso().enviado).toISOString());
}
