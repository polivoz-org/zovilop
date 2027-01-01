// Las cifras que se escriben: en la prosa de las pantallas, en las actas y en
// los documentos. Como las fechas, van en un idioma fijo, el español, y no en
// el de quien mira: cada idioma daría otra huella al mismo libro.
//
// El módulo no depende de ningún otro, para que cualquiera pueda importarlo.
// Las plantillas usan estas funciones a través de sus tuberías
// (`ui/con-millares.pipe.ts`, `ui/dos-decimales.pipe.ts`, `ui/unidad.pipe.ts`).

// Dos cifras con cero delante, para las fechas y las horas.
export const dosCifras = (n: number): string => n.toString().padStart(2, '0');

// Las cifras se escriben con código propio y no con `Intl`: la huella de un
// documento no puede depender de la versión de `Intl` del navegador que lo
// escribió. La regla es la del español: coma decimal y punto de millares desde
// las cinco cifras («1234», «12.345»). Se redondea desde la escritura decimal
// más corta del número, la de `String`, con las mitades alejándose del cero:
// 5/8 da «0,63», y 3/40, que en coma flotante es 0,07499…, «0,08».

// La escritura decimal más corta de un número no negativo, sin exponente:
// «1e-7» pasa a «0.0000001», y «1e+21», a un uno con veintiún ceros. `String`
// solo pone exponente desde 10²¹ o por debajo de la millonésima, y entonces
// todas las cifras quedan al mismo lado de la coma.
function sinExponente(n: number): string {
  const escrita = String(n);
  const e = /^(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(escrita);
  if (!e) return escrita;
  const cifras = e[1] + (e[2] ?? ''), exponente = Number(e[3]) - (e[2]?.length ?? 0);
  return exponente >= 0 ? cifras + '0'.repeat(exponente) : '0.' + cifras.padStart(-exponente, '0');
}

// Un número no negativo redondeado a `decimales`, con las mitades hacia
// arriba: su parte entera y la decimal, de `decimales` cifras.
function redondeado(n: number, decimales: number): [string, string] {
  const [entera, fraccion = ''] = sinExponente(n).split('.');
  const cifras = (entera + fraccion.padEnd(decimales, '0').slice(0, decimales)).split('');
  if ((fraccion[decimales] ?? '0') >= '5') {
    let i = cifras.length - 1;
    for (; i >= 0 && cifras[i] === '9'; i--) cifras[i] = '0';
    if (i < 0) cifras.unshift('1');
    else cifras[i] = String(Number(cifras[i]) + 1);
  }
  const corte = cifras.length - decimales;
  return [cifras.slice(0, corte).join('').replace(/^0+(?=\d)/, ''), cifras.slice(corte).join('')];
}

// Una cifra de `minimo` a `maximo` decimales: los que pasan del mínimo, sin los
// ceros del final («2,50» con un mínimo de dos, y «1,5» con uno de cero). Así
// se escribe un importe (`moneda.ts`). Con el signo de los negativos, también
// el del cero negativo.
export function conDecimales(n: number, minimo: number, maximo: number): string {
  if (Number.isNaN(n)) return 'NaN';
  const signo = n < 0 || Object.is(n, -0) ? '-' : '';
  if (!Number.isFinite(n)) return `${signo}∞`;
  const [entera, decimales] = redondeado(Math.abs(n), maximo);
  let fraccion = decimales;
  while (fraccion.length > minimo && fraccion.endsWith('0')) fraccion = fraccion.slice(0, -1);
  const conPuntos = entera.length < 5 ? entera : entera.replace(/\B(?=(\d{3})+$)/g, '.');
  return signo + conPuntos + (fraccion ? ',' + fraccion : '');
}

// Escribe una cifra con los millares como en español. Las de cuatro cifras no
// los marcan: «1234», pero «12.345». Lleva hasta tres decimales, si los tiene.
export const conMillares = (n: number): string => conDecimales(n, 0, 3);

// Con dos decimales: coma decimal y millares como en español, también desde las
// cinco cifras («1234,50», «12.345,50»).
export const dosDecimales = (n: number): string => conDecimales(n, 2, 2);

// Una cifra con su nombre en el número que le toca: «1 voto», «2 votos».
export const unidad = (n: number, singular: string, plural: string): string => `${conMillares(n)} ${n === 1 ? singular : plural}`;
// Y con el verbo que la precede: «Se ve 1», «Se ven 3».
export const conSuVerbo = (n: number, singular: string, plural: string): string => `${n === 1 ? singular : plural} ${conMillares(n)}`;

// Una cifra en letra, en el género del nombre que la sigue: «un minuto», «una
// semana», «veintiún días», «treinta y una casas». Hasta cien; por encima, en
// cifra (`conMillares`). Así escriben las pantallas, desde su constante, las
// cifras de las reglas que van en una frase.
const HASTA_VEINTINUEVE = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez',
  'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte',
  'veintiún', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
type Genero = 'masculino' | 'femenino';
export function enLetra(n: number, genero: Genero = 'masculino'): string {
  if (!Number.isInteger(n) || n < 0 || n > 100) return conMillares(n);
  const letra = n === 100 ? 'cien'
    : n < 30 ? HASTA_VEINTINUEVE[n]
    : DECENAS[Math.floor(n / 10)] + (n % 10 ? ' y ' + HASTA_VEINTINUEVE[n % 10] : '');
  return genero === 'femenino' ? letra.replace(/[uú]n$/, 'una') : letra;
}

// Y con su nombre: «una semana», «cuatro semanas».
export const unidadEnLetra = (n: number, singular: string, plural: string, genero: Genero = 'masculino'): string =>
  `${enLetra(n, genero)} ${n === 1 ? singular : plural}`;

// Una duración en letra: en minutos si son enteros y, si no, en segundos
// («cinco minutos», «treinta segundos»).
export const duracionEnLetra = (ms: number): string => ms >= 60_000 && ms % 60_000 === 0
  ? unidadEnLetra(ms / 60_000, 'minuto', 'minutos') : unidadEnLetra(ms / 1000, 'segundo', 'segundos');

// Una cifra con su rótulo debajo, en el número que le toca («1 Técnico», «3
// Técnicos»), y si es una falta (un cero que no debería serlo). Las escriben
// los Inicios de la Dirección y del Técnico.
export interface CifraConRotulo { cuantos: number; rotulo: string; falta: boolean }
export const cifraConRotulo = (cuantos: number, uno: string, varios: string, falta = false): CifraConRotulo =>
  ({ cuantos, rotulo: cuantos === 1 ? uno : varios, falta });
