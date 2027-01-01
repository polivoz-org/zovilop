import { Directive, computed, input } from '@angular/core';

// El botón de la aplicación, sobre `<button>` o `<a>`.
//
// Directiva y no componente: las comprobaciones buscan el botón por papel y
// nombre, y un componente lo envolvería.
//
// Variantes según lo que hace: primario (acción principal), secundario, sutil y
// peligro (destruye). Tamaños: 36 px para el que acompaña a otra cosa (en una
// fila, junto a un título, en una barra), 44 (objetivo táctil) por defecto y 52
// para el acto de una pantalla.
//
// Un botón que no ha de soltar el foco al apagarse lleva `aria-disabled` en su
// plantilla, sin `disabled`; la directiva no lo toca.
//
// Clases enteras en un literal: Tailwind solo genera las que encuentra escritas,
// y `compila` cuenta las de las directivas.
type VarianteBoton = 'primario' | 'secundario' | 'sutil' | 'peligro';
type TamanoBoton = 36 | 44 | 52;

const VARIANTES: Record<VarianteBoton, string> = {
  primario: 'boton boton-primario',
  secundario: 'boton boton-secundario',
  sutil: 'boton boton-sutil',
  peligro: 'boton boton-peligro'
};

const TAMANOS: Record<TamanoBoton, string> = {
  36: 'boton-36',
  44: 'boton-44',
  52: 'boton-52'
};

@Directive({
  selector: 'button[zvBoton], a[zvBoton]',
  host: {
    '[class]': 'clases()'
  }
})
export class BotonDirective {
  // `zvBoton` a secas es el primario.
  readonly zvBoton = input<VarianteBoton | ''>('');
  readonly tamano = input<TamanoBoton>(44);

  readonly clases = computed(() =>
    `${VARIANTES[this.zvBoton() || 'primario']} ${TAMANOS[this.tamano()]}`);
}
