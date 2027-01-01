// Evita que el navegador separe en dos renglones lo que se lee junto:
//
// - Rayas de inciso: la que abre se une a la palabra siguiente y la que cierra
//   a la anterior. El navegador parte a los dos lados de una raya.
// - Punto medio separador («… · activada el…»): se une a lo anterior, para que
//   no abra renglón como una viñeta.
// - Signo de porcentaje («60 %») y moneda («2,50 €», «3 CLP»): se unen a su
//   cifra, como en las plantillas (`60&nbsp;%`). Así también en lo que llega
//   escrito con un espacio corriente: las actas, los motivos del servicio, los
//   manuales.
// - Cifra («500 caracteres», «1 día»): se une a lo que cuenta, la palabra
//   siguiente si va en plural o tras un 1, y no a otra que la siga («de 10 a
//   30», «2 por cotejar»).
//
// La raya se une con U+2060 (WORD JOINER), invisible y mudo. Para lo demás no
// basta, porque se parte tras un espacio aunque lo siga la unión: el espacio
// pasa a ser duro (U+00A0). Los dos van escritos con su escape, para que se
// lean y ningún editor los cambie. Se aplica aquí a todo lo pintado, al cargar
// y al cambiar, en vez de a mano en cada texto. No se tocan los campos
// editables ni el código.
//
// La raya que abre va al principio o tras espacio o signo de apertura, y antes
// de una palabra; la que cierra, tras palabra y antes de espacio, signo de
// cierre o final. Las demás (separadoras, casillas sin dato) no cambian. En el
// borde de un nodo se mira el nodo vecino (en los manuales, «encima —» va
// seguido de una negrita), también para la cifra que va en la suya («cada **8**
// votos»). El punto pegado por los dos lados («0,05·N») no se toca.
const UNION = '\u2060';
const DURO = '\u00a0';
const ABRE = /(?<=^|[\s(«“‘¿¡\[])(—)(?=[^\s,.;:)»”’?!…\]—\u2060])/;
const CIERRA = /(?<=[^\s(«“‘¿¡\[—\u2060])(—)(?=$|[\s,.;:)»”’?!…\]])/;
const RAYA = new RegExp(`${ABRE.source}|${CIERRA.source}`, 'g');
const PUNTO = / ·(?=\s|$)/g;
const CIFRA = /(?<=\d) (?=%|€|US\$|[A-Z]{3}(?!\p{L})|\p{L}+s(?!\p{L}))|(?<=(?<!\d)1) (?=(?!(?:por|con|que|sin)(?!\p{L}))\p{L}{3})/gu;

// `antes` y `despues` son el contexto en la página, para clasificar una raya o
// una cifra en el borde; solo se modifica `texto`.
export function pegarSignos(texto: string, antes = '', despues = ''): string {
  texto = (antes + texto.replace(PUNTO, DURO + '·')).replace(CIFRA, DURO).slice(antes.length);
  if (!texto.includes('—')) return texto;
  const desde = antes.length, hasta = desde + texto.length;
  const pegado = (antes + texto + despues).replace(RAYA, (raya, abre: string | undefined, _cierra, donde: number) =>
    donde < desde || donde >= hasta ? raya : abre ? raya + UNION : UNION + raya);
  return pegado.slice(desde, pegado.length - despues.length);
}

// Lo editable y el código no se tocan.
const INTACTO = 'textarea, pre, code, script, style, [contenteditable]:not([contenteditable="false"])';

// Texto del nodo vecino, saltando los comentarios con que Angular marca sus
// bloques.
function vecino(nodo: Node, lado: 'previousSibling' | 'nextSibling'): string {
  let otro = nodo[lado];
  while (otro?.nodeType === Node.COMMENT_NODE) otro = otro[lado];
  return otro?.textContent ?? '';
}

function pegar(nodo: Node) {
  if (nodo.nodeType !== Node.TEXT_NODE) return;
  const texto = (nodo as Text).data;
  // Dos caracteres, para distinguir un 1 de un 21.
  const antes = /^[— ]/.test(texto) ? vecino(nodo, 'previousSibling').slice(-2) : '';
  const despues = texto.endsWith('—') ? vecino(nodo, 'nextSibling').slice(0, 1) : '';
  const pegado = pegarSignos(texto, antes, despues);
  if (pegado !== texto && !nodo.parentElement?.closest(INTACTO)) (nodo as Text).data = pegado;
}

function repasar(nodo: Node) {
  if (nodo.nodeType !== Node.ELEMENT_NODE) return pegar(nodo);
  const paso = document.createTreeWalker(nodo, NodeFilter.SHOW_TEXT);
  for (let n = paso.nextNode(); n; n = paso.nextNode()) pegar(n);
}

// Al copiar se quitan la unión y el espacio duro, que fuera de la pantalla
// serían caracteres ocultos. Si no hay ninguno, la copia es la normal.
const PEGADO = /\u2060|(?:\u00a0|&nbsp;)(?=·)|(?<=\d(?:<[^>]*>)*)(?:\u00a0|&nbsp;)(?=[%€\p{L}])/gu;
function copiarComoSeEscribio(e: ClipboardEvent) {
  const seleccion = document.getSelection();
  if (!seleccion || seleccion.isCollapsed || !e.clipboardData) return;
  const marcado = document.createElement('div');
  for (let i = 0; i < seleccion.rangeCount; i++) marcado.append(seleccion.getRangeAt(i).cloneContents());
  const texto = seleccion.toString(), html = marcado.innerHTML;
  const limpio = (t: string) => t.replace(PEGADO, (s) => s === UNION ? '' : ' ');
  if (limpio(texto) === texto && limpio(html) === html) return;
  e.clipboardData.setData('text/plain', limpio(texto));
  e.clipboardData.setData('text/html', limpio(html));
  e.preventDefault();
}

// Repasa lo actual y cada texto nuevo o cambiado, con sus vecinos. El
// observador actúa antes de pintar, así que el signo suelto no llega a verse.
export function pegarLosSignos(raiz: Node) {
  document.addEventListener('copy', copiarComoSeEscribio);
  repasar(raiz);
  new MutationObserver(cambios => {
    for (const c of cambios) {
      if (c.type === 'characterData') { pegar(c.target); continue; }
      c.addedNodes.forEach(repasar);
      if (c.previousSibling) pegar(c.previousSibling);
      if (c.nextSibling) pegar(c.nextSibling);
    }
  }).observe(raiz, { childList: true, characterData: true, subtree: true });
}
