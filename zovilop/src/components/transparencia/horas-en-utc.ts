// Lo que separa la hora UTC, en la que fechan los documentos y sus tablas, de
// la hora del comicio, en la que las salas dan sus plazos. Lo dicen en su
// recuento las dos tablas con «Fecha (UTC)» y «Hora (UTC)», el libro de
// Comparaciones y el registro (`horasEnUTC`). Va con Transparencia, que se
// carga aparte, y no en `calendario.ts`, que va en el paquete inicial.
import { fechaLegible, lectorDeZona, horaLocalComoUTC } from '../../services/calendario.ts';
import type { CalendarioComicio } from '../../services/calendario.ts';
import { unidadEnLetra } from '../../services/cifras.ts';

type ConSuZona = Pick<CalendarioComicio, 'huso' | 'limites' | 'desfases'>;

// Un instante con lo que su zona va por delante de UTC, en segundos.
interface Medido { readonly t: number; readonly desfase: number }

// Dice la diferencia de los instantes medidos, que van en orden: la de todos o,
// si cruzan cambios de hora, cada una hasta el día del cambio, en la hora del
// comicio, y la última desde entonces. El instante de cada cambio se busca al
// minuto entre los dos medidos que lo rodean.
function laDiferencia(huso: string, medidos: readonly Medido[]): string {
  const zona = 'la del comicio';
  const cuanto = (segundos: number): string => {
    if (segundos === 0) return 'la misma';
    const minutos = Math.abs(Math.round(segundos / 60));
    const horas = unidadEnLetra(Math.floor(minutos / 60), 'hora', 'horas', 'femenino'), sueltos = minutos % 60;
    const cifra = sueltos ? `${horas} y ${unidadEnLetra(sueltos, 'minuto', 'minutos')}` : horas.replace(/ horas?$/, '');
    return `${cifra} ${segundos > 0 ? 'menos' : 'más'}`;
  };
  const lector = lectorDeZona(huso);
  // El desfase al empezar un minuto, contado en minutos desde 1970: la hora
  // local se lee al segundo, y un instante con milésimas daría un desfase con
  // decimales, distinto de todos.
  const desfaseEn = (minuto: number) => (horaLocalComoUTC(lector, minuto * 60_000) - minuto * 60_000) / 1000;
  // Cada desfase que sigue a otro distinto, con el día en que empieza: el del
  // primer minuto con él. Un cambio de hora cae en un minuto entero, así que
  // el minuto de cada instante medido tiene su mismo desfase.
  const cambios: { desfase: number; dia: string }[] = [];
  for (let i = 1; i < medidos.length; i++) {
    const vigente = medidos[i - 1].desfase;
    if (medidos[i].desfase === vigente) continue;
    let antes = Math.floor(medidos[i - 1].t / 60_000), despues = Math.ceil(medidos[i].t / 60_000);
    while (despues - antes > 1) {
      const medio = antes + Math.floor((despues - antes) / 2);
      if (desfaseEn(medio) === vigente) antes = medio; else despues = medio;
    }
    cambios.push({ desfase: medidos[i].desfase, dia: fechaLegible(new Date(horaLocalComoUTC(lector, despues * 60_000)).toISOString().slice(0, 10)) });
  }
  const primero = medidos[0]?.desfase ?? 0;
  if (!cambios.length) return `${cuanto(primero)} que ${zona}`;
  // «una menos que la del comicio hasta el 29/03/2026, y dos menos desde
  // entonces»; con dos cambios, el de en medio sin la zona: «…, una menos
  // hasta el 28/03/2027, y dos menos desde entonces».
  const tramos = [`${cuanto(primero)} que ${zona} hasta el ${cambios[0].dia}`];
  for (let i = 1; i < cambios.length; i++) tramos.push(`${cuanto(cambios[i - 1].desfase)} hasta el ${cambios[i].dia}`);
  return `${tramos.join(', ')}, y ${cuanto(cambios[cambios.length - 1].desfase)} desde entonces`;
}

/**
 * La diferencia, para la nota que empieza «Horas en UTC:»: «una menos que la
 * del comicio». Si cruza un cambio de hora, las dos, con el día del cambio en
 * la hora del comicio: «una menos que la del comicio hasta el 29/03/2026, y dos
 * menos desde entonces». La zona no se nombra: la dan los plazos de las salas,
 * y en el teléfono la nota cabe en su renglón. Se mide del inicio del comicio
 * al cierre de la votación, en sus fronteras (`desfases`), que encierran todas
 * las filas del libro.
 */
export function diferenciaConUTC(c: ConSuZona): string {
  return laDiferencia(c.huso, c.limites.map((limite, i) => ({ t: Date.parse(limite), desfase: c.desfases[i] })));
}

/**
 * La misma diferencia, medida en las horas que lleva un documento cuyas filas
 * no caben en el calendario del comicio: el registro, que lleva las actas de
 * la casa desde su despliegue. Con todos los cambios de hora que crucen, cada
 * diferencia hasta el día del siguiente: «dos menos que la del comicio hasta
 * el 25/10/2026, una menos hasta el 28/03/2027, y dos menos desde entonces».
 */
export function diferenciaEnLasHoras(huso: string, instantes: readonly number[]): string {
  const lector = lectorDeZona(huso);
  // En su orden, y medido cada minuto una sola vez: los cambios de hora caen en
  // minutos enteros.
  const minutos = [...new Set(instantes.map(t => Math.floor(t / 60_000)))].sort((a, b) => a - b);
  return laDiferencia(huso, minutos.map(m => {
    const t = m * 60_000;
    return { t, desfase: (horaLocalComoUTC(lector, t) - t) / 1000 };
  }));
}

// Para el recuento de cada tabla: « Horas en UTC: una menos que la del
// comicio.», con su espacio delante; o nada, sin calendario. Se mide en las
// horas de sus filas, si se dan porque no caben en el calendario
// (`diferenciaEnLasHoras`); si no, en el calendario.
export const horasEnUTC = (calendario: ConSuZona | null, horas: readonly number[] = []): string =>
  !calendario ? ''
    : ` Horas en UTC: ${horas.length ? diferenciaEnLasHoras(calendario.huso, horas) : diferenciaConUTC(calendario)}.`;
