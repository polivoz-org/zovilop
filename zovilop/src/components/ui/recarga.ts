import { Injectable, inject } from '@angular/core';
import { Location } from '@angular/common';

// Recargar la pestaña desde arriba, sin la posición ni el retrato de la entrada
// anterior (`historial.ts`): en la ruta que se pida o, sin ella, en la misma
// dirección. La dirección la escribe el enrutador (`Location`), con la
// estrategia que fija `main.ts`, y no quien recarga: así nadie más sabe que va
// tras la almohadilla.
//
// La piden los actos que sustituyen lo guardado (`reiniciarDemo`,
// `cargarSesion`), que han de arrancar de nuevo con ello, y los avisos de una
// pantalla que no llegó o que falló.
@Injectable({ providedIn: 'root' })
export class Recarga {
  private readonly direcciones = inject(Location);

  deCero(ruta?: string) {
    history.replaceState(null, '', ruta === undefined ? undefined : this.direcciones.prepareExternalUrl(ruta));
    location.reload();
  }
}
