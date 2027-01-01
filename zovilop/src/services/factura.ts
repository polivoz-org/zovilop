// La factura del servicio: lo que cuesta un comicio (Apéndice G) y cómo se
// suman los de todas las casas.
//
// Sin Angular: el servicio reúne la actividad y este módulo hace la cuenta. El
// servicio y la previsualización de la Dirección usan la misma fórmula, para
// que lo previsto sea lo facturado; lo comprueba `reglas`.
//
// Por qué se cobra por comicio y se cierra al concluir: ver `Liquidacion`.
import { techoDeVotos } from './reglas.ts';
import { cifraEn, decimalesDelImporteExacto } from './moneda.ts';

// Lo que un comicio ha hecho, que es lo que se factura.
interface Actividad {
  usuarios: number;       // los asientos: su censo, sin las identidades olvidadas ni el personal
  publicaciones: number;  // las contribuciones vigentes, sin las retiradas
  votos: number;
  limite: number;         // el techo de votos de su sala (`cupoFacturable`)
}

// La cuenta de un comicio: su actividad, los dos términos y lo que cuesta.
interface CuentaDelComicio extends Actividad {
  expresion: number;      // contribuciones por asiento
  juicio: number;         // votos sobre el techo de todos
  media: number;          // la media geométrica de los dos
  precio: number;
}

// Lo que costó un comicio, cerrado el día que concluyó, que es el de su
// calendario (`fechaDelLimite`): su cuenta, con la tarifa del marco vigente al
// cerrarse. La guarda el cierre del comicio (`Cierre`).
//
// Se cobra por comicio y no por mes, para no pagar lo que no se usa. Se cierra
// al concluir porque el derecho al olvido sigue moviendo el recuento, y una
// factura emitida cambiaría sola. La moneda no se guarda: hay una, la del
// Propietario, y cambiarla no convierte.
export interface Liquidacion extends CuentaDelComicio {
  precioMaxPorUsuario: number;
}

// Una línea de la factura: la liquidación de un comicio, la facturada o la que
// saldría con la actividad de hoy, y cuál de las dos es.
export interface LineaDeFactura extends Liquidacion {
  liquidado: boolean;
  fechaLiquidacion: string | null;
}

// El techo que se factura: el que impuso la sala al abrirse la Votación.
// Después solo puede bajar, si un olvido retira contribuciones
// (`techoDeVotos`), pero los votos ya emitidos se dieron con el de antes:
// dividirlos entre el de después inflaría el juicio, y con el techo en cero la
// factura saldría a cero aunque se hubiera votado. Lo fija la congelación
// (`Congelacion`), que guarda las contribuciones vigentes al abrirse la
// Votación; antes, vale el de hoy.
export const cupoFacturable = (ratio: number, vigentes: number, alCongelarse?: number): number =>
  techoDeVotos(ratio, alCongelarse ?? vigentes);

// Asientos por tarifa por actividad. Sin tarifa, gratuito, como en el marco.
const precioDe = (usuarios: number, tarifa: number, media: number): number =>
  usuarios * (tarifa || 0) * media;

// La cuenta del Apéndice G. Cada término topa en 1 para no pasar del máximo
// acordado; sin asientos o con el techo en cero vale cero, no NaN.
//
// El techo es el que impone la sala, no la ratio tecleada
// (`funcionamiento.md`); lo cuenta `techoDeVotos`.
export function cuentaDelComicio(a: Actividad, tarifa: number): CuentaDelComicio {
  const expresion = a.usuarios > 0 ? Math.min(1, a.publicaciones / a.usuarios) : 0;
  const juicio = a.usuarios > 0 && a.limite > 0 ? Math.min(1, a.votos / (a.usuarios * a.limite)) : 0;
  const media = Math.sqrt(expresion * juicio);
  return { ...a, expresion, juicio, media, precio: precioDe(a.usuarios, tarifa, media) };
}

// Los dígitos de una cifra como la escribe la pantalla (`cifraEn`), sin la coma
// (0,149 con tres decimales es 149): con ellos se multiplica como a mano. En
// coma flotante, 3 · 0,075 da 0,22499999…, que se escribiría 0,22, y a mano son
// 0,225, que suben a 0,23.
const digitos = (cantidad: number, decimales: number): bigint =>
  BigInt(cifraEn(cantidad, decimales).replace(/[.,]/g, ''));

// Unos dígitos con `escala` decimales, redondeados a `decimales`, que son menos,
// con la mitad hacia arriba, como se escriben.
const redondeados = (n: bigint, escala: number, decimales: number): bigint => {
  const unidad = 10n ** BigInt(escala - decimales);
  return (n + unidad / 2n) / unidad;
};

// Si la raíz de dos términos escritos con `k` decimales, escrita con `sm`, es
// la media `m`: lo es si cae entre m menos medio último decimal (incluido) y m
// más medio. Se comparan los cuadrados, que son exactos, y no la raíz.
const raizQueSeEscribe = (e: bigint, j: bigint, k: number, m: bigint, sm: number): boolean => {
  const producto = 4n * e * j * 10n ** BigInt(2 * sm);
  const escala = 10n ** BigInt(2 * k);
  return (m === 0n || producto >= (2n * m - 1n) ** 2n * escala) && producto < (2n * m + 1n) ** 2n * escala;
};

// Cuántos decimales llevan unas cuentas resueltas para que cada una cuadre a
// mano, como el tope (`importeExactoEn`):
//   - asientos por tarifa por la media escrita dan el precio escrito, a la
//     unidad mínima de la moneda;
//   - la raíz de los dos términos escritos da la media escrita.
// Con dos decimales para todo no cuadraría: el precio escrito sería 34,27 €, y
// 59 · 1,00 € · 0,58 son 34,22. Se comprueba con los dígitos escritos, sin coma
// flotante.
//
// Los de una tabla son los mismos en toda la columna, y se buscan para todas
// sus cuentas a la vez. No vale el mayor de los que pide cada una: 59 · 0,58 €
// cuadra con tres en la media (0,581) y no con cuatro (0,5808).
//
// Los términos llevan al menos los decimales de la media, y a veces más:
// redondear uno pequeño mueve la raíz casi tanto como su último decimal. Una
// media en la frontera de un redondeo (0,005) pide uno más. De dos a doce: la
// coma flotante guarda unas quince cifras, y las últimas no son de fiar.
//
// Un precio justo en medio céntimo con una media que no se acaba (un tercio) no
// cuadra con ningún número de decimales. Entonces `cuadra` es falso, y la
// pantalla escribe «≈» antes del precio.
export function decimalesDeLaCuenta(cuentas: readonly Omit<Liquidacion, 'publicaciones' | 'votos' | 'limite'>[],
  decimalesDeLaMoneda: number): { terminos: number; media: number; cuadra: boolean } {
  let soloLaRaiz: { terminos: number; media: number } | null = null;
  for (let media = 2; media <= 12; media++) {
    const multiplican = cuentas.every(c => {
      const deLaTarifa = decimalesDelImporteExacto(c.precioMaxPorUsuario, decimalesDeLaMoneda);
      const producto = digitos(c.usuarios, 0) * digitos(c.precioMaxPorUsuario, deLaTarifa) * digitos(c.media, media);
      return redondeados(producto, deLaTarifa + media, decimalesDeLaMoneda) === digitos(c.precio, decimalesDeLaMoneda);
    });
    for (let terminos = media; terminos <= 12; terminos++) {
      if (!cuentas.every(c => raizQueSeEscribe(digitos(c.expresion, terminos), digitos(c.juicio, terminos), terminos, digitos(c.media, media), media))) continue;
      if (multiplican) return { terminos, media, cuadra: true };
      soloLaRaiz ??= { terminos, media };
      break;
    }
  }
  return { ...(soloLaRaiz ?? { terminos: 12, media: 12 }), cuadra: false };
}

// La cuenta que se cierra al concluir el comicio, con la misma tarifa que se
// guarda: la factura se explica con lo que lleva.
//
// Claves en el orden de siempre: el estado se guarda como JSON, y en otro orden
// dos sesiones iguales se escribirían distinto.
export function liquidar(a: Actividad, tarifa: number): Liquidacion {
  const precioMaxPorUsuario = tarifa || 0;
  return { precioMaxPorUsuario, ...cuentaDelComicio(a, precioMaxPorUsuario) };
}

// Si el comicio concluyó, manda su liquidación, con la tarifa de su cierre y
// fechada en él (`cerrado`, la fecha de su calendario). Si no, se estima con la
// actividad de hoy.
export function lineaDeFactura(q: Liquidacion | undefined, cerrado: string, actividad: () => Actividad,
  tarifa: number): LineaDeFactura {
  return q ? { ...q, liquidado: true, fechaLiquidacion: cerrado }
    : { ...liquidar(actividad(), tarifa), liquidado: false, fechaLiquidacion: null };
}

// La línea con otra tarifa, para previsualizarla. Una facturada no cambia.
export function conTarifa<L extends LineaDeFactura>(l: L, tarifa: number): L {
  return l.liquidado ? l : { ...l, precioMaxPorUsuario: tarifa || 0, precio: precioDe(l.usuarios, tarifa, l.media) };
}

// Se suman los precios, no la fórmula sobre las sumas: la media geométrica no es
// lineal. Lo facturado no se mezcla con lo estimado de los comicios abiertos.
//
// Con `decimales`, cada precio se redondea como se escribe antes de sumarse: el
// total es la suma de las cifras que se ven fila a fila (17,1337 y 19,0421 se
// ven 17,13 y 19,04, y suman 36,17). Con `Math.round`, 1,005 se vería 1,01 y
// sumaría 1,00.
export function totalesDeFactura(lineas: readonly LineaDeFactura[], decimales?: number) {
  const cifra = (l: LineaDeFactura, campo: 'publicaciones' | 'votos' | 'precio') =>
    campo === 'precio' && decimales !== undefined ? Number(digitos(l.precio, decimales)) / 10 ** decimales : l[campo];
  const suma = (ls: readonly LineaDeFactura[], campo: 'publicaciones' | 'votos' | 'precio') =>
    ls.reduce((n, l) => n + cifra(l, campo), 0);
  const cobradas = lineas.filter(l => l.liquidado);
  const abiertas = lineas.filter(l => !l.liquidado);
  return {
    publicaciones: suma(lineas, 'publicaciones'),
    votos: suma(lineas, 'votos'),
    liquidado: suma(cobradas, 'precio'),
    comiciosLiquidados: cobradas.length,
    enCurso: suma(abiertas, 'precio'),
    comiciosEnCurso: abiertas.length
  };
}
