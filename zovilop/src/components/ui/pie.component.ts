import { booleanAttribute, Component, input } from '@angular/core';
import { IconoComponent } from './icono.component';
import { VER_ATAJOS } from './atajos.component';
import { atajosActivos } from './atajo';
import { CODIGO_DE_LA_DEMO, DISENO_DE_POLIVOZ } from './direcciones';

// Pie de la aplicación: atribución del diseño de origen, el código y los
// atajos de teclado. Sale en todas las pantallas, también sin sesión: la barra
// de la aplicación falta en varias, como la portada y el acceso.
//
// El diseño se nombra: Polivoz es el diseño, y Zovilop, la DEMO que lo pone en
// marcha. No dice versión: la DEMO publicada es la de su dirección, y el día de
// su entrega lo dan el registro de cambios y la ficha de cita.
//
// Con `oscuro` (acceso y portada) el pie toma `.dark` y su fondo. Sin
// `booleanAttribute`, `<app-pie oscuro />` daría la cadena vacía, que es
// falsa.
//
// Los atajos se abren con un evento del documento que escucha la lista,
// montada una sola vez. El botón no sale en pantallas táctiles, y anuncia «?»
// mientras los atajos de una tecla estén encendidos.
@Component({
  selector: 'app-pie',
  imports: [IconoComponent],
  // `contents`, para que el `mt-auto` del pie actúe sobre la columna de la
  // pantalla.
  host: { class: 'contents' },
  // El relleno inferior reserva lo que tapan la navegación del teléfono
  // (variable del armazón) y los avisos de abajo (de la raíz), para que el
  // hueco tenga el fondo de la pantalla.
  template: `
    <footer [class.dark]="oscuro()" [class.bg-fondo]="oscuro()" [class.relative]="oscuro()" [class.z-10]="oscuro()"
      class="mt-auto border-t border-borde pt-5 pb-[calc(1.25rem+var(--reserva-abajo,0px)+var(--reserva-avisos,0px))] text-micro text-texto-suave">
      <!-- Un renglón o dos, alineado con la marca de la barra («marco»). El
           enlace externo lleva la flecha diagonal, pegada a su última
           palabra, y un texto «sr-only» (un «title» no se ve en el teléfono).
           El nombre, sin «©» ni fecha: el código se ofrece sin condiciones
           (lo vigila «compila»). -->
      <div class="marco flex flex-wrap items-center justify-center sm:justify-between gap-x-6 gap-y-3">
        <p>Zovilop · <a [href]="DISENO" target="_blank" rel="noopener" class="enlace encima:text-texto transition-colors">Diseño: Polivoz, <span class="whitespace-nowrap">CC0<app-icono nombre="flecha-fuera" [tamano]="14" clase="flecha hacia-fuera inline ml-0.5 align-[-2px]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a> · <a [href]="CODIGO" target="_blank" rel="noopener" class="enlace encima:text-texto transition-colors">Código, <span class="whitespace-nowrap">0BSD<app-icono nombre="flecha-fuera" [tamano]="14" clase="flecha hacia-fuera inline ml-0.5 align-[-2px]" /></span><span class="sr-only"> (se abre en otra pestaña)</span></a></p>
        <button type="button" data-ver-atajos (click)="verAtajos()" [attr.aria-keyshortcuts]="atajos() ? '?' : null" class="con-teclado enlace encima:text-texto transition-colors">Atajos de teclado</button>
      </div>
    </footer>
  `
})
export class PieComponent {
  readonly oscuro = input(false, { transform: booleanAttribute });
  readonly atajos = atajosActivos;
  readonly DISENO = DISENO_DE_POLIVOZ;
  readonly CODIGO = CODIGO_DE_LA_DEMO;

  verAtajos() {
    document.dispatchEvent(new CustomEvent(VER_ATAJOS));
  }
}
