import type { PolivozService } from '../../services/polivoz.service';
import { conListaCongelada } from '../../services/reglas';

// Hasta cuándo cuenta cotejar las altas, y por qué, según la fase: antes de
// abrirse la Votación, lo cotejado entra en el censo de este comicio si su
// ámbito lo alcanza; después, cuenta para los que abran la suya más tarde,
// salvo el alta de quien ya figura en él.
interface PlazoDelCotejo {
  plazo: string;
  explica: string;
}

// El acto, el mismo en el Inicio del Gestor y en el del Anfitrión que coteja en
// su lugar, y lo que se confirma con él.
export const COTEJAR_LAS_ALTAS = { texto: 'Cotejar las altas', ruta: '/verificacion' };
export const QUE_SE_COTEJA = 'que cada cuenta es de una persona real de la casa, con su vínculo';

// Sin decir «los siguientes»: otro comicio de la casa puede estar ya en
// marcha, y hasta que abra su Votación le entra lo que se coteje hoy.
export const YA_FIJADO = 'El censo de este comicio ya se publicó: lo que cotejes ahora cuenta para los comicios de la casa que abran después su Votación.';

// Por qué se coteja, en cualquier fase.
const COTEJO = 'El cotejo asegura que cada voto tiene detrás a una persona real de la casa.';

export function plazoDelCotejo(s: PolivozService): PlazoDelCotejo {
  const fase = s.fase();
  if (conListaCongelada(fase)) {
    // Salvo quien ya figura en ese censo y vuelve a la cola sin código
    // (`colaEnElCensoFijado`): con otro, aún vota en este, hasta el cierre, si
    // llega a votarse.
    const dentro = fase === 'Votación' && !s.sinVotacion() ? s.colaEnElCensoFijado() : [];
    const plazo = !dentro.length ? YA_FIJADO : `${YA_FIJADO} ${dentro.length === 1
      ? `${dentro[0]} ya figura en él: con un código nuevo, también vota en este`
      : `Ya figuran en él ${dentro.length} personas de la cola: con un código nuevo, también votan en este`}. La votación se cerrará el ${s.plazoDelHito('finVotacion')}.`;
    return { plazo, explica: COTEJO };
  }
  // Con un ámbito ceñido a unos vínculos, o con excepciones, no toda alta
  // cotejada entra en el censo de este comicio.
  const a = s.ambitoDe(s.comicioActivo());
  const restringido = a.vinculos !== null || a.incluidos.length > 0 || a.excluidos.length > 0;
  return {
    plazo: fase === 'Programado'
      ? `El comicio empezará el ${s.momentoDelHito('inicio')}, con la fase de Registro.`
      : `La Votación se abrirá el ${s.plazoDelHito('finPublicacion')}.`,
    explica: restringido
      ? `Lo que cotejes antes de que se abra la Votación entra en el censo de este comicio si su ámbito lo alcanza. Si no, cuenta para los comicios de la casa que lo alcancen. ${COTEJO}`
      : `Lo que cotejes antes de que se abra la Votación entra en el censo de este comicio. ${COTEJO}`
  };
}
