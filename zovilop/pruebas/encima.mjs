// Todo lo que se pulsa o se escribe responde al puntero: con el ratón encima,
// se ve distinto.
//
// Con ratón, lo que se pulsa lo dice antes de pulsarlo: el acto macizo se
// aclara, el de contorno se hunde, el enlace engorda su subrayado, el campo
// entinta su borde y el interruptor, su carril. Lo que no responde se lee como
// texto, o como apagado. Aquí se pasa el puntero por encima de cada clase de
// cosa que se pulsa o se escribe, en las pantallas de los cinco roles y en las
// de sin sesión, con lo plegado abierto, el menú de la cuenta y la ventana de
// escribir, en los dos temas. Se exige que cambie ella misma (su aspecto, el
// de lo que lleva dentro o el de sus seudoelementos), y no solo lo que tiene
// detrás, y que el cambio se vea: sus píxeles, antes y con el puntero encima.
//
// No cuentan lo que no se puede usar, lo que lleva a donde ya se está o ya está
// puesto (`aria-current`, la pestaña elegida, el filtro puesto) ni la marca de
// la barra, que es un enlace sin aspecto de mando.
//
// Una clase de cosa la forman su etiqueta, su papel, su tipo y las clases que
// dicen qué es, con el fondo que tiene detrás y su aspecto en reposo: el mismo
// cambio puede verse sobre la página y no sobre lo hundido. De cada clase se
// mira la primera que se puede señalar. Las transiciones se apagan: se mira el
// estado al que llegan.
import { URL, entrar, abrirNavegador, quieto, asentado, activarCuenta, abrirLoPlegado, dosFotogramas, temaDeLaCasa, PANTALLAS } from './comun.mjs';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1280, height: 900 });

// Lo que se pulsa o se escribe. Una opción o una casilla que se pinta encima
// de su `input` invisible se señala por su etiqueta.
const PIEZAS = 'a[href], button, summary, select, textarea, input:not([type="hidden"]), [role="button"], [role="tab"], '
  + '[role="switch"], [role="link"], [role="menuitem"], label:has(> input, > select, > textarea)';
// Lo que no ha de responder: lo que no se puede usar, lo que ya es o ya está
// puesto, y la marca.
const NO_CUENTA = ':disabled, [aria-disabled="true"], [readonly], label:has(> :disabled), '
  + '[aria-current]:not([aria-current="false"]), [aria-pressed="true"], [aria-selected="true"], '
  + 'input[type="radio"]:checked, label:has(> input[type="radio"]:checked), [data-logotipo]';
// Las familias que han de salir en cada tema: si una no sale, el recorrido se
// ha quedado corto, aunque todo lo que vio responda.
const FAMILIAS = [
  ['el acto macizo', '.boton-primario'],
  ['el de contorno', '.boton-secundario'],
  ['el sutil', '.boton-sutil'],
  ['el enlace', '.enlace'],
  ['el destino de la barra', '.destino'],
  ['la pestaña', '.pestana-raya, .pestana'],
  ['la fila que se pulsa', '.fila-pulsable'],
  ['la chapa que se pulsa', '.chapa:is(a, button)'],
  ['la opción', 'label:has(> input[type="radio"])'],
  ['la casilla', 'input[type="checkbox"], label:has(> input[type="checkbox"])'],
  ['el campo de texto', 'input.entrada:not([type="number"])'],
  ['la caja de texto', 'textarea.entrada'],
  ['el campo de cifras', '.cifra > input'],
  ['el desplegable', '.lista > select'],
  ['el interruptor', '.interruptor'],
  ['lo que se despliega', 'app-desplegable > button, .desplegable-nota, .desplegable-titulo, summary'],
  ['la entrada del menú', '.entrada-menu'],
  ['el enlace de un manual', '.manual a[href]'],
  ['el buscador de un manual', '.manual .buscar-manual input'],
  ['lo encontrado en un manual', '.manual .busqueda-manual button'],
  ['la entrada de su índice', '.manual .indice-manual button'],
  ['la vuelta al índice', '.manual .al-indice button']
];

// Las pantallas de `comun.mjs`, y la sala de votación, con la cuenta activada,
// y lo que se encuentra en el manual al buscar en los demás.
const CASOS = [...PANTALLAS, ['Participante', 'Votación', ['/#/votar', '/#/manual/participante?buscar=nombramiento']]];

// Sin transiciones: el estado al que se llega, sin esperarlo.
const QUIETO = '*, *::before, *::after { transition: none !important; }';

// Marca con `data-encima` hasta tres piezas de cada clase aún no vista y
// devuelve qué son; de las ya vistas, a qué familias pertenecen. Se ejecuta en
// la página.
const MARCAR = ([PIEZAS, NO_CUENTA, FAMILIAS, vistas, prefijo]) => {
  // Las clases de sitio, tamaño y estado, que no dicen qué es la pieza.
  const SITIO = new RegExp('^-?[mp][trblxyse]?-|^(w|h|size|min-w|min-h|max-w|max-h|gap|gap-x|gap-y|space-x|space-y|order|col|'
    + 'col-span|row|row-span|self|justify|justify-self|items|content|place-self|place-items|basis|inset|inset-x|inset-y|top|'
    + 'right|bottom|left|start|end|z|overflow|overflow-x|overflow-y|leading|tracking|whitespace|break|line-clamp|aspect|'
    + 'object|float|clear|scroll|snap|translate|origin|cursor|resize|select|duration|ease|delay|animate|ng)-|^(transition|'
    + 'transition-colors|transition-all|relative|absolute|fixed|sticky|static|block|inline|inline-block|inline-flex|'
    + 'inline-grid|flex|grid|hidden|contents|table|sr-only|not-sr-only|truncate|grow|shrink|isolate|flex-1|flex-none|'
    + 'flex-auto|flex-grow|flex-wrap|flex-col|flex-row|shrink-0|grow-0|text-left|text-right|text-center|text-start|text-end|'
    + 'items-center|items-start|items-end|items-baseline|justify-center|justify-between|justify-end|justify-start|w-full|'
    + 'h-full|mx-auto|group|peer)$');
  const propias = (e) => [...e.classList].filter((c) => !SITIO.test(c.split(':').pop().replace(/^!/, ''))).sort();
  const fondo = (e) => {
    for (let n = e.parentElement; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (!/^rgba\(.*, 0\)$/.test(c) && c !== 'transparent') return c;
    }
    return getComputedStyle(document.documentElement).backgroundColor;
  };
  // Lo que la pieza dice ser; sin clases propias, las de lo que lleva dentro
  // o, si tampoco, la de su caja más cercana.
  const clase = (e) => {
    let clases = propias(e).join('.');
    if (!clases) {
      const dentro = [...e.querySelectorAll('[class]')].map(propias).find((l) => l.length);
      let fuera = '';
      for (let n = e.parentElement; n && !fuera; n = n.parentElement) fuera = propias(n)[0] ?? '';
      clases = dentro ? '>' + dentro.join('.') : '<' + fuera;
    }
    const tipo = e.getAttribute('type'), papel = e.getAttribute('role');
    return `${e.localName}${tipo ? `[${tipo}]` : ''}${papel ? `(${papel})` : ''}.${clases} sobre ${fondo(e)}`;
  };
  const quieta = (e) => {
    const s = getComputedStyle(e);
    return [s.color, s.backgroundColor, s.borderTopColor, s.borderBottomColor, s.borderTopWidth, s.textDecorationLine,
      s.textDecorationThickness, s.textUnderlineOffset, s.fontWeight, s.boxShadow, s.opacity].join(' ');
  };
  const visibles = [...document.querySelectorAll(PIEZAS)].filter((e) => {
    if (e.matches(NO_CUENTA) || e.closest('[inert], [aria-hidden="true"]')) return false;
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    if (getComputedStyle(e).pointerEvents === 'none') return false;
    const r = e.getBoundingClientRect();
    return r.width >= 4 && r.height >= 4;
  });
  const familias = (lista) => FAMILIAS.filter(([, sel]) => lista.some((x) => x.matches(sel))).map(([nombre]) => nombre);
  const nuevas = new Map(), otraVez = new Map();
  for (const e of visibles) {
    const c = clase(e), f = c + ' | ' + quieta(e);
    if (vistas.includes(f)) { otraVez.set(f, [...(otraVez.get(f) ?? []), e]); continue; }
    const v = nuevas.get(f) ?? { clase: c, lista: [] };
    if (v.lista.length >= 3) continue;
    v.lista.push(e);
    nuevas.set(f, v);
  }
  return {
    nuevas: [...nuevas].map(([f, { clase, lista }], k) => {
      lista.forEach((e, j) => { e.dataset.encima = `${prefijo}${k}-${j}`; });
      const e = lista[0];
      return {
        firma: f, clase, marcas: lista.map((_, j) => `${prefijo}${k}-${j}`), familias: familias(lista),
        nombre: (e.getAttribute('aria-label') || e.innerText || e.value || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 40)
      };
    }),
    // Las de clases ya vistas: lo que se vio de su clase vale para ellas, y su
    // familia cuenta como vista.
    otraVez: [...otraVez].map(([f, lista]) => [f, familias(lista)])
  };
};

// Lleva la pieza al centro de la ventana y dice dónde señalarla y qué
// fotografiar; nada, si no está o lo que hay en ese punto es otra cosa.
const PREPARAR = (marca) => {
  const e = document.querySelector(`[data-encima="${marca}"]`);
  if (!e) return null;
  e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  const r = e.getClientRects()[0];
  if (!r) return null;
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const t = document.elementFromPoint(x, y);
  if (!t || !(t === e || e.contains(t) || (t.closest('label') && t.closest('label') === e.closest('label')))) return null;
  // La caja que se fotografía: la pieza y lo que dibuja con ella (la flecha de
  // un desplegable, las de un campo de cifras), con 4 px de margen para el
  // subrayado, que cae bajo la caja del texto.
  const caja = (e.closest('.lista, .cifra') ?? e).getBoundingClientRect();
  const x0 = Math.max(0, Math.floor(caja.left - 4)), y0 = Math.max(0, Math.floor(caja.top - 4));
  const x1 = Math.min(innerWidth, Math.ceil(caja.right + 4)), y1 = Math.min(innerHeight, Math.ceil(caja.bottom + 4));
  // La casilla del navegador cambia al pasar sin que cambie su estilo.
  const nativa = [e, ...e.querySelectorAll('input')].some((n) => n.matches('input[type="checkbox"], input[type="radio"]')
    && getComputedStyle(n).appearance !== 'none' && n.checkVisibility({ opacityProperty: true }));
  return { x, y, nativa, clip: { x: x0, y: y0, width: Math.max(1, x1 - x0), height: Math.max(1, Math.min(y1 - y0, 400)) } };
};

// El aspecto de la pieza: ella, lo que lleva dentro, sus seudoelementos y lo
// que dibuja con ella.
const ASPECTO = (marca) => {
  const e = document.querySelector(`[data-encima="${marca}"]`);
  if (!e) return '';
  const caja = e.closest('.lista, .cifra') ?? e;
  const P = ['color', 'backgroundColor', 'backgroundImage', 'borderTopColor', 'borderRightColor', 'borderBottomColor',
    'borderLeftColor', 'borderTopWidth', 'borderBottomWidth', 'outlineStyle', 'outlineColor', 'outlineWidth', 'boxShadow',
    'textDecorationLine', 'textDecorationColor', 'textDecorationThickness', 'textUnderlineOffset', 'opacity', 'transform',
    'translate', 'scale', 'filter', 'fill', 'stroke', 'fontWeight', 'content', 'display'];
  return [caja, ...caja.querySelectorAll('*')].slice(0, 80).map((n) => ['', '::before', '::after']
    .map((s) => { const c = getComputedStyle(n, s || null); return P.map((p) => c[p]).join('|'); }).join(' ')).join(' / ');
};

// Señala una pieza (la primera de sus marcas que se puede señalar) y dice si
// cambia ella misma y si se ve; nada, si no se pudo señalar ninguna.
const mirar = async (page, marcas) => {
  for (const marca of marcas) {
    await page.mouse.move(1, 1);
    const sitio = await page.evaluate(PREPARAR, marca);
    if (!sitio) continue;
    await dosFotogramas(page);
    const antes = await page.screenshot({ clip: sitio.clip });
    const aspecto = await page.evaluate(ASPECTO, marca);
    await page.mouse.move(sitio.x, sitio.y);
    await dosFotogramas(page);
    const encima = await page.screenshot({ clip: sitio.clip });
    const otro = await page.evaluate(ASPECTO, marca);
    await page.mouse.move(1, 1);
    const seVe = !antes.equals(encima);
    return { seVe, propio: otro !== aspecto || (sitio.nativa && seVe) };
  }
  return null;
};
const responde = (r) => !!r && r.propio && r.seVe;
const que = (r) => !r.propio && !r.seVe ? 'no cambia' : !r.propio ? 'solo cambia lo que tiene detrás' : 'cambia y no se ve';

console.log('\n— El detector ve lo que no responde —');
{
  const page = await ir('Participante', 'Votación', '/#/panel', { etiqueta: 'detector' });
  await page.addStyleTag({ content: QUIETO });
  // Sobre lo hundido: un botón que no cambia, uno que se aclara, uno que pasa
  // al gris de lo que tiene detrás (cambia y no se ve) y un enlace que no
  // cambia en una fila que sí (solo cambia lo que tiene detrás).
  await page.evaluate(() => {
    const sonda = document.createElement('div');
    sonda.id = 'sonda';
    sonda.innerHTML = `<style>
      #sonda { display: flex; gap: 1rem; padding: 1rem; background: var(--color-superficie-hundida); }
      #sonda button { padding: 0.5rem 0.75rem; border: 1px solid var(--color-borde-control); }
      #sonda .viva:hover { background: var(--color-superficie); }
      #sonda .igual:hover { background: var(--color-superficie-hundida); }
      #sonda .fila { padding: 0.5rem; }
      #sonda .fila:hover { background: var(--color-superficie); }
    </style>
    <button type="button" data-encima="muda">Muda</button>
    <button type="button" class="viva" data-encima="viva">Viva</button>
    <button type="button" class="igual" data-encima="igual">Igual</button>
    <div class="fila"><a href="#/panel" data-encima="prestada">Prestada</a></div>`;
    document.querySelector('main').prepend(sonda);
  });
  const v = {};
  for (const marca of ['muda', 'viva', 'igual', 'prestada']) v[marca] = await mirar(page, [marca]);
  ok(v.muda?.propio === false && v.muda?.seVe === false && !responde(v.muda), `el botón que no cambia, no responde (${v.muda ? que(v.muda) : 'no se pudo señalar'})`);
  ok(responde(v.viva), 'el que se aclara, responde');
  ok(v.igual?.propio === true && v.igual?.seVe === false && !responde(v.igual),
     `el que pasa al gris de lo que tiene detrás, no (${v.igual ? que(v.igual) : 'no se pudo señalar'})`);
  ok(v.prestada?.propio === false && v.prestada?.seVe === true && !responde(v.prestada),
     `ni el enlace que no cambia en una fila que sí (${v.prestada ? que(v.prestada) : 'no se pudo señalar'})`);
  await page.close();
}

for (const tema of ['claro', 'oscuro']) {
  console.log(`\n— Con ratón, todo lo que se pulsa o se escribe responde al pasar, en el tema ${tema} —`);
  const vistas = new Map();
  let pantallas = 0, marcadas = 0;
  for (const [rol, fase, rutas, botones] of CASOS) {
    const page = await nuevaSesion({ etiqueta: `encima ${tema}` });
    if (tema === 'oscuro') await temaDeLaCasa(page, 'oscuro');
    if (rol) await entrar(page, rol, fase);
    if (rol === 'Participante') { await page.goto(URL + '/#/panel'); await quieto(page); await activarCuenta(page); }
    for (const ruta of rutas) {
      await page.goto(URL + ruta); await quieto(page);
      await page.addStyleTag({ content: QUIETO });
      const donde = ruta.slice(3) || 'portada';
      pantallas++;
      // Tres pasadas: como llega; con lo que se abre (el menú, la ventana), y
      // con lo plegado abierto. Lo de detrás de una ventana, en la primera.
      for (const pasada of ['', ', abierto', ', con lo plegado abierto']) {
        if (pasada === ', abierto') {
          if (!botones) continue;
          for (const nombre of botones) { await page.getByRole('button', { name: nombre }).first().click(); await asentado(page, 300); }
        }
        // Sin transiciones, que quita `QUIETO`, lo abierto se pinta enseguida,
        // y a veces sin cambiar la firma: basta la quietud, que ya espera
        // `abrirLoPlegado`.
        if (pasada === ', con lo plegado abierto' && !await abrirLoPlegado(page)) continue;
        const { nuevas, otraVez } = await page.evaluate(MARCAR, [PIEZAS, NO_CUENTA, FAMILIAS, [...vistas.keys()], `${marcadas++}-`]);
        for (const [firma, familias] of otraVez) vistas.get(firma).familias = [...new Set([...vistas.get(firma).familias, ...familias])];
        for (const n of nuevas) {
          const r = await mirar(page, n.marcas);
          if (r) vistas.set(n.firma, { ...n, ...r, donde: donde + pasada });
        }
      }
    }
    await page.close();
  }
  const todas = [...vistas.values()];
  const mudas = todas.filter((x) => !responde(x));
  ok(todas.length >= 100 && mudas.length === 0,
     `en ${pantallas} pantallas, las ${todas.length} clases de cosas que se pulsan o se escriben cambian ellas mismas, y a la vista, con el puntero encima`
     + (mudas.length ? `; no: ${mudas.map((x) => `«${x.nombre}» (${x.clase}) en ${x.donde}: ${que(x)}`).join('; ')}` : ''));
  const faltan = FAMILIAS.map(([nombre]) => nombre).filter((nombre) => !todas.some((x) => x.familias.includes(nombre)));
  ok(faltan.length === 0, `  y entre ellas están las ${FAMILIAS.length} familias, de «${FAMILIAS[0][0]}» a «${FAMILIAS.at(-1)[0]}»`
     + (faltan.length ? `; falta ${faltan.join(', ')}` : ''));
}

await fin();
