import { Pipe, PipeTransform } from '@angular/core';
import { diaYHora } from '../../services/calendario';

// `diaYHora` en las plantillas: el día y la hora de un instante, como los
// escriben las pantallas desde su clase.
@Pipe({ name: 'diaYHora' })
export class DiaYHoraPipe implements PipeTransform {
  readonly transform = diaYHora;
}
