import { Component, signal } from '@angular/core';
import { IconoComponent } from './icono.component';

// El método de un documento de Transparencia (lo que lo explica y cómo
// rehacerlo), al pie del cuerpo y bajo el título «Cómo se hace», un `h2` en
// todos los anchos. Quien lee de arriba abajo llega a él tras las filas, y
// desde el título de la pantalla es el título siguiente.
//
// En el teléfono va plegado, con el botón dentro del título, y se abre con el
// gesto de lo que se despliega; desde 640 px, abierto y sin botón. En papel
// sale abierto, como las notas (styles.css). El dato que se compara (la huella
// de la congelación, el aviso de una huella que ya no coincide) no es método
// y se queda fuera, a la vista.
//
// Las salas de gestión ponen en él lo que explica su lista, y su cabecera queda
// para el título, las cifras que filtran y el buscador.
@Component({
  selector: 'app-como-se-hace',
  imports: [IconoComponent],
  host: { class: 'block' },
  template: `
    <section aria-labelledby="como-se-hace" data-metodo class="mt-10 filete">
      <h2 id="como-se-hace" class="text-titulo-4 text-texto">
        <button type="button" class="desplegable-titulo sm:hidden" [attr.aria-expanded]="abierto()" aria-controls="metodo-del-documento" (click)="abierto.set(!abierto())">
          <app-icono nombre="angulo-derecha" [tamano]="16" [clase]="abierto() ? 'shrink-0 rotate-90 giro' : 'shrink-0 giro'" />
          Cómo se hace
        </button>
        <span class="max-sm:hidden">Cómo se hace</span>
      </h2>
      <div id="metodo-del-documento" data-metodo-panel class="mt-3 space-y-3 text-pequeno text-texto-suave" [class.max-sm:hidden]="!abierto()" [class.animate-despliegue]="abierto()">
        <ng-content />
      </div>
    </section>
  `
})
export class ComoSeHaceComponent {
  readonly abierto = signal(false);
}
