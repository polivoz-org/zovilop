import { Component, computed, input } from '@angular/core';
import { conMillares, conSuVerbo } from '../../services/cifras';
import { loQueAdmite } from './largo-restante.component';

// La cuenta de los textos que dejan pasar del tope (la contribución, el
// mensaje y el aviso de la casa): «Quedan 380 de 500 caracteres», como pide el
// diseño para la contribución (Apéndice F.3). En ellos lo pegado entra
// entero, sin `maxlength`, que cuenta un emoji por dos; pasado el tope, la
// cuenta se queda en cero, y lo que sobra se dice aparte (`loQueSobra`) y no se
// firma ni se envía. En su último décimo, la cuenta va en el tono del aviso
// (`alFinalDelLargo`). Los campos cortos (`largo-restante.component.ts`) no
// dejan pasar del tope, y solo cuentan cerca de él, desde el último cuarto.
//
// Va aparte de ellos porque el acceso los lleva: en su fichero, viajaría en el
// paquete inicial, donde no la pinta nadie.
export const cuentaDelLargo = (largo: number, tope: number): string =>
  `${conSuVerbo(Math.max(0, tope - largo), 'Queda', 'Quedan')} de ${conMillares(tope)}`;
export const alFinalDelLargo = (largo: number, tope: number): boolean => tope - largo <= Math.floor(tope / 10);
// Lo que sobra, con el imperativo de cada sala (`acortar`); sin nada de más,
// vacío.
export function loQueSobra(largo: number, tope: number, acortar: string): string {
  const sobra = largo - tope;
  return sobra <= 0 ? '' : `${acortar}: ${sobra === 1 ? 'sobra 1 carácter' : `sobran ${conMillares(sobra)} caracteres`}.`;
}

// La fila que lo dice bajo el campo: lo que queda, a la derecha, y a la
// izquierda lo que sobra o, si no sobra nada, lo que ponga quien la usa. Parte
// renglón: con la letra grande, en un teléfono, no caben juntos. El campo la
// cita en su descripción mientras algo sobra, y lo que admite, siempre.
@Component({
  selector: 'div[app-cuenta-del-largo]',
  host: { class: 'mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-pequeno' },
  template: `
    <span [id]="admite()" hidden>{{ loQueAdmite(tope(), minimo()) }}</span>
    @if (sobra(); as sobra) {
      <span data-limite class="font-semibold text-peligro">{{ sobra }}</span>
    } @else {
      <ng-content />
    }
    <span data-cuenta class="ml-auto tabular-nums" [class]="alFinalDelLargo(largo(), tope()) ? 'font-semibold text-aviso' : 'text-texto-suave'">{{ cuentaDelLargo(largo(), tope()) }} caracteres</span>
  `
})
export class CuentaDelLargoComponent {
  readonly admite = input.required<string>();
  readonly largo = input.required<number>();
  readonly tope = input.required<number>();
  readonly minimo = input(0);
  readonly acortar = input('Acórtalo');
  readonly sobra = computed(() => loQueSobra(this.largo(), this.tope(), this.acortar()));
  readonly loQueAdmite = loQueAdmite;
  readonly cuentaDelLargo = cuentaDelLargo;
  readonly alFinalDelLargo = alFinalDelLargo;
}
