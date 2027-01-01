// La lista de Contribuciones como la lee quien la descarga: cada contribución
// con su número, su texto, su firma, su sal y su hoja (`hojaDeLaFila`), sacados
// del archivo. Sin preguntar al servicio, se comprueba con ellas que:
//   - cada hoja sale de su sal, el nombre que da el censo a su firma y su
//     texto, o cambió por un olvido que consta en el registro administrativo;
//   - todas juntas dan la huella de la congelación;
//   - cada una lleva el número que sale del barajado de la lista, con la
//     semilla del sorteo;
//   - la hoja que guardó quien firmó sigue en ella, a su nombre y como la
//     firmó;
//   - y si un olvido explica que el documento ya no dé la huella con que se
//     publicó: solo el que deja en él su rastro.
//
// Y la lista congelada, que mientras se vota se descarga solo con las hojas:
// si da la huella de la congelación y si lleva la hoja de quien firmó
// (`cotejarLaListaCongelada`).
//
// Sin Angular: lo leen también las comprobaciones.
import { barajadoDeLaLista, esHuella, hojaDeLaFila, listaCongeladaDe, numerarPorBarajado, sha256 } from '../../services/nucleo.ts';
import { IDENTIDAD_OLVIDADA, TEXTO_RETIRADO } from '../../services/tipos.ts';
import { leerDocumento, type OlvidoPublicado } from './libro-publicado.ts';

export interface ContribucionPublicada { id: string; texto: string; firma: string; sal: string; hoja: string }

// Las filas del documento, por el nombre de sus columnas. El texto, como se
// firmó: sin el apóstrofo que desarma una celda (`leerDocumento`).
export function leerLista(csv: string): ContribucionPublicada[] {
  const { columnas, filas } = leerDocumento(csv);
  const [cId, cTexto, cFirma, cSal, cHoja] = ['ID', 'Contribución', 'Firma', 'Sal', 'Hoja'].map(c => columnas.indexOf(c));
  return filas.map(f => ({ id: f[cId] ?? '', texto: f[cTexto] ?? '', firma: f[cFirma] ?? '', sal: f[cSal] ?? '', hoja: f[cHoja] ?? '' }));
}

// Cuántas hojas no salen de lo publicado. La de cada contribución sale de su
// sal, el nombre que da el censo a su firma (`nombresDelCenso`) y su texto
// (`hojaDeLaFila`): cambiado el texto, o la firma por la de otra persona, ya no.
// Solo un olvido que conste en el registro (`olvidosDelRegistro`) explica otra:
//   - la que tachó lleva la identidad olvidada donde estaba el nombre, y la
//     hoja que da es la huella que le pone el último olvido que la cita, que es
//     de después de la apertura: antes no tenía número que citar;
//   - la que retiró, sin sal, lo dice, y firma con el número del censo de quien
//     se fue, el que lleva su acta: un olvido solo retira lo suyo. Ninguno la
//     cita desde entonces, porque no le queda nombre que tachar. Con su sal, no
//     la retiró nadie: ese texto no se firma;
//   - la que se tachó antes de tener número que citar, también sin sal, lleva la
//     identidad olvidada, y hubo un olvido entonces: tras el acta de la semilla,
//     con la que nació el comicio, y entre las que contaba el sello de la
//     apertura (`alFirmar`; sin él, ninguno vale). Que constara uno cualquiera
//     no basta: quien cambiara un texto escribiría en él la identidad olvidada
//     y le quitaría la sal, y la lista seguiría dando su huella.
export function hojasQueNoSalen(lista: readonly ContribucionPublicada[], nombres: ReadonlyMap<string, string>,
  olvidos: readonly OlvidoPublicado[], alFirmar = { tras: 0, hasta: 0 }): number {
  const sinNumero = olvidos.some(o => o.acta > alFirmar.tras && o.acta <= alFirmar.hasta);
  return lista.filter(c => {
    const cita = olvidos.filter(o => o.acta > alFirmar.hasta && o.contribuciones.has(c.id)).at(-1), marcada = c.texto.includes(IDENTIDAD_OLVIDADA);
    const sale = c.texto === TEXTO_RETIRADO ? !c.sal && olvidos.some(o => !!o.numero && o.numero === c.firma && o.acta > (cita?.acta ?? 0))
      : c.sal ? hojaDeLaFila(c.sal, [nombres.get(c.firma) ?? '', c.texto]) === (cita?.contribuciones.get(c.id) ?? c.hoja) && (marcada || !cita)
        : marcada && !cita && sinNumero;
    return !sale || !esHuella(c.hoja);
  }).length;
}

// Si la lista lleva el rastro de alguno de los olvidos posteriores al cierre:
// la contribución que retiró, firmada con el número de su acta, o una a la que
// tachó un nombre, que cita por su número. El de quien ni firmó ni sale en
// ningún texto no la cambia, y no explica un documento de Contribuciones que ya
// no da su huella.
export const rastroDeUnOlvido = (lista: readonly ContribucionPublicada[], olvidos: readonly OlvidoPublicado[]): boolean =>
  lista.some(c => olvidos.some(o => c.texto === TEXTO_RETIRADO ? !!o.numero && o.numero === c.firma : o.contribuciones.has(c.id)));

// Cuántas contribuciones no van en su orden o no llevan el número que sale del
// barajado de su lista de hojas, de menor a mayor (`barajadoDeLaLista`), con la
// semilla del sorteo y la huella de la lista que dice la cabecera del libro. El
// puesto de cada hoja en el barajado es su número (`numerarPorBarajado`): no lo
// pone nadie, ni el orden de llegada ni el alfabeto.
export function numerosQueNoSalen(lista: readonly ContribucionPublicada[], semilla: string, huella: string): number {
  const hojas = lista.map(c => c.hoja).sort();
  const numeroDe = new Map(numerarPorBarajado(hojas, barajadoDeLaLista(hojas.length, semilla, huella),
    (hoja, numero): [string, string] => [hoja, String(numero)]));
  return lista.filter((c, k) => c.id !== String(k + 1) || numeroDe.get(c.hoja) !== c.id).length;
}

// La huella de la lista de hojas publicada (`listaCongeladaDe`), la que se
// compara con la de la congelación.
export const huellaDeLasHojas = (lista: readonly ContribucionPublicada[]): string =>
  sha256(listaCongeladaDe(lista.map(c => c.hoja)));

// La lista congelada como se descarga mientras se vota, solo con las hojas
// («ID» y «Hoja», por orden de hoja), comprobada sin preguntar al servicio:
//   - si su SHA-256 es la huella de la congelación;
//   - para quien firmó en este dispositivo, si lleva la hoja que guardó (nulo
//     sin ella).
// Su forma la fija la huella: otros octetos darían otra.
export function cotejarLaListaCongelada(csv: string, huella: string, firmada: { hoja: string } | null):
  { cuadra: boolean; lleva: boolean | null } {
  const { columnas, filas } = leerDocumento(csv);
  return {
    cuadra: esHuella(huella) && sha256(csv) === huella,
    lleva: firmada && filas.some(f => f[columnas.indexOf('Hoja')] === firmada.hoja)
  };
}

// Si la lista lleva la hoja que guardó quien firmó (`HojaFirmada`), a su
// nombre y como la firmó: en una contribución no retirada, firmada con su
// número del censo (`numeroEnElCensoPublicado`) y con la sal y el texto que
// guardó su dispositivo. Si un olvido le tachó un nombre, sin esa sal y con ese
// texto tachado (`tachadoDe`). Un olvido solo retira la de quien se va, y
// quien se va pierde sus hojas. Sin la sal ni el texto firmado, quien descarga
// la lista no distingue un texto tachado de uno cambiado; quien lo firmó, sí.
export const llevaLaHoja = (lista: readonly ContribucionPublicada[], firmada: { hoja: string; sal: string; texto: string },
  firma: string): boolean =>
  lista.some(c => c.hoja === firmada.hoja && c.firma === firma && c.texto !== TEXTO_RETIRADO
    && (c.sal === firmada.sal ? c.texto === firmada.texto : tachadoDe(firmada.texto, c.texto)));

// Si un texto publicado es el firmado con al menos un trozo cambiado por la
// identidad olvidada, y nada más: lo que deja un olvido en el texto de otra
// persona (`anonimizarMenciones`). Los trozos que quedan han de seguir en su
// orden, y entre dos de ellos ha de haber un nombre tachado, que no es vacío.
// Cada trozo se busca lo antes posible, que es lo que más sitio deja a los
// que siguen.
export function tachadoDe(firmado: string, publicado: string): boolean {
  const trozos = publicado.split(IDENTIDAD_OLVIDADA);
  const primero = trozos[0], ultimo = trozos[trozos.length - 1];
  if (trozos.length < 2 || !firmado.startsWith(primero)) return false;
  let desde = primero.length;
  for (const trozo of trozos.slice(1, -1)) {
    const donde = firmado.indexOf(trozo, desde + 1);
    if (donde < 0) return false;
    desde = donde + trozo.length;
  }
  return firmado.length - ultimo.length > desde && firmado.endsWith(ultimo);
}
