import { Directive, input } from '@angular/core';
import { cabeEnUnaLinea } from '../../services/texto';
import { grafemasDe } from '../../services/nucleo';

// El tope de largo de un campo de una línea, contado como lo cuenta el servicio
// que lo guarda (`cabeEnUnaLinea`): en caracteres y en una línea.
// `maxlength` cuenta unidades de UTF-16: un emoji valdría dos y el último no
// entraría, sin aviso, aunque el servicio lo admitiera; una tilde suelta,
// pegada de otro sitio, contaría una más.
//
// Como `maxlength`, no deja escribir de más, y de lo pegado entra lo que cabe
// en signos enteros: ni media bandera ni media familia.
//
// Lo que compone un método de entrada (el teclado del teléfono compone así cada
// palabra) no se corta a medias: al terminar, se quita lo que no cabe de lo
// último compuesto. `data-largo` publica el tope.
@Directive({
  selector: 'input[zvLargo]',
  host: { '[attr.data-largo]': 'zvLargo()', '(beforeinput)': 'alInsertar($event)', '(compositionend)': 'alComponer($event)' }
})
export class LargoDirective {
  readonly zvLargo = input.required<number>();

  private cabe(texto: string): boolean {
    return cabeEnUnaLinea(texto, this.zvLargo());
  }

  alInsertar(evento: InputEvent) {
    if (!evento.inputType.startsWith('insert') || evento.isComposing || evento.inputType.includes('Composition')) return;
    const campo = evento.target as HTMLInputElement;
    // Un campo de una línea no guarda saltos: al pegar, el navegador quita los
    // del final y cambia cada uno de los demás por un espacio.
    const datos = (evento.data ?? evento.dataTransfer?.getData('text/plain') ?? '')
      .replace(/(?<![\r\n])[\r\n]+$/, '').replace(/\r\n|[\r\n]/g, ' ');
    const desde = campo.selectionStart ?? campo.value.length, hasta = campo.selectionEnd ?? desde;
    const con = (texto: string) => this.cabe(campo.value.slice(0, desde) + texto + campo.value.slice(hasta));
    if (con(datos)) return;
    evento.preventDefault();
    // Lo más largo de lo pegado que cabe, en signos enteros (`grafemasDe`): de
    // una bandera con sitio para una letra, nada, y no una letra recuadrada.
    // Con un signo más el largo nunca baja, así que basta partir por la mitad.
    const letras = grafemasDe(datos.normalize('NFC'));
    let [si, no] = [0, letras.length];
    while (no - si > 1) {
      const medio = (si + no) >> 1;
      if (con(letras.slice(0, medio).join(''))) si = medio; else no = medio;
    }
    if (!si) return;
    const entra = letras.slice(0, si).join('');
    campo.setRangeText(entra, desde, hasta, 'end');
    // Como lo escrito: el modelo del campo lo lee del evento.
    campo.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: evento.inputType, data: entra }));
  }

  // Terminada la composición, lo que sobra se quita de justo antes del cursor:
  // de lo compuesto, que trae el evento, y no de lo que ya estaba. El `input`
  // lleva el recorte al modelo, que lo lee espere o no al final de la
  // composición: si espera, lee el campo ya recortado.
  alComponer(evento: CompositionEvent) {
    const campo = evento.target as HTMLInputElement;
    if (this.cabe(campo.value)) return;
    const fin = campo.selectionEnd ?? campo.value.length;
    const antes = [...campo.value.slice(0, fin)], despues = campo.value.slice(fin);
    const tope = Math.max(0, antes.length - [...(evento.data ?? '')].length);
    let n = antes.length;
    while (n > tope && !this.cabe(antes.slice(0, n).join('') + despues)) n--;
    if (n === antes.length) return;
    campo.setRangeText('', antes.slice(0, n).join('').length, fin, 'end');
    campo.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
  }
}
