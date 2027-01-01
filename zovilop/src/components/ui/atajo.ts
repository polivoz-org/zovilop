import { linkedSignal } from '@angular/core';
import { ENFOCABLE } from './foco';
import { aplicarAtajos, atajosEncendidos, cambiosDeOtraPestana } from './preferencias';

// Los atajos de una tecla, «/» y «?», van sin Control ni Alt y pueden saltar sin
// querer, al dictar o con un teclado que repite: se apagan en su lista o en el
// perfil (WCAG 2.1.4) y siguen apagados en el navegador. Lo guardado lo pone en
// la raíz el guion de arranque; la señal la siguen quienes los escuchan, los
// anuncian o los apagan, sin recargar. Se relee de la raíz cuando otra pestaña
// los enciende o los apaga.
const encendidos = linkedSignal(() => { cambiosDeOtraPestana(); return atajosEncendidos(); });
export const atajosActivos = encendidos.asReadonly();

export function ponerAtajos(activos: boolean) {
  encendidos.set(activos);
  aplicarAtajos(activos);
}

// «/» lleva al buscador de la pantalla y «?» abre la lista de atajos, salvo si
// están apagados, si se escribe en un campo o si hay un diálogo abierto.
export function esAtajo(tecla: '/' | '?', evento: KeyboardEvent): boolean {
  if (!encendidos() || evento.key !== tecla || evento.ctrlKey || evento.metaKey || evento.altKey || evento.defaultPrevented) return false;
  const origen = evento.target as Element | null;
  if (origen?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return false;
  return !document.querySelector('dialog[open]');
}

// Una Intro mantenida solo pulsa la primera vez. El navegador pulsa lo
// enfocado con cada repetición de la tecla, y muchos pasos llevan el foco a
// otro botón que también actúa (la pregunta que confirma, la fila siguiente de
// la cola, el botón que deshace): medio segundo de tecla encadenaría actos
// firmados. La barra deslizante ya ignora la repetición por su cuenta; esto
// vale para toda la aplicación. En un texto de varias líneas, Intro sigue
// saltando de línea, salvo con Control o Cmd, que envía. En captura, antes que
// nadie: un campo que atiende su propia Intro (el motivo para declinar) no la
// recibe.
export function noRepetirIntro(doc: Document) {
  doc.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.repeat) return;
    const enUnTexto = (e.target as Element | null)?.closest?.('textarea, [contenteditable=""], [contenteditable="true"]');
    if (enUnTexto && !e.ctrlKey && !e.metaKey && !e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
}

// El segundo clic de un doble clic lo manda la misma mano antes de ver lo que
// trajo el primero, y cae en lo que haya quedado bajo el puntero: la pregunta
// que confirma, la fila siguiente de una lista, otro paso del acceso, el hueco
// de la ventana recién abierta. Si no es el mismo control, ese clic no hace
// nada: ni lo pulsa, ni se lleva el foco recién puesto. En captura, como la
// Intro mantenida.
//
// En el mismo control sigue contando, porque hay botones que se pulsan deprisa
// (los que mueven el día). El que con el primero cambia de acto, o ya ha dado
// su resultado, lo descarta con `segundoClic`.
//
// Un teléfono no cuenta los toques: los dos de un doble toque llegan como
// primer clic (`detail` 1). El segundo es el que baja a menos de 32 px de donde
// se levantó el primero, antes de 400 ms, la pausa que pide también la barra
// que confirma. Si el primero no pulsó ningún control, no trajo nada, y el
// siguiente vale: el que frena la página que se desliza sola no llega a pulsar,
// y el que roza un botón da en lo que lo contiene (la sala, una ventana).
// Deslizar la página no es un toque: acaba en `pointercancel`.
const segundosToques = new WeakSet<Event>();
const esElSegundo = (e: MouseEvent) => e.detail > 1 || segundosToques.has(e);
export function noEncadenarClics(doc: Document) {
  let primero: Element | null = null, toque: PointerEvent | null = null, dedo = false, seguido = false;
  const controlDe = (e: Event) => {
    const control = (e.target as Element).closest(`${ENFOCABLE}, label, dialog`);
    // Un rótulo pulsa su campo.
    return (control as HTMLLabelElement | null)?.control ?? control;
  };
  doc.addEventListener('pointerdown', e => {
    const este = controlDe(e);
    dedo = e.pointerType !== 'mouse';
    seguido = dedo && !!primero && (este === primero || !primero.contains(este)) && !!toque && e.timeStamp - toque.timeStamp < 400
      && Math.hypot(e.clientX - toque.clientX, e.clientY - toque.clientY) < 32;
    toque = null;
    // El primero lo apunta su clic (`mirar`), salvo el de la barra que
    // confirma, porque su pulgar se lo queda.
    if (dedo && !seguido) primero = (e.target as Element).closest('[role="slider"]');
  }, true);
  doc.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') toque = e; }, true);
  const mirar = (e: MouseEvent) => {
    if (seguido && e.detail === 1) segundosToques.add(e);
    const este = controlDe(e);
    if (e.type === 'mousedown' && !seguido && (dedo || e.detail === 1)) primero = este;
    if (!esElSegundo(e) || este === primero) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  doc.addEventListener('mousedown', mirar, true);
  doc.addEventListener('click', mirar, true);
}

// Si es el segundo clic de un doble clic, o el segundo toque de un doble toque
// (desde el teclado, `detail` vale 0).
export function segundoClic(evento?: Event): boolean {
  return evento instanceof MouseEvent && esElSegundo(evento);
}

// Si el clic acaba de marcar texto en lo que lo atiende, para buscarlo o
// traducirlo. Una letra o dos no cuentan: es el pulso, que se movió al pulsar.
export function haMarcadoTexto({ currentTarget }: Event): boolean {
  const marcado = getSelection();
  return !!marcado && marcado.toString().trim().length > 2 && (currentTarget as Node).contains(marcado.anchorNode);
}

// En un Mac, Cmd acompaña a Intro para enviar un mensaje; en el resto,
// Control. Lo dicen igual el redactor y la lista de atajos.
export const EN_UN_MAC = /Mac|iPhone|iPad/.test(navigator.platform);

// Mientras un método de entrada compone (kana, dictado, una tilde pendiente),
// Intro y Escape son suyos y no deben enviar ni vaciar nada. Firefox y Chrome
// marcan `isComposing`; Safari entrega la tecla final con el código 229.
export function componiendo(evento: Event): boolean {
  const tecla = evento as Partial<KeyboardEvent>;
  return tecla.isComposing === true || tecla.keyCode === 229;
}

// Enfoca el campo con lo escrito seleccionado.
export function irAlCampo(evento: KeyboardEvent, campo: HTMLInputElement) {
  evento.preventDefault();
  campo.scrollIntoView({ block: 'center' });
  campo.focus({ preventScroll: true });
  campo.select();
}
