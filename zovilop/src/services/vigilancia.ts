// Reglas del deber de vigilancia del Técnico: qué casas necesitan atención, por
// qué y cuándo se puede decir.
//
// Sin Angular: el servicio reúne los hechos de cada comicio y este módulo
// decide. Hace visible el comicio que se apaga sin aviso (pocas contribuciones,
// sin Gestor o sin un Anfitrión que pueda actuar).
//
// Es información, no autoridad, y respeta el sellado: la inviabilidad se da
// como aviso, sin recuento. La participación solo se da en Clasificación,
// porque antes sería un resultado parcial: por eso entra como función. Las
// incidencias de la casa se dicen desde que se despliega y mientras duren; las
// del comicio, desde la fase que las convierte en problema hasta que se cumple
// su olvido programado.
import { antesDe, comparacionesDeQuienFirma, conListaCongelada } from './reglas.ts';
import type { Fase } from './reglas.ts';
import type { DiagnosticoDelComicio, MotivoIncidencia } from './tipos.ts';

interface HechosDeUnComicio {
  fase: Fase;
  // Los roles de confianza son de la casa: se buscan en su censo, no en el del
  // comicio, que deja fuera a quien tiene un vínculo ajeno a su ámbito.
  hayAnfitrion: boolean;
  // Y si ya activó su cuenta: el fundador nace con su código por entregar, y
  // hasta activarla no administra la casa (`comicios.ts`) ni coteja (`alta.ts`).
  anfitrionActivado: boolean;
  hayGestor: boolean;
  // Y si alguno ya coteja: hasta activar su cuenta, un Gestor no coteja
  // (`gestorQueCoteja`), y la cola sigue siendo de su Anfitrión.
  gestorQueCoteja: boolean;
  // Las cuentas de su censo con voto (`tieneVoto`); concluido, las que lo
  // tenían al cierre, aunque alguna se haya ido después.
  verificadas: number;
  // Las contribuciones vigentes, sin las que retiró un olvido, y los votos
  // emitidos; concluido, los del cierre (su liquidación), que un olvido
  // posterior ya no mueve.
  vigentes: number;
  votos: number;
  umbral: number;       // el de participación del comicio
  // Si ya cumplió su olvido programado: concluido, y pasados los días
  // prometidos desde el cierre, no publica nada.
  olvidoCumplido: boolean;
}

// Lo que se dice de un comicio, sin decir aún de quién es ni cuándo vence su
// fase, y sin contar aún sus incidencias, que son sus motivos
// (`motivosDeIncidencia`).
type Diagnostico = Omit<DiagnosticoDelComicio, 'id' | 'nombre' | 'comicio' | 'vence'>;
type Hallazgos = Omit<Diagnostico, 'incidencias'>;

export function diagnosticar(h: HechosDeUnComicio,
  participacion: () => { pct: number; alcanzaElUmbral: boolean }): Diagnostico {
  const listaCongelada = conListaCongelada(h.fase);
  // No debería darse: nadie quita el puesto a un Anfitrión sin nombrar a otro
  // (`sin-relevo`), ni el olvido alcanza a quien lo ocupa. Se vigila por si lo
  // trajera una sesión cargada: el Técnico, que nombra a otro, lo vería primero.
  const sinAnfitrion = !h.hayAnfitrion;
  // Lo hay, pero aún no puede actuar: le falta el código que le entrega quien
  // despliega la casa.
  const anfitrionSinActivar = h.hayAnfitrion && !h.anfitrionActivado;
  const sinGestor = !h.gestorQueCoteja;
  // Las tres que siguen son del comicio, y ya no tienen remedio cuando cumple
  // su olvido programado: la casa las tuvo a la vista esos días, y el parte deja
  // de decirlas. Las de arriba son de la casa, y el remedio sigue a su alcance.
  const vigente = !h.olvidoCumplido;
  // Durante el Registro y la Verificación el censo aún se está formando. Desde
  // la Publicación, el umbral es el de la lista: cada contribución pide un
  // firmante distinto con voto, y con menos cuentas que las contribuciones que
  // hacen viable una lista (tres) el comicio no llega a votarse aunque firmen
  // todas. Se dice cuando el cotejo aún puede remediarlo, sin esperar a que se
  // congele, y no con votos ya dados: la lista llegó a las tres, y si el censo
  // ya no llega es por un olvido, que no los deshace.
  const censoInsuficiente = vigente && !antesDe(h.fase, 'Publicación') && comparacionesDeQuienFirma(h.verificadas) === 0 && h.votos === 0;
  // Solo con la lista congelada y sin ningún voto. El umbral es el del techo,
  // no «al menos dos»: con dos vigentes, quien firma una no tiene pareja ajena,
  // el techo común cae a cero y nadie votará, tanto si la lista se congeló así
  // como si la dejó así un olvido. Con votos ya dados no lo es, porque un
  // olvido no los deshace. Sin este aviso, su cierre se atribuiría a la
  // participación.
  const comicioInviable = vigente && listaCongelada && comparacionesDeQuienFirma(h.vigentes) === 0 && h.votos === 0;
  // El mismo veredicto que publica Referentes, no otra comparación. Un comicio
  // inviable no lleva esta incidencia: nadie pudo votar, y su aviso ya lo
  // dice. La cifra se da igual.
  const p = vigente && h.fase === 'Clasificación' ? participacion() : null;
  const participacionBaja = p !== null && !p.alcanzaElUmbral && !comicioInviable;
  const hallazgos: Hallazgos = {
    fase: h.fase,
    sinAnfitrion,
    anfitrionSinActivar,
    sinGestor,
    gestorSinActivar: sinGestor && h.hayGestor,
    censoInsuficiente,
    comicioInviable,
    participacionBaja,
    participacionPct: p ? p.pct : null,
    umbral: h.umbral
  };
  return { ...hallazgos, incidencias: motivosDeIncidencia(hallazgos).length };
}

// Vocabulario de las incidencias para la tabla de Espacios y el parte de guardia:
// una por cada hallazgo, y el diagnóstico las cuenta.
export function motivosDeIncidencia(d: Hallazgos): MotivoIncidencia[] {
  const m: MotivoIncidencia[] = [];
  if (d.sinAnfitrion) m.push({ etiqueta: 'Sin Anfitrión', grave: true, porque: 'Nadie puede configurar el comicio' });
  // Antes del Registro no llega ningún alta, y el código se puede entregar a
  // tiempo; desde él, las altas esperan sin que nadie las coteje.
  if (d.anfitrionSinActivar) m.push({ etiqueta: 'Anfitrión sin activar', grave: d.fase !== 'Programado',
    porque: 'Hasta que active su cuenta con el código que le entrega un Técnico, no configura el comicio, no nombra Gestores ni coteja altas' });
  // Sin un Gestor que coteje, coteja el Anfitrión si activó su cuenta; si no,
  // nadie. Si hay Gestor, pero aún no activó la suya, el motivo lo dice.
  const cotejaElAnfitrion = !d.sinAnfitrion && !d.anfitrionSinActivar;
  if (d.sinGestor) m.push({ etiqueta: d.gestorSinActivar ? 'Gestor sin activar' : 'Sin Gestor', grave: false,
    porque: d.gestorSinActivar
      ? `Ningún Gestor ha activado aún su cuenta: ${cotejaElAnfitrion ? 'solo su Anfitrión coteja las altas' : 'nadie puede cotejar las altas'}`
      : cotejaElAnfitrion ? 'Solo su Anfitrión coteja las altas' : 'Nadie puede cotejar las altas' });
  // En la Publicación el censo aún no se ha fijado y se coteja para él: el
  // aviso llega cuando aún tiene remedio. Fijado el censo, se dice en presente:
  // un olvido en plena Votación lo acorta, aunque se fijara con más.
  const sinTresFirmas = 'sin tres firmantes, la lista no llega a las tres contribuciones que hacen falta para votar';
  if (d.censoInsuficiente) m.push({ etiqueta: 'Censo corto', grave: false, porque: conListaCongelada(d.fase)
    ? `Su censo fijado tiene menos de tres cuentas con voto: ${sinTresFirmas}`
    : `El censo se fija al abrirse la Votación, y hoy tiene menos de tres cuentas que puedan votar: ${sinTresFirmas}` });
  if (d.comicioInviable) m.push({ etiqueta: 'Comicio inviable', grave: true, porque: 'Su lista congelada tiene menos de tres contribuciones vigentes: a quien firmó una no le quedan otras dos que comparar, y así no puede votar nadie' });
  if (d.participacionBaja) m.push({ etiqueta: `Participación del ${d.participacionPct} %, umbral del ${d.umbral} %`, grave: false, porque: 'La participación no alcanza el umbral del comicio' });
  return m;
}

// El parte de guardia: los comicios con incidencias, en el orden en que piden
// al Técnico que actúe. Primero, los de las casas que nadie administra: sin
// Anfitrión o con el suyo sin activar, aunque un Gestor coteje en ellas.
// Después, lo que aún tiene remedio: la falta de Gestor, y el censo corto
// mientras no se fija. Y al final, lo que ya no lo tiene: el censo corto ya
// fijado, el comicio inviable y la participación que no alcanzó su umbral.
// Cada comicio va con lo más urgente que pida, y dentro de cada grupo, primero
// el que vence antes (`vence`: el cambio de fase siguiente; sin él, al final)
// y, a igual plazo, el que pide más. Los mensajes sin leer, que no son de
// ningún comicio, los pone el Inicio delante del primero que ya no tiene
// remedio (`sinRemedio`).
export function parteDeGuardia<D extends Diagnostico & { vence?: number | null }>(diagnosticos: readonly D[]): (D & { motivos: MotivoIncidencia[]; sinRemedio: boolean })[] {
  const grupo = (d: D) => d.sinAnfitrion || d.anfitrionSinActivar ? 0
    : d.sinGestor || (d.censoInsuficiente && !conListaCongelada(d.fase)) ? 1 : 2;
  const vence = (d: D) => d.vence ?? Infinity;
  return diagnosticos
    .filter(d => d.incidencias > 0)
    .map(d => ({ ...d, motivos: motivosDeIncidencia(d), sinRemedio: grupo(d) === 2 }))
    .sort((a, b) => grupo(a) - grupo(b) || (vence(a) === vence(b) ? 0 : vence(a) - vence(b)) || b.incidencias - a.incidencias);
}
