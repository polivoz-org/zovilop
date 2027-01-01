import { Pipe, PipeTransform } from '@angular/core';
import { conMillares } from '../../services/cifras';

// `conMillares` en las plantillas: las cifras que pueden pasar de cuatro
// dígitos, como los topes del marco, se escriben como las de `unidad`.
@Pipe({ name: 'conMillares' })
export class ConMillaresPipe implements PipeTransform {
  readonly transform = conMillares;
}
