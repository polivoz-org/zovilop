import { Component, DestroyRef, ElementRef, Injector, afterNextRender, inject, input, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Historial } from './historial';
import { desplazamiento, seguirLaLectura } from './vista';

export interface SeccionDelIndice {
  readonly id: string;
  readonly rotulo: string;
}

// Desplaza a una sección y enfoca su título.
export function llevarASeccion(seccion: HTMLElement, comportamiento: ScrollBehavior = 'auto') {
  const titulo = seccion.querySelector<HTMLElement>('h2, h3') ?? seccion;
  if (!titulo.hasAttribute('tabindex')) titulo.setAttribute('tabindex', '-1');
  seccion.scrollIntoView({ behavior: comportamiento, block: 'start' });
  titulo.focus({ preventScroll: true });
}

// La pantalla a la que se llega con un fragmento (`#ambito`, `#precio`,
// `#recurso`, `#derecho-al-olvido`) lleva a esa sección. Se espera un
// fotograma, para actuar después de que la aplicación enfoque el título; al
// volver con «atrás» no se hace nada. `alLlegar` hace lo propio de la pantalla,
// ya en la sección: la del comicio enfoca el primer campo de la convocatoria.
// Da el fragmento, o `null`. Se llama al construir la pantalla (pide `inject`).
export function alLlegarAlFragmento(alLlegar?: (fragmento: string) => void): string | null {
  const fragmento = inject(ActivatedRoute).snapshot.fragment;
  const historial = inject(Historial);
  const raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  if (!fragmento) return null;
  afterNextRender(() => requestAnimationFrame(() => {
    if (historial.deVuelta) return;
    const destino = raiz.querySelector<HTMLElement>(`#${CSS.escape(fragmento)}`);
    if (!destino) return;
    llevarASeccion(destino);
    alLlegar?.(fragmento);
  }), { injector: inject(Injector) });
  return fragmento;
}

// Índice de una pantalla larga de ajustes (configuración del comicio y del
// servicio). Desde 1024 px, columna fija que señala la sección en lectura
// (`aria-current="location"`); por debajo, arriba y en texto, como el sumario
// del manual.
//
// Botones y no fragmentos: un fragmento sería una navegación del enrutador, que
// apaga la pantalla y la sube. Atributo: `data-seccion`, el id de la sección.
@Component({
  selector: 'app-indice-local',
  host: { class: 'block' },
  template: `
    <nav aria-labelledby="indice-local">
      <p id="indice-local" class="epigrafe">En esta página</p>
      <ul role="list" class="mt-1 flex flex-wrap gap-x-5 gap-y-1 lg:mt-2 lg:flex-col lg:gap-0.5">
        @for (s of secciones(); track s.id) {
          <li>
            <button type="button" class="indice-local" [attr.data-seccion]="s.id"
              [attr.aria-current]="enVista() === s.id ? 'location' : null" (click)="ir(s.id)">{{ s.rotulo }}</button>
          </li>
        }
      </ul>
    </nav>
  `
})
export class IndiceLocalComponent {
  readonly secciones = input.required<readonly SeccionDelIndice[]>();

  // La sección que se está leyendo (`seguirLaLectura`).
  readonly enVista = signal<string | null>(null);

  constructor() {
    let soltar: (() => void) | undefined;
    afterNextRender(() => {
      soltar = seguirLaLectura(() => this.secciones().map(s => document.getElementById(s.id)),
        (puesto) => this.enVista.set(this.secciones()[puesto]?.id ?? null), 0);
    });
    inject(DestroyRef).onDestroy(() => soltar?.());
  }

  ir(id: string) {
    const seccion = document.getElementById(id);
    if (!seccion) return;
    llevarASeccion(seccion, desplazamiento());
  }
}
