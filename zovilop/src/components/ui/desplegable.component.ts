import { Component, ElementRef, Injector, booleanAttribute, inject, input, model } from '@angular/core';
import { IconoComponent } from './icono.component';
import { seguirAlBoton } from './vista';

let siguiente = 0;

// Dónde va una nota: al margen de su sección donde cabe (`margen`), al pie
// junto a una tabla, que necesita el ancho (`pie`), o siempre plegada, como en
// el Inicio, que no tiene margen (`plegada`).
type Nota = 'margen' | 'pie' | 'plegada';

// Explicación plegada tras un botón, como «¿Por qué esta pareja?».
//
// Botón con región y no `<details>`: Playwright no da a `<summary>` el papel de
// botón, y las comprobaciones lo pulsan por él. El panel (`data-desplegable`)
// está siempre en la página, para `aria-controls`, y su contenido solo al
// abrirlo: Angular crea lo proyectado de todos modos, pero no lo inserta.
//
// Con `nota`, explica una sección: un «Por qué» de 24 px de alto, no de 44, que
// se oye con el título de la sección (`de` es el id de ese título: «Por qué
// Calendario»). Su texto está siempre en la página, porque en papel la nota
// sale abierta y sin el botón. Dónde se ve, al margen o al pie, lo decide el
// ancho de la columna (`notas` y `con-nota`, styles.css).
//
// Al abrirse entra con el gesto de lo que se despliega, y solo entonces: la
// nota que se ve al margen desde el principio no se mueve.
//
// Usa la letra pequeña para que la medida de lectura se calcule en ella.
@Component({
  selector: 'app-desplegable',
  imports: [IconoComponent],
  host: { class: 'block text-pequeno', '[attr.data-nota]': 'nota()' },
  template: `
    <button type="button" [class]="nota() ? 'desplegable-nota' : 'desplegable'" [class.mx-auto]="centrado()" [class.flex]="centrado()"
      [attr.aria-expanded]="abierto()" [attr.aria-controls]="id" [attr.aria-labelledby]="de() ? id + '-rotulo ' + de() : null" (click)="alternar()">
      <app-icono nombre="angulo-derecha" [tamano]="16" [clase]="abierto() ? 'shrink-0 rotate-90 giro' : 'shrink-0 giro'" />
      <span [id]="id + '-rotulo'">{{ rotulo() }}</span>
    </button>
    <div [id]="id" data-desplegable [class]="nota() ? 'nota-panel' : 'desplegable-panel'" [class.animate-despliegue]="abierto()"
      [hidden]="!nota() && !abierto()" [attr.data-plegada]="nota() && !abierto() ? '' : null">
      @if (nota() || abierto()) {
        <ng-content />
      }
    </div>
  `
})
export class DesplegableComponent {
  readonly rotulo = input('Por qué');
  readonly abierto = model(false);
  // Botón centrado, bajo contenido centrado (el duelo de la sala de votación).
  readonly centrado = input(false, { transform: booleanAttribute });
  readonly nota = input<Nota | null>(null);
  readonly de = input('');

  readonly id = `desplegable-${++siguiente}`;

  // Al abrirse, se trae a la vista con lo que sale debajo del botón. Bajo el
  // duelo (`centrado`), no: el duelo se iría de la vista.
  private readonly raiz: HTMLElement = inject(ElementRef).nativeElement;
  private readonly inyector = inject(Injector);
  alternar() {
    this.abierto.set(!this.abierto());
    if (this.abierto() && !this.centrado()) seguirAlBoton(this.raiz, this.inyector);
  }
}
