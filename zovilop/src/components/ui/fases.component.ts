import { Component, booleanAttribute, computed, input, output } from '@angular/core';
import { CalendarioComicio, TRAMOS, fechaCorta, fechaCortaConDia, fechaDelLimite, fechaEnZona, fechaLegible, limiteDe } from '../../services/calendario';
import { IconoComponent } from './icono.component';
import { DiaComponent } from './dia.component';
import type { PolivozService } from '../../services/polivoz.service';

// Las cinco fases de un comicio con sus fechas. Lista ordenada con nombre
// («Calendario comprometido») y `aria-current="step"` en la que corre; las
// comprobaciones la buscan por `data-hito`, igual que en la configuración.
//
// Desde 640 px, hitos en fila unidos por un trazo que avanza en la fase en
// curso. Por debajo, cinco tramos y una frase («Fase 4 de 5: Votación, hasta el
// mié, 14/10. Después, Clasificación»); la lista se sigue oyendo entera.
//
// `notas`, en la portada: un comicio de ejemplo, con notas en vez de fechas.
// Allí la nota dice lo que se hace en cada fase, y hace falta leerla: va en la
// letra pequeña, y el nombre de la fase, en la del cuerpo, como en el acceso.
//
// `elegir`, en el acceso: cada fase es una fila que da paso (`fila-de-paso`,
// styles.css), en columna y con su número del calendario, aunque falte alguna,
// y su nota como descripción. Sin estado: cada una la enseña un comicio
// distinto.
//
// `completo`, en la configuración del comicio: fechas enteras con año («del
// 12/10/2026 al 19/10/2026») y, en el teléfono, columna en vez de frase.
//
// El estado no depende solo del color (WCAG 1.4.1): marca, punto o hueco, y,
// para el oído, un texto que vale con cualquier fase: «hecha», tras «Registro»,
// sonaría a errata; «ya se cerró», no. Con colores forzados, la hoja repinta
// punto, trazos y avance por sus atributos (`data-punto`, `data-tramo`,
// `data-relleno`); el trazo del acceso (`data-trazo`) queda fuera, porque allí
// cada fase ya tiene contorno.
//
// Cada tramo lleva su relleno (entero en una fase hecha y en la Clasificación
// en curso, que no termina; vacío en una por venir). Si la fase cambia con la
// pantalla abierta, el tramo de la que acaba se llena con una transición, que
// no se ve al montarse y que el movimiento reducido apaga (styles.css).
type EstadoDelHito = 'hecha' | 'en-curso' | 'por-venir';

export interface Hito {
  readonly fase: string;
  readonly estado: EstadoDelHito;
  /** Fechas (AAAA-MM-DD) en la zona del comicio; `hasta` falta en la Clasificación. */
  readonly desde: string;
  readonly hasta: string | null;
  /** Cuánto lleva la que corre, de 0 a 100. */
  readonly avance: number;
  /** Hoy, en la zona del comicio: una fecha corta de otro año lleva el suyo. */
  readonly hoy?: string;
}

// Los hitos del comicio de la sesión, con el reloj del servicio (también si el
// día de la DEMO cambia sin pasar por el enrutador), o ninguno sin calendario.
// Los pintan su Configuración y los Inicios (`calendario-del-comicio`).
export function hitosDelComicio(servicio: Pick<PolivozService, 'calendario' | 'ahoraEnElComicio'>): Hito[] {
  const calendario = servicio.calendario();
  return calendario ? hitosDelCalendario(calendario, servicio.ahoraEnElComicio()) : [];
}

// Los hitos de un calendario comprometido en un instante: cuatro semanas y la
// Clasificación, que no termina.
export function hitosDelCalendario(c: CalendarioComicio, ahora: number): Hito[] {
  const hoy = fechaEnZona(c.huso, ahora);
  return TRAMOS.map(({ fase, abre, cierra }) => {
    const inicio = limiteDe(c, abre), fin = cierra ? limiteDe(c, cierra) : Infinity;
    const estado: EstadoDelHito = ahora >= fin ? 'hecha' : ahora >= inicio ? 'en-curso' : 'por-venir';
    return {
      fase, estado,
      desde: fechaDelLimite(c, abre),
      hasta: cierra ? fechaDelLimite(c, cierra) : null,
      avance: estado === 'en-curso' && fin !== Infinity ? Math.round(((ahora - inicio) / (fin - inicio)) * 100) : 0,
      hoy
    };
  });
}

const PALABRA: Record<EstadoDelHito, string> = { 'hecha': 'ya se cerró', 'en-curso': 'en curso', 'por-venir': 'por venir' };

@Component({
  selector: 'app-fases',
  imports: [IconoComponent, DiaComponent],
  host: { class: 'block' },
  template: `
    @if (elegir()) {
      <!-- El trazo va de cada número al siguiente, bajo los números. Al
           pasar por una fila, su número toma el acento, como el del paso en
           curso, y su nombre se subraya. -->
      <ol role="list" [attr.aria-label]="etiqueta()" class="@container">
        @for (h of hitos(); track h.fase; let i = $index; let ultimo = $last) {
          <li class="relative">
            @if (!ultimo) {
              <span aria-hidden="true" data-trazo class="absolute z-10 left-3 top-6 -bottom-6 w-0.5 -translate-x-1/2 bg-borde"></span>
            }
            <button type="button" (click)="elige.emit(h.fase)" [attr.aria-label]="h.fase" [attr.aria-describedby]="notas() ? id + '-' + i : null"
              class="group relative fila-de-paso py-3">
              <span aria-hidden="true" class="relative z-20 numero-de-paso chapa-contorno bg-superficie transition-colors group-encima:border-acento group-encima:text-acento">{{ numeroDe(h.fase) }}</span>
              <span class="min-w-0 grow">
                <span data-hito data-nombre class="block text-base font-semibold text-texto">{{ h.fase }}</span>
                @if (notas(); as n) {
                  <span [id]="id + '-' + i" class="block mt-0.5 text-pequeno text-texto-suave">{{ n[h.fase] }}</span>
                }
              </span>
              <app-icono nombre="angulo-derecha" [tamano]="20" clase="self-center text-texto-suave flecha" />
            </button>
          </li>
        }
      </ol>
    } @else {
    <!-- Cada fase se sigue por su nombre y su fecha: al mover el día en un
         comicio, el tramo sigue en su sitio y su relleno avanza; otro comicio,
         con otras fechas, monta su lista ya rellena, sin transición. -->
    <ol role="list" [attr.aria-label]="etiqueta()" [class]="completo() ? 'grid grid-cols-1 sm:grid-cols-5' : 'grid grid-cols-5 gap-1 sm:gap-0'">
      @for (h of hitos(); track h.fase + h.desde; let ultimo = $last) {
        <li [attr.aria-current]="h.estado === 'en-curso' ? 'step' : null" [class]="completo() ? 'min-w-0 flex gap-3 sm:block' : 'min-w-0'">
          <div aria-hidden="true" [class]="completo() ? 'flex flex-col items-center sm:flex-row' : 'flex items-center'">
            <span [class]="marca(h)">
              @if (h.estado === 'hecha') {
                <app-icono nombre="visto" [tamano]="14" />
              } @else if (h.estado === 'en-curso') {
                <span data-punto class="w-2.5 h-2.5 rounded-full bg-acento"></span>
              }
            </span>
            <span [class]="tramo(ultimo)" [attr.data-tramo]="h.estado" [style.--avance]="andado(h) + '%'">
              <span data-relleno [class]="relleno(h)"></span>
            </span>
          </div>
          <p [class]="completo() ? 'min-w-0 sm:mt-2.5 sm:pr-3' + (ultimo ? '' : ' pb-5 sm:pb-0') : 'max-sm:sr-only mt-2.5 pr-3'">
            <span data-hito class="block" [class]="(notas() ? 'text-base ' : 'text-pequeno ') + (h.estado === 'por-venir' ? 'text-texto-suave' : 'text-texto font-semibold')">{{ h.fase }}</span>
            @if (notas(); as n) {
              <span class="block mt-0.5 text-pequeno text-texto-suave">{{ n[h.fase] }}</span>
            } @else if (completo()) {
              <span class="block mt-0.5 text-micro text-texto-suave tabular-nums">
                @if (h.hasta) {
                  del {{ legible(h.desde) }} <span class="sm:block">al {{ legible(h.hasta) }}</span>
                } @else {
                  desde el {{ legible(h.desde) }}
                }
              </span>
            } @else {
              <!-- El intervalo, con palabras, como en la configuración: la
                   semirraya entre dos fechas se lee de maneras distintas, o se
                   calla. El día de la semana, abreviado a la vista y entero
                   al oído (app-dia). -->
              <span class="block mt-0.5 text-micro text-texto-suave tabular-nums">
                @if (h.estado === 'hecha' && h.hasta) {
                  del {{ corta(h.desde, h.hoy) }} al {{ corta(h.hasta, h.hoy) }}
                } @else if (h.estado === 'en-curso' && h.hasta) {
                  hasta el <app-dia [fecha]="h.hasta" [hoy]="h.hoy" />
                } @else {
                  desde el <app-dia [fecha]="h.desde" [hoy]="h.hoy" />
                }
              </span>
            }
            <span class="sr-only">, {{ palabra[h.estado] }}</span>
          </p>
        </li>
      }
    </ol>
    @if (!completo()) {
      <p aria-hidden="true" class="sm:hidden mt-3 text-pequeno text-texto">{{ frase() }}</p>
    }
    }
  `
})
export class FasesComponent {
  readonly hitos = input.required<Hito[]>();
  readonly etiqueta = input('Calendario comprometido');
  readonly completo = input(false, { transform: booleanAttribute });
  // Texto por fase en vez de fechas (portada, comicio de ejemplo).
  readonly notas = input<Readonly<Record<string, string>> | null>(null);
  // Cada fase es un botón que emite la elegida.
  readonly elegir = input(false, { transform: booleanAttribute });
  readonly elige = output<string>();
  // Prefijo de los `id` de las notas (`aria-describedby`), único por lista.
  private static listas = 0;
  readonly id = 'fases-' + ++FasesComponent.listas;

  readonly palabra = PALABRA;
  readonly legible = fechaLegible;
  // Un comicio Programado, que aún no ha empezado, no está en ninguna.
  numeroDe(fase: string): number | '' { return TRAMOS.findIndex(t => t.fase === fase) + 1 || ''; }

  // Marca del hito: maciza con visto, punto de acento o hueca. El contorno de la
  // hueca es `borde-control`, que llega a 3:1 con la página.
  marca(h: Hito): string {
    const base = (this.completo() ? '' : 'max-sm:hidden ') + 'shrink-0 w-6 h-6 rounded-full flex items-center justify-center ';
    if (h.estado === 'hecha') return base + 'bg-primario text-sobre-primario';
    if (h.estado === 'en-curso') return base + 'border-2 border-acento bg-superficie';
    return base + 'border-2 border-borde-control bg-superficie';
  }

  // Trazo hacia el siguiente hito, o tramo en el teléfono, en el color de lo
  // que falta: lo hecho y lo andado lo pinta su relleno. El de la última fase
  // solo existe en el teléfono; en `completo` es vertical y la última no lo
  // lleva.
  tramo(ultimo: boolean): string {
    if (this.completo()) {
      return 'relative overflow-hidden bg-borde'
        + (ultimo ? ' hidden' : ' flex-1 w-0.5 my-1 sm:w-auto sm:h-0.5 sm:my-0 sm:mx-2');
    }
    return 'relative flex-1 h-1.5 sm:h-0.5 sm:mx-2 overflow-hidden bg-borde' + (ultimo ? ' sm:hidden' : '');
  }

  // Lo que el relleno cubre de su tramo, en tanto por ciento. La fase en curso
  // que no termina (la Clasificación) lo cubre entero: no le queda nada por
  // andar, y su tramo vacío diría en el teléfono que queda una fase por venir.
  andado(h: Hito): number {
    if (h.estado === 'hecha') return 100;
    if (h.estado !== 'en-curso') return 0;
    return h.hasta === null ? 100 : h.avance;
  }

  // El relleno: en el color de lo hecho o en el del acento, horizontal o
  // vertical en la columna del teléfono. Llega adonde toca en el paso largo,
  // como todo lo que crece (`crece`, styles.css).
  relleno(h: Hito): string {
    return 'absolute crece '
      + (h.estado === 'hecha' ? 'bg-primario ' : 'bg-acento ') + (this.completo()
      ? 'inset-x-0 top-0 h-[var(--avance)] sm:inset-x-auto sm:inset-y-0 sm:left-0 sm:h-auto sm:w-[var(--avance)]'
      : 'inset-y-0 left-0 w-[var(--avance)]');
  }

  readonly corta = fechaCorta;

  // La frase del teléfono: fase actual, hasta cuándo y la siguiente; antes del
  // Registro, cuándo empieza.
  readonly frase = computed(() => {
    const hitos = this.hitos();
    const i = hitos.findIndex(h => h.estado === 'en-curso');
    if (i < 0) {
      const primera = hitos.find(h => h.estado === 'por-venir');
      return primera ? `Empezará el ${fechaCortaConDia(primera.desde, primera.hoy)}, con el ${primera.fase}.` : '';
    }
    const h = hitos[i];
    const lugar = `Fase ${i + 1} de ${hitos.length}: ${h.fase}`;
    return h.hasta
      ? `${lugar}, hasta el ${fechaCortaConDia(h.hasta, h.hoy)}. Después, ${hitos[i + 1].fase}.`
      : `${lugar}, desde el ${fechaCortaConDia(h.desde, h.hoy)}.`;
  });
}
