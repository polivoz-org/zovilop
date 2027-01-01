import { Directive, ElementRef, afterNextRender, booleanAttribute, inject, input, output } from '@angular/core';
import { enfocarElContenido } from './foco';
import { aLaVista, asoma, campoEntero } from './vista';

// Si el foco sube a una ventana modal abierta encima de `desde`: lo de debajo
// no lo pierde, solo queda inerte mientras ella dure, y al cerrarse le vuelve.
// Un desplegable que se pliega al perder el foco no se pliega por eso: se
// llevaría lo que ha de recibirlo.
function subeAUnDialogo(destino: Element, desde: Element): boolean {
  const dialogo = destino.closest('dialog[open]');
  return !!dialogo && !dialogo.contains(desde);
}

// Lo desplegado que no es una ventana modal (el menú de la cuenta, «Más» y la
// hoja del día) se pliega cuando el foco sale de su `zona`, salvo si va a lo
// que nombra `seQueda` (selectores) o sube a una ventana abierta encima. Sin
// destino, el foco ha salido de la página (tabulando más allá del último
// control) o ha sido un clic en nada, que ya pliega el clic fuera: se mira
// después, cuando la ventana ya sabe si lo ha perdido. Un control que
// desaparece al pulsarse no saca el foco de la ventana, y no pliega nada.
export function plegarSiSaleElFoco(e: FocusEvent, zona: Element, plegar: () => void, ...seQueda: string[]) {
  const destino = e.relatedTarget;
  if (destino instanceof Element) {
    if (!zona.contains(destino) && !seQueda.some(s => destino.closest(s)) && !subeAUnDialogo(destino, zona)) plegar();
    return;
  }
  setTimeout(() => { if (!document.hasFocus()) plegar(); });
}

// Ventana modal sobre `<dialog>`.
//
// Usa showModal() y no `open`: solo así hay capa superior, foco atrapado, fondo
// inerte, Escape y foco devuelto. El nombre lo pone quien la usa, con
// `aria-labelledby` o `aria-label`. Con `abierto` se abre al pintarse; si no,
// con `abrir()`. `cerrado` avisa de cualquier cierre.
//
// El `<dialog>` ocupa la pantalla y es transparente; la tarjeta va dentro
// (`dialogo-tarjeta`). Apretar y soltar en el hueco lo cierra si `cerrarFuera`
// lo permite; un arrastre que empieza en la tarjeta, no. Quien decide en el
// momento del clic (el redactor con borrador) apaga `cerrarFuera` y escucha
// `fuera`: una entrada se actualiza en el pintado siguiente, y el clic puede
// llegar antes.
//
// Al cerrarse, el navegador devuelve el foco a lo que lo tenía al abrir. Si eso
// se fue con su pantalla (con el diálogo abierto se puede ir atrás o adelante),
// el foco va al contenido, como al navegar.
//
// Su Escape, sus pulsaciones y sus clics no salen de él: en el documento
// desharían la elección de una sala, y lo desplegado debajo (la hoja del día,
// «Más») se plegaría como ante un clic fuera, llevándose lo que ha de recibir
// el foco al cerrar. Se corta el camino del evento, no su efecto: Escape y el
// botón de cerrar siguen cerrándolo.
@Directive({
  selector: 'dialog[zvDialogo]',
  exportAs: 'zvDialogo',
  host: {
    class: 'dialogo',
    '(click)': 'alPulsar($event)',
    '(cancel)': 'irACerrar()',
    '(close)': 'alCerrar()',
    '(keydown.escape)': '$event.stopPropagation()',
    '(pointerdown)': 'alApretar($event)',
    '(pointerup)': '$event.stopPropagation()'
  }
})
export class DialogoDirective {
  readonly abierto = input(false, { transform: booleanAttribute });
  readonly cerrarFuera = input(true, { transform: booleanAttribute });
  readonly cerrado = output<void>();
  readonly fuera = output<void>();

  private readonly dialogo = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
  // Si lo último que se apretó fue el hueco.
  private apretadoFuera = false;
  // Lo que tenía el foco al abrir, adonde lo devuelve el navegador al cerrar, y
  // si entonces se veía.
  private origen: Element | null = null;
  private seVeia = false;
  // La altura de la página al ir a cerrar la ventana, para dejarla ahí. Safari,
  // en el Mac, la sube al principio al devolverle la barra de desplazamiento, y
  // el foco no la baja: allí no lo tomó el botón con que se abrió.
  private altura: number | null = null;

  constructor() {
    // Después de pintar: showModal() enfoca el contenido, que ha de existir.
    afterNextRender(() => { if (this.abierto()) this.abrir(); });
  }

  // Lo que enfoca showModal() (el campo del redactor, con «autofocus») lo trae
  // a la vista el navegador como al tabular: solo el renglón del cursor, y en
  // un teléfono tumbado con la letra grande el campo asomaría apenas, con el
  // anillo cortado. Al fotograma siguiente se trae entero.
  abrir() {
    if (this.dialogo.open) return;
    this.origen = document.activeElement;
    this.seVeia = !!this.origen && asoma(this.origen);
    this.dialogo.showModal();
    requestAnimationFrame(() => {
      const foco = document.activeElement;
      if (this.dialogo.open && this.dialogo.contains(foco)) campoEntero(foco);
    });
  }

  irACerrar() { this.altura = scrollY; }

  cerrar() {
    if (!this.dialogo.open) return;
    this.irACerrar();
    this.dialogo.close();
  }

  // Si el foco no ha vuelto a ningún sitio (está en el cuerpo, o en el botón
  // que cerró, ya oculto), lo que lo tenía se ha ido, y el foco va al
  // contenido, salvo si al abrir no lo tenía nada. Si ha vuelto, el navegador
  // no lo trae a la vista, y la página pudo moverse con la ventana abierta: se
  // trae. Si ya estaba fuera al abrirla, la página se queda donde se leía: el
  // foco es del título, que lo recibe al llegar y queda arriba al bajar.
  alCerrar() {
    if (this.altura !== null) scrollTo({ top: this.altura, behavior: 'instant' });
    const origen = this.origen;
    this.origen = null;
    const ahora = document.activeElement;
    const perdido = !ahora || ahora === document.body || this.dialogo.contains(ahora);
    if (origen && origen !== document.body && perdido) enfocarElContenido();
    else if (this.seVeia && !perdido && ahora === origen && ahora instanceof HTMLElement) aLaVista(ahora);
    this.cerrado.emit();
  }

  alApretar(evento: PointerEvent) {
    evento.stopPropagation();
    this.apretadoFuera = evento.target === this.dialogo;
  }

  // El clic en el hueco tiene como destino el propio diálogo, y empezó en él.
  alPulsar(evento: MouseEvent) {
    evento.stopPropagation();
    const fuera = evento.target === this.dialogo && this.apretadoFuera;
    this.apretadoFuera = false;
    if (!fuera) return;
    this.fuera.emit();
    if (this.cerrarFuera()) this.cerrar();
  }
}
