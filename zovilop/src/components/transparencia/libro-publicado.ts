// El libro de Comparaciones como lo lee quien lo descarga: sus filas y lo que
// dice su cabecera, sacados del archivo, y las reglas que se recuentan sobre
// él. Transparencia lo pinta así, del mismo texto que ofrece descargar y cuya
// huella enseña: lo que alguien compruebe en la pantalla (sus votos, el
// recuento, la semilla) es lo que circula, y no otra respuesta del servicio.
// Lo que el libro no dice lo toma de los otros documentos publicados: de
// Contribuciones, quién firmó cada una; del censo, el número de cada persona, y
// del registro administrativo, cuándo se fue quien ejerció el olvido.
//
// Sin Angular: lo leen también las comprobaciones.
import { celdaLeida, eslabonDe, esHuella, hojaDeLaFila, lineaDeCabecera } from '../../services/nucleo.ts';
import { cifraDe, EN_LA_CABECERA, lineaDelLibro, PUBLICADA_AL_CIERRE } from '../../services/cabecera.ts';
import { leerActaDelOlvido } from '../../services/actas.ts';
import { numerarElCenso } from '../../services/congelacion.ts';
import { ACTA_ANULADA, ESPERA_VOTO_MS, LEE_EL_EMPAREJAMIENTO, LEE_EL_VOTO } from '../../services/reglas.ts';
import { IDENTIDAD_OLVIDADA } from '../../services/tipos.ts';

// Un documento en CSV, como lo escribe `csvDe`: campos entre comillas, con la
// comilla doblada dentro, una fila por renglón y la primera con los nombres de
// las columnas. Las líneas de la cabecera (`lineaDeCabecera`) empiezan por
// una almohadilla fuera de comillas, y se devuelven aparte, con su frase. Los
// apóstrofos que desarman una celda se quitan (`celdaLeida`): queda lo firmado.
export function leerDocumento(csv: string): { cabecera: string[]; columnas: string[]; filas: string[][] } {
  const cabecera: string[] = [], renglones: string[][] = [];
  let campo = '', fila: string[] = [], dentro = false, comentario = false;
  const cerrar = () => {
    fila.push(celdaLeida(campo));
    if (comentario) cabecera.push(fila.slice(1).join(','));
    else if (fila.some(c => c !== '')) renglones.push(fila);
    campo = ''; fila = []; comentario = false;
  };
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (dentro) {
      if (c !== '"') campo += c;
      else if (csv[i + 1] === '"') { campo += '"'; i++; }
      else dentro = false;
    } else if (c === '"') dentro = true;
    else if (c === '#' && campo === '' && !fila.length) comentario = true;
    else if (c === ',') { fila.push(celdaLeida(campo)); campo = ''; }
    else if (c === '\n') cerrar();
    else if (c !== '\r') campo += c;
  }
  if (campo !== '' || fila.length) cerrar();
  const [columnas = [], ...filas] = renglones;
  return { cabecera, columnas, filas };
}

// Las filas de un documento por el nombre de su columna.
const porColumnas = (csv: string): Record<string, string>[] => {
  const { columnas, filas } = leerDocumento(csv);
  return filas.map(f => Object.fromEntries(columnas.map((c, i) => [c, f[i] ?? ''])));
};

// El instante de una fecha y una hora de un documento sellado, que van en
// UTC (`fechaDelDocumento`, `horaDelDocumento`), o NaN.
export function instanteDelDocumento(fecha: string, hora: string): number {
  const f = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(fecha), h = /^(\d{2}):(\d{2}):(\d{2})$/.exec(hora);
  return f && h ? Date.UTC(+f[3], +f[2] - 1, +f[1], +h[1], +h[2], +h[3]) : NaN;
}

// Una fila del libro:
//   - su ID y su instante, al segundo;
//   - quién la firma, por su número del censo;
//   - el par que une el voto con su emparejamiento;
//   - su acto, leído de su prosa (`textoDelActo`);
//   - su hoja y su eslabón, con las celdas sobre las que se rehacen: todas
//     menos el ID, la hoja y el eslabón, como se leen, con la sal.
type ActoPublicado =
  | { tipo: 'emparejamiento'; contendientes: [string, string] }
  | { tipo: 'voto'; gana: string }
  | { tipo: 'anulado' };
export type FilaPublicada = ActoPublicado & {
  id: number; instante: number; votante: string; par: string; hoja: string; eslabon: string; celdas: string[];
};

// Un tramo del techo de votos, como lo dice la cabecera: desde qué instante
// rige (ninguno: desde la apertura de la Votación), cuál es y con cuántas
// contribuciones vigentes.
interface TramoPublicado { desde: number | null; techo: number; vigentes: number }

// Un sello del registro administrativo, como lo dice la cabecera: cuántas
// actas llevaba y el eslabón de la última.
interface SelloPublicado { actas: number; eslabon: string }

export interface LibroPublicado {
  filas: FilaPublicada[];
  // Lo que dice la cabecera: la semilla, la huella que la comprometía, el
  // acta del registro que la cita y su instante, la huella de la lista
  // congelada, la cadencia de los pesos y el techo que rigió. Lo que no diga,
  // vacío (el instante, NaN).
  semilla: string;
  huellaDeLaSemilla: string;
  actaDeLaSemilla: number;
  instanteDeLaSemilla: number;
  lista: string;
  m: number;
  techos: TramoPublicado[];
  // Y cuándo se abrió y se cerró la Votación, la huella del censo congelado,
  // las entradas de la cadencia y los dos sellos del registro.
  votacion: { abre: number; cierra: number } | null;
  censo: string;
  encuentros: { vigentes: number; previstos: number; personas: number; techo: number } | null;
  sellos: { votacion: SelloPublicado | null; cierre: SelloPublicado | null };
}

// El instante que cita la cabecera, «DD/MM/AAAA HH:MM:SS UTC», o NaN.
const instanteCitado = (cuando: string): number => {
  const partes = /^(\S+) (\S+) UTC$/.exec(cuando);
  return partes ? instanteDelDocumento(partes[1], partes[2]) : NaN;
};

export function leerLibro(csv: string): LibroPublicado {
  const { cabecera, columnas, filas } = leerDocumento(csv);
  const columna = (nombre: string) => columnas.indexOf(nombre);
  const [cId, cFecha, cHora, cAccion, cVotante, cPar, cSal, cHoja, cEslabon] =
    ['ID', 'Fecha (UTC)', 'Hora (UTC)', 'Acción', 'Votante', 'Par', 'Sal', 'Hoja', 'Eslabón'].map(columna);
  const leidas: FilaPublicada[] = filas.map(f => {
    const accion = f[cAccion] ?? '', vs = LEE_EL_EMPAREJAMIENTO.exec(accion), gana = LEE_EL_VOTO.exec(accion);
    const acto: ActoPublicado = vs ? { tipo: 'emparejamiento', contendientes: [vs[1], vs[2]] }
      : gana ? { tipo: 'voto', gana: gana[1] } : { tipo: 'anulado' };
    return { ...acto, id: Number(f[cId]), instante: instanteDelDocumento(f[cFecha] ?? '', f[cHora] ?? ''),
      votante: f[cVotante] ?? '', par: f[cPar] ?? '', hoja: f[cHoja] ?? '', eslabon: f[cEslabon] ?? '',
      celdas: [cFecha, cHora, cAccion, cVotante, cPar, cSal].map(c => f[c] ?? '') };
  });
  const dice = (que: RegExp) => cabecera.map(l => que.exec(l)).find(Boolean) ?? null;
  // Los grupos, en el orden de los huecos de cada frase (`cabecera.ts`).
  const compromiso = dice(EN_LA_CABECERA.compromiso), techo = dice(EN_LA_CABECERA.techo), cadencia = dice(EN_LA_CABECERA.cadencia);
  const votacion = dice(EN_LA_CABECERA.votacion), encuentros = dice(EN_LA_CABECERA.encuentros);
  const techos: TramoPublicado[] = techo ? [{ desde: null, techo: Number(techo[1]), vigentes: cifraDe(techo[3]) }] : [];
  const sellos: LibroPublicado['sellos'] = { votacion: null, cierre: null };
  for (const l of cabecera) {
    const baja = EN_LA_CABECERA.baja.exec(l), sello = EN_LA_CABECERA.sello.exec(l);
    if (baja) techos.push({ desde: instanteDelDocumento(baja[2], baja[3]), techo: Number(baja[5]), vigentes: cifraDe(baja[4]) });
    if (sello) sellos[sello[2] === 'al abrirse la Votación' ? 'votacion' : 'cierre'] = { actas: cifraDe(sello[1]), eslabon: sello[3] };
  }
  return {
    filas: leidas,
    semilla: dice(EN_LA_CABECERA.semilla)?.[1] ?? '',
    huellaDeLaSemilla: compromiso?.[3] ?? '',
    actaDeLaSemilla: compromiso ? Number(compromiso[1]) : 0,
    instanteDeLaSemilla: instanteCitado(compromiso?.[2] ?? ''),
    lista: dice(EN_LA_CABECERA.lista)?.[1] ?? '',
    m: cadencia ? cifraDe(cadencia[1]) : 0,
    techos,
    votacion: votacion ? { abre: instanteCitado(votacion[1]), cierra: instanteCitado(votacion[2]) } : null,
    censo: dice(EN_LA_CABECERA.censo)?.[1] ?? '',
    encuentros: encuentros ? { vigentes: cifraDe(encuentros[1]), previstos: cifraDe(encuentros[2]), personas: cifraDe(encuentros[3]),
      techo: Number(encuentros[4]) } : null,
    sellos
  };
}

// El libro como se publicó al cierre, si desde entonces solo ha cambiado el
// nombre de la casa o el del comicio: con los nombres de entonces y sin lo que
// su cabecera añadió después.
export function libroDeEntonces(csv: string, { casa, comicio }: { casa: string; comicio: string }): string {
  const { cabecera } = leerDocumento(csv), deEntonces = cabecera.slice(1, cabecera.findIndex(l => l.startsWith(PUBLICADA_AL_CIERRE)));
  return [...[lineaDelLibro(comicio, casa), ...deEntonces].map(lineaDeCabecera), ...csv.split('\n').slice(cabecera.length)].join('\n');
}

// Una fila anulada como la deja un olvido (`libroTrasElOlvido`): con la frase
// de la anulación y sin sal. Cualquier otra prosa que no sea un emparejamiento
// ni un voto se lee como anulada, para no perderla, pero no la dejó un olvido.
const anuladaPorUnOlvido = (f: FilaPublicada): boolean =>
  f.tipo === 'anulado' && f.celdas[2] === ACTA_ANULADA && f.celdas[5] === '';

// La cadena del libro, rehecha sobre lo publicado: cuántas filas llevan una
// hoja que no sale de su sal, su acción y su par (`hojaDeLaFila`), o un eslabón
// que no sale del de la anterior, su fecha, su hora, su votante y su hoja
// (`eslabonDe`); la primera encadena con la huella de la lista congelada. La
// hoja de la anulada por un olvido no se rehace, porque su contenido y su sal
// ya no están: vale la que lleva si tiene la forma de una. Quién puede llevarla
// así lo dice el registro (`anulacionesDelLibro`). Su eslabón sí se rehace,
// como los demás. Una fila tocada rompe la cadena; si quien la tocó rehízo su
// hoja, su eslabón y los de después, cuadra, pero el acuse que guardó cada
// votante posterior ya no está en el libro (`llevaElAcuse`).
export function eslabonesRotos(libro: Pick<LibroPublicado, 'filas' | 'lista'>): number {
  let anterior = libro.lista, rotos = 0;
  for (const f of libro.filas) {
    const [fecha, hora, accion, votante, par, sal] = f.celdas;
    const daSuHoja = anuladaPorUnOlvido(f) ? esHuella(f.hoja) : f.hoja === hojaDeLaFila(sal, [accion, par]);
    if (!daSuHoja || f.eslabon !== eslabonDe(anterior, [fecha, hora, votante, f.hoja])) rotos++;
    anterior = f.eslabon;
  }
  return rotos;
}

// Cuántas filas de un documento encadenado no llevan en «ID» su puesto, o llevan
// una hora que no existe o que es anterior a la de la fila de antes. El ID no
// entra en la hoja ni en el eslabón, y por él se reconocen las filas que vio
// quien votó (`cotejarJustificantes`): con el de una de ellas, otra puesta a su
// nombre pasaría por vista.
export const fueraDeOrden = (filas: readonly { id: number | string; instante: number }[]): number =>
  filas.filter((f, i) => String(f.id) !== String(i + 1) || Number.isNaN(f.instante) || (i > 0 && f.instante < filas[i - 1].instante)).length;

// Si el libro lleva el acuse de un voto (`Acuse`): en la fila de su ID, su
// eslabón, y en ella, un voto de quien lo guardó (su número del censo). Con la
// cadena entera, esa fila y todas las anteriores siguen como estaban al votar.
// Anulada, no: el olvido solo anula las filas de quien se va, y quien se va
// pierde sus acuses.
export const llevaElAcuse = (libro: Pick<LibroPublicado, 'filas'>, acuse: { fila: number; eslabon: string },
  votante: string): boolean =>
  libro.filas.some(f => f.id === acuse.fila && f.eslabon === acuse.eslabon && f.tipo === 'voto' && f.votante === votante);

// Si el libro acaba como lo anotó un testigo del cierre (`Testigo`): con
// tantas filas, y la última con su eslabón. Con una fila de más, aunque se
// fechara antes del cierre, o con cualquier fila tocada, ya no acaba así.
export const acabaEnElTestigo = (libro: Pick<LibroPublicado, 'filas'>, testigo: { filas: number; eslabon: string }): boolean =>
  libro.filas.length === testigo.filas && (testigo.filas === 0 || libro.filas[testigo.filas - 1].eslabon === testigo.eslabon);

// Lo que el libro atribuye a un votante (su número del censo) y no cuadra con
// sus justificantes (`Justificante`):
//   - de más: las filas suyas que su dispositivo no vio, desde la primera que
//     vio, y las de antes que pasen de las que el libro ya le atribuía
//     entonces;
//   - tocadas: las que vio y ya no están como las vio (en su ID, a su nombre,
//     con su acción y con su eslabón), y las de antes que falten.
// La acción es lo que vio quien votaba: la pareja, en el orden en que se le
// enseñó, y la que eligió. Un voto escrito del revés desde el principio lleva
// el eslabón que se le dio, pero no la acción.
export function cotejarJustificantes(libro: Pick<LibroPublicado, 'filas'>, votante: string,
  justificante: { previas: number; filas: readonly { fila: number; accion: string; eslabon: string }[] }): { deMas: number; tocadas: number } {
  const suyas = libro.filas.filter(f => f.tipo !== 'anulado' && f.votante === votante);
  const vistas = new Set(justificante.filas.map(j => j.fila));
  const primera = Math.min(...vistas);
  const antes = suyas.filter(f => f.id < primera).length;
  const sinVer = suyas.filter(f => f.id > primera && !vistas.has(f.id)).length;
  const cambiadas = justificante.filas.filter(j =>
    !suyas.some(f => f.id === j.fila && f.celdas[2] === j.accion && f.eslabon === j.eslabon)).length;
  return { deMas: Math.max(0, antes - justificante.previas) + sinVer, tocadas: cambiadas + Math.max(0, justificante.previas - antes) };
}

// Un duelo por fila, como lo lee la tabla: el emparejamiento con su voto, por
// su par. Su número es el ID de su primera fila; su instante, el del
// emparejamiento; quien votó, por su número del censo. El anulado por un
// olvido no dice qué se comparó.
export interface DueloPublicado {
  n: number;
  par: string;
  fechada: number;
  votante: string;
  contendientes: string[];
  gana: string;
  anulada: boolean;
}

export function duelosDelLibro(filas: readonly FilaPublicada[]): DueloPublicado[] {
  const porPar = new Map<string, DueloPublicado>();
  for (const f of filas) {
    const duelo = porPar.get(f.par) ?? { n: f.id, par: f.par, fechada: f.instante, votante: f.votante, contendientes: [], gana: '', anulada: false };
    if (f.tipo === 'emparejamiento') { duelo.contendientes = [...f.contendientes]; duelo.fechada = f.instante; }
    else if (f.tipo === 'voto') duelo.gana = f.gana;
    else duelo.anulada = true;
    porPar.set(f.par, duelo);
  }
  return [...porPar.values()];
}

// Quién firmó cada contribución, por su número del censo, según el documento
// de Contribuciones.
export const autoriaDeLasContribuciones = (contribucionesCSV: string): Map<string, string> =>
  new Map(porColumnas(contribucionesCSV).map(f => [f['ID'], f['Firma']]));

// El número que da el censo publicado a un nombre: el de su primera fila, como
// lo busca el servicio (`indiceDelCenso`), o vacío.
export const numeroEnElCensoPublicado = (censoCSV: string, nombre: string): string =>
  porColumnas(censoCSV).find(f => f['Nombre y apellidos'] === nombre)?.['ID'] ?? '';
// Y el nombre que da a cada número, que es el de quien firma con él.
export const nombresDelCenso = (censoCSV: string): Map<string, string> =>
  new Map(porColumnas(censoCSV).map(f => [f['ID'], f['Nombre y apellidos']]));

// Las actas del olvido del registro administrativo, cada una con su puesto en
// él y su instante: las firma la identidad olvidada y dicen qué número tenía
// quien se fue en el censo de este comicio, si figuraba en él, y tras qué fila
// del libro se fue (`actaDelOlvido`); si no, ninguno y 0. Y las contribuciones
// de este comicio a las que tachó un nombre, por su número, con la huella de
// cómo quedan.
export interface OlvidoPublicado { acta: number; numero: string; fila: number; instante: number; contribuciones: ReadonlyMap<string, string> }
export function olvidosDelRegistro(registroCSV: string): OlvidoPublicado[] {
  return porColumnas(registroCSV).flatMap((acta, k) => {
    const olvido = acta['Actor'] === IDENTIDAD_OLVIDADA ? leerActaDelOlvido(acta['Acción'] ?? '') : null;
    return olvido ? [{ acta: k + 1, numero: olvido.numero ? String(olvido.numero) : '', fila: olvido.fila,
      instante: instanteDelDocumento(acta['Fecha (UTC)'] ?? '', acta['Hora (UTC)'] ?? ''),
      contribuciones: new Map([...olvido.contribuciones].map(([n, h]) => [String(n), h])) }] : [];
  });
}

// Cuántas filas del censo publicado no llevan el número que sale del barajado
// del censo ordenado por nombre (`numerarElCenso`), o no van en su orden. Solo
// vale con el censo que se congeló: un olvido tacha un nombre, y con él
// cambian el orden por nombre y la semilla del barajado.
export function numerosDelCensoQueNoSalen(censoCSV: string): number {
  const filas = porColumnas(censoCSV);
  const numeroDe = new Map(numerarElCenso(filas.map((f, k) => ({ id: k, nombre: f['Nombre y apellidos'] ?? '', vinculo: f['Vínculo'] ?? '' })))
    .map(u => [u.fila, String(u.numero)]));
  return filas.filter((f, k) => f['ID'] !== String(k + 1) || numeroDe.get(k) !== f['ID']).length;
}

// Lo que dejan los olvidos en el censo publicado, comparado con sus actas
// (`olvidosDelRegistro`). Un olvido deja la fila de quien se va en su sitio,
// con la identidad olvidada (`filaDelMiembro`), y su número en el acta; y
// tacha su nombre dentro de los vínculos que lo nombran:
//   - tachadas: los números de las filas con la identidad olvidada;
//   - sinActa: los de las tachadas sin un acta del olvido de su número;
//   - sinTachar: los números de un acta del olvido cuya fila no está tachada;
//   - rastro: si lleva alguno, en una fila o dentro de un vínculo.
// Un censo que ya no da su huella solo lo explica un olvido si lleva su rastro
// y cuadra con sus actas. Sin el censo de entonces no se sabe qué más cambió.
interface OlvidosEnElCenso { tachadas: string[]; sinActa: string[]; sinTachar: string[]; rastro: boolean }
export function olvidosEnElCenso(censoCSV: string, olvidos: readonly OlvidoPublicado[]): OlvidosEnElCenso {
  const filas = porColumnas(censoCSV);
  const tachadas = filas.filter(f => f['Nombre y apellidos'] === IDENTIDAD_OLVIDADA).map(f => f['ID']);
  const numeros = [...new Set(olvidos.flatMap(o => o.numero ? [o.numero] : []))];
  return {
    tachadas,
    sinActa: tachadas.filter(n => !numeros.includes(n)),
    sinTachar: numeros.filter(n => !tachadas.includes(n)),
    rastro: tachadas.length > 0 || filas.some(f => (f['Vínculo'] ?? '').includes(IDENTIDAD_OLVIDADA))
  };
}

// Las contribuciones que un olvido retiró, con la fila del libro tras la que se
// ejerció, que dice su acta en el registro administrativo: las que llevan en
// «Firma» el número del censo de quien se fue.
interface Retirada { fila: number; contribucion: string }
export function retiradasPorOlvido(registroCSV: string, contribucionesCSV: string): Retirada[] {
  const autoria = autoriaDeLasContribuciones(contribucionesCSV);
  return olvidosDelRegistro(registroCSV).flatMap(({ numero, fila }) => !numero ? []
    : [...autoria].filter(([, firma]) => firma === numero).map(([contribucion]) => ({ fila, contribucion })));
}

// Las filas del libro que solo un olvido explica, comparadas con sus actas
// (`olvidosDelRegistro`). Un olvido anula todas las filas de quien se va, que
// conservan su número del censo y su hora, no posterior a la de su acta
// (`#horaDelOlvido`), y van hasta la fila que dice su acta:
//   - explicadas: las anuladas así, con un acta del olvido de su número a la
//     misma hora o después, que se ejerció tras ellas;
//   - sinOlvido: las demás anuladas, o leídas como tales;
//   - sinAnular: las que siguen a nombre de un número cuyo olvido consta.
// Sin esto, quien quisiera borrar un voto lo daría por anulado: sin sal, su
// hoja no se rehace (`eslabonesRotos`), y la cadena seguiría cuadrando.
export function anulacionesDelLibro(filas: readonly FilaPublicada[], olvidos: readonly OlvidoPublicado[]):
  { explicadas: number; sinOlvido: number; sinAnular: number } {
  const olvidados = new Set(olvidos.flatMap(o => o.numero ? [o.numero] : []));
  let explicadas = 0, sinOlvido = 0, sinAnular = 0;
  for (const f of filas) {
    if (f.tipo !== 'anulado') {
      if (olvidados.has(f.votante)) sinAnular++;
    } else if (anuladaPorUnOlvido(f) && olvidos.some(o => !!o.numero && o.numero === f.votante && o.instante >= f.instante && f.id <= o.fila)) {
      explicadas++;
    } else sinOlvido++;
  }
  return { explicadas, sinOlvido, sinAnular };
}

// Los olvidos que no están en su sitio del libro: la fila que dice su acta no
// existe, o su hora no cae entre esa fila y la siguiente (`#horaDelOlvido`).
// Por esa fila se sabe desde dónde cambió el sorteo.
export const olvidosFueraDeSitio = (filas: readonly FilaPublicada[], olvidos: readonly OlvidoPublicado[]): number =>
  olvidos.filter(o => !!o.numero && (o.fila > filas.length
    || filas.some(f => f.id <= o.fila ? f.instante > o.instante : f.instante < o.instante))).length;

// Las reglas que el servicio aplica al servir y al votar, recontadas sobre lo
// publicado sin pasar por el motor que las aplica:
//   - ningún emparejamiento repetido para un mismo votante (§9.1), y nadie en
//     causa propia (divergencia «propia»);
//   - nadie por encima del techo que rigió al votar, ni con un duelo servido
//     tras agotarlo, que no podría votar;
//   - nadie con un duelo nuevo teniendo otro abierto, salvo que una retirada
//     invalidara el abierto;
//   - cada voto cierra un emparejamiento abierto de su votante, con su par,
//     una sola vez y por uno de sus dos contendientes, sin que una retirada lo
//     invalidara antes;
//   - y lo cierra treinta segundos después, o más (`ESPERA_VOTO_MS`): las
//     horas se publican truncadas al segundo, y truncar no acorta ninguna
//     espera por debajo de sus segundos enteros;
//   - ninguna fila antes de abrirse la Votación ni desde su cierre, como los
//     dice la cabecera (sin ellos, no se cuentan: `votacion` es null);
//   - y ningún emparejamiento en sus últimos treinta segundos: no se sirve un
//     duelo cuya espera no quepa antes del cierre (`cabeActoEnCalendario`), y
//     uno así sumaría visualizaciones a quien saliera en él sin que nadie
//     pudiera votarlo. Truncar la hora al segundo la adelanta: no acusa al que
//     se sirvió a tiempo;
//   - cada votante es un número del censo publicado (sin él, no se cuenta).
//
// Cada falta se cuenta por su fila. A igual segundo, se lee a favor de quien
// votó: el techo de antes del acta que lo bajó.
interface ReglasDelLibro {
  repetidos: number; propias: number; porEncimaDelTecho: number; agotados: number; abiertosALaVez: number;
  sinSuDuelo: number; sinEspera: number; fueraDeLaVotacion: number; servidosTarde: number; fueraDelCenso: number;
}

export function reglasDelLibro(libro: Pick<LibroPublicado, 'filas' | 'techos'> & Partial<Pick<LibroPublicado, 'votacion'>>,
  autoria: ReadonlyMap<string, string>, retiradas: readonly Retirada[],
  censo: ReadonlySet<string> | null = null): ReglasDelLibro {
  const juzgados = new Map<string, Set<string>>(), votos = new Map<string, number>();
  const abiertos = new Map<string, Map<string, readonly string[]>>();
  // Los emparejamientos que aún no ha cerrado un voto, por su par.
  const sinCerrar = new Map<string, FilaPublicada & { tipo: 'emparejamiento' }>();
  const sinEfecto = (par: readonly string[], fila: number) => retiradas.some(r => r.fila < fila && par.includes(r.contribucion));
  const techoEn = (instante: number) =>
    libro.techos.reduce<number>((t, tramo) => tramo.desde === null || tramo.desde < instante ? tramo.techo : t, Infinity);
  const ventana = libro.votacion ?? null;
  let repetidos = 0, propias = 0, porEncimaDelTecho = 0, agotados = 0, abiertosALaVez = 0;
  let sinSuDuelo = 0, sinEspera = 0, fueraDeLaVotacion = 0, servidosTarde = 0, fueraDelCenso = 0;
  for (const f of libro.filas) {
    if (ventana && !(f.instante >= ventana.abre && f.instante < ventana.cierra)) fueraDeLaVotacion++;
    else if (ventana && f.tipo === 'emparejamiento' && f.instante + ESPERA_VOTO_MS >= ventana.cierra) servidosTarde++;
    // Una fila anulada ya no es de nadie: no se busca en el censo.
    if (censo && f.tipo !== 'anulado' && !censo.has(f.votante)) fueraDelCenso++;
    if (f.tipo === 'emparejamiento') {
      const [a, b] = f.contendientes;
      if (autoria.get(a) === f.votante || autoria.get(b) === f.votante) propias++;
      if ((votos.get(f.votante) ?? 0) >= techoEn(f.instante)) agotados++;
      const servidos = juzgados.get(f.votante) ?? new Set<string>(), clave = [a, b].sort().join('|');
      if (servidos.has(clave)) repetidos++;
      juzgados.set(f.votante, servidos.add(clave));
      const suyos = abiertos.get(f.votante) ?? new Map<string, readonly string[]>();
      if ([...suyos.values()].some(par => !sinEfecto(par, f.id))) abiertosALaVez++;
      suyos.set(f.par, f.contendientes);
      abiertos.set(f.votante, suyos);
      sinCerrar.set(f.par, f);
    } else if (f.tipo === 'voto') {
      const antes = votos.get(f.votante) ?? 0;
      if (antes >= techoEn(f.instante)) porEncimaDelTecho++;
      votos.set(f.votante, antes + 1);
      abiertos.get(f.votante)?.delete(f.par);
      const duelo = sinCerrar.get(f.par);
      if (!duelo || duelo.votante !== f.votante || !duelo.contendientes.includes(f.gana) || sinEfecto(duelo.contendientes, f.id)) sinSuDuelo++;
      else {
        if (f.instante - duelo.instante < ESPERA_VOTO_MS) sinEspera++;
        sinCerrar.delete(f.par);
      }
    }
  }
  return { repetidos, propias, porEncimaDelTecho, agotados, abiertosALaVez, sinSuDuelo, sinEspera, fueraDeLaVotacion, servidosTarde, fueraDelCenso };
}

// Los números del censo publicado (su columna «ID»), y cuántas filas tiene.
export function censoPublicado(censoCSV: string): { numeros: Set<string>; filas: number } {
  const filas = porColumnas(censoCSV);
  return { numeros: new Set(filas.map(f => f['ID'] ?? '')), filas: filas.length };
}

// Si la cadencia que dice la cabecera sale de sus entradas, como la fija el
// README («Formato de los documentos»): m = máx(1, V) / ln(máx(2, N·T)),
// redondeado (las mitades, hacia arriba) y al menos uno. Las vigentes y el
// techo de la línea de los encuentros han de ser los de la línea del techo; los
// encuentros han de ser las personas por el techo, y las personas, las filas
// del censo publicado, si se publica (un olvido no quita filas: deja la suya
// sin nombre). Sin censo publicado (`null`), se comprueba lo demás.
export function cuadraLaCadencia(libro: Pick<LibroPublicado, 'm' | 'encuentros' | 'techos'>, personasDelCenso: number | null): boolean {
  const e = libro.encuentros, t = libro.techos.find(tramo => tramo.desde === null);
  return !!e && !!t && e.vigentes === t.vigentes && e.techo === t.techo && e.previstos === e.personas * e.techo
    && (personasDelCenso === null || e.personas === personasDelCenso)
    && libro.m === Math.max(1, Math.floor(Math.max(1, e.vigentes) / Math.log(Math.max(2, e.previstos)) + 0.5));
}
