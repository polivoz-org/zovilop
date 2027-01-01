import { ApplicationRef, Injectable, inject, signal } from '@angular/core';

// Impresión de las tablas por tramos: mientras se imprime, `enCurso` es `true`
// y cada tabla muestra todas sus filas; al acabar, vuelve a su tramo.
//
// El navegador compone las hojas al terminar `beforeprint`, así que las filas
// se ponen ahí, con una detección de cambios inmediata (`tick`).
@Injectable({ providedIn: 'root' })
export class Impresion {
  readonly enCurso = signal(false);

  constructor() {
    const app = inject(ApplicationRef);
    window.addEventListener('beforeprint', () => { this.enCurso.set(true); app.tick(); });
    window.addEventListener('afterprint', () => this.enCurso.set(false));
  }

  // Hasta dónde llega una tabla por tramos: su tramo en pantalla, entera en papel.
  tope(limite: number): number {
    return this.enCurso() ? Infinity : limite;
  }

  // Y desde dónde: en papel, desde la primera fila, aunque en pantalla aún
  // suban los tramos de encima (`pintarDesdeSuTramo`).
  inicio(desde: number): number {
    return this.enCurso() ? 0 : desde;
  }
}
