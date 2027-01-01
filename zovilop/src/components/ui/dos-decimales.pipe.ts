import { Pipe, PipeTransform } from '@angular/core';
import { dosDecimales } from '../../services/cifras';

// `dosDecimales` en las plantillas: la misma cifra que los documentos y que
// las pantallas que la escriben desde su clase.
@Pipe({ name: 'dosDecimales' })
export class DosDecimalesPipe implements PipeTransform {
  readonly transform = dosDecimales;
}
