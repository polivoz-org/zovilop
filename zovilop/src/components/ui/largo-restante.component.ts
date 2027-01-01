import { Component, booleanAttribute, computed, input } from '@angular/core';
import { caracteresDe, enUnaLinea } from '../../services/texto';
import { conMillares } from '../../services/cifras';

// Si un texto está cerca del tope: en su último cuarto, o en los cinco últimos
// caracteres si son más. Lo usan la frase y los campos que la nombran entonces.
export const cercaDelTope = (texto: string | null | undefined, tope: number): boolean =>
  caracteresDe(enUnaLinea(texto ?? '')) >= tope - Math.max(5, Math.ceil(tope / 4));

// Lo que admite un campo, para su descripción, en lugar de la cuenta: un lector
// de pantalla vuelve a decir entera la descripción del control con el foco cada
// vez que cambia, y la cuenta cambia con cada letra.
export const loQueAdmite = (tope: number, minimo = 0): string =>
  `${minimo ? `Entre ${conMillares(minimo)} y` : 'Hasta'} ${conMillares(tope)} caracteres.`;

// Lo que le queda a un campo con tope (`zvLargo`), contado como lo cuenta el
// servicio: en caracteres y en una línea. La directiva no deja escribir de
// más, como `maxlength`, y de lo pegado entra lo que cabe: sin esto, el campo
// cortaría sin decirlo, y un motivo quedaría firmado a medias en el registro
// público.
//
// Cerca del tope (`cercaDelTope`) dice cuántos quedan, en el tono del aviso,
// como el contador de la contribución. Con `siempre`, dice el tope también
// lejos de él: la pista del campo. Sin nada que decir queda vacío y no ocupa
// sitio, para que el campo pueda nombrarlo en su descripción
// (`aria-describedby`) sin una referencia rota. Mientras cuenta lo que queda,
// la descripción es lo que admite (`loQueAdmite`).
@Component({
  selector: 'app-largo-restante',
  host: { class: 'contents' },
  template: `
    <p [attr.id]="cuenta() ? null : identificador()" data-largo-restante [class]="'mt-1.5 text-pequeno empty:hidden ' + (cerca() ? 'font-semibold text-aviso ' : 'text-texto-suave ') + clase()">{{ frase() }}</p>
    @if (cuenta()) {<span [attr.id]="identificador()" hidden>{{ loQueAdmite(tope()) }}</span>}
  `
})
export class LargoRestanteComponent {
  // El `id` de la frase, para la descripción del campo. No se llama `id`: como
  // atributo, quedaría también en la etiqueta del componente, repetido.
  readonly identificador = input.required<string>();
  readonly texto = input<string | null | undefined>('');
  readonly tope = input.required<number>();
  readonly siempre = input(false, { transform: booleanAttribute });
  // Lo que pide su sitio, como `basis-full` en una fila que se parte.
  readonly clase = input('');

  readonly largo = computed(() => caracteresDe(enUnaLinea(this.texto() ?? '')));
  readonly cerca = computed(() => cercaDelTope(this.texto(), this.tope()));
  // Si la frase es una cuenta, que cambia con cada letra.
  readonly cuenta = computed(() => this.cerca() && this.largo() < this.tope());
  readonly loQueAdmite = loQueAdmite;
  readonly frase = computed(() => {
    const quedan = this.tope() - this.largo();
    if (quedan <= 0) return `Has llegado al límite de ${this.tope()} caracteres: no cabe más.`;
    if (this.cuenta()) return quedan === 1 ? 'Queda 1 carácter.' : `Quedan ${quedan} de ${this.tope()} caracteres.`;
    return this.siempre() ? loQueAdmite(this.tope()) : '';
  });
}
