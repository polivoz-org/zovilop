import { ElementRef, Injector, afterNextRender, inject } from '@angular/core';
import { aLaVista, banda } from './vista';

// A dónde va el foco cuando lo que lo tenía se va o cambia: tras pintar, al
// primero de unos selectores, al título del contenido o a lo primero que se
// vea, de vuelta a su origen o a su botón. Lo que se ve, y cómo traerlo a la
// vista, está en `vista.ts`.

// Lo que ya puede recibir el foco. A lo demás, como un título, se le pone
// `tabindex="-1"`: se enfoca sin entrar en el orden del tabulador.
export const ENFOCABLE = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]';

// Tras pintar, enfoca el primero de los `selectores` que haya dentro de
// `raiz`: el control que tenía el foco se ha ido o ha cambiado por otro, y el
// foco caería al principio de la página. Tras el pintado, porque lo que se
// enfoca puede nacer o encenderse en él.
export function enfocarTrasPintar(raiz: HTMLElement, inyector: Injector, ...selectores: string[]) {
  afterNextRender(() => {
    const destino = selectores.map(s => raiz.querySelector<HTMLElement>(s)).find(Boolean);
    if (destino) enfocarEntero(destino);
  }, { injector: inyector });
}

// Enfoca `destino` y trae a la vista lo que se abrió con él: un campo con su
// acto, la celda o el grupo de una pregunta, o la del olvido. El navegador trae
// solo lo enfocado, y con lo pulsado al pie de la ventana, el «No», o lo que
// conviene saber antes de escribir un motivo, quedaría bajo la navegación. Se
// mueve lo justo, para no perder de vista de quién es la fila.
//
// Lo enfocado que no cabe entre lo clavado, como la pregunta del marco en el
// teléfono, el navegador lo centra, y su primer renglón quedaría bajo la barra:
// se enseña desde el principio. Un campo de varios renglones no, que sigue a su
// cursor.
export function enfocarEntero(destino: HTMLElement) {
  if (!destino.matches(ENFOCABLE)) destino.setAttribute('tabindex', '-1');
  destino.focus();
  if (destino.matches('textarea')) return;
  const { arriba, abajo } = banda();
  const cabe = (e: Element) => e.getBoundingClientRect().height <= abajo - arriba;
  const abierto = destino.closest('.campo-con-acto, td, [role="group"], [data-olvido]');
  if (abierto && cabe(abierto)) abierto.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  else if (!cabe(destino)) destino.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
}

// `enfocarTrasPintar` en el propio componente: se pide al construirlo (en un
// campo), toma su elemento y su inyector, y da la función que enfoca dentro de
// él.
export function enfocador(): (...selectores: string[]) => void {
  const raiz: HTMLElement = inject(ElementRef).nativeElement;
  const inyector = inject(Injector);
  return (...selectores) => enfocarTrasPintar(raiz, inyector, ...selectores);
}

// Un destino que siempre está: la tabla de la sala, enfocable sin entrar en el
// orden del tabulador. Para cuando el control de origen ya no existe.
export function enfocarTabla(raiz: HTMLElement) {
  const tabla = raiz.querySelector<HTMLElement>('table');
  if (!tabla) return;
  tabla.tabIndex = -1;
  tabla.focus();
}

// El foco al título del contenido: el `h1` de `main` o, en las salas, el de la
// cabecera. Va ahí al cambiar de pantalla y cuando lo que tenía el foco se ha
// ido sin dejar adónde volver. No desplaza, salvo desde «Saltar al contenido», y
// un diálogo modal abierto conserva el foco.
//
// Lo enfocado tiene que verse. Una pantalla que vuelve a la altura en que se
// dejó («atrás», o Inicio, que vuelve siempre) tiene el título arriba, fuera de
// la vista, y el tabulador saltaría desde él: entonces el foco va a lo primero
// que se vea. Si no se ve nada que enfocar, se trae el título a la vista. Sin
// título aún, el foco va a `main`, que guarda el sitio hasta que llegue. Un
// título oculto (el de un manual mientras llega, o si no llega) vale mientras
// la pantalla espera o si su sitio cae en lo que se ve; si no, cuenta como no
// visto.
export function enfocarElContenido(raiz: ParentNode = document, desplazar = false) {
  if (raiz.querySelector('dialog[open]')) return;
  const main = raiz.querySelector<HTMLElement>('main');
  const titulo = main?.querySelector<HTMLElement>('h1') ?? raiz.querySelector<HTMLElement>('header h1');
  const seVeYa = !titulo || desplazar
    || (oculto(titulo) ? main?.getAttribute('aria-busy') === 'true' || enLoQueSeVe(titulo) : seVe(titulo, 'mitad'));
  const destino = seVeYa ? titulo ?? main : primeroALaVista(main ?? raiz) ?? titulo;
  if (!destino) return;
  if (!destino.hasAttribute('tabindex') && !destino.matches(ENFOCABLE)) destino.setAttribute('tabindex', '-1');
  // Lo justo para que asome entero.
  if (!seVeYa && destino === titulo) titulo.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  destino.focus({ preventScroll: !desplazar });
}

// Lo primero que asoma en `raiz` por arriba de lo que se ve: un título o, si no
// hay, un párrafo, una fila, un enlace o un botón. Un campo no, porque
// enfocarlo sacaría el teclado del teléfono; ni lo clavado, que se ve a
// cualquier altura (la cabecera de una tabla larga).
//
// Tiene que empezar a la vista con un renglón entero: lo que asoma unos
// píxeles sobre la navegación de abajo queda tapado. Si nada empieza así, vale
// lo que llena la vista desde arriba, aunque empiece más arriba: es lo que se
// está leyendo.
const A_LA_VISTA = ['h1, h2, h3, h4, h5, h6', 'p, li, dt, dd, blockquote, pre, tr, a[href], button:not(:disabled), summary'];
function primeroALaVista(raiz: ParentNode): HTMLElement | undefined {
  const b = banda();
  for (const cuanto of ['principio', 'arriba'] as const) {
    for (const s of A_LA_VISTA) {
      const e = [...raiz.querySelectorAll<HTMLElement>(s)].find(e => seVe(e, cuanto, b) && !clavado(e, raiz));
      if (e) return e;
    }
  }
  return undefined;
}

// Lo que solo es para el lector de pantalla (`sr-only`): un píxel recortado.
function oculto(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return r.width <= 1 && r.height <= 1;
}

// Si el sitio de lo oculto cae entre lo clavado arriba y abajo. A diferencia de
// `seVe`, sin mirar qué tiene encima: está recortado, y saldría lo de debajo.
function enLoQueSeVe(el: HTMLElement): boolean {
  const { arriba, abajo } = banda();
  const { top } = el.getBoundingClientRect();
  return top >= arriba && top < abajo;
}

// Si `el` asoma en esa franja sin salirse a lo ancho, según `cuanto`: su
// principio con un renglón entero, su mitad, o desde más arriba por el borde
// de arriba. Y si lo que de él cae en ella no tiene nada encima: lo recortado
// por un carril o tapado por lo que flota no se ve.
function seVe(el: HTMLElement, cuanto: 'principio' | 'mitad' | 'arriba', { arriba, abajo } = banda()): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1 || r.left < 0 || r.right > innerWidth) return false;
  if (cuanto === 'arriba') {
    if (r.top >= arriba || r.bottom <= arriba + renglon(el, r)) return false;
  } else {
    const y = cuanto === 'mitad' ? r.top + r.height / 2 : r.top;
    if (y < arriba || y >= abajo) return false;
    if (cuanto === 'principio' && abajo - r.top < renglon(el, r)) return false;
  }
  const encima = document.elementFromPoint(r.left + r.width / 2, (Math.max(r.top, arriba) + Math.min(r.bottom, abajo)) / 2);
  return !!encima && (el.contains(encima) || encima.contains(el));
}

// Un renglón de `el`, sin pasar de su alto: un botón bajo cabe entero en menos.
function renglon(el: HTMLElement, r: DOMRect): number {
  const s = getComputedStyle(el);
  return Math.min(r.height, parseFloat(s.lineHeight) || 1.2 * parseFloat(s.fontSize) || 0);
}

// Si `el`, o algo que lo contiene dentro de `raiz`, va clavado o fijo.
function clavado(el: HTMLElement, raiz: ParentNode): boolean {
  for (let e: HTMLElement | null = el; e && e !== raiz; e = e.parentElement) {
    if (/^(sticky|fixed)$/.test(getComputedStyle(e).position)) return true;
  }
  return false;
}

// Tras pintar, devuelve el foco a `origen`: aunque su fila siga, Angular puede
// haberla movido, y lo movido pierde el foco. Si ya no está, se llama a `siNo`.
// Y lo deja a la vista: lo que no perdió el foco no se desplaza con `focus()`,
// y al deshacer un filtro su fila se quedaría con él miles de píxeles más abajo.
export function devolverFoco(origen: HTMLElement | null, inyector: Injector, siNo?: () => void) {
  afterNextRender(() => {
    if (origen?.isConnected) {
      origen.focus();
      aLaVista(origen);
    } else siNo?.();
  }, { injector: inyector });
}

// Elegido algo en lo desplegado, que se pliega, el foco vuelve a su `boton`
// tras pintar si nada se lo ha llevado: la navegación lo lleva al título de la
// pantalla nueva, pero la sala en curso no navega, y caería al `<body>`.
export function alBotonSiCae(boton: () => HTMLElement | undefined, inyector: Injector) {
  afterNextRender(() => {
    if (!document.activeElement || document.activeElement === document.body) boton()?.focus();
  }, { injector: inyector });
}
