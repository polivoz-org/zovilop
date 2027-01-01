import { Component, booleanAttribute, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { IconoComponent, NombreIcono } from './icono.component';
import { DesplegableComponent } from './desplegable.component';

let siguiente = 0;

// Una entrada de un Inicio: lo propio de quien mira (su contribución, sus
// votos) o el acceso a una sala. Una fila con flecha, y no una tarjeta de alto
// igualado. Va en una lista (`filas-separadas`, styles.css), bajo el filete y
// el epígrafe de su sección, con un filete fino entre fila y fila y ninguno por
// fuera; el componente es su `<li>`.
//
// Un solo enlace, el título, con la flecha de lo que lleva a otro sitio: cubre
// la fila (`entrada-enlace`), que se pulsa entera, y al tabular se oye solo su
// nombre. Lleva el icono de la sala, el de la navegación (lo vigila
// `compila`). Con `alerta`, el icono toma el color del aviso, y la cifra lo
// dice en texto.
//
// A la derecha, su cifra o su estado («1 Gestor», «2 por cotejar»,
// «Cerrada») en la ranura [cifra], fuera del encabezado para que no se sume a
// su nombre. Debajo, lo que se mide ([barra], el avance de los votos) y una
// frase con lo que se hace en la sala o cómo está lo propio y, plegado tras
// «Por qué», lo que lo explica (`porque`), que se oye con el título («Por qué
// Administra los permisos»).
//
// Un `@if` va entero a una sola ranura (si apunta a varias, Angular lo manda a
// la de por defecto): una condición por ranura.
@Component({
  selector: 'li[app-entrada]',
  imports: [RouterLink, IconoComponent, DesplegableComponent],
  host: { class: 'acceso' },
  template: `
    <span data-sello class="mt-0.5 shrink-0 flex" [class]="alerta() ? 'text-aviso' : 'text-texto-suave'">
      <app-icono [nombre]="icono()" [tamano]="20" />
    </span>
    <div class="min-w-0 flex-1">
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <h3 [id]="id" class="min-w-0 text-titulo-4 text-texto">
          <a [routerLink]="ruta()" [queryParams]="consulta()" [fragment]="fragmento()" class="entrada-enlace">{{ titulo() }}<app-icono nombre="flecha-derecha" [tamano]="20" clase="flecha inline-block align-middle ml-1.5" /></a>
        </h3>
        <ng-content select="[cifra]" />
      </div>
      <ng-content select="[barra]" />
      <p class="mt-1 max-w-lectura text-pequeno text-texto"><ng-content /></p>
      @if (porque()) {
        <app-desplegable nota="plegada" [de]="id" class="relative mt-1">
          <p>{{ porque() }}</p>
        </app-desplegable>
      }
    </div>
  `
})
export class EntradaComponent {
  readonly titulo = input.required<string>();
  readonly ruta = input.required<string>();
  readonly fragmento = input<string>();
  readonly consulta = input<Params | null>(null);
  readonly icono = input.required<NombreIcono>();
  readonly porque = input('');
  readonly alerta = input(false, { transform: booleanAttribute });

  readonly id = `acceso-${++siguiente}`;
}
