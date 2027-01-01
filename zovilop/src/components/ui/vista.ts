import { Injector, afterNextRender } from '@angular/core';

// Lo que se ve de la página y cómo se lleva algo a la vista:
//   - la franja que no tapa lo clavado (`banda`);
//   - traer a ella lo que se enfoca o se despliega;
//   - desplazarse sin marear a quien pide menos movimiento;
//   - seguir la sección que se lee;
//   - medir lo que cambia con la letra y con la ventana.
// A dónde va el foco está en `foco.ts`; las listas por tramos, en `tramos.ts`.

// Cómo desplazarse dentro de una pantalla: suave o, con movimiento reducido,
// al instante. La hoja de estilos ya lo apaga en ese caso, pero un
// `behavior: 'smooth'` explícito pasa por encima de ella.
export function desplazamiento(): ScrollBehavior {
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

// Un `setTimeout` puesto en un fotograma se ejecuta cuando ya se ha pintado.
export function trasPintar(f: () => void) {
  requestAnimationFrame(() => setTimeout(f));
}

// La franja que no tapa lo clavado arriba y abajo, que la página descuenta con
// su `scroll-padding` (styles.css). Con el foco en la barra de la aplicación,
// este no cuenta el alto de la barra, que se lee de donde ella lo publica.
export function banda() {
  const estilo = getComputedStyle(document.documentElement), px = (v: string) => parseFloat(v) || 0;
  return {
    arriba: Math.max(px(estilo.scrollPaddingTop), px(estilo.getPropertyValue('--alto-barra-aplicacion'))),
    abajo: innerHeight - px(estilo.scrollPaddingBottom)
  };
}

// Si algo de `el` asoma entre lo clavado arriba y abajo.
export function asoma(el: Element): boolean {
  const { arriba, abajo } = banda();
  const r = el.getBoundingClientRect();
  return r.bottom > arriba && r.top < abajo;
}

// Si `el` no se ve entero entre lo clavado arriba y abajo (`banda`), se lleva
// al centro: es para el foco que vuelve sin que el navegador desplace. Arriba
// cuenta también la cabecera clavada de su tabla, con el anillo, que la banda no
// descuenta. El carril (carril.directive.ts) destapa lo que se enfoca bajo ella,
// pero lo que no pierde el foco no vuelve a enfocarse.
export function aLaVista(el: HTMLElement) {
  const { arriba, abajo } = banda();
  const r = el.getBoundingClientRect();
  const cabecera = cabeceraClavada(el);
  if (r.top < arriba || r.bottom > abajo || (cabecera && r.top - anillo(el) < cabecera.getBoundingClientRect().bottom)) {
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  }
}

// La cabecera de la tabla de `el`, si va clavada y `el` está en el cuerpo o en
// el pie. Fuera de la vista, no tapa: queda por encima de los dos.
function cabeceraClavada(el: HTMLElement): Element | null {
  const cabecera = el.closest('tbody, tfoot')?.parentElement?.querySelector(':scope > thead');
  return cabecera && getComputedStyle(cabecera).position === 'sticky' ? cabecera : null;
}

// Lo que el anillo del foco sobresale de `el`.
export function anillo(el: Element): number {
  const { outlineWidth, outlineOffset } = getComputedStyle(el);
  return Math.max(0, parseFloat(outlineWidth) + parseFloat(outlineOffset) || 0);
}

// Sigue al botón que se mueve al pulsarlo, porque lo que abre sale delante de
// él: el «Por qué» del aviso del viaje, en la hoja del día, y el del voto
// público, y «Cerrar sesión», que dice antes lo que se descarta. En una
// pantalla baja, o al pie de la ventana, se iría de la vista con el foco
// dentro. Ya pintado, se trae lo justo para verlo entero, con el aire de
// `scroll-padding` junto a lo clavado; si ya se ve, `nearest` no mueve nada.
//
// Vale también para el bloque del botón que abre algo debajo (una respuesta de
// la ayuda, «Tus comprobantes»): el tabulador deja ese botón al pie de la
// ventana, lo abierto quedaría fuera, y pulsarlo parecería no hacer nada. Lo
// que no cabe se enseña desde el botón.
export function seguirAlBoton(boton: HTMLElement, inyector: Injector) {
  afterNextRender(() => boton.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' }), { injector: inyector });
}

// Al llegar con el tabulador a un campo de varios renglones, el navegador solo
// trae a la vista el renglón del cursor, y el resto del campo, con su anillo,
// puede quedar cortado por el borde. Safari lo hace también con los de un
// renglón, y «Tu firma» se quedaría sin el nombre que lleva debajo. Al
// fotograma siguiente se trae el campo entero (`campoEntero`).
export function campoEnteroAlTabular(doc: Document) {
  doc.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    requestAnimationFrame(() => {
      if (doc.activeElement !== e.target) campoEntero(doc.activeElement);
    });
  }, true);
}

// Si `el` es un campo, se trae entero a la vista, con el aire de
// `scroll-margin` para el anillo (styles.css). Con `nearest`, a uno que no cabe
// solo se le arrima el borde que ya asomaba, y el cursor sigue a la vista. Se
// usa también al abrirse una ventana con el foco en uno (dialogo.directive.ts).
export function campoEntero(el: Element | null) {
  if (el?.matches('textarea, input')) el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
}

// La sección que se está leyendo: la última cuyo principio ha pasado la línea
// de lectura, un cuarto de pantalla bajo la barra (`banda`), y al final de la
// página, la última. La siguen el índice de los manuales y el de los ajustes
// (`indice-local`), que han de marcar la misma. `principios()` da dónde empieza
// cada una, en su orden (nada, la que no esté); `avisar` recibe la que se lee,
// por su puesto, o `antesDeLaPrimera` si aún no ha empezado ninguna (-1: el
// manual no marca nada; 0: los ajustes marcan la primera). Mide al empezar y,
// después, una vez por fotograma al desplazarse, cambiar el tamaño o mover el
// foco. Devuelve con qué dejar de seguirla.
//
// La que tiene el foco, como la que se pulsa en el índice, manda sobre las
// demás mientras lo enfocado se vea por encima de la línea o, al final de la
// página, donde esté: en una ventana alta, la sección que sigue a una breve
// también ha pasado la línea.
export function seguirLaLectura(principios: () => readonly (Element | null)[], avisar: (puesto: number) => void,
  antesDeLaPrimera = -1): () => void {
  let pedido = 0;
  const medir = () => {
    pedido = 0;
    const lista = principios();
    const barra = banda().arriba;
    const linea = barra + (innerHeight - barra) / 4;
    const alFinal = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    let actual = lista.length ? antesDeLaPrimera : -1;
    lista.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= linea) actual = i; });
    if (actual >= 0 && alFinal) actual = lista.length - 1;
    const foco = document.activeElement, suya = lista.findIndex(s => s?.contains(foco));
    if (foco && suya >= 0) {
      const { top, bottom } = foco.getBoundingClientRect();
      if (bottom > barra && top <= (alFinal ? innerHeight : linea)) actual = suya;
    }
    avisar(actual);
  };
  const alMoverse = () => { if (!pedido) pedido = requestAnimationFrame(medir); };
  medir();
  addEventListener('scroll', alMoverse, { passive: true });
  addEventListener('resize', alMoverse, { passive: true });
  // Entre dos secciones del final, el índice mueve el foco y no la página.
  addEventListener('focusin', alMoverse);
  return () => {
    cancelAnimationFrame(pedido);
    removeEventListener('scroll', alMoverse);
    removeEventListener('resize', alMoverse);
    removeEventListener('focusin', alMoverse);
  };
}

// El rem de la raíz, en píxeles: la letra que eligió quien lee. Con 16 si no
// se puede leer.
export const remEnPx = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

// El alto de una barra clavada, publicado en una variable de la raíz para que
// la página le deje sitio: el suyo si va clavada (`position: sticky`), o cero.
// Si se clava lo decide el alto de la ventana, que no cambia el tamaño de la
// barra: por eso también `resize`. Devuelve con qué dejar de seguirla; con
// `borrar`, quita además la variable.
export function publicarAltoClavado(barra: HTMLElement, variable: string): (borrar?: boolean) => void {
  const raiz = document.documentElement;
  const medir = () => raiz.style.setProperty(variable,
    getComputedStyle(barra).position === 'sticky' ? `${barra.getBoundingClientRect().height}px` : '0px');
  const observador = new ResizeObserver(medir);
  observador.observe(barra);
  window.addEventListener('resize', medir);
  medir();
  return (borrar = false) => {
    observador.disconnect();
    window.removeEventListener('resize', medir);
    if (borrar) raiz.style.removeProperty(variable);
  };
}
