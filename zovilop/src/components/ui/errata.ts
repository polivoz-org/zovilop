// Sugiere la dirección que se quería escribir. Solo si una única dirección
// queda a un par de ediciones; con dos candidatas no se elige.

// Distancia de edición, con la trasposición de letras vecinas («vtoar») como
// una sola edición.
export function distancia(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const coste = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + coste);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// La dirección conocida parecida a la escrita, o null. Una dirección de hasta 4
// letras admite una errata; las demás, dos. Se ignoran mayúsculas y barras en
// los extremos.
//
// La diferencia de largo es una cota inferior de la distancia, así que la que
// ya pasa del tope se descarta sin calcularla: la tabla de `distancia` crece
// con el largo de lo escrito, y un enlace con una dirección muy larga, que no
// se parece a ninguna, congelaría la pestaña al abrirse.
export function direccionParecida(escrita: string, conocidas: readonly string[]): string | null {
  const limpia = escrita.toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!limpia) return null;
  const exacta = conocidas.find(c => c === limpia);
  if (exacta) return exacta;
  const tope = limpia.length <= 4 ? 1 : 2;
  const cerca = conocidas.filter(c => Math.abs(limpia.length - c.length) <= tope && distancia(limpia, c) <= tope);
  return cerca.length === 1 ? cerca[0] : null;
}

// Una dirección con un «%» que no escapa nada («%ZZ», o una letra cortada a
// medias al copiar el enlace: «votaci%C3%B») no se puede leer, y el enrutador
// volvería a la portada sin decir nada, también con la sesión abierta. Esos «%»
// se toman por lo que se ve, texto: la dirección se lee, y si no existe, la
// ruta de lo que no existe lleva a Inicio o, sin sesión, a la portada, y lo
// dice. Las letras que sí se leen se quedan como estaban.
export function sinEscapesRotos(url: string): string {
  return url
    .replace(/(?:%[0-9A-Fa-f]{2})+/g, tramo => {
      return seLee(tramo) ? tramo : letraALetra(tramo);
    })
    .replace(/%(?![0-9A-Fa-f]{2})/g, '%25');
}

// Si un tramo de «%XX» se lee. Mira lo que da `decodeURIComponent` a propósito:
// la compilación de producción quita una llamada cuyo valor nadie usa, y con
// ella el fallo que aquí se espera.
function seLee(tramo: string): boolean {
  try { return decodeURIComponent(tramo) !== ''; } catch { return false; }
}

// Un tramo de «%XX» que no se lee entero, letra a letra: cada una lleva los
// bytes que dice el primero, y la que no se lee queda en texto.
function letraALetra(tramo: string): string {
  let fuera = '';
  for (let i = 0; i < tramo.length;) {
    const primero = parseInt(tramo.slice(i + 1, i + 3), 16);
    const bytes = primero >= 0xF0 ? 4 : primero >= 0xE0 ? 3 : primero >= 0xC0 ? 2 : 1;
    const letra = tramo.slice(i, i + 3 * bytes);
    if (seLee(letra)) {
      fuera += letra;
      i += letra.length;
    } else {
      fuera += '%25' + tramo.slice(i + 1, i + 3);
      i += 3;
    }
  }
  return fuera;
}
