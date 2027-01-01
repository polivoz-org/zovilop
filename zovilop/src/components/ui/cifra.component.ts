import { Component, ElementRef, inject } from '@angular/core';
import { IconoComponent } from './icono.component';

// Un mando que se mantiene pulsado repite su paso: uno al apretar, otro a los
// 400 ms y, desde ahí, uno cada 60, hasta que se suelta o `paso` dice que ya no
// cambia nada. Devuelve con qué soltarlo.
export function repetirAlMantener(paso: () => boolean): () => void {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const repetir = (espera: number) => { if (paso()) reloj = setTimeout(() => repetir(60), espera); };
  repetir(400);
  return () => clearTimeout(reloj);
}

// Envuelve un `<input type="number">` y cambia las flechas del navegador por
// unas propias (`cifra`, en la hoja): las de Chrome ocupan sitio aunque no se
// vean y descentran el valor. Respetan el paso, el tope y el suelo del campo, y
// el foco se queda en él.
//
// Ocultas al lector de pantalla (el campo ya responde a las flechas del
// teclado) y en pantallas táctiles, como las del navegador.
@Component({
  selector: 'app-cifra',
  imports: [IconoComponent],
  host: { class: 'cifra' },
  template: `<ng-content /><span data-pasos data-no-imprimir aria-hidden="true">
    <span data-paso="subir" (pointerdown)="pulsar($event, 1)"><app-icono nombre="angulo-arriba" [tamano]="16" /></span>
    <span data-paso="bajar" (pointerdown)="pulsar($event, -1)"><app-icono nombre="angulo-abajo" [tamano]="16" /></span>
  </span>`
})
export class CifraComponent {
  private readonly raiz: HTMLElement = inject(ElementRef).nativeElement;

  // Emite `input` en cada paso, que es lo que escucha el formulario, y `change`
  // al soltar.
  pulsar(evento: PointerEvent, sentido: 1 | -1) {
    const campo = this.raiz.querySelector<HTMLInputElement>(':scope > input');
    if (evento.button !== 0 || !campo || campo.disabled || campo.readOnly) return;
    evento.preventDefault();
    campo.focus();
    const antes = campo.value;
    const soltar = repetirAlMantener(() => {
      const previo = campo.value;
      if (sentido > 0) campo.stepUp(); else campo.stepDown();
      if (campo.value === previo) return false;
      campo.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    });
    const flecha = evento.currentTarget as HTMLElement;
    const fin = () => {
      soltar();
      removeEventListener('pointerup', fin);
      removeEventListener('pointercancel', fin);
      flecha.removeEventListener('pointerleave', fin);
      if (campo.value !== antes) campo.dispatchEvent(new Event('change', { bubbles: true }));
    };
    addEventListener('pointerup', fin);
    addEventListener('pointercancel', fin);
    flecha.addEventListener('pointerleave', fin);
  }
}
