import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BotonDirective } from './boton.directive';
import { PolivozService } from '../../services/polivoz.service';
import { Armazon } from './armazon';
import { salidaDeLaSesion } from './salida';
import { publicarAltoClavado } from './vista';

// Las lecturas que se ofrecen sin sesión, en el orden en que se leen: el
// argumento, su método y los manuales, con su vocabulario, para conocer cada
// puesto antes de entrar. Las repite el cierre de la portada.
export const LECTURAS = [
  { ruta: '/manifiesto', rotulo: 'Manifiesto' },
  { ruta: '/metodologia', rotulo: 'Metodología' },
  { ruta: '/manual/indice', rotulo: 'Manuales' }
] as const;
type Lectura = typeof LECTURAS[number]['ruta'];

// La barra de lo que se ve sin sesión: la portada, el manifiesto, la
// metodología y los manuales leídos sin sesión. Repite la de dentro
// (`barra-aplicacion.component.ts`), con sus medidas y su filete de tinta:
//   - la marca;
//   - los destinos, que aquí son las lecturas, con la raya del primario bajo
//     la que se está leyendo (`lectura`);
//   - a la derecha, la salida, que decide `salida.ts`: sin sesión, el acceso;
//     con ella, la sala abierta en la fase o el Inicio.
//
// Sin `lectura` es la de la portada: la marca no es un enlace, que llevaría
// adonde ya se está, y la barra se va con la página. En las lecturas se clava,
// y su alto se publica en `--alto-barra-publica`, que la hoja descuenta al
// llevar el foco (WCAG 2.4.11), como el de la barra de aplicación. En pantalla
// baja no se clava, y vale cero.
//
// En el teléfono los destinos se van de la barra, como en la de dentro. Allí
// bajan a la navegación de abajo; aquí, cada lectura enlaza al final la
// siguiente: el manifiesto lleva a la metodología, y esta, a los manuales. La
// barra de una lectura se queda en la marca y la salida, que caben en un
// renglón a 320 px con la salida más larga («Ver los Referentes»). Si no caben
// (a 390 px con la letra del navegador a 28 px y el espaciado de quien lee), la
// salida baja a un segundo renglón. La de la portada conserva el manifiesto;
// las tres lecturas las enlaza su cierre, y la metodología, además, su banda
// «Quién te lee».
//
// La lectura en curso se dice con una entrada, y no con la directiva de la
// ruta activa: la portada va en la primera carga, y la directiva pesaría en
// ella lo que no usa.
@Component({
  selector: 'app-barra-publica',
  imports: [RouterLink, BotonDirective],
  host: { class: 'contents', '[attr.data-fija]': 'lectura() ? "" : null' },
  template: `
    <header class="bg-fondo border-b border-texto print:hidden" [class]="lectura() ? 'sticky top-0 baja:relative z-30' : ''">
      <div data-barra class="marco min-h-14 flex flex-wrap items-center gap-x-3 lg:gap-x-5">
        @if (lectura()) {
          <a data-logotipo routerLink="/" class="diana font-serif text-titulo-4 text-texto">Zovilop</a>
        } @else {
          <span data-logotipo class="font-serif text-titulo-4 text-texto">Zovilop</span>
        }
        <nav aria-label="Principal" [class.max-sm:hidden]="lectura()">
          <ul class="flex items-center">
            @for (l of lecturas; track l.ruta) {
              <li [class.max-sm:hidden]="l.ruta !== '/manifiesto'">
                <a [routerLink]="l.ruta" class="destino" [attr.aria-current]="l.ruta === lectura() ? 'page' : null">{{ l.rotulo }}</a>
              </li>
            }
          </ul>
        </nav>
        <a data-salida [routerLink]="salida().ruta" [fragment]="salida().fragmento" zvBoton="secundario" [tamano]="36" class="ml-auto my-2.5 dedo:my-1.5">{{ salida().texto }}</a>
      </div>
    </header>
  `
})
export class BarraPublicaComponent {
  private readonly servicio = inject(PolivozService);
  private readonly armazon = inject(Armazon);

  readonly lecturas = LECTURAS;

  /** La lectura en que va la barra; sin ella, es la de la portada. */
  readonly lectura = input<Lectura>();

  readonly salida = computed(() => salidaDeLaSesion(this.servicio, this.armazon.inicio()));

  constructor() {
    // El alto de lo clavado, o cero si no se clava; al irse, la variable se va
    // con ella.
    const raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      const barra = raiz.querySelector('header');
      if (!barra) return;
      const soltar = publicarAltoClavado(barra, '--alto-barra-publica');
      destruir.onDestroy(() => soltar(true));
    });
  }
}
