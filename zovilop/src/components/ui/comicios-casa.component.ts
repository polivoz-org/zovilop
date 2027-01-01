import { Component, Injector, afterNextRender, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ChapaDirective, estadoDeFase } from './chapa.directive';
import { IconoComponent } from './icono.component';
import { MenuComponent } from './menu.component';
import { PolivozService } from '../../services/polivoz.service';
import { ConMillaresPipe } from './con-millares.pipe';
import { aLaVista } from './vista';
import { enfocarElContenido } from './foco';

// Los comicios de la casa: el activo y los demás, a los que se pasa con un
// clic, y en qué censos está quien mira. Con un solo comicio no se dibuja nada.
//
// Toda la casa ve que un comicio existe, a quién concierne y con qué
// excepciones, para que nadie lo convoque en secreto con el censo que quiera; y
// entra en él a leerlo, para comprobar que el censo cuadra con el ámbito.
// Firmar y votar es solo de su censo (`comicios.ts`).
//
// `lista`: filas a la vista, para quien gobierna la casa. `selector`: plegado
// tras un botón en la cabecera de Inicio de quien participa o coteja.
//
// Cada uno de los demás en cuyo censo está quien mira dice lo que espera
// (`pendiente`): las comparaciones que le quedan, el borrador sin firmar o los
// cambios sin firmar de lo que ya firmó. Lo del comicio en que se está lo dice
// el Inicio de quien participa.
@Component({
  selector: 'app-comicios-casa',
  imports: [ChapaDirective, IconoComponent, MenuComponent, NgTemplateOutlet, ConMillaresPipe],
  template: `
    @if (servicio.comiciosDeLaCasa().length > 1) {
      @if (como() === 'selector') {
        <!-- Plegado, dice cuántos de los otros esperan algo de quien mira:
             la marca va en el botón, y se oye con su nombre. -->
        <app-menu texto="Comicios de la casa">
          <span marca>@if (servicio.comiciosConPendiente(); as n) {<span zvChapa="pendiente">{{ n === 1 ? '1 pendiente' : n + ' pendientes' }}</span>}</span>
          <div class="grid gap-2">
            <ng-container *ngTemplateOutlet="comicios" />
          </div>
        </app-menu>
      } @else {
        <!-- Sin caja: la única del Inicio es la del acto. Lo que no cabe ni
             solo en su renglón se parte dentro de su palabra, con «anywhere»,
             que cuenta al medir cada trozo de la fila. Sin él, a 320 px con la
             letra del navegador a 32 px y el espaciado de quien lee, la fase
             «Verificación» se saldría 14 px de su fila. -->
        <section aria-labelledby="comicios-de-la-casa" class="filete">
          <h2 id="comicios-de-la-casa" class="epigrafe mb-3">Comicios de la casa</h2>
          <ul role="list" class="border-b border-borde filas-separadas">
            @for (c of servicio.comiciosDeLaCasa(); track c.id) {
              <li>
                <button #fila type="button" data-comicio (click)="entrar(c.id, fila)" [attr.aria-current]="c.activo ? 'true' : null" class="fila-comicio wrap-anywhere">
                  <span class="min-w-0 flex-1 basis-60">
                    <span class="block font-semibold text-pequeno text-texto">{{ c.nombre }}</span>
                    <span class="block mt-0.5 text-micro text-texto-suave">{{ c.ambito }}</span>
                    @if (!c.activo && c.pendiente) {
                      <span data-pendiente class="block mt-1.5"><span zvChapa="pendiente">{{ c.pendiente }}</span></span>
                    }
                  </span>
                  <span class="text-micro text-texto-suave tabular-nums sm:w-24">{{ c.censo | conMillares }} en el censo</span>
                  <span class="flex sm:w-32"><span [zvChapa]="estadoDeFase(c.fase)">{{ c.fase }}</span></span>
                  <span class="ml-auto text-pequeno font-semibold sm:w-36 sm:text-right">
                    <ng-container *ngTemplateOutlet="estado; context: { $implicit: c }" />
                  </span>
                </button>
              </li>
            }
          </ul>
        </section>
      }
    }
    <ng-template #comicios>
      @for (c of servicio.comiciosDeLaCasa(); track c.id) {
        <button type="button" data-comicio (click)="entrar(c.id)" [attr.aria-current]="c.activo ? 'true' : null" class="eleccion wrap-anywhere">
          <!-- El censo va de una pieza mientras quepa en su renglón, con la
               cifra pegada a su texto. Lo que no cabe ni solo en el suyo se
               parte dentro de su palabra, con «anywhere», que cuenta al medir
               la opción: sin partir, con la letra grande se saldría de su
               menú. -->
          <span class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
            <span data-nombre class="min-w-0 flex-1 basis-40 font-semibold text-pequeno text-texto">{{ c.nombre }}</span>
            <span [zvChapa]="estadoDeFase(c.fase)" class="shrink-0 max-w-full">{{ c.fase }}</span>
          </span>
          <span class="block mt-0.5 text-micro text-texto-suave">{{ c.ambito }} · <span data-censo class="inline-block max-w-full">{{ c.censo | conMillares }}&nbsp;en el censo</span></span>
          @if (!c.activo && c.pendiente) {
            <span data-pendiente class="block mt-1.5"><span zvChapa="pendiente">{{ c.pendiente }}</span></span>
          }
          <span class="block mt-2 text-pequeno font-semibold">
            <ng-container *ngTemplateOutlet="estado; context: { $implicit: c }" />
          </span>
        </button>
      }
    </ng-template>
    <!-- En papel no se entra en ninguno: cada fila dice qué es de él quien
         mira, sin «Entrar» ni «Leerlo», y sin flechas. -->
    <ng-template #estado let-c>
      @if (c.activo) {
        <span class="text-texto-suave">Estás aquí</span>
      } @else if (c.delCenso) {
        <span data-no-imprimir class="inline-flex items-center gap-2 text-info">Entrar<app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" /></span>
        <span class="hidden print:inline text-texto-suave">Estás en su censo</span>
      } @else if (c.esAnfitrion) {
        <span class="inline-flex items-center gap-2 text-info">Eres su Anfitrión<app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" /></span>
      } @else {
        <!-- Se entra a leerlo, sin firmar ni votar. -->
        <span class="inline-flex flex-wrap items-center gap-x-2 sm:justify-end"><span class="text-texto-suave">No estás en su censo</span><span data-no-imprimir class="inline-flex items-center gap-2 text-info">Leerlo<app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" /></span></span>
      }
    </ng-template>
  `
})
export class ComiciosCasaComponent {
  servicio = inject(PolivozService);
  readonly como = input<'lista' | 'selector'>('lista');

  private readonly inyector = inject(Injector);

  // Lo de encima de la lista (el «Ahora», el calendario) es del comicio y cambia
  // con él. Donde el navegador no ancla el desplazamiento (Safari, o Chromium
  // con la página arriba del todo) empujaría la fila pulsada, con su foco, bajo
  // la navegación del teléfono: tras pintar, vuelve a la vista. En el selector,
  // la fila se va con su menú, y todo el Inicio pasa a ser del otro comicio: el
  // foco va a su título, que lo nombra, como al llegar a una pantalla.
  entrar(id: string, fila?: HTMLElement) {
    if (!this.servicio.entrarEnComicio(id)) return;
    afterNextRender(() => {
      if (!fila) enfocarElContenido();
      else if (fila.isConnected) aLaVista(fila);
    }, { injector: this.inyector });
  }

  readonly estadoDeFase = estadoDeFase;
}
