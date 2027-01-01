// El reloj de cada comicio: con qué instante se decide y se fecha lo que pasa
// en él.
//
// Son funciones de lo guardado (el calendario, lo que el libro y el registro
// llevan escrito, si el comicio vota, firma o concluyó), de la hora real y del
// día de la DEMO. La fachada reúne esos hechos y lee el reloj real ella misma,
// en cada acto: un reloj que se pudiera elegir dejaría elegir la hora del voto
// (`pruebas/comun.mjs`, `ATRASAR_DUELO`).
//
// Lo que se fecha no retrocede: el registro se lee por su ordinal, el correo
// por su hora y el libro, además, mide lo que pasa entre sus filas. Por eso
// casi todo aquí es «lo de la DEMO, o justo después de lo último escrito, si
// va por delante».
import { limiteDe, masDiasNaturales } from './calendario.ts';
import type { CalendarioComicio, Frontera } from './calendario.ts';
import type { Instante } from './reglas.ts';

// Una fila del libro, como la lee el reloj: cuándo se fechó y, si se escribió
// con el reloj real a la vista, cuándo fue (`escrita`). Lo sembrado no la lleva.
interface Fechada {
  readonly fechada: Instante;
  readonly escrita?: Instante;
}

// Lo último fechado de una lista, o -Infinity si no lleva nada.
const ultimaFecha = (filas: readonly { readonly fechada: Instante }[]): Instante =>
  filas.reduce((m, f) => Math.max(m, f.fechada), -Infinity);

// El presente de la DEMO: la hora real con el día movido `dias` días naturales
// (`masDiasNaturales`), o la hora real tal cual si el día no se ha movido
// (`null`). Con un cambio de hora por medio, el acto lleva la hora real y el
// día que dice la DEMO.
export function presenteDeLaDemo(real: Instante, dias: number | null): Instante {
  return dias === null ? real : masDiasNaturales(real, dias);
}

// La hora de un acto en un documento que no retrocede (el registro, el
// correo): la de la DEMO o, si el documento ya va por delante porque el día se
// movió atrás, justo después de lo último que lleva.
export function trasLoEscrito(demo: Instante, filas: readonly { readonly fechada: Instante }[]): Instante {
  return Math.max(demo, ultimaFecha(filas) + 1);
}

// El reloj de un comicio mientras corre: el de la DEMO o, si su libro ya va por
// delante, la hora de la última fila que escribió la DEMO más el tiempo real
// que ha pasado desde entonces. Lo que se anota va tras lo último: si decidiera
// el día de la DEMO, movido atrás, un voto cabría en plazo y quedaría fechado
// tras el cierre. Una fila sembrada, sin `escrita`, no adelanta nada.
export function enCurso(demo: Instante, real: Instante, ultima: Fechada | undefined): Instante {
  return ultima?.escrita === undefined ? demo : Math.max(demo, ultima.fechada + real - ultima.escrita);
}

// Lo que ya no se deshace en un comicio: si concluyó, si ya vota (un duelo
// servido) y si ya firma (una contribución en su lista), con las fronteras de
// su calendario y la hora con que su casa firmaría ahora un acta
// (`trasLoEscrito`).
interface SuelosDelComicio {
  readonly calendario: Pick<CalendarioComicio, 'limites'>;
  readonly concluido: boolean;
  readonly yaVota: boolean;
  readonly yaFirma: boolean;
  readonly firmaLaCasa: Instante;
}

// El instante en el calendario de un comicio: el que corre (`enCurso`), que no
// baja de una frontera que lo hecho dejó atrás. Uno que concluyó no baja de su
// cierre; uno que ya vota, de la apertura de su Votación; uno con
// contribuciones firmadas, de la de su Publicación. Y ninguno baja de esas
// fronteras, ni del cierre de su Registro, si el acta que su casa firmaría
// ahora lleva ya una hora posterior. Si no, un viaje atrás reabriría lo que
// esos actos cerraron: los documentos cambiarían en silencio, y lo que cupiera
// por el día de la DEMO quedaría firmado fuera de su plazo.
//
// A la víspera de su Registro sí vuelve: lo que cabe en ella cabe también en
// él. Y un suelo es fijo: la fase no avanza hasta que el día lo alcanza.
export function instanteEnElCalendario(corriendo: Instante, suelos: SuelosDelComicio): Instante {
  const suelo = (frontera: Frontera, hecho: boolean): Instante => {
    const limite = limiteDe(suelos.calendario, frontera);
    return hecho || suelos.firmaLaCasa >= limite ? limite : -Infinity;
  };
  return Math.max(corriendo, suelo('finRegistro', false), suelo('inicioPublicacion', suelos.yaFirma),
    suelo('finPublicacion', suelos.yaVota), suelo('finVotacion', suelos.concluido));
}

// La hora de nacimiento de un comicio, nunca antes que otro ya nacido en su
// casa (`convocados`): ordena los comicios de una casa, y un viaje atrás haría
// pasar por antiguo al que acaba de nacer.
export function horaDeNacimiento(desde: Instante, convocados: readonly Instante[]): Instante {
  return Math.max(desde, convocados.reduce((m, c) => Math.max(m, c), -Infinity) + 1);
}
