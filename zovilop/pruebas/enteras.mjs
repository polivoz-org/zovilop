// Ninguna palabra ni cifra se parte por en medio, lo que abre renglón empieza a
// ras y lo de cada renglón va en su línea base.
//
// Si una palabra no cabe en su renglón ni entera en el siguiente, el navegador
// la parte sin guion (`overflow-wrap`): un importe de su moneda, una cifra de
// su decimal, una huella por en medio. Cada corte indica que algo pide más
// sitio del que tiene. Se recorren las pantallas de los cinco roles y los
// manuales a varios anchos, también con la letra muy grande, y ninguna palabra
// visible puede empezar en un renglón y acabar en otro, salvo tras un guion,
// una barra o una raya, o entre letras con `hyphens: auto`. En un título, ni
// eso.
//
// También, una a una: las huellas, que solo se parten entre grupos; la fórmula
// del precio y su cuenta, con cada término entero; los importes de la cuenta
// del Propietario, y lo que se lee de una vez, como cada dato del sello.
//
// Cada chapa lleva la esquina de un control: redonda del todo, al partirse,
// pisaría con su borde la primera y la última letra.
//
// Lo que sigue a un texto sin ser parte de él («Corregir» tras el vínculo, «Tú»
// tras el nombre), si abre renglón, empieza a ras de su columna. Apartado con
// un margen, bajaría con sangría; con un espacio, el espacio se quedaría
// arriba.
//
// Lo que va en una caja dentro de un renglón (un texto con su icono delante,
// una chapa, un enlace) lleva su texto en la línea base, como lo de su lado.
// Una caja flexible en línea toma la de lo primero que lleva, y un icono no
// tiene: se le da su borde de abajo, porque centrado el texto subiría 3 px. La
// marca «DEMO», también, con la frase que presenta.
//
// Dónde se parte un renglón depende de la letra: va con las que dependen de la
// máquina.
import { URL, svc, entrar, abrirNavegador, quieto, ESPACIADO, PANTALLAS_DE_LECTURA, comp, MUY_GRANDE, GRANDE } from './comun.mjs';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 390, height: 800 });

// Teléfono más estrecho, Android corriente e iPhone; con la letra muy grande,
// el más estrecho, el iPhone y la tableta. Lo que abre renglón tras un texto
// se mira además en la tableta, con la letra de fábrica y con el espaciado de
// quien lee (WCAG 1.4.12), y en el portátil con la letra muy grande: ahí se
// parte también la cola de cotejo.
const VISTAS = [[320, ''], [360, ''], [390, ''], [320, MUY_GRANDE], [390, MUY_GRANDE], [768, MUY_GRANDE]];
const MAS_VISTAS = [[768, ''], [768, '', true], [1024, MUY_GRANDE]];
const nombre = ([ancho, letra, espaciado]) =>
  `${ancho} px${letra === MUY_GRANDE ? ' con la letra muy grande' : letra ? ' con la letra grande' : ''}${espaciado ? ' con el espaciado de quien lee' : ''}`;
const ponerVista = async (page, [ancho, letra, espaciado]) => {
  await page.setViewportSize({ width: ancho, height: 800 });
  await page.evaluate(([l, e]) => {
    document.documentElement.style.fontSize = l;
    document.getElementById('espaciado-de-quien-lee')?.remove();
    if (e) document.head.append(Object.assign(document.createElement('style'), { id: 'espaciado-de-quien-lee', textContent: e }));
  }, [letra, espaciado ? ESPACIADO : '']);
  await quieto(page);
};

// Las de `comun.mjs`, la sala con la cuenta activada, que sirve un duelo, y el
// libro publicado.
const RECORRIDOS = [...PANTALLAS_DE_LECTURA, ['Participante', 'Votación', ['/#/votar'], (s) => s.activarConCodigo('123456') === 'ok'],
  ['Participante', 'Clasificación', ['/#/auditoria#comparaciones']]];

// Lo que se acumula por el recorrido: las veces que se ve algo y, de lo que
// falla, en qué vistas y con qué medida; y lo primero que falla, en palabras.
const suma = (cuentas, que) => cuentas.set(que, (cuentas.get(que) ?? 0) + 1);
const veces = (cuentas, que) => cuentas.get(que) ?? 0;
const total = (cuentas) => [...cuentas.values()].reduce((a, n) => a + n, 0);
const apunta = (malas, clave, vista, medida) => {
  const mala = malas.get(clave) ?? { en: new Set(), medidas: [] };
  mala.en.add(nombre(vista)); mala.medidas.push(medida);
  malas.set(clave, mala);
};
const fallan = (malas, medidas = () => '') => malas.size ? `; no en ${malas.size}: ${[...malas].slice(0, 6)
  .map(([clave, mala]) => `${clave}${medidas(mala.medidas)} [${[...mala.en].join(', ')}]`).join('; ')}` : '';

// Palabras partidas a la vista, y cifras con su «%» separado por un espacio
// corriente, que podría abrir renglón. Una palabra va entre espacios corrientes
// en un mismo nodo de texto (el espacio duro no separa: «19,04 €» es una), y
// está partida si su primera y última letra caen en renglones distintos.
// Entonces se busca el corte letra a letra y se mira la letra anterior sin
// contar las invisibles (unión de palabras, espacio sin anchura o guion
// opcional, que si está es un corte de ley).
//
// No se mira lo editable, lo citado tal cual, lo invisible, lo que solo se oye
// ni el texto de un dibujo, que girado bajaría letra a letra.
const PARTIDAS = () => {
  const INTACTO = 'textarea, pre, script, style, svg, .sr-only, [contenteditable]:not([contenteditable="false"]), [aria-hidden="true"]';
  const arriba = (t, i) => {
    const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1);
    const c = [...r.getClientRects()].find((x) => x.width > 0);
    return c ? c.top : null;
  };
  const malas = [];
  let palabras = 0;
  const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = textos.nextNode(); t; t = textos.nextNode()) {
    const e = t.parentElement;
    if (!e || e.closest(INTACTO) || !e.getClientRects().length) continue;
    const s = getComputedStyle(e), salto = (parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.4) / 2;
    // El «%» y la moneda van con su cifra: con un espacio corriente podrían
    // abrir renglón.
    for (const p of t.data.matchAll(/\d[ \t\n\r]+(?:[%€]|US\$)/g)) malas.push(`«${p[0]}», con su signo suelto, en <${e.tagName.toLowerCase()}>`);
    for (const p of t.data.matchAll(/[^ \t\n\r]{2,}/g)) {
      palabras++;
      const desde = p.index, hasta = p.index + p[0].length;
      const primera = arriba(t, desde), ultima = arriba(t, hasta - 1);
      if (primera !== null && ultima !== null && ultima - primera <= salto) continue;
      let antes = null, j = -1;
      for (let i = desde; i < hasta; i++) {
        const y = arriba(t, i);
        if (y === null) continue;
        if (antes !== null && y - antes > salto) { j = i; break; }
        antes = y;
      }
      if (j < 0) continue;
      const corte = t.data.slice(desde, j);
      const visible = corte.replace(/[\u00ad\u200b\u2060]+$/, ''), sinVer = corte.slice(visible.length);
      const a = visible.slice(-1), d = t.data[j];
      // La unión de palabras impide partir; guion opcional y espacio sin
      // anchura son cortes pedidos.
      const deLey = !sinVer.includes('\u2060') && (/[\u00ad\u200b]/.test(sinVer)
        || /[-\/—–]/.test(a)
        || (s.hyphens === 'auto' && !e.closest('h1, h2, h3, h4') && /\p{L}/u.test(a) && /\p{L}/u.test(d)));
      if (!deLey) malas.push(`«${visible}|${t.data.slice(j, hasta)}» en <${e.tagName.toLowerCase()}>`);
    }
  }
  return { palabras, malas };
};

// Las chapas a la vista, partidas o no. Los renglones, por los trozos de su
// texto, sin el que solo se oye. La esquina, la de un control en las cuatro,
// tenga un renglón o varios: lo redondo queda para las personas. Y cabe en el
// relleno de cada lado: su curva acaba antes de la primera letra y empieza
// después de la última.
const CHAPAS = () => {
  const muestra = document.createElement('div'); muestra.style.borderRadius = 'var(--radius-control)'; document.body.append(muestra);
  const deControl = getComputedStyle(muestra).borderTopLeftRadius; muestra.remove();
  const malas = [];
  let partidas = 0, enteras = 0;
  for (const e of document.querySelectorAll('.chapa')) {
    if (!e.checkVisibility()) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const s = getComputedStyle(e), interlinea = parseFloat(s.lineHeight);
    const arribas = [];
    const textos = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let t = textos.nextNode(); t; t = textos.nextNode()) {
      if (!t.data.trim() || t.parentElement.closest('.sr-only')) continue;
      const q = document.createRange(); q.selectNodeContents(t);
      for (const x of q.getClientRects()) if (x.width > 0) arribas.push(x.top);
    }
    arribas.sort((a, b) => a - b);
    const renglones = arribas.filter((y, i) => i === 0 || y - arribas[i - 1] > interlinea / 2).length;
    if (!renglones) continue;
    if (renglones > 1) partidas++; else enteras++;
    const esquinas = [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius];
    const relleno = Math.min(parseFloat(s.paddingLeft), parseFloat(s.paddingRight));
    const texto = e.textContent.replace(/\s+/g, ' ').trim();
    const en = renglones > 1 ? `en ${renglones} renglones` : 'en un renglón';
    if (esquinas.some((x) => x !== deControl))
      malas.push({ texto, como: `${en}, con esquinas de ${[...new Set(esquinas)].join(' y ')} y no de ${deControl}, la de un control` });
    else if (parseFloat(deControl) > relleno + 0.5)
      malas.push({ texto, como: `${en}, con ${deControl} de esquina en ${relleno} px de relleno` });
  }
  return { partidas, enteras, malas };
};
const chapas = { partidas: 0, enteras: 0, malas: new Map() };
const mirarChapas = async (page, donde, vista) => {
  const c = await page.evaluate(CHAPAS);
  chapas.partidas += c.partidas; chapas.enteras += c.enteras;
  for (const { texto, como } of c.malas) apunta(chapas.malas, `${donde}: «${texto}»`, vista, como);
};

// Lo que va en línea tras otra cosa en línea y empieza un renglón más abajo
// de donde ella acaba: abre renglón. Ha de empezar donde empiezan los de su
// caja, a ras de su borde de dentro (en una caja centrada o a la derecha, los
// renglones no empiezan en el mismo sitio, y no se mira). Empieza lo primero
// que se ve: su texto o, si su caja se ve (fondo, borde, imagen), su caja, como
// la de «Tú». No cuenta lo que no se ve: un espacio, lo oculto, lo que va fuera
// del flujo, lo que solo se oye; ni lo que va en un bloque dentro de algo en
// línea, que abre renglón sin seguir a nada.
const SANGRIAS = () => {
  const transparente = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
  const trozos = (n) => {
    if (n.nodeType !== 3) return [...n.getClientRects()].filter((q) => q.width > 0);
    const desde = n.data.search(/\S/);
    if (desde < 0) return [];
    const r = document.createRange(); r.setStart(n, desde); r.setEnd(n, n.data.trimEnd().length);
    return [...r.getClientRects()].filter((q) => q.width > 0);
  };
  const enLinea = (e) => /^inline/.test(getComputedStyle(e).display);
  const marca = (n, ultima) => {
    if (n.nodeType === 3) {
      const t = n.parentElement?.checkVisibility({ visibilityProperty: true }) ? trozos(n) : [];
      return t.length ? (ultima ? t.at(-1) : t[0]) : null;
    }
    if (n.nodeType !== 1 || !n.checkVisibility({ visibilityProperty: true }) || n.matches('.sr-only')) return null;
    const s = getComputedStyle(n);
    if (/^(absolute|fixed)$/.test(s.position)) return null;
    if (/^(svg|img|input|select|textarea|video|canvas)$/i.test(n.localName) || !transparente(s.backgroundColor)
        || (parseFloat(s.borderLeftWidth) > 0 && s.borderLeftStyle !== 'none' && !transparente(s.borderLeftColor))) {
      const t = trozos(n);
      return t.length ? (ultima ? t.at(-1) : t[0]) : null;
    }
    const hijos = [...n.childNodes];
    if (ultima) hijos.reverse();
    for (const h of hijos) {
      if (h.nodeType === 1 && s.display === 'inline' && !/^(inline|contents|none)/.test(getComputedStyle(h).display)) return null;
      const m = marca(h, ultima);
      if (m) return m;
    }
    return null;
  };
  const malas = [], abren = [];
  for (const e of document.querySelectorAll('body *')) {
    if ((e.closest('svg') && e.localName !== 'svg') || !enLinea(e)) continue;
    const m = marca(e, false);
    if (!m) continue;
    let antes = e.previousSibling, u = null;
    for (; antes; antes = antes.previousSibling) if ((u = marca(antes, true))) break;
    if (!antes || (antes.nodeType === 1 && !enLinea(antes)) || m.top + m.height / 2 <= u.bottom) continue;
    let caja = e.parentElement;
    while (/^(inline|contents)$/.test(getComputedStyle(caja).display)) caja = caja.parentElement;
    const s = getComputedStyle(caja);
    if (!/^(left|start|justify)$/.test(s.textAlign)) continue;
    const borde = caja.getBoundingClientRect().left + caja.clientLeft + parseFloat(s.paddingLeft);
    const quien = e.dataset.paso ? `«${e.textContent.trim()}»` : e.localName === 'app-marca-propia' ? '«Tú»' : `<${e.localName}>`;
    abren.push(quien);
    const sangria = Math.round((m.left - borde) * 10) / 10;
    if (Math.abs(sangria) > 0.5)
      malas.push(`${quien === `<${e.localName}>` ? `<${e.localName}> «${e.textContent.replace(/\s+/g, ' ').trim().slice(0, 30)}»` : quien} a ${sangria} px de su columna`);
  }
  return { abren, malas };
};
const sangrias = { abren: new Map(), malas: new Map() };

// Lo que va en línea en su caja (flexible, en rejilla o en bloque) y con su
// texto a la vista, junto a una «x» de la misma letra que se le pone delante:
// las dos, arriba a la misma altura, porque la «x» va en la línea base del
// renglón. La caja flexible o en rejilla la toma de su primer texto; la de
// bloque, del último. Solo se mira donde se nota: si comparte renglón con otro
// texto a la vista o si, sola, el puntal de su renglón (una «x» en caja con la
// letra y el interlineado de su bloque) asoma de ella, y la línea base mueve
// lo que hay debajo. No se mira lo que se alinea por otra cosa (un `align-*`),
// lo que va fuera del flujo, lo oculto ni lo que solo se oye.
const LINEA_BASE = () => {
  const trozos = (n) => {
    const r = document.createRange(); r.selectNodeContents(n);
    return [...r.getClientRects()].filter((q) => q.width > 0);
  };
  const fuera = (x, hasta) => {
    for (; x && x !== hasta; x = x.parentElement) if (/^(absolute|fixed)$/.test(getComputedStyle(x).position)) return true;
    return false;
  };
  const ve = (n) => n.parentElement.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !n.parentElement.closest('.sr-only');
  const enLinea = (e) => /^(inline|contents)$/.test(getComputedStyle(e).display);
  const vistos = [], mirados = [], malas = [];
  for (const e of document.querySelectorAll('body *')) {
    const estilo = getComputedStyle(e);
    if (!/^inline-(flex|grid|block|table)$/.test(estilo.display) || estilo.verticalAlign !== 'baseline') continue;
    if (!e.checkVisibility({ visibilityProperty: true }) || /^(absolute|fixed)$/.test(estilo.position) || e.closest('.sr-only, svg')) continue;
    const textos = [];
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (/\S/.test(n.data) && ve(n) && !fuera(n.parentElement, e)) textos.push(n);
    if (!textos.length) continue;
    const flexible = /flex|grid/.test(estilo.display);
    let bloque = e.parentElement;
    while (enLinea(bloque)) bloque = bloque.parentElement;
    const delBloque = getComputedStyle(bloque), caja = e.getBoundingClientRect();
    // ¿Sola en su renglón? Ningún otro texto de su bloque a su altura.
    let sola = true;
    const otros = document.createTreeWalker(bloque, NodeFilter.SHOW_TEXT);
    for (let n = otros.nextNode(); n && sola; n = otros.nextNode()) {
      if (e.contains(n) || !/\S/.test(n.data) || !ve(n) || fuera(n.parentElement, bloque)) continue;
      let suyo = n.parentElement;
      while (suyo !== bloque && enLinea(suyo)) suyo = suyo.parentElement;
      if (suyo !== bloque && !/^inline/.test(getComputedStyle(suyo).display)) continue;
      if (trozos(n).some((q) => q.bottom > caja.top + 1 && q.top < caja.bottom - 1)) sola = false;
    }
    // Qué es: una chapa, con su punto o su marca (un `::before`) o sin ella; o
    // algo que lleva delante un icono, lo primero que se ve de ello.
    const marca = getComputedStyle(e, '::before').content;
    let primero = null;
    for (const n of e.childNodes) {
      if (n.nodeType === 3) { if (/\S/.test(n.data)) { primero = n; break; } continue; }
      if (n.nodeType !== 1) continue;
      const del = getComputedStyle(n);
      if (del.display === 'none' || /^(absolute|fixed)$/.test(del.position) || n.matches('.sr-only')) continue;
      primero = del.display === 'contents' ? n.querySelector(':scope > svg') ?? n : n;
      break;
    }
    const quien = e.matches('[data-chapa]') ? (/^(none|normal)$/.test(marca) ? 'una chapa' : 'una chapa con su punto o su marca')
      : primero?.localName === 'svg' ? 'algo con su icono delante' : 'otra caja';
    const texto = flexible ? textos[0] : textos.at(-1);
    const deLaLetra = getComputedStyle(texto.parentElement);
    const puntal = document.createElement('span'), x = document.createElement('span');
    puntal.textContent = x.textContent = 'x';
    puntal.style.cssText = `display:inline-block;font-family:${delBloque.fontFamily};font-size:${delBloque.fontSize};`
      + `line-height:${delBloque.lineHeight};font-weight:${delBloque.fontWeight};letter-spacing:normal;`;
    x.style.cssText = `font-family:${deLaLetra.fontFamily};font-size:${deLaLetra.fontSize};font-weight:${deLaLetra.fontWeight};`
      + `font-style:${deLaLetra.fontStyle};line-height:${deLaLetra.lineHeight};white-space:nowrap;letter-spacing:normal;`;
    e.before(puntal, x);
    const p = puntal.getBoundingClientRect(), r = trozos(x.firstChild)[0], ahora = e.getBoundingClientRect();
    const suya = flexible ? trozos(texto)[0] : trozos(texto).at(-1);
    puntal.remove(); x.remove();
    // La «x», en el renglón de la caja; si partió antes, no se compara.
    if (!r || !suya || !(r.bottom > ahora.top && r.top < ahora.bottom)) continue;
    vistos.push(quien);
    const asoma = Math.max(0, ahora.top - p.top) + Math.max(0, p.bottom - ahora.bottom);
    if (sola && asoma <= 0.5) continue;
    mirados.push(quien);
    const desvio = Math.round((suya.top - r.top) * 10) / 10;
    if (Math.abs(desvio) > 0.75) malas.push({ quien, texto: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 30), desvio });
  }
  return { vistos, mirados, malas };
};
const lineaBase = { vistos: new Map(), mirados: new Map(), malas: new Map() };

// Lo que baja la marca «DEMO» de su nota o su recuadro respecto a la frase de
// su lado, por la línea base de su primer renglón: la da una caja vacía puesta
// delante de su texto. Si no cabe a su lado, la frase va debajo, y no se mira.
const MARCAS = () => [...document.querySelectorAll('.recuadro-marca + *')].filter((e) => e.checkVisibility()).flatMap((frase) => {
  const marca = frase.previousElementSibling;
  if (frase.getBoundingClientRect().top >= marca.getBoundingClientRect().bottom) return [];
  const base = (e) => {
    const paso = document.createTreeWalker(e, NodeFilter.SHOW_TEXT, (n) => /\S/.test(n.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP);
    const sonda = document.createElement('span'); sonda.style.display = 'inline-block';
    paso.nextNode().before(sonda);
    const y = sonda.getBoundingClientRect().bottom; sonda.remove();
    return y;
  };
  return [{ frase: frase.textContent.replace(/\s+/g, ' ').trim().slice(0, 30), baja: Math.round((base(marca) - base(frase)) * 10) / 10 }];
});
const marcas = { vistas: 0, malas: new Map() };

// Lo que se lee de una vez, aunque no se parta ninguna palabra: la cuenta de
// una tabla por tramos, cada cifra del sello con lo que cuenta, la fecha de
// sellado con su rótulo y la flecha de un enlace externo con su última palabra.
const JUNTOS = () => {
  const linea = (r) => [...r.getClientRects()].filter((q) => q.width > 0);
  const malos = [], vistos = [];
  const trozos = [['button', 'cuentas de «Mostrar más»', /van \d[\d.]* de \d[\d.]*/g],
                  ['[data-datos]', 'datos del sello', /(?<![\d\/.,])\d[\d.]* \p{L}{2,}|publicado el \S+|a las \S+/gu]];
  for (const [donde, que, patron] of trozos) {
    for (const e of document.querySelectorAll(donde)) {
      if (!e.checkVisibility()) continue;
      const textos = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      for (let t = textos.nextNode(); t; t = textos.nextNode()) {
        for (const m of t.data.matchAll(patron)) {
          const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length);
          const q = linea(r);
          if (!q.length) continue;
          vistos.push(que);
          if (new Set(q.map((x) => Math.round(x.top))).size > 1) malos.push(`«${m[0]}»`);
        }
      }
    }
  }
  // La flecha, a la altura de la última letra que la precede. La de un enlace
  // que es una fila, como los de la ayuda, va centrada a su lado.
  for (const flecha of document.querySelectorAll('a[target=_blank] svg')) {
    const a = flecha.closest('a'), textos = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
    if (!flecha.checkVisibility() || getComputedStyle(a).display !== 'inline') continue;
    let previo = null;
    for (let t = textos.nextNode(); t; t = textos.nextNode())
      if (t.data.trim() && !t.parentElement.closest('.sr-only') && (t.compareDocumentPosition(flecha) & Node.DOCUMENT_POSITION_FOLLOWING)) previo = t;
    if (!previo) continue;
    const fin = previo.data.trimEnd().length, r = document.createRange(); r.setStart(previo, fin - 1); r.setEnd(previo, fin);
    const letra = linea(r)[0], f = flecha.getBoundingClientRect();
    vistos.push('flechas de un enlace externo');
    if (letra && Math.abs((f.top + f.bottom) / 2 - (letra.top + letra.bottom) / 2) > letra.height / 2)
      malos.push(`la flecha tras «${previo.data.trim().slice(-20)}»`);
  }
  return { vistos, malos };
};
const juntos = { vistos: new Map(), malos: new Map() };

console.log('\n— Ninguna palabra ni cifra se parte por en medio —');
{
  let palabras = 0, pantallas = 0;
  for (const [rol, fase, rutas, preparar] of RECORRIDOS) {
    const page = await nuevaSesion({ etiqueta: `enteras ${rol ?? 'portada'}` });
    if (rol) await entrar(page, rol, fase);
    if (preparar) { await svc(page, preparar); await quieto(page); }
    for (const ruta of rutas) {
      await page.goto(URL + ruta); await quieto(page);
      pantallas++;
      const donde = `${rol ? rol + ', ' : ''}${ruta}`, partidas = new Map();
      for (const v of [...VISTAS, ...MAS_VISTAS]) {
        await ponerVista(page, v);
        const g = await page.evaluate(SANGRIAS);
        for (const q of g.abren) suma(sangrias.abren, q);
        for (const x of g.malas) apunta(sangrias.malas, `${donde}: ${x}`, v);
        const l = await page.evaluate(LINEA_BASE);
        for (const q of l.vistos) suma(lineaBase.vistos, q);
        for (const q of l.mirados) suma(lineaBase.mirados, q);
        for (const { quien, texto, desvio } of l.malas) apunta(lineaBase.malas, `${donde}: ${quien} («${texto}»)`, v, desvio);
        for (const { frase, baja } of await page.evaluate(MARCAS)) {
          marcas.vistas++;
          if (Math.abs(baja) > 0.75) apunta(marcas.malas, `${donde}: «${frase}»`, v, baja);
        }
        if (!VISTAS.includes(v)) continue;
        const m = await page.evaluate(PARTIDAS);
        palabras += m.palabras;
        for (const p of m.malas) apunta(partidas, p, v);
        const j = await page.evaluate(JUNTOS);
        for (const q of j.vistos) suma(juntos.vistos, q);
        for (const x of j.malos) apunta(juntos.malos, `${donde}: ${x}`, v);
        await mirarChapas(page, donde, v);
      }
      await ponerVista(page, [390, '']);
      ok(partidas.size === 0,
         `${donde}: ninguna palabra partida en las ${VISTAS.length} vistas${fallan(partidas)}`);
    }
    await page.close();
  }
  ok(pantallas >= 30 && palabras > 100_000, `en total, ${palabras} palabras miradas en ${pantallas} pantallas`);
}

// Los pasos del acceso, que van en su tarjeta, más estrecha: en un teléfono de
// 360 px, también con la letra del navegador a 24 px.
{
  const page = await nuevaSesion({ etiqueta: 'enteras acceso' });
  const partidas = new Map();
  for (const [paso, boton] of [['la fase', /^Participante/], ['la cuenta', /^Votación$/]]) {
    await page.getByRole('button', { name: boton }).click(); await quieto(page);
    for (const v of [[360, ''], [360, '150%']]) {
      await ponerVista(page, v);
      for (const p of (await page.evaluate(PARTIDAS)).malas) apunta(partidas, `${paso}: ${p}`, v);
    }
  }
  ok(partidas.size === 0, `en el acceso, los pasos de la fase y de la cuenta tampoco parten ninguna palabra a 360 px, ni con la letra a 24 px${fallan(partidas)}`);
  await page.close();
}

// Las chapas son de una palabra y en esas vistas ninguna se parte. Para mirar
// también la esquina de una partida, se estrechan las del perfil del
// Participante con la cuenta por activar, cuya chapa dice además adónde ir,
// hasta que la suya se parte.
{
  const page = await nuevaSesion({ etiqueta: 'enteras chapa partida' });
  await entrar(page, 'Participante', 'Votación');
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  await ponerVista(page, [320, MUY_GRANDE]);
  await page.evaluate(() => { for (const e of document.querySelectorAll('.chapa')) e.style.maxWidth = '5em'; });
  await mirarChapas(page, 'Participante, /#/mi-perfil, estrechada', [320, MUY_GRANDE]);
  await page.close();
}

console.log('\n— Y cada chapa, parta o no, lleva la esquina de un control —');
ok(chapas.partidas > 0 && chapas.enteras > 100 && chapas.malas.size === 0,
   `en las mismas pantallas y vistas, ${chapas.partidas === 1 ? 'una chapa partida' : `${chapas.partidas} chapas partidas`} y ${chapas.enteras} de un renglón,`
   + ' todas con la esquina de un control, que cabe en su relleno' + fallan(chapas.malas, ([como]) => ` ${como}`));

console.log('\n— Y lo que sigue a un texto y abre renglón empieza a ras, como lo de encima —');
ok(total(sangrias.abren) > 300 && veces(sangrias.abren, '«Corregir»') > 0 && veces(sangrias.abren, '«Tú»') > 0 && sangrias.malas.size === 0,
   `en las mismas pantallas y ${MAS_VISTAS.length} vistas más, ${total(sangrias.abren)} veces abre renglón lo que sigue a un texto, entre ellas`
   + ` «Corregir» tras el vínculo (${veces(sangrias.abren, '«Corregir»')}) y «Tú» tras el nombre (${veces(sangrias.abren, '«Tú»')}), todas a ras de su columna`
   + fallan(sangrias.malas));

console.log('\n— Y lo de cada renglón va en su línea base: lo que lleva un icono delante, la chapa con su punto —');
{
  const CON_ICONO = 'algo con su icono delante', CON_PUNTO = 'una chapa con su punto o su marca';
  const cuanto = (d) => {
    const a = Math.min(...d.map(Math.abs)), z = Math.max(...d.map(Math.abs));
    return ` ${d[0] > 0 ? 'baja' : 'sube'} ${a === z ? a : `de ${a} a ${z}`} px`;
  };
  ok(total(lineaBase.mirados) > 300 && veces(lineaBase.vistos, CON_ICONO) > 100 && veces(lineaBase.vistos, CON_PUNTO) > 0 && lineaBase.malas.size === 0,
     `en las mismas pantallas y vistas, ${total(lineaBase.vistos)} veces va algo en su caja en un renglón, entre ellas`
     + ` ${veces(lineaBase.vistos, CON_ICONO)} con su icono delante y ${veces(lineaBase.vistos, CON_PUNTO)} chapas con su`
     + ` punto o su marca; ${total(lineaBase.mirados)} donde se notaría (con otro texto en su renglón, o más baja que él), todas con`
     + ' su texto en la línea base del renglón' + fallan(lineaBase.malas, cuanto));
  ok(marcas.vistas >= 20 && marcas.malas.size === 0,
     `  y la marca «DEMO», ${marcas.vistas} veces, en la de la frase que presenta${fallan(marcas.malas, cuanto)}`);
}

console.log('\n— Lo que va junto, en un renglón: la cuenta de «Mostrar más», los datos del sello y la flecha de un enlace externo —');
ok(juntos.vistos.size === 3 && juntos.malos.size === 0,
   `en las mismas pantallas y ${VISTAS.length} vistas, no parte renglón nada de lo que va junto: ${[...juntos.vistos].map(([que, n]) => `${n} ${que}`).join(', ')}${fallan(juntos.malos)}`);

console.log('\n— Cada huella, en ocho grupos de ocho que parten renglón entre ellos y se copian de una pieza —');
{
  // Por huella visible: grupos, cuántos se parten o se salen del párrafo (o de
  // la celda, la del acta que compromete la semilla en el registro), en cuántos
  // renglones va y si cabría en uno, lo que la precede y lo que se copia al
  // seleccionarla.
  // Sin las que miden, sin verse, la columna de una tabla (`medida`).
  const HUELLAS = () => [...document.querySelectorAll('main [data-en-grupos]')].filter((h) => h.checkVisibility() && !h.closest('.medida')).map((h) => {
    const grupos = [...h.querySelectorAll(':scope > span')];
    const parrafo = h.closest('p, td');
    const antes = document.createRange(); antes.setStart(parrafo, 0); antes.setEndBefore(h);
    getSelection().selectAllChildren(h);
    const copia = getSelection().toString();
    getSelection().removeAllRanges();
    const borde = Math.min(parrafo.getBoundingClientRect().right, document.documentElement.clientWidth);
    const cp = getComputedStyle(parrafo);
    const caja = parrafo.getBoundingClientRect().width - parseFloat(cp.paddingLeft) - parseFloat(cp.paddingRight);
    const entera = grupos.reduce((n, g) => n + g.getBoundingClientRect().width + parseFloat(getComputedStyle(g).marginInlineEnd), 0);
    return {
      texto: h.textContent, grupos: grupos.map((g) => g.textContent), copia, antes: antes.toString().slice(-1),
      partidos: grupos.filter((g) => g.getClientRects().length > 1).length,
      fuera: grupos.filter((g) => g.getBoundingClientRect().right > borde + 0.5).length,
      renglones: new Set(grupos.map((g) => Math.round(g.getBoundingClientRect().top))).size,
      cabe: entera <= caja + 0.5
    };
  });
  let huellas = 0;
  for (const [fase, rutas] of [
    ['Clasificación', ['/#/auditoria#participantes', '/#/auditoria#contribuciones', '/#/auditoria#comparaciones',
      '/#/auditoria#referentes', '/#/auditoria#administracion']],
    // En Votación, la de la lista recién congelada y la de la semilla del
    // sorteo, que el libro aún sellado enseña.
    ['Votación', ['/#/auditoria#contribuciones', '/#/auditoria#comparaciones']]
  ]) {
    const page = await ir('Participante', fase, null, { viewport: { width: 320, height: 800 }, etiqueta: `huellas ${fase}` });
    for (const ruta of rutas) {
      await page.goto(URL + ruta); await quieto(page);
      const malas = [];
      let n = 0;
      for (const v of [[320, ''], [320, MUY_GRANDE], [1280, '']]) {
        await ponerVista(page, v);
        const hs = await page.evaluate(HUELLAS);
        n = Math.max(n, hs.length);
        for (const h of hs) {
          const que = [
            !/^[0-9a-f]{64}$/.test(h.texto) && 'no es una huella',
            (h.grupos.length !== 8 || h.grupos.some((g) => g.length !== 8)) && `va en ${h.grupos.map((g) => g.length).join('+')}`,
            h.copia !== h.texto && `se copia «${h.copia}»`,
            !/\s/.test(h.antes) && `va pegada a «${h.antes}»`,
            h.partidos && `parte ${h.partidos} grupos`,
            h.fuera && `se le salen ${h.fuera} grupos`,
            v[0] === 320 && h.renglones < 2 && 'no parte renglón',
            h.cabe && h.renglones > 1 && 'parte aunque cabe entera en un renglón'
          ].filter(Boolean);
          if (que.length) malas.push(`${h.texto.slice(0, 8)}… a ${nombre(v)}: ${que.join(', ')}`);
        }
      }
      huellas += n;
      ok(n > 0 && !malas.length,
         `${fase}, ${ruta}: ${n} ${n === 1 ? 'huella' : 'huellas'} en ocho grupos de ocho; a 320 px, el renglón parte entre grupos y`
         + ' nunca por en medio de uno ni fuera del párrafo, y si cabe entera, va en un renglón; nada pegado delante, y al copiar,'
         + ' la cifra de una pieza'
         + (malas.length ? `: ${malas.slice(0, 3).join('; ')}` : ''));
    }
    await page.close();
  }
  ok(huellas >= 7, `en total, ${huellas} huellas en los cinco documentos`);
}

console.log('\n— La fórmula del precio y su cuenta, con cada término entero —');
{
  // Renglones de un párrafo tal como se pintan: uno nuevo empieza cuando una
  // letra cae más de media altura de renglón por debajo. En cada tarjeta, nombre,
  // cifra y descripción sin pisarse ni salirse.
  const LEER = () => {
    const renglones = (p) => {
      const salto = parseFloat(getComputedStyle(p).lineHeight) / 2, filas = [];
      let y = null;
      const textos = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for (let t = textos.nextNode(); t; t = textos.nextNode()) {
        for (let i = 0; i < t.data.length; i++) {
          const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1);
          const c = [...r.getClientRects()].find((x) => x.width > 0);
          if (!c) continue;
          if (y === null || c.top - y > salto) { filas.push(''); y = c.top; }
          filas[filas.length - 1] += t.data[i];
        }
      }
      return filas.map((f) => f.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim());
    };
    const trozos = (e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].filter((x) => x.width > 0); };
    const choca = (a, z) => a.left < z.right - 0.5 && z.left < a.right - 0.5 && a.top < z.bottom - 0.5 && z.top < a.bottom - 0.5;
    const tarjetas = [...document.querySelectorAll('[data-terminos] > div')];
    const pisadas = tarjetas.filter((d) => {
      const caja = d.getBoundingClientRect();
      const partes = [...d.querySelectorAll(':scope > div:first-child > span'), d.querySelector(':scope > div:last-child')].map(trozos);
      return partes.some((a, i) => partes.some((z, j) => i < j && a.some((x) => z.some((w) => choca(x, w)))))
        || partes.flat().some((x) => x.left < caja.left - 0.5 || x.right > caja.right + 0.5);
    }).map((d) => d.querySelector('span').textContent.trim());
    const ps = [...document.querySelectorAll('main p')];
    return {
      formula: renglones(ps.find((p) => p.textContent.includes('Precio') && p.textContent.includes('juicio'))),
      cuenta: renglones(ps.find((p) => p.textContent.includes('√('))),
      tarjetas: tarjetas.length, pisadas
    };
  };
  // Renglón con un término a medias: paréntesis sin pareja, final en paréntesis,
  // raíz o igual, principio en paréntesis, punto o moneda, o «precio máximo»
  // partido.
  const cojo = (l) => (l.match(/\(/g) || []).length !== (l.match(/\)/g) || []).length
    || /[(√=]$/.test(l) || /^[)·€]/.test(l) || /\bprecio$/.test(l);

  const page = await ir('Propietario', null, '/#/servicio', { etiqueta: 'fórmula' });
  const malos = [], pisadas = [], formula = new Map(), cuenta = new Map();
  let tarjetas = 0;
  for (const v of [[320, ''], [360, ''], [390, ''], [414, ''], [768, ''], [1024, ''], [1280, ''], [320, GRANDE], [360, GRANDE], [320, MUY_GRANDE], [360, MUY_GRANDE], [390, MUY_GRANDE], [768, MUY_GRANDE]]) {
    await ponerVista(page, v);
    const d = await page.evaluate(LEER);
    formula.set(nombre(v), d.formula.length); cuenta.set(nombre(v), d.cuenta.length);
    for (const l of [...d.formula, ...d.cuenta].filter(cojo)) malos.push(`a ${nombre(v)}, «${l}»`);
    if (d.pisadas.length) pisadas.push(`a ${nombre(v)}: ${d.pisadas.join(', ')}`);
    tarjetas = Math.max(tarjetas, d.tarjetas);
  }
  ok(!malos.length && formula.get('320 px') > 1 && cuenta.get('320 px') > 1 && cuenta.get('1280 px') === 1,
     `la fórmula va en ${Math.min(...formula.values())} a ${Math.max(...formula.values())} renglones y su cuenta en ${Math.min(...cuenta.values())} a ${Math.max(...cuenta.values())},`
     + ' y ninguno deja un término a medias: ni un paréntesis sin su pareja, ni una raíz o un igual al final, ni un punto o una moneda al principio'
     + (malos.length ? `: ${malos.slice(0, 4).join('; ')}` : ''));
  ok(tarjetas === 4 && !pisadas.length,
     `y en las ${tarjetas} tarjetas de los términos, el nombre, la cifra y lo que dice no se pisan ni se salen` + (pisadas.length ? `: ${pisadas.slice(0, 3).join('; ')}` : ''));

  // La cuenta más larga que puede salir: la tarifa más alta que admite el marco
  // y doce decimales, que es el tope de `decimalesDeLaCuenta`, con «≈». A 320 px
  // con la letra muy grande, la raíz no cabe entera en un renglón: se parte tras
  // su punto, sin partir una cifra ni desplazar la página de lado.
  await ponerVista(page, [320, MUY_GRANDE]);
  await comp(page, (c) => {
    c.propuesta.precioMaxPorUsuario = 999999.9999;
    c.decimalesDe = () => ({ terminos: 12, media: 12, cuadra: false });
    window.ng.applyChanges(c);
  }, 'app-servicio');
  await quieto(page);
  const larga = await page.evaluate(LEER);
  const entera = await page.evaluate(() => {
    const p = [...document.querySelectorAll('main p')].find((x) => x.textContent.includes('√('));
    return { texto: p.textContent.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim(),
             desplaza: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  const partida = larga.cuenta.findIndex((l) => l.includes('√(') && !l.includes(')'));
  ok(entera.desplaza <= 0 && /\d{12} ≈/.test(entera.texto) && larga.cuenta.join(' ') === entera.texto
     && partida >= 0 && larga.cuenta[partida].endsWith('·') && !larga.cuenta.some((l) => /[(√=]$/.test(l) || /^[)·€]/.test(l)),
     `la cuenta más larga, a 320 px con la letra muy grande, cabe sin desplazar la página de lado: la raíz se parte tras su punto y ninguna cifra por en medio`
     + ` («${larga.cuenta.join(' ⏎ ')}»${entera.desplaza > 0 ? `, y la página se desplaza ${entera.desplaza} px` : ''})`);
  await page.close();
}

console.log('\n— La cuenta del Propietario, cada importe en su renglón y dentro de su tarjeta —');
{
  const page = await ir('Propietario', null, null, { etiqueta: 'la cuenta' });
  const malas = [], juntas = [];
  for (const v of [[320, ''], [360, ''], [390, ''], [320, MUY_GRANDE], [390, MUY_GRANDE], [768, MUY_GRANDE], [1280, '']]) {
    await ponerVista(page, v);
    const cifras = await page.evaluate(() => {
      const caja = document.querySelector('[data-cuenta-del-servicio]');
      const s = getComputedStyle(caja);
      const borde = caja.getBoundingClientRect().right - parseFloat(s.paddingRight) - parseFloat(s.borderRightWidth);
      return [...caja.querySelectorAll('[data-cifra]')].map((c) => {
        const r = document.createRange(); r.selectNodeContents(c);
        const trozos = [...r.getClientRects()].filter((x) => x.width > 0);
        return { cifra: c.textContent.trim(), renglones: new Set(trozos.map((x) => Math.round(x.top))).size,
                 fuera: Math.max(...trozos.map((x) => x.right)) > borde + 0.5, arriba: Math.round(c.getBoundingClientRect().top) };
      });
    });
    for (const c of cifras) if (c.renglones !== 1 || c.fuera) malas.push(`«${c.cifra}» a ${nombre(v)}${c.renglones !== 1 ? `, en ${c.renglones} renglones` : ''}${c.fuera ? ', fuera' : ''}`);
    if (cifras.length !== 2) malas.push(`${cifras.length} importes a ${nombre(v)}, y no dos`);
    else if (cifras[0].arriba === cifras[1].arriba) juntas.push(nombre(v));
  }
  ok(!malas.length, `lo facturado y lo que va en curso, cada importe de una pieza con su moneda y dentro de la tarjeta; a la par a ${juntas.join(', ')}`
     + (malas.length ? `: ${malas.join('; ')}` : ''));
  await page.close();
}

await fin();
