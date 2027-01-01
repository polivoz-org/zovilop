import { ErrorHandler, Injectable, signal } from '@angular/core';

// Un error que nadie previó, fuera de la pantalla que no llega y del guardado
// que falla, que tienen su propio aviso: además de escribirlo en la consola,
// como hace Angular, lo apunta para que la raíz avise con «Recargar»
// (`app.component.ts`). Sin él, la pantalla quedaría como estuviera, quizá a
// medias, sin decir nada a quien la usa. Los oyentes globales de `main.ts`
// (`provideBrowserGlobalErrorListeners`) le traen también los errores sueltos y
// las promesas rechazadas que nadie atendió.
//
// No avisa de lo que no rompe nada: el bucle de ResizeObserver, que el
// navegador da como error y solo aplaza una medida al fotograma siguiente. Ni
// de lo ajeno: a los oyentes globales llegan también los errores de los guiones
// que meten en la página una extensión o el navegador de otra aplicación. La
// pila de un fallo propio pasa por algún guion de la DEMO. De uno ajeno, el
// navegador puede callar el error («Script error.», como Safari en el iPhone),
// y el que Angular escribe en su lugar lleva la pila de Angular: se conoce por
// su causa, que es el suceso.
@Injectable({ providedIn: 'root' })
export class FalloInesperado implements ErrorHandler {
  readonly hay = signal(false);

  handleError(error: unknown): void {
    console.error('ERROR', error);
    if (!inofensivo(error)) this.hay.set(true);
  }

  apartar() { this.hay.set(false); }
}

function inofensivo(error: unknown): boolean {
  const mensaje = error instanceof Error ? error.message : String(error);
  const pila = (error instanceof Error && !(error.cause instanceof ErrorEvent) && error.stack) || '';
  const propio = pila.split('\n').some(renglon => renglon.includes(location.origin) && /\.js\b/.test(renglon));
  return !propio || /ResizeObserver loop/.test(mensaje);
}
