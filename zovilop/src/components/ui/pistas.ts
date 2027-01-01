// Los globos de las pistas (`.pista`, en styles.css) salen con ratón y teclado
// desde la hoja de estilos; el globo cuenta como parte de su rótulo. Esto añade
// lo que la hoja no puede (WCAG 1.4.13):
//
// - Escape los calla sin mover ratón ni foco; vuelven al regresar al rótulo.
// - Pulsar el globo solo lo calla: si no, pulsaría su botón (el de «−7»
//   retrocedería una semana).
// - Al tocar un rótulo («ID», «Pts») el globo queda visible hasta el toque
//   siguiente, marcado con `data-pista-tocada`: el navegador pierde el
//   `:hover` al aparecer el globo y, sin la marca, se apagaría al instante. Lo
//   que se pulsa no se marca (styles.css).
// - El globo va centrado sobre su rótulo, salvo que así se arrime a menos de
//   medio rem del borde de lo que lo recorta (el carril de una tabla que se
//   desplaza de lado) o de la ventana, o asome cortado. Entonces se corre
//   hacia dentro y, si ni así cabe en un renglón, se parte (`encajar`).
//
// El Escape que calla un globo no se corta, porque debe llegar a quien lo
// espera (el campo que se edita). Se apunta aquí, y las salas no lo toman
// además por un «deshacer».
export const escapesDeUnaPista = new WeakSet<Event>();

// Los globos abiertos: con el puntero encima, con el foco del teclado o
// tocados con el dedo.
const PISTAS_ABIERTAS = '.pista:hover, .pista:focus-visible, .pista[data-pista-tocada]';

export function atenderPistas(doc: Document) {
  // Si lo último fue pulsar, y no teclear.
  let pulsando = false;
  // En captura: algunas piezas detienen su Escape (la hoja del día en el
  // teléfono).
  doc.addEventListener('keydown', e => {
    pulsando = false;
    if (e.key !== 'Escape') return;
    let callados = 0;
    doc.querySelectorAll<HTMLElement>(PISTAS_ABIERTAS).forEach(p => { if (callar(p)) callados++; });
    if (callados) escapesDeUnaPista.add(e);
  }, true);

  // Se marca al soltar, porque un arrastre para desplazar se cancela. El
  // siguiente toque o clic en otro sitio lo desmarca.
  let tocada: Element | null = null;
  doc.addEventListener('pointerdown', e => {
    pulsando = true;
    if (!tocada || tocada.contains(e.target as Node)) return;
    tocada.removeAttribute('data-pista-tocada');
    tocada = null;
  }, true);
  doc.addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch') return;
    const pista = (e.target as Element | null)?.closest?.('.pista');
    if (!pista || pista.matches('button, a')) return;
    const r = pista.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    tocada?.removeAttribute('data-pista-tocada');
    tocada = pista;
    pista.setAttribute('data-pista-tocada', '');
  }, true);

  // Se encaja al salir, sea cual sea el motivo: al empezar su fundido
  // (`transitionrun`), que espera 150 ms, ya tiene caja y aún es transparente.
  // No basta con oír al ratón, el foco y el dedo: una tecla con el foco ya
  // puesto por un toque (el de «−7», al abrir la hoja del día en el teléfono)
  // lo vuelve visible al teclado, y su globo sale sin ningún evento.
  //
  // Si lo último fue pulsar, el globo del foco que una pieza pone después se
  // calla, porque taparía lo recién abierto. Solo sale en Safari, que no da el
  // foco a lo que se pulsa y toma ese por uno del teclado (`:focus-visible`).
  doc.addEventListener('transitionrun', e => {
    const pista = e.target as HTMLElement;
    if (e.pseudoElement === '::after' && e.propertyName === 'opacity' && pista.matches?.('.pista'))
      (pulsando && pista.matches(':focus-visible:not(:hover)') ? callar : encajar)(pista);
  }, true);
  // Girar el teléfono mueve el rótulo bajo un globo abierto.
  doc.defaultView?.addEventListener('resize', () =>
    doc.querySelectorAll<HTMLElement>(PISTAS_ABIERTAS).forEach(encajar));

  doc.addEventListener('click', e => {
    // Los clics de teclado y de `click()` (sin posición) son del botón.
    if (!e.detail) return;
    const pista = (e.target as Element | null)?.closest?.('.pista') as HTMLElement | null;
    if (!pista) return;
    const r = pista.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
    // Fuera de su caja pero sobre el elemento: es el globo.
    if (doc.elementFromPoint(e.clientX, e.clientY) !== pista) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    callar(pista);
  }, true);
}

// Corre el globo lo justo para que guarde medio rem de aire con los bordes de
// lo que lo recorta, sin dejar de cubrir el centro del rótulo, para subir a él
// en línea recta (`--corrimiento-del-globo`, styles.css). Lo recorta el primer
// antepasado que recorta (por desbordamiento, como el carril de una tabla que no
// cabe y se desplaza, o por `clip-path`) y, en todo caso, la ventana. El carril
// de una tabla que cabe no recorta nada: su globo puede asomar de ella. Sin el
// aire, el que cabe justo se quedaría pegado al borde. Uno que no se ve
// (callado, o el de lo que se pulsa, con el dedo) no se mide.
//
// Si no cabe con todo el aire, el globo va con el que haya; si no cabe en un
// renglón, se parte a lo ancho que quede, con su aire (`data-globo-partido`,
// con `--ancho-del-globo`).
function encajar(pista: HTMLElement) {
  const globo = getComputedStyle(pista, '::after');
  if (globo.display === 'none') return;
  const raiz = pista.ownerDocument.documentElement;
  let de = 0, hasta = raiz.clientWidth;
  for (let a = pista.parentElement; a && a !== pista.ownerDocument.body; a = a.parentElement) {
    const s = getComputedStyle(a);
    if (s.overflowX === 'visible' && s.clipPath === 'none') continue;
    const c = a.getBoundingClientRect();
    de = Math.max(de, c.left + a.clientLeft);
    hasta = Math.min(hasta, c.left + a.clientLeft + a.clientWidth);
    break;
  }
  const aire = (parseFloat(getComputedStyle(raiz).fontSize) || 16) / 2;
  // Se mide entero: lo partido antes (en otra ventana) quizá ya quepa.
  pista.removeAttribute('data-globo-partido');
  pista.style.removeProperty('--ancho-del-globo');
  let ancho = parseFloat(globo.width);
  if (ancho > hasta - de) {
    pista.style.setProperty('--ancho-del-globo', `${Math.max(0, Math.floor(hasta - de - 2 * aire))}px`);
    pista.setAttribute('data-globo-partido', '');
    ancho = parseFloat(globo.width);
  }
  const holgura = Math.min(aire, Math.max(0, (hasta - de - ancho) / 2));
  // Donde queda centrado: su `left` (el 50 %) cuenta desde el borde de dentro
  // del rótulo, y no desde el de fuera.
  const r = pista.getBoundingClientRect();
  const izq = r.left + pista.clientLeft + parseFloat(globo.left) - ancho / 2;
  const corrimiento = izq < de + holgura ? de + holgura - izq
    : izq + ancho > hasta - holgura ? hasta - holgura - (izq + ancho) : 0;
  const tope = Math.max(-ancho / 2, Math.min(ancho / 2, corrimiento));
  // En píxeles enteros, que no emborronan la letra, y por arriba: redondeado,
  // el que había de correrse menos de medio píxel se quedaría sin su aire.
  const corrido = Math.sign(tope) * Math.ceil(Math.abs(tope) - 0.01);
  pista.style.setProperty('--corrimiento-del-globo', corrido ? `${corrido}px` : '');
}

// Si lo calla ahora: uno ya callado no cuenta.
function callar(pista: HTMLElement): boolean {
  if (pista.hasAttribute('data-pista-callada')) return false;
  pista.setAttribute('data-pista-callada', '');
  const soltar = () => {
    pista.removeAttribute('data-pista-callada');
    pista.removeEventListener('pointerenter', soltar);
    pista.removeEventListener('focus', soltar);
  };
  pista.addEventListener('pointerenter', soltar);
  pista.addEventListener('focus', soltar);
  return true;
}
