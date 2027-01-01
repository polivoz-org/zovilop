// El núcleo calculable: lo que se puede rehacer sin la aplicación delante.
//
// Azar, huellas, CSV, barajado de los números públicos, emparejamiento
// ponderado, orden de la clasificación, enumeraciones y citas. Todo va fuera de
// `polivoz.service.ts` porque Node, que solo borra los tipos, no carga un
// fichero con decoradores: así `pruebas/nucleo.mjs` lo comprueba sin navegador.
//
// Regla del fichero: nada de Angular, decoradores ni estado.
import { dosCifras } from './cifras.ts';

// Dígitos hexadecimales al azar, de `crypto.getRandomValues` y no de
// `Math.random()`, que es predecible. De aquí salen los identificadores, que no
// son secretos, y también la semilla de cada comicio y las sales de su libro y
// de sus contribuciones, que lo son hasta que concluye. Quince dígitos, los de
// un identificador, son sesenta bits.
//
// Cada byte da dos dígitos sin sesgo: 256 es múltiplo de 16.
export function hexAlAzar(largo: number = 15): string {
  const cifras = '0123456789abcdef';
  const octetos = crypto.getRandomValues(new Uint8Array(Math.ceil(largo / 2)));
  let hex = '';
  for (let i = 0; hex.length < largo; i++) {
    hex += cifras[octetos[i >> 1] >> ((i & 1) ? 0 : 4) & 15];
  }
  return hex;
}

// Un índice al azar en [0, n), sin sesgo y con azar criptográfico.
//
// `byte % n` sesga si n no divide a 256 (con un alfabeto de 31, los ocho
// primeros saldrían un 12,5 % más): se descarta el último tramo incompleto.
export function indiceAlAzar(n: number): number {
  if (!Number.isInteger(n) || n < 1 || n > 256) throw new RangeError('indiceAlAzar: n entre 1 y 256');
  const limite = 256 - (256 % n);
  const byte = new Uint8Array(1);
  do { crypto.getRandomValues(byte); } while (byte[0] >= limite);
  return byte[0] % n;
}

// SHA-256 (FIPS 180-4), sobre el texto en UTF-8. Un libro de decenas de miles
// de filas pasa de un megabyte, y cada fila pide además otros tres resúmenes,
// los de su par, su hoja y su eslabón: por eso las palabras van en arrays
// tipados, y el de las constantes y el de cada bloque se reservan una vez. Las
// variables de cada ronda llevan los nombres del estándar: de «a» a «h», S0 y
// S1, «ch», «maj», t1 y t2.
const K_SHA256 = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);
const W_SHA256 = new Int32Array(64);

export function sha256(texto: string): string {
  function rotarDerecha(n: number, x: number) {
    return (x >>> n) | (x << (32 - n));
  }
  const k = K_SHA256, w = W_SHA256;

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a,
      h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;

  // Relleno: un bit a 1, ceros y la longitud en bits en las dos últimas
  // palabras del último bloque de 64 octetos.
  const octetos = new TextEncoder().encode(texto);
  const n = octetos.length;
  const palabras = new Int32Array((((n + 8) >>> 6) + 1) * 16);
  for (let i = 0; i < n; i++) {
    palabras[i >>> 2] |= octetos[i] << (24 - (i % 4) * 8);
  }
  palabras[n >>> 2] |= 0x80 << (24 - (n % 4) * 8);
  palabras[palabras.length - 2] = Math.floor(n / 0x20000000);
  palabras[palabras.length - 1] = n * 8;

  for (let i = 0; i < palabras.length; i += 16) {
    for (let j = 0; j < 16; j++) {
      w[j] = palabras[i + j];
    }
    for (let j = 16; j < 64; j++) {
      const s0 = rotarDerecha(7, w[j - 15]) ^ rotarDerecha(18, w[j - 15]) ^ (w[j - 15] >>> 3);
      const s1 = rotarDerecha(17, w[j - 2]) ^ rotarDerecha(19, w[j - 2]) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
    }

    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;

    for (let j = 0; j < 64; j++) {
      const S1 = rotarDerecha(6, e) ^ rotarDerecha(11, e) ^ rotarDerecha(25, e);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + k[j] + w[j]) | 0;
      const S0 = rotarDerecha(2, a) ^ rotarDerecha(13, a) ^ rotarDerecha(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;

      h = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }

    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
    h5 = (h5 + f) | 0;
    h6 = (h6 + g) | 0;
    h7 = (h7 + h) | 0;
  }

  const resumen = [h0, h1, h2, h3, h4, h5, h6, h7];
  return resumen.map(x => {
    const hex = (x >>> 0).toString(16);
    return '00000000'.substring(hex.length) + hex;
  }).join('');
}

// El par que publica el libro: el número que ata las dos filas de una
// comparación, la del emparejamiento y la del voto. Se calcula sobre lo que
// publica la fila del emparejamiento (votante, acción, fecha y hora, como salen
// en el archivo), así que es distinto en cada comparación, igual en cada
// recarga y cualquiera lo rehace desde el documento. La integridad la da la
// huella del archivo, no este número. Lo guardado une las dos filas por el
// ordinal de la primera (`FilaDelLibro.duelo`).
//
// Como sale de campos con pocos valores, se invierte probando y no los protege:
// el servicio solo lo da en el libro, que ya los publica (`#eslabones`).
//
// El diseño no pide un número así: publica los votos con su autoría, y solo su
// variante anónima (§9.3.2) identifica cada voto con «un número aleatorio».
export function parPublicado(votante: string, accion: string, fecha: string, hora: string): string {
  return huellaDeCampos([votante, accion, `${fecha} ${hora}`]);
}

// Los quince primeros dígitos del SHA-256 de unos campos, cada uno con su
// longitud delante: si no, «a|b» y «c» darían los mismos que «a» y «b|c».
function huellaDeCampos(partes: readonly string[]): string {
  return sha256(partes.map(t => t.length + ':' + t).join('|')).slice(0, 15);
}

// Fecha y hora de un documento sellado, siempre en UTC: con el huso de quien
// mira cambiarían las huellas del libro y del registro, como pasaría con el
// idioma (ver `dosDecimales`, en `cifras.ts`).
//
// Solo afecta a cómo se escribe: los plazos se miden con el calendario del
// comicio, que tiene zona propia (`calendario.ts`).
export const fechaDelDocumento = (instante: number): string => {
  const d = new Date(instante);
  return `${dosCifras(d.getUTCDate())}/${dosCifras(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
};

export const horaDelDocumento = (instante: number): string => {
  const d = new Date(instante);
  return `${dosCifras(d.getUTCHours())}:${dosCifras(d.getUTCMinutes())}:${dosCifras(d.getUTCSeconds())}`;
};

// El ordinal siguiente: uno más que el mayor, y no la longitud, que tras una
// baja repetiría uno en uso. Lo que no es número no cuenta.
export function siguienteOrdinal(ids: Iterable<string | number>): number {
  let mayor = 0;
  for (const id of ids) {
    const n = typeof id === 'number' ? id : parseInt(id, 10);
    if (n > mayor) mayor = n;   // NaN no es mayor que nada
  }
  return mayor + 1;
}

// La regla de mérito del diseño, escrita una vez. Las copias de `pruebas/` y
// del verificador que rehacen la clasificación no la importan, a propósito: si
// no, la regla se comprobaría consigo misma.
//
// No corrige la fuerza de los rivales, y no lo necesita mientras el rival de
// cada duelo se sortee para todas con los mismos pesos, sin mirar la
// puntuación de la primera extracción (`sortearPar`): todas se enfrentan, en
// promedio, a una mezcla parecida. Emparejar por niveles, como en un torneo
// suizo, sesgaría la proporción: quien cambie así el sorteo tiene que cambiar
// también la regla.
export const puntuacion = (favorables: number, contrarias: number): number =>
  (favorables + 1) / (contrarias + 1);

// Su comparador, mejor primero: negativo si la primera puntúa más.
//
// Compara en cruz y con enteros:
//
//   (Fa+1)/(Ca+1)  >  (Fb+1)/(Cb+1)   ⟺   (Fa+1)·(Cb+1)  >  (Fb+1)·(Ca+1)
//
// La división también valdría, pero la exactitud de los productos se verifica
// a simple vista (hasta 2^53).
export const comparaPuntuacion = (fa: number, ca: number, fb: number, cb: number): number =>
  (fb + 1) * (ca + 1) - (fa + 1) * (cb + 1);

// El orden de la clasificación, mejor primero: por la puntuación y, a igual
// puntuación, por el número público, el menor primero. El diseño no dice cómo se
// ordenan dos que puntúan igual: es la divergencia «desempate» del README.
interface EnLaClasificacion { readonly aFavor: number; readonly enContra: number; readonly id: string | number }
export const ordenDeLaClasificacion = (a: EnLaClasificacion, b: EnLaClasificacion): number =>
  comparaPuntuacion(a.aFavor, a.enContra, b.aFavor, b.enContra) || Number(a.id) - Number(b.id);

// El corte: cuántas clasificadas se publican, calculado aquí para que no lo
// derive cada pantalla por su cuenta. Al menos una, porque con menos de cuatro
// el cuarto sería cero; sin clasificadas, cero. El diseño publica la
// clasificación entera (divergencia «cuarto» del README).
export const cuartoDeMayorConsenso = (clasificadas: number): number =>
  clasificadas <= 0 ? 0 : Math.max(1, Math.floor(clasificadas / 4));

// Actualización por bloques del sorteo (§9.1): los pesos se recalculan cada m
// votos, m = candidatos ÷ ln(encuentros previstos), redondeado y al menos uno.
// Los encuentros se cuentan con el techo de la sala, no con la ratio tecleada.
export const tamanoDeBloque = (candidatos: number, encuentros: number): number =>
  Math.max(1, Math.round(Math.max(1, candidatos) / Math.log(Math.max(2, encuentros))));

// Estado del sorteo: bloques cerrados, votos que pesan y votos en espera. No
// revela quién va por delante, así que la sala lo muestra durante la Votación.
export function bloqueDelSorteo(candidatos: number, encuentros: number, emitidos: number) {
  const c = Math.max(1, candidatos);
  const e = Math.max(2, encuentros);
  const m = tamanoDeBloque(c, e);
  const cerrados = Math.floor(emitidos / m);
  return {
    m, candidatos: c, encuentros: e, emitidos, cerrados,
    corte: cerrados * m,              // votos que pesan hoy en el sorteo
    enCurso: emitidos - cerrados * m  // votos ya emitidos que aún no pesan
  };
}

// Azar reproducible para las simulaciones y las herramientas, como el contraste
// con el diseño (`diseno`), las medidas del sorteo (`nucleo`), el comicio de
// ejemplo de la portada (`comicio-de-ejemplo.ts`) o la sonda, que explora la
// aplicación al azar. Es Mulberry32; el simulador del diseño usa
// `std::mt19937`, sembrado con 19 más el número de cada simulación.
//
// No sortea ningún comicio del servicio: su estado es de 32 bits, y con unas
// pocas parejas se probarían todos sus valores hasta dar con él. Los del
// servicio sortean con su semilla y el SHA-256 (`extraccionDelSorteo`).
export function azarSembrado(semilla: number): () => number {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// La semilla del sorteo de un comicio: 256 bits de `crypto.getRandomValues`,
// en 64 dígitos hexadecimales, sacados al nacer el comicio y guardados en
// secreto hasta que concluye. Su huella (`huellaDeLaSemilla`) queda al nacer en
// un acta del registro de su casa: no se puede escoger después, a la vista de
// la lista o de los votos, sin contradecir lo que ya circula.
//
// Si fuera pública antes del cierre, cualquiera sabría qué pareja le saldría al
// pedir un duelo y podría esperar a la que quisiera. También podría, con el par
// de cada duelo y los votos de su bloque, rehacer el libro a medias y deducir
// el sentido de los votos ajenos.
export const LARGO_DE_LA_SEMILLA = 64;
export const semillaNueva = (): string => hexAlAzar(LARGO_DE_LA_SEMILLA);
export const esSemilla = (v: unknown): v is string =>
  typeof v === 'string' && v.length === LARGO_DE_LA_SEMILLA && /^[0-9a-f]+$/.test(v);

// Su compromiso: el SHA-256 de la semilla, escrita como texto.
export const huellaDeLaSemilla = (semilla: string): string => sha256(semilla);

// La sal de una hoja (`hojaDeLaFila`), del libro, del registro o de la lista:
// 128 bits al azar, en 32 dígitos hexadecimales. No sale de la semilla, que se
// publica: con ella, leer una fila anulada sería cuestión de probar contenidos.
export const LARGO_DE_LA_SAL = 32;
export const salNueva = (): string => hexAlAzar(LARGO_DE_LA_SAL);
export const esSal = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v);

// Una huella SHA-256 como la escribe `sha256`: 64 dígitos hexadecimales, en
// minúsculas.
export const esHuella = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);

// Los flujos de cada comicio, por su nombre: el del barajado que da su número
// a cada contribución, «numeracion», uno por comicio, y el del sorteo de los
// duelos, «sorteo», uno por votante. Dos nombres para que ninguna extracción
// sirva a los dos.
//
// Uno por votante, y no uno para todo el comicio gastado en el orden del
// libro: con uno solo, el operador del servicio, que conoce la semilla,
// escogería la pareja de cualquiera adelantando o retrasando peticiones ajenas,
// o sirviendo a nombre de otro un duelo que nadie pidió, y el libro se reharía
// igual. Con el suyo, lo que le sale a cada votante solo depende de sus propios
// duelos y de los pesos del bloque vigente.
//
// La extracción k-ésima de un flujo, contando desde uno: los trece primeros
// dígitos hexadecimales del SHA-256 de su texto, leídos como un entero de 52
// bits y divididos por 2^52, en [0, 1). El de la numeración es
// «numeracion:semilla:lista:k», y el del sorteo de quien tiene el número c del
// censo, «sorteo:semilla:lista:c:k». `lista` es la huella de la lista
// congelada: la semilla se sacó al nacer el comicio, antes de que hubiera
// lista, así que ni quien la guarda supo qué flujos saldrían hasta que la hubo.
//
// Contador y no estado: cada extracción se calcula por su número, sin las
// anteriores, y con 256 bits secretos no se deduce de las que se ven. Se
// rehace fuera con `sha256sum` (README, «El sorteo, paso a paso»).
const extraccionDe = (texto: string): number => parseInt(sha256(texto).slice(0, 13), 16) / 2 ** 52;
export const extraccionDeLaNumeracion = (semilla: string, lista: string, k: number): number =>
  extraccionDe(`numeracion:${semilla}:${lista}:${k}`);
export const extraccionDelSorteo = (semilla: string, lista: string, votante: number, k: number): number =>
  extraccionDe(`sorteo:${semilla}:${lista}:${votante}:${k}`);

// El sorteo de un emparejamiento, el mismo para la sala y para la siembra: el
// libro sembrado sale del flujo de cada votante. Devuelve los dos índices en el
// orden en que se enseñan y se anotan, o `null` si no queda pareja.
export function sortearPar(
  pesos: number[],
  yaJuzgado: (i: number, j: number) => boolean,
  azar: () => number
): [number, number] | null {
  // Sin dos pesos positivos no hay pares; se rechaza sin gastar azar.
  if (pesos.length < 2 || pesos.some(w => !Number.isFinite(w) || w < 0)
    || pesos.filter(w => w > 0).length < 2) return null;
  const total = pesos.reduce((s, w) => s + w, 0);
  if (!Number.isFinite(total)) return null;

  // Sorteo ponderado, con exclusión opcional de un índice ya extraído.
  //
  // La exclusión renormaliza sobre el peso restante: si se pasara del excluido
  // al siguiente, su vecino saldría de más, y la visibilidad (Apéndice I.E)
  // seguiría el orden del vector.
  const extraer = (excluido: number = -1): number => {
    const disponible = excluido < 0 ? total : total - pesos[excluido];
    if (!(disponible > 0)) return -1;
    let r = azar() * disponible;
    for (let i = 0; i < pesos.length; i++) {
      if (i === excluido || pesos[i] === 0) continue;
      r -= pesos[i];
      if (r <= 0) return i;
    }
    // Solo alcanzable por redondeo en coma flotante: el último admisible.
    for (let i = pesos.length - 1; i >= 0; i--) if (i !== excluido && pesos[i] > 0) return i;
    return -1;
  };

  // El lado de cada una, a cara o cruz; la moneda no cambia quién se empareja.
  // Sin ella, para wx > wy, «x primero» frente a «y primero» es
  // (W−wy)/(W−wx) > 1: la mejor puntuada tendería a la izquierda, y cualquier
  // sesgo de posición se sumaría a su puntuación en vez de repartirse al azar.
  // El diseño no dice cuál de las dos va a cada lado: es la divergencia «lado»
  // del README.
  const alAzar = (i: number, j: number): [number, number] =>
    azar() < 0.5 ? [i, j] : [j, i];

  // Como el simulador del diseño: intentos acotados, eficientes si sobran pares.
  for (let intento = 0; intento < 100; intento++) {
    const i = extraer();
    if (i < 0) continue;
    const j = extraer(i);
    if (j < 0) continue;
    if (!yaJuzgado(i, j)) return alAzar(i, j);
  }

  // Si los pares libres pesan poco, cien intentos pueden no bastar: se enumeran
  // los pares sin juzgar y se sortea entre ellos, también por peso (tomar el
  // primero favorecería siempre a las primeras). El simulador da entonces por
  // buena la última pareja, ya juzgada (divergencia «reserva» del README).
  //
  // Se suman los dos órdenes de extracción: P{i,j} = w_i·w_j/W · (1/(W-w_i) +
  // 1/(W-w_j)); el factor 1/W se omite al normalizar. Usar solo w_i·w_j
  // cambiaría la ley cuando un peso concentra el bombo.
  const libres: Array<[number, number, number]> = [];
  let pesoLibre = 0;
  for (let i = 0; i < pesos.length; i++) {
    for (let j = i + 1; j < pesos.length; j++) {
      if (pesos[i] === 0 || pesos[j] === 0 || yaJuzgado(i, j)) continue;
      const w = pesos[i] * pesos[j] * (1 / (total - pesos[i]) + 1 / (total - pesos[j]));
      pesoLibre += w;
      libres.push([i, j, w]);
    }
  }
  if (!libres.length) return null;

  let restante = azar() * pesoLibre;
  for (const [i, j, w] of libres) {
    restante -= w;
    if (restante <= 0) return alAzar(i, j);
  }
  // Solo alcanzable por redondeo en coma flotante: el último admisible.
  const [ui, uj] = libres[libres.length - 1];
  return alAzar(ui, uj);
}

// El CSV de la aplicación. Fuera del servicio, porque la siembra lo usa antes
// de que haya servicio.
//
// Las comillas lo hacen correcto, no seguro: las hojas de cálculo ejecutan como
// fórmula una celda que empieza por `=`, `+`, `-` o `@`, y algunas también tras
// un tabulador o un retorno de carro iniciales. La que separa por el punto y
// coma, como suele hacer en español, parte además cada texto donde lleve uno, y
// toma por un campo vacío las comillas, dobladas, con que empiece el trozo. Por
// eso se neutraliza cada trozo, con un apóstrofo delante, también ante otro
// apóstrofo, y así es reversible: quien lee solo ha de quitarlos (`celdaLeida`),
// y quien rehace una hoja o el censo alfabético, volver a escribir lo leído con
// `filaCsv` o `csvDe`.
//
// El guion entra porque `-1+1` también es fórmula.
const TROZO_QUE_EJECUTAN = /(^|;)(?="*[=+\-@\t\r'])/g;

// Una celda: neutralizada, entre comillas y con las de dentro dobladas.
const celdaDe = (texto: string) => `"${texto.replace(TROZO_QUE_EJECUTAN, "$1'").replace(/"/g, '""')}"`;

// Una fila, como la escribe `csvDe`: sus celdas, separadas por comas. De aquí
// salen también el eslabón del libro y las hojas (`hojaDeLaFila`), que atan
// sus celdas tal como las escribe un documento.
const filaCsv = (fila: readonly string[]): string => fila.map(celdaDe).join(',');

// El eslabón de una fila del libro de Comparaciones: el SHA-256 del eslabón de
// la fila anterior, dos puntos y sus celdas de fecha, hora, votante y hoja
// (`hojaDeLaFila`), en CSV (`filaCsv`). La primera encadena con la huella de la
// lista congelada. Cada eslabón ata su fila y todas las anteriores: quien
// guardó el de su voto (su acuse) comprueba al cierre que su fila y todo lo
// anterior siguen siendo lo que eran cuando votó.
//
// Lo que un olvido cambia en una fila, su acción, su par y su sal, entra por la
// hoja, que la anulada conserva (`libroTrasElOlvido`): su eslabón se rehace
// como los demás, y el acuse de quien votó después sigue valiendo. El votante
// va fuera de la hoja: la fila de otra persona, puesta como anulada a nombre de
// quien se fue, cambia de eslabón.
//
// La sal de cada fila (`salNueva`) se publica al cierre, con lo demás. La hora,
// el votante y la pareja tienen pocos valores, y sin la sal se sacarían por
// tanteo:
//   - dos votantes que juntaran sus acuses reharían las filas ajenas que quedan
//     entre los suyos y leerían esos votos antes de tiempo;
//   - de la hoja que conserva una fila anulada saldría lo que el olvido tachó.
// El olvido borra la sal con el resto.
export const eslabonDe = (anterior: string, fila: readonly [fecha: string, hora: string, votante: string, hoja: string]): string =>
  sha256(`${anterior}:${filaCsv(fila)}`);

// La hoja de una fila: el SHA-256 de su sal, dos puntos y sus celdas, en CSV
// (`filaCsv`). La llevan tres documentos:
//   - el libro de Comparaciones, de cada fila: su acción y su par. Su fecha, su
//     hora y su votante van en su eslabón (`eslabonDe`);
//   - el registro administrativo, de cada acta: su fecha, su hora, su actor y
//     su acción, como se publican;
//   - Contribuciones, de cada una: el nombre de quien la firma y su texto. El
//     nombre, y no el número del censo que publica su columna «Firma», porque
//     al firmar aún no hay números: de quién es cada uno lo dice el censo. Sin
//     el nombre en la hoja, dos contribuciones podrían intercambiar sus firmas
//     y todo seguiría cuadrando.
//
// Un olvido que cambia lo que dice una fila le deja la hoja que tenía y le da
// otra sal (`registroTrasElOlvido`, `contribucionesTrasElOlvido`): la cadena o
// la lista congelada se siguen comprobando enteras, y la hoja, sin la sal de la
// que salió, no confirma lo que alguien adivine. Su acta cita esa fila con la
// hoja que da la sal nueva (`citasDelOlvido`). La fila del libro que un olvido
// anula también conserva su hoja, y se queda sin sal (`libroTrasElOlvido`).
export const hojaDeLaFila = (sal: string, fila: readonly string[]): string =>
  sha256(`${sal}:${filaCsv(fila)}`);

// El eslabón de un acta del registro: el SHA-256 del eslabón de la anterior (en
// la primera, el texto vacío), dos puntos y su hoja. Cada eslabón ata su acta y
// todas las anteriores: quien anotó uno comprueba con él todo lo que había.
export const eslabonDeLaHoja = (anterior: string, hoja: string): string => sha256(`${anterior}:${hoja}`);

export function csvDe(cabeceras: string[], filas: string[][]): string {
  return [cabeceras, ...filas].map(filaCsv).join('\n');
}

// Una línea de la cabecera que explica un documento (la del libro de
// Comparaciones y la de Referentes), en dos celdas:
//   - la almohadilla sola en la primera, para que la línea empiece por «#» y la
//     salte quien lee el CSV (`comment='#'` en pandas);
//   - la frase en la segunda, como cualquier otra celda.
// Si se escribiera suelta tras «# », una coma la partiría en dos celdas, y lo
// que siguiera (el nombre de una casa o de un comicio, que elige otro) llegaría
// a la hoja de cálculo sin comillas: con «=» delante, se ejecutaría al
// importar. Y la línea entera entre comillas ya no empezaría por «#».
export const lineaDeCabecera = (frase: string): string => '#,' + celdaDe(frase);

// Lo firmado en una celda ya leída: sin los apóstrofos que le pone `celdaDe`.
export const celdaLeida = (celda: string): string => celda.replace(/(^|;)'/g, '$1');

// El barajado que reparte los números, reproducible: Fisher-Yates hacia atrás
// (la variante más obvia sesga) con el azar que se le dé. Lo que decide es el
// azar: las contribuciones se barajan con el flujo de la numeración de su
// comicio, secreto hasta que concluye (`barajadoDeLaLista`), y el censo, que
// se publica numerado, con el congruencial de su huella (`barajarConSemilla`).
function barajar(m: number, azar: () => number): number[] {
  const puestos = Array.from({ length: m }, (_, i) => i + 1);
  for (let i = m - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    const aparte = puestos[i];
    puestos[i] = puestos[j];
    puestos[j] = aparte;
  }
  return puestos;
}

// El congruencial lineal, sembrado con un entero de 32 bits: el del censo, que
// no guarda secretos. Predecirlo no da ventaja: el censo se publica numerado, y
// su semilla sale de la huella del censo alfabético.
export function congruencial(semilla: number): () => number {
  let actual = semilla;
  return () => {
    actual = (actual * 1664525 + 1013904223) % 4294967296;
    return actual / 4294967296;
  };
}
export const barajarConSemilla = (m: number, semilla: number): number[] => barajar(m, congruencial(semilla));

// Numerar por el barajado: el número público de cada elemento de la lista
// ordenada es su puesto tras barajarla (`fila` arma cada fila con él). Es la
// regla que cuenta el README («El sorteo, paso a paso»), escrita una vez para
// las contribuciones y el censo.
export function numerarPorBarajado<T, R>(lista: readonly T[], barajado: readonly number[], fila: (elemento: T, numero: number) => R): R[] {
  return barajado.map((i, puesto) => fila(lista[i - 1], puesto + 1));
}

// El barajado de una lista congelada de `n` contribuciones, con la semilla
// de su comicio y la huella de esa lista: su flujo de la numeración.
export function barajadoDeLaLista(n: number, semilla: string, lista: string): number[] {
  let k = 0;
  return barajar(n, () => extraccionDeLaNumeracion(semilla, lista, ++k));
}

// Dos órdenes de textos.
//
// `localeCompare` sin idioma depende del navegador («Iñaki» e «Inés»), y del
// orden alfabético del censo salen la semilla de su barajado y el número de
// cada persona.
//
//   ordenReproducible  Para lo que se sella: por punto de código, sin depender
//                      del idioma ni de las tablas de intercalación. No se
//                      enseña: el censo se baraja después.
//   ordenLegible       Para lo que se lee, como las listas de vínculos. Fija
//                      el español aunque las tablas cambien entre versiones.
//
// `a < b` no basta: compara unidades UTF-16, y un carácter fuera del plano
// básico (un emoji, con sustitutos D800–DBFF) quedaría antes que uno a partir de
// U+E000 («ﬁ», el selector de «❤️», las formas de ancho completo). Por punto de
// código es el orden de los octetos UTF-8, el de `sorted()` en Python o el de
// `LC_ALL=C sort`: quien rehaga la lista fuera del navegador obtiene la misma.
export function ordenReproducible(a: string, b: string): number {
  const comunes = Math.min(a.length, b.length);
  for (let i = 0; i < comunes; i++) {
    if (a.charCodeAt(i) === b.charCodeAt(i)) continue;
    // La primera diferencia, por el punto de código que empieza ahí.
    return a.codePointAt(i)! < b.codePointAt(i)! ? -1 : 1;
  }
  return a.length < b.length ? -1 : a.length > b.length ? 1 : 0;
}

export const ordenLegible = (a: string, b: string): number => a.localeCompare(b, 'es');

// La conjunción que corresponde ante un texto, que suele ser un nombre y
// a veces va entre comillas: «e» ante el sonido «i», salvo en un diptongo
// («Ana e Irene», «Ana e Yvonne», «agua y hielo»), y «u» ante el sonido «o»,
// también el de una cifra («7.º A» u «8.º B», 10 u 11, pero no «11.º», que se
// lee «undécimo»).
export const nexoAnte = (texto: string, nexo: 'y' | 'o' = 'y'): string =>
  nexo === 'y' ? (/^[^\p{L}\p{N}]*(?:h?[ií](?![aeouáéó])|y[b-df-hj-np-tv-xzñ])/iu.test(texto) ? 'e' : 'y')
    : /^[^\p{L}\p{N}]*(?:h?[oó]|8|11(?!\d|\.?[ºª]))/iu.test(texto) ? 'u' : 'o';

// Una enumeración dicha: «a», «a y b», «a, b y c»; con `o`, cuando basta una de
// sus partes: «a, b o c». Las partes vacías se omiten: quien la arma puede
// dejar una frase en blanco cuando no hay nada que decir.
export const enumeracion = (partes: readonly string[], nexo: 'y' | 'o' = 'y'): string => {
  const hay = partes.filter(Boolean), ultima = hay[hay.length - 1] ?? '';
  return hay.length < 2 ? ultima : hay.slice(0, -1).join(', ') + ` ${nexoAnte(ultima, nexo)} ` + ultima;
};

// Lo escrito por alguien, citado en una frase de la pantalla: entero hasta
// cuarenta signos y, si pasa, su principio con puntos suspensivos. Una palabra
// de mil letras taparía la frase y, en una caja que se ensancha con lo que
// lleva (un botón, un grupo de campos), sacaría la página de su ancho.
//
// Se cuentan grafemas (lo que se ve como un signo), no lo que se guarda, que
// es lo que cuenta `caracteresDe`: así el corte no deja media bandera ni media
// familia, ni una letra sin la tilde que se escribió aparte.
export const LARGO_DE_UNA_CITA = 40;
export function citaCorta(texto: string): string {
  const signos = grafemasDe(texto);
  return signos.length > LARGO_DE_UNA_CITA ? signos.slice(0, LARGO_DE_UNA_CITA).join('').trimEnd() + '…' : texto;
}

// Lo que se ve como un signo, uno tras otro: una bandera, una familia o una
// letra con su tilde escrita aparte, cada uno entero. Lo sabe `Intl.Segmenter`,
// que no llegó a Firefox hasta la 125, y la DEMO funciona desde Firefox 121
// (README, «Navegadores»): sin él, se parte por puntos de código, que al menos
// no parten un emoji sencillo, y la aplicación arranca igual.
const GRAFEMAS = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('es', { granularity: 'grapheme' }) : null;
export const grafemasDe = (texto: string): string[] =>
  GRAFEMAS ? Array.from(GRAFEMAS.segment(texto), s => s.segment) : [...texto];

// La lista congelada: las hojas de sus contribuciones (`hojaDeLaFila`), de
// menor a mayor, en CSV con su puesto, y sin texto ni autoría. Su huella se
// publica al abrirse la Votación, y con la semilla del comicio da el flujo de
// su sorteo y el número de cada contribución: el puesto en que el barajado deja
// su hoja. El orden de las hojas no sigue el de llegada de las contribuciones
// ni el del alfabeto.
//
// La sal de cada hoja (32 dígitos al azar, `salNueva`) la saca el dispositivo
// de quien firma, no el servicio, y se publica con los textos al cierre:
// entonces cualquiera rehace las hojas.
export const listaCongeladaDe = (hojas: readonly string[]): string =>
  csvDe(['ID', 'Hoja'], [...hojas].sort().map((hoja, i) => [(i + 1).toString(), hoja]));

// La semilla del congruencial del censo: los ocho primeros dígitos
// hexadecimales de la huella del censo alfabético, no de la del publicado. Se
// rehace con `sha256sum` y una calculadora.
export const semillaDeHuella = (huella: string): number => parseInt(huella.slice(0, 8), 16);
