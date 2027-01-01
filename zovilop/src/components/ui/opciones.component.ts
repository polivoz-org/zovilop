import { Component, input, output } from '@angular/core';

// Elección entre pocas opciones visibles (tema, tamaño de letra). Son radios
// reales ocultos solo a la vista: el navegador da grupo, flechas y nombres. El
// anillo de foco lo lleva el rótulo (`opcion`, styles.css), y el radio,
// transparente, ocupa su caja: al enfocarlo, el navegador acerca la casilla
// entera, no un píxel. El rótulo va encima: es lo que el puntero señala y
// aprieta.
//
// En el teléfono cada opción mide su rótulo; en tercios exactos los rótulos se
// partirían. Por debajo de 16rem (`@max-3xs`) van una debajo de otra, para que
// ninguna casilla se parta en dos renglones.
//
// Con el dedo, cada rótulo se pulsa en 44 px de alto sin crecer a la vista
// (`diana`): su diana llega al borde del carril, que se pulsa entero. Va en
// el rótulo y no en la etiqueta, que lo taparía: apretado, no se vería. Si
// las opciones parten renglón, van a 8 px y no a 4, para que la de abajo no
// pise la de arriba.
@Component({
  selector: 'app-opciones',
  host: { class: 'block @container' },
  template: `
    <div role="radiogroup" [attr.aria-labelledby]="rotuladoPor()" [attr.aria-describedby]="descritoPor()"
         class="carril-de-opciones flex flex-wrap gap-1 dedo:gap-y-2 p-1 bg-superficie-hundida border border-borde @max-3xs:flex-col">
      @for (o of opciones(); track o.valor) {
        <label class="relative flex-auto sm:flex-1 min-w-0">
          <input type="radio" class="absolute inset-0 m-0 size-full appearance-none opacity-0 cursor-pointer" [name]="nombre()" [value]="o.valor" [checked]="valor() === o.valor" (change)="elegido.emit(o.valor)">
          <span class="opcion relative diana">{{ o.rotulo }}</span>
        </label>
      }
    </div>
  `
})
export class OpcionesComponent {
  nombre = input.required<string>();
  opciones = input.required<readonly { valor: string; rotulo: string }[]>();
  valor = input.required<string>();
  rotuladoPor = input<string | null>(null);
  descritoPor = input<string | null>(null);
  elegido = output<string>();
}
