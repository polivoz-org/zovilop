import { Pipe, PipeTransform } from '@angular/core';
import { unidad } from '../../services/cifras';

// `unidad` en las plantillas: la cifra con su nombre en el número que le toca
// («1 voto», «2 votos»), como la escriben las pantallas desde su clase.
@Pipe({ name: 'unidad' })
export class UnidadPipe implements PipeTransform {
  readonly transform = unidad;
}
