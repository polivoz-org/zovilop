import { Component, booleanAttribute, input } from '@angular/core';
import { DesplegableComponent } from './desplegable.component';
import { ROTULO_DEL_SERVICIO } from '../../services/mensajeria';
import type { PolivozService } from '../../services/polivoz.service';

let siguiente = 0;

// Encabezado de pantalla: miga (casa, comicio o documento), título, frase y
// acciones, que bajan de renglón por debajo de 640 px o cuando no caben junto
// al título sin partirlo.
//
// Sin icono ni insignia de color: el color es estado, y rol y fase no lo son.
// La miga dice siempre dónde se está, en texto: no es un enlace.
//
// El título es el `h1` de la pantalla (`data-titulo`), donde va el foco al
// llegar. También en Transparencia, cuyo título es el documento abierto.
//
// `compacto`, para las salas en que se firma: en pantallas pequeñas o bajas el
// título baja a `titulo-4`, la miga a `micro` y las acciones siguen en su
// renglón. La miga no se calla: es el comicio en que se firma o se vota, y una
// casa puede celebrar varios a la vez.
//
// `migaEnLaBarra`: cuando la miga es la casa, solo se oye mientras la barra la
// muestra; si no le deja sitio, se ve (`miga-de-la-casa`, styles.css). Lo mismo
// la `casa` que va tras otra miga, como la del comicio de un documento.
//
// `junto-a-la-miga`: lo que va a su derecha, como el cambio de modo del Inicio
// en el teléfono. La miga encoge (`min-w-0`) para que un nombre sin espacios se
// parta en vez de ensanchar la página.
//
// `fraseEnNota`: la frase explica la pantalla sin decir qué se hace en ella, y
// va plegada tras «Por qué», que se oye con el título.
//
// Atributos: `data-titulo` en el título y `data-miga` en la miga.
@Component({
  selector: 'app-encabezado',
  imports: [DesplegableComponent],
  host: { class: 'block' },
  template: `
    <div [class]="compacto()
      ? 'flex flex-wrap items-end justify-between gap-x-4 gap-y-1'
      : 'flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between'">
      <div class="min-w-0" [class.sm:flex-[1_1_max-content]]="!compacto()">
        @if (miga(); as m) {
          <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span data-miga class="block min-w-0 text-pequeno text-texto-suave" [class]="claseMiga()">{{ m.rotulo }}@if (m.casa) {<span data-casa-tras-la-miga class="miga-de-la-casa"> · {{ m.casa }}</span>}</span>
            <ng-content select="[junto-a-la-miga]" />
          </div>
        }
        <h1 data-titulo tabindex="-1" [attr.id]="fraseEnNota() ? id : null" class="mt-1 text-texto" [class]="compacto() ? 'text-titulo-4 sm:text-titulo-2 baja:text-titulo-4' : 'text-titulo-2 sm:text-titulo-1 titulo-de-pantalla'">{{ titulo() }}@if (vista()) {<span class="sr-only">: {{ vista() }}</span>}</h1>
        @if (frase() && fraseEnNota()) {
          <app-desplegable nota="plegada" [de]="id" class="mt-1">
            <p>{{ frase() }}</p>
          </app-desplegable>
        } @else if (frase()) {
          <p class="mt-2 text-entradilla text-texto-suave max-w-lectura">{{ frase() }}</p>
        }
      </div>
      <div class="flex flex-wrap items-center gap-2 empty:hidden"><ng-content select="[acciones]" /></div>
    </div>
  `
})
export class EncabezadoComponent {
  readonly titulo = input.required<string>();
  /** La vista abierta, si la pantalla tiene varias: a la vista la dice su
   *  pestaña, y al oído, el título, donde va el foco al cambiar de una a otra. */
  readonly vista = input('');
  readonly miga = input<{ rotulo: string; casa?: string } | null>(null);
  readonly frase = input('');
  readonly compacto = input(false, { transform: booleanAttribute });
  readonly migaEnLaBarra = input(false, { transform: booleanAttribute });
  readonly fraseEnNota = input(false, { transform: booleanAttribute });

  readonly id = `encabezado-${++siguiente}`;

  claseMiga(): string {
    return this.compacto() ? 'max-sm:text-micro baja:text-micro' : this.migaEnLaBarra() ? 'miga-de-la-casa' : '';
  }
}

// La miga de lo que es del servicio y no de una casa: su estado, su
// configuración, sus espacios y el parte de guardia.
export const MIGA_DEL_SERVICIO = { rotulo: ROTULO_DEL_SERVICIO };

// La de lo que es de la cuenta (su perfil, la ayuda): su casa o, para quien no
// participa en ninguna (el Técnico y la Dirección), el servicio.
export const migaDeLaCuenta = (servicio: PolivozService): { rotulo: string } =>
  ({ rotulo: servicio.puedeParticipar() ? servicio.nombreDeLaCasa() : ROTULO_DEL_SERVICIO });
