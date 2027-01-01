// El registro administrativo como lo lee quien lo descarga: cada acta con su
// fila, su sal, su hoja y su eslabón, sacados del archivo. Sin preguntar al
// servicio, se comprueba con ellos que:
//   - cada hoja sale de su fila y su sal (`hojaDeLaFila`);
//   - cada eslabón sale del anterior y su hoja (`eslabonDeLaHoja`);
//   - los sellos que escribieron la congelación y el cierre siguen siendo los
//     de este registro;
//   - la semilla publicada con el libro es la que se comprometió al nacer el
//     comicio;
//   - el censo es el que daba este registro al abrirse la Votación.
//
// Sin Angular: lo leen también las unitarias.
import { ACTA_DEL_CODIGO_AGOTADO, LEE_EL_ACTA_DE_LA_SEMILLA, actaDeLaCorreccion, actaDelAmbito, actaDelAmbitoAlNacer, actaDelCodigo, actaDelCotejo,
  actaDelNombre, leerActaDelOlvido } from '../../services/actas.ts';
import { leerActaDelCalendario } from '../../services/calendario.ts';
import { VINCULO_OLVIDADO } from '../../services/miembros.ts';
import { esHuella, eslabonDeLaHoja, hojaDeLaFila, sha256 } from '../../services/nucleo.ts';
import { ENTRE_VINCULOS, MARCAS_DE_LAS_EXCEPCIONES, NOMBRE_DEL_PRIMER_COMICIO, TODA_LA_ORGANIZACION, perteneceAlAmbito } from '../../services/reglas.ts';
import type { Ambito } from '../../services/reglas.ts';
import { lectorDe } from '../../services/texto.ts';
import { AMBITO_TODA_LA_ORGANIZACION, FIRMA_DEL_SERVICIO, IDENTIDAD_OLVIDADA } from '../../services/tipos.ts';
import { fueraDeOrden, instanteDelDocumento, leerDocumento } from './libro-publicado.ts';

// Un acta como la publica el documento: su ID, las celdas de su fila (fecha,
// hora, actor y acción, como se leen), su sal, su hoja y su eslabón.
interface ActaPublicada { id: string; fila: string[]; sal: string; hoja: string; eslabon: string }

export function leerRegistro(csv: string): ActaPublicada[] {
  const { columnas, filas } = leerDocumento(csv);
  const columna = (nombre: string) => columnas.indexOf(nombre);
  const [cId, cSal, cHoja, cEslabon] = ['ID', 'Sal', 'Hoja', 'Eslabón'].map(columna);
  const celdas = ['Fecha (UTC)', 'Hora (UTC)', 'Actor', 'Acción'].map(columna);
  return filas.map(f => ({ id: f[cId] ?? '', fila: celdas.map(c => f[c] ?? ''), sal: f[cSal] ?? '', hoja: f[cHoja] ?? '',
    eslabon: f[cEslabon] ?? '' }));
}

// La hoja de cada acta ante lo publicado:
//   - 'sale': es la de su sal y su fila (`hojaDeLaFila`), y ningún olvido la
//     cita;
//   - 'olvidada': guarda la hoja que tenía, y la que da ahora es la huella con
//     que la cita el último olvido que la cambió. Lleva la identidad olvidada
//     donde estaba un nombre, en su actor o en su acción;
//   - 'rota': ni lo uno ni lo otro. Si no, quien cambiara un acta le dejaría la
//     hoja de antes, y la cadena seguiría cuadrando.
// El acta de un olvido la firma la identidad olvidada, y cita las que cambió por
// su ordinal en este registro (`actaDelOlvido`). A ella la ata su propia hoja,
// que ha de salir de su fila: ningún olvido cambia el acta de otro.
type HojaDelActa = 'sale' | 'olvidada' | 'rota';

function hojasDelRegistro(actas: readonly ActaPublicada[]): HojaDelActa[] {
  const citadas = new Map<number, string>(), hojas: HojaDelActa[] = [];
  for (let i = actas.length - 1; i >= 0; i--) {
    const { fila, sal, hoja } = actas[i], da = hojaDeLaFila(sal, fila), citada = citadas.get(i + 1);
    const suya = fila[2] === IDENTIDAD_OLVIDADA, olvido = suya ? leerActaDelOlvido(fila[3]) : null;
    hojas[i] = da === hoja && citada === undefined ? 'sale'
      : da !== hoja && esHuella(hoja) && da === citada && !olvido && (suya || fila[3].includes(IDENTIDAD_OLVIDADA)) ? 'olvidada' : 'rota';
    if (olvido && hojas[i] === 'sale') for (const [ordinal, huella] of olvido.actas) if (!citadas.has(ordinal)) citadas.set(ordinal, huella);
  }
  return hojas;
}

// Cuántas hojas no salen de lo publicado (`hojasDelRegistro`).
export const hojasQueNoSalen = (actas: readonly ActaPublicada[]): number =>
  hojasDelRegistro(actas).filter(h => h === 'rota').length;

// Lo que la cabecera del libro dice del compromiso de la semilla
// (`lineaDelCompromiso`): el ordinal del acta que lo escribió, su instante y la
// huella.
interface CitaDeLaSemilla { ordinal: number; instante: number; huella: string }

// Cómo queda la semilla publicada ante el registro de su comicio:
//   - 'comprometida': da la huella que cita la cabecera, y el acta citada es
//     la única del registro que compromete una semilla, dice esa huella, la
//     firma el servicio (`FIRMA_DEL_SERVICIO`) y lleva la fecha y la hora que
//     cita la cabecera. Justo antes va la única que fija el calendario, en el
//     mismo segundo: las dos nacieron con el comicio, antes del inicio que fija
//     la del calendario, y antes de que hubiera censo, lista o votos. Y la hoja
//     de cada una sale de su fila. Si no, una semilla escogida después, con su
//     acta añadida o reescrita y la cadena rehecha, pasaría por comprometida.
//     El acta de la semilla no la firma ninguna persona, y ningún olvido la
//     cambia. La del calendario la firma quien convocó: si ejerce el olvido,
//     cambia, y vale si da la huella con que ese olvido la cita.
//   - 'no-la-da': la semilla publicada no da la huella que cita la cabecera.
//   - 'sin-acta': la da, pero el registro no la comprometió así.
type SemillaAnteElRegistro = 'comprometida' | 'no-la-da' | 'sin-acta';

export function cotejarLaSemilla(actas: readonly ActaPublicada[], semilla: string, cita: CitaDeLaSemilla): SemillaAnteElRegistro {
  if (!semilla || sha256(semilla) !== cita.huella) return 'no-la-da';
  const donde = (lee: (accion: string) => unknown) => actas.flatMap((a, i) => lee(a.fila[3]) ? [i] : []);
  const semillas = donde(accion => LEE_EL_ACTA_DE_LA_SEMILLA.exec(accion)), calendarios = donde(leerActaDelCalendario);
  const i = cita.ordinal - 1, acta = actas[i], calendario = actas[i - 1];
  const fijado = calendario ? leerActaDelCalendario(calendario.fila[3]) : null;
  const instante = acta ? instanteDelDocumento(acta.fila[0], acta.fila[1]) : NaN;
  const cuadra = semillas.length === 1 && semillas[0] === i && LEE_EL_ACTA_DE_LA_SEMILLA.exec(acta.fila[3])?.[1] === cita.huella
    && instante === cita.instante
    && calendarios.length === 1 && calendarios[0] === i - 1 && !!fijado && instante < fijado.inicio
    && acta.fila[2] === FIRMA_DEL_SERVICIO && [0, 1].every(c => calendario.fila[c] === acta.fila[c]);
  const [delCalendario, deLaSemilla] = cuadra ? hojasDelRegistro(actas).slice(i - 1, i + 1) : ['rota', 'rota'];
  return delCalendario === 'rota' || deLaSemilla !== 'sale' ? 'sin-acta' : 'comprometida';
}

// Cuántos eslabones no salen del anterior y de su hoja; el primero, del texto
// vacío. Con una hoja cambiada y la cadena rehecha desde ella, cuadran, pero
// el eslabón que anotó cualquiera antes, o un sello, ya no está.
export function eslabonesRotos(actas: readonly ActaPublicada[]): number {
  let anterior = '', rotos = 0;
  for (const a of actas) {
    if (eslabonDeLaHoja(anterior, a.hoja) !== a.eslabon) rotos++;
    anterior = a.eslabon;
  }
  return rotos;
}

// Y cuántas actas no van en su orden (`fueraDeOrden`).
export const actasFueraDeOrden = (actas: readonly ActaPublicada[]): number =>
  fueraDeOrden(actas.map(({ id, fila }) => ({ id, instante: instanteDelDocumento(fila[0], fila[1]) })));

// Si un sello (`SelloDelRegistro`) es de este registro: el acta de su número
// lleva su eslabón y es anterior al hito que sella, si se dice. Un sello sin
// actas no lo es: el registro ya nace con ellas. Lo mismo con el testigo que
// anotó un dispositivo (`TestigoDelRegistro`).
export function cuadraElSello(actas: readonly ActaPublicada[], sello: { actas: number; eslabon: string }, hito = Infinity): boolean {
  const ultima = actas[sello.actas - 1];
  return ultima?.eslabon === sello.eslabon && instanteDelDocumento(ultima.fila[0], ultima.fila[1]) < hito;
}

// ---- El censo, ante el registro ----

// Cómo empiezan las actas que dicen quién entra en un censo (`actaDelCotejo`,
// `actaDeLaCorreccion`, `actaDelAmbito`) o, con un solo hueco, su frase entera;
// y la flecha con que una corrección separa el vínculo que había del nuevo.
const [COTEJA] = actaDelCotejo('', '').split(': '), [CORRIGE, FLECHA] = actaDeLaCorreccion('', '', '').split(': ');
const DECLARA = actaDelAmbito('', '').slice(0, -'»: '.length), DECLARA_AL_NACER = actaDelAmbitoAlNacer('');
const [RENOMBRA] = actaDelNombre('', '').split('»'), LEE_EL_CODIGO = lectorDe(actaDelCodigo, '.+');

// El ámbito, leído de su acta (`describeAmbito` y `describeExcepciones`):
// ningún vínculo ni nombre lleva lo que separa sus partes.
function leerAmbito(dicho: string): Ambito {
  const [marcaDeDentro, marcaDeFuera] = MARCAS_DE_LAS_EXCEPCIONES;
  const [conDentro, fuera] = dicho.split(marcaDeFuera), [base, dentro] = conDentro.split(marcaDeDentro);
  const nombres = (lista = '') => lista ? lista.split(ENTRE_VINCULOS) : [];
  return { vinculos: base === TODA_LA_ORGANIZACION ? null : nombres(base), incluidos: nombres(dentro), excluidos: nombres(fuera) };
}

// El ámbito que declara un acta, si declara alguno. El nombre del comicio y un
// vínculo son texto libre, y pueden llevar la puntuación que los separa: vale la
// lectura con el nombre en que acaba el acta que se lo dio (`nombra`). Si no la
// hay, porque un olvido lo tachó, valen todas.
function ambitosQueDeclara(accion: string, nombra: string): Ambito[] {
  if (accion.startsWith(DECLARA_AL_NACER)) return [leerAmbito(accion.slice(DECLARA_AL_NACER.length))];
  const cortes = accion.startsWith(DECLARA) ? [...accion.matchAll(/»: /g)].map(m => m.index) : [];
  const suyos = cortes.filter(c => nombra.endsWith(accion.slice(DECLARA.length - 1, c + 1)));
  return (suyos.length ? suyos : cortes).map(c => leerAmbito(accion.slice(c + '»: '.length)));
}

// Si un vínculo es el que dejó un acta, dicho en otra posterior o en el censo: el
// mismo o, si un olvido lo tachó, con los números que lo distinguen de otro que
// quedara igual (`tachadosDistintos`), que las actas de antes no llevan.
const esElMismo = (despues: string, antes: string): boolean => despues === antes
  || (antes.includes(IDENTIDAD_OLVIDADA) && despues.startsWith(antes) && /^(?: \(\d+\))+$/.test(despues.slice(antes.length)));

// Quién no cuadra entre el censo publicado y el que daba el registro con sus
// primeras actas, las que contaba el sello de la apertura (`censoVivo`): las
// cuentas cotejadas, cada una con el vínculo de su último cotejo, a las que
// alcanza el ámbito del comicio. Está cotejada la que tiene un código emitido y
// sin agotar, la activara o no. Sin ningún acta del ámbito, el comicio nació
// con su casa, y es de toda la organización.
//   - sobran: quien no estaba cotejado o quedaba fuera del ámbito;
//   - faltan: quien lo estaba y quedaba dentro. Si su vínculo lleva una
//     identidad olvidada no se dice: el registro ya no lo distingue de otro
//     igual que quedara fuera;
//   - otroVinculo: quien lleva uno que no es el de su último cotejo
//     (`esElMismo`), o la fila que dejó un olvido, si no lleva su raya;
//   - repetidos: quien sale otra vez.
// A quien ejerció el olvido después del sello se le juzga igual, sin su nombre.
// La «Identidad olvidada» de un acta es quien se fue con el único olvido que la
// cita; la de una fila, quien se fue con el de su número. Si un acta la citan
// dos, no se sabe cuál es cada cual, y no se juzga a ninguno. El ámbito pudo
// decir su nombre, ya tachado: de quien tiene su fila no se mira si entraba. Y
// quien no la tiene no falta si el ámbito deja fuera a una identidad olvidada.
interface CensoAnteElRegistro { sobran: string[]; faltan: string[]; otroVinculo: string[]; repetidos: string[] }
export function censoAnteElRegistro(censoCSV: string, actas: readonly ActaPublicada[], hasta: number): CensoAnteElRegistro {
  // Los nombres que el registro da enteros: el de quien firma y el de quien
  // recibe un código. Uno puede llevar los dos puntos que lo separan de su
  // vínculo, y la frase se parte por el más largo de los conocidos.
  const conocidos = new Set(actas.flatMap(({ fila: [, , actor, accion] }) => [actor, LEE_EL_CODIGO.exec(accion)?.[1] ?? actor]));
  const partida = (frase: string): [string, string] => {
    for (let i = frase.lastIndexOf(': '); i > 0; i = frase.lastIndexOf(': ', i - 1)) {
      if (conocidos.has(frase.slice(0, i))) return [frase.slice(0, i), frase.slice(i + 2)];
    }
    return ['', ''];
  };
  const olvidos = actas.flatMap(({ fila }, i) => {
    const olvido = fila[2] === IDENTIDAD_OLVIDADA ? leerActaDelOlvido(fila[3]) : null;
    return olvido ? [{ ...olvido, acta: i + 1, quien: `quien se fue con el olvido del acta ${i + 1}` }] : [];
  });
  const seFueron = olvidos.filter(o => o.acta > hasta && ![...o.actas.keys()].some(n => n <= hasta && olvidos.some(otro => otro !== o && otro.actas.has(n))));
  const persona = (nombre: string, conSuOlvido: (o: typeof seFueron[number]) => boolean): string =>
    nombre === IDENTIDAD_OLVIDADA ? seFueron.find(conSuOlvido)?.quien ?? nombre : nombre;
  const cotejadas = new Set<string>(), vinculoDe = new Map<string, string>();
  // El acta que dio su nombre al comicio: la de renombrarlo o la de convocarlo,
  // que va justo antes de la del ámbito con que nace. El primero de la casa no
  // la tiene.
  let ambitos = [AMBITO_TODA_LA_ORGANIZACION], nombra = `«${NOMBRE_DEL_PRIMER_COMICIO}»`, anterior = '';
  for (const [i, { fila: [, , actor, accion] }] of actas.slice(0, hasta).entries()) {
    const quien = (nombre: string) => persona(nombre, o => o.actas.has(i + 1));
    if (accion.startsWith(RENOMBRA)) nombra = accion;
    else if (accion.startsWith(DECLARA_AL_NACER)) nombra = anterior;
    anterior = accion;
    const codigo = LEE_EL_CODIGO.exec(accion), declarados = ambitosQueDeclara(accion, nombra);
    if (codigo) cotejadas.add(quien(codigo[1]));
    else if (accion === ACTA_DEL_CODIGO_AGOTADO) cotejadas.delete(quien(actor));
    else if (accion.startsWith(COTEJA)) {
      const [nombre, vinculo] = partida(accion.slice(COTEJA.length));
      vinculoDe.set(quien(nombre), vinculo);
    } else if (accion.startsWith(CORRIGE)) {
      // Del vínculo que tenía al nuevo, con una flecha en medio que los dos
      // pueden llevar dentro: se parte por el que tenía, que se conoce.
      const [dicho, dice] = partida(accion.slice(CORRIGE.length)), nombre = quien(dicho), trozos = dice.split(FLECHA), tenia = vinculoDe.get(nombre) ?? '';
      const hastaElNuevo = trozos.findIndex((_, i) => esElMismo(trozos.slice(0, i + 1).join(FLECHA), tenia)) + 1;
      vinculoDe.set(nombre, trozos.slice(hastaElNuevo).join(FLECHA));
    } else if (declarados.length) ambitos = declarados;
  }
  cotejadas.delete(IDENTIDAD_OLVIDADA);
  const filas = leerDocumento(censoCSV).filas.map(([numero, nombre = '', vinculo = '']) =>
  ({ nombre, vinculo, quien: persona(nombre, o => String(o.numero) === numero) }));
  for (const { nombre, vinculo } of filas) if (esElMismo(vinculo, vinculoDe.get(nombre) ?? '')) vinculoDe.set(nombre, vinculo);
  const inscritas = filas.map(f => f.quien).filter(n => n !== IDENTIDAD_OLVIDADA), censadas = new Set(inscritas), olvidadas = new Set(seFueron.map(o => o.quien));
  const cotejos = ambitos.map((ambito): CensoAnteElRegistro => {
    const dentro = new Map([...cotejadas].map((nombre): [string, string] => [nombre, vinculoDe.get(nombre) ?? ''])
      .filter(([nombre, vinculo]) => (olvidadas.has(nombre) && censadas.has(nombre)) || perteneceAlAmbito({ nombre, vinculo: ambito.vinculos?.find(v => esElMismo(vinculo, v)) ?? vinculo }, ambito)));
    return {
      sobran: inscritas.filter(n => !dentro.has(n)),
      faltan: [...dentro].filter(([n, vinculo]) => !censadas.has(n) && !(ambito.vinculos && vinculo.includes(IDENTIDAD_OLVIDADA))
        && !(olvidadas.has(n) && ambito.excluidos.includes(IDENTIDAD_OLVIDADA))).map(([n]) => n),
      otroVinculo: filas.filter(f => (f.nombre === IDENTIDAD_OLVIDADA ? VINCULO_OLVIDADO : dentro.get(f.nombre) ?? f.vinculo) !== f.vinculo).map(f => f.nombre),
      repetidos: censadas.size === inscritas.length ? [] : inscritas.filter((n, k) => inscritas.indexOf(n) !== k)
    };
  });
  return cotejos.find(c => Object.values(c).every(quienes => !quienes.length)) ?? cotejos[cotejos.length - 1];
}
