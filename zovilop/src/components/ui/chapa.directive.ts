import { Directive, computed, input } from '@angular/core';
import type { Fase } from '../../services/reglas';
import type { EstadoDelAlta } from '../../services/tipos';

// La chapa: el estado de algo (cuenta, comicio, contribución, aviso), junto a
// su nombre. Una sola palabra, si basta («Cotejada», «Votación»); si no, un
// sintagma: una ausencia, una cuenta o una fecha («Sin Gestor», «2 por
// cotejar», «Se abrirá el lun, 04/01»).
//
// El color es solo el estado: en curso, acento; hecho o verificado, éxito;
// pendiente, aviso; grave, peligro; cerrado o declinado, neutra; por venir,
// contorno. La fase de un comicio no tiene color propio: lo da su estado, y el
// texto la nombra. Además del color (WCAG 1.4.1), en curso lleva un punto, la
// cerrada su marca de hecho y por venir va hueca.
//
// Sobre `<span>`, o sobre `<button>` con `aria-pressed` cuando filtra.
// `data-chapa` dice el estado para la hoja de impresión y las comprobaciones.
export type EstadoDeChapa = 'en-curso' | 'cerrada' | 'por-venir' | 'verificada' | 'pendiente'
  | 'declinada' | 'codigo-emitido' | 'hecho' | 'referente' | 'aviso' | 'grave' | 'dato' | 'propia' | 'nuevo';

const ESTADOS: Record<EstadoDeChapa, string> = {
  'en-curso': 'chapa chapa-acento chapa-viva',
  'cerrada': 'chapa chapa-neutra chapa-hecha',
  'por-venir': 'chapa chapa-contorno',
  'verificada': 'chapa chapa-exito',
  'pendiente': 'chapa chapa-aviso',
  'declinada': 'chapa chapa-neutra',
  'codigo-emitido': 'chapa chapa-acento',
  'hecho': 'chapa chapa-exito',
  'referente': 'chapa chapa-exito',
  'aviso': 'chapa chapa-aviso',
  'grave': 'chapa chapa-peligro',
  'dato': 'chapa chapa-neutra',
  'propia': 'chapa chapa-acento',
  // Mensaje llegado desde la última visita: en el acento, como lo actual.
  'nuevo': 'chapa chapa-acento'
};

// El estado de la chapa de una fase: los cuatro tramos, en curso; la
// Clasificación, cerrada; Programado, por venir, como fuera de un comicio.
export function estadoDeFase(fase: Fase | null): EstadoDeChapa {
  if (fase === null || fase === 'Programado') return 'por-venir';
  if (fase === 'Clasificación') return 'cerrada';
  return 'en-curso';
}

// La chapa y el rótulo de cada estado de una cuenta: los mismos en Permisos,
// en la cola de Verificación y, salvo los dos que el perfil dice a su manera,
// en el perfil. Los nombres son los del vocabulario: quien coteja deja la
// cuenta «cotejada» al emitir su código, y su titular la deja «activada» al
// introducirlo. El estado guardado conserva su nombre (`VERIFICADA`).
export const CHAPA_DE_CUENTA: Readonly<Record<EstadoDelAlta, { chapa: EstadoDeChapa; rotulo: string }>> = {
  PENDIENTE: { chapa: 'pendiente', rotulo: 'Pendiente' },
  CODIGO_EMITIDO: { chapa: 'codigo-emitido', rotulo: 'Cotejada' },
  VERIFICADA: { chapa: 'verificada', rotulo: 'Activada' },
  RECHAZADA: { chapa: 'declinada', rotulo: 'Declinada' }
};

@Directive({
  selector: '[zvChapa]',
  host: {
    '[attr.data-chapa]': 'zvChapa()',
    '[class]': 'clases()'
  }
})
export class ChapaDirective {
  readonly zvChapa = input.required<EstadoDeChapa>();
  readonly clases = computed(() => ESTADOS[this.zvChapa()]);
}
