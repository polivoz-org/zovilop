// Lo que se mueve va a uno de tres pasos y con una curva, y el anillo del foco
// llega al instante. Así se mueve igual lo que hace lo mismo, y quien usa el
// teclado ve enseguida dónde está.
//
// Tres pasos, todos con la misma curva, la que arranca deprisa y frena al
// llegar (styles.css):
//   - el breve (120 ms), lo que responde al puntero, al dedo o a la tecla;
//   - el medio (200), lo que gira o se desliza;
//   - el largo (300), lo que entra o cambia entero.
// Aquí se leen las transiciones y las animaciones de cada elemento, en las
// pantallas de los cinco roles y en las de sin sesión. Ninguna dura otra cosa
// ni lleva otra curva, ninguna alcanza `all` ni el contorno, y ninguna se
// demora, salvo el globo de una pista, que espera a que el puntero se pare.
// Solo la raya de carga, que corre sin fin, va a su compás.
//
// Después, lo que se ve: las barras del comicio de ejemplo de la portada, que
// solo se mueven cuando se les pide; el anillo del foco, que llega entero y en
// su color en el mismo fotograma que el foco, y el cambio de tema (del
// sistema, del perfil o de otra pestaña), que funde todo a la vez en el paso
// largo, sin nada de golpe.
import { URL, entrar, conColores, abrirNavegador, quieto, asentado, activarCuenta, enLaSalaDeVotar, atrasarDuelo, hasta, transicionesAcabadas, dosFotogramas, abrirLoPlegado, PANTALLAS } from './comun.mjs';

const { b, ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1280, height: 900 });

const PASOS = [120, 200, 300];
const CURVA = 'cubic-bezier(0.2, 0, 0, 1)';
const PASO_LARGO = 300;

// Lo que ha de moverse, por paso: si una no sale, el recorrido se ha quedado
// corto, aunque todo lo que vio vaya a su paso.
const FAMILIAS = [
  ['el color de un mando', '.boton', 120],
  ['la fila que se realza', '.fila-cuerpo, .fila-pulsable', 120],
  ['la flecha que se asoma', '.flecha', 120],
  ['el globo de una pista', '.pista::after', 120],
  ['la pantalla que llega', '[data-pantalla]', 120],
  ['la flecha de lo que se despliega', '.giro', 200],
  ['el interruptor', '.interruptor-animado', 200],
  ['lo que crece', '.crece', 300],
  ['lo desplegado', '.animate-despliegue', 300],
  ['lo que entra', '.animate-fade-in', 300],
  ['el pulgar de la barra de confirmar', '.barra-pulgar', 300]
];

// Lee, en la página, cada transición y animación con duración de los
// elementos y seudoelementos de `raiz`. Devuelve todas, con sus familias, y
// aparte las que no van a su paso, con el porqué.
const LEER = ([PASOS, CURVA, FAMILIAS, raiz]) => {
  const lista = (v) => v.split(/,(?![^(]*\))/).map((x) => x.trim());
  const ms = (v) => /ms$/.test(v) ? parseFloat(v) : parseFloat(v) * 1000;
  const desc = (e) => {
    const c = [...e.classList].filter((x) => !/^(ng-|max-|min-|sm:|md:|lg:|xl:|print:|p[xytrblse]?-|m[xytrblse]?-|w-|h-|gap|flex|items|justify|text-(pequeno|micro|base)|font-|-)/.test(x)).slice(0, 4).join('.');
    return e.tagName.toLowerCase() + (c ? '.' + c : '');
  };
  const casa = (e, ps, sel) => sel.split(/,\s*/).some((parte) => {
    const [base, pseudo] = parte.split('::');
    return (pseudo ? ps === '::' + pseudo : !ps) && e.matches(base);
  });
  const mueven = [], fuera = [];
  for (const e of document.querySelectorAll(raiz)) {
    for (const ps of [null, '::before', '::after', ...(e.tagName === 'DIALOG' ? ['::backdrop'] : [])]) {
      const estilo = getComputedStyle(e, ps);
      if (ps && ps !== '::backdrop' && estilo.content === 'none') continue;
      const quien = desc(e) + (ps || '');
      const familias = FAMILIAS.filter(([, sel]) => casa(e, ps, sel));
      const props = lista(estilo.transitionProperty), durs = lista(estilo.transitionDuration), curvas = lista(estilo.transitionTimingFunction), esperas = lista(estilo.transitionDelay);
      props.forEach((p, i) => {
        const d = ms(durs[i % durs.length]);
        if (!(d > 0)) return;
        const c = curvas[i % curvas.length], espera = ms(esperas[i % esperas.length]);
        const mal = [
          !PASOS.includes(Math.round(d)) && `dura ${Math.round(d)} ms`,
          c !== CURVA && `con ${c}`,
          p === 'all' && 'lleva transición en `all`',
          /^outline/.test(p) && 'lleva transición en el contorno',
          espera > 0 && !(espera === 150 && e.matches('.pista') && ps === '::after') && `se demora ${espera} ms`
        ].filter(Boolean);
        mueven.push({ quien, que: p, d: Math.round(d), familias: familias.filter(([, , paso]) => paso === Math.round(d)).map(([n]) => n) });
        if (mal.length) fuera.push(`${quien} (${p}): ${mal.join(', ')}`);
      });
      if (estilo.animationName !== 'none') {
        const nombres = lista(estilo.animationName), adurs = lista(estilo.animationDuration), acurvas = lista(estilo.animationTimingFunction),
          vueltas = lista(estilo.animationIterationCount), aesperas = lista(estilo.animationDelay);
        nombres.forEach((n, i) => {
          const d = Math.round(ms(adurs[i % adurs.length]));
          const c = acurvas[i % acurvas.length], v = vueltas[i % vueltas.length], espera = ms(aesperas[i % aesperas.length]);
          // La raya de carga corre sin fin, a su compás.
          if (v === 'infinite' && e.matches('.barra-cargando > *')) return;
          const mal = [
            !PASOS.includes(d) && `dura ${d} ms`,
            c !== CURVA && `con ${c}`,
            v !== '1' && `se repite (${v})`,
            espera > 0 && `se demora ${espera} ms`
          ].filter(Boolean);
          mueven.push({ quien, que: n, d, familias: familias.filter(([, , paso]) => paso === d).map(([f]) => f) });
          if (mal.length) fuera.push(`${quien} (animación ${n}): ${mal.join(', ')}`);
        });
      }
    }
  }
  return { mueven, fuera };
};

console.log('\n— El detector ve lo que va a otro paso —');
{
  const page = await ir('Participante', 'Votación', '/#/panel', { etiqueta: 'detector' });
  // Con los valores escritos, y no con los del vocabulario: el detector no
  // depende de la hoja que mira.
  await page.evaluate(() => {
    const sonda = document.createElement('div');
    sonda.id = 'sonda';
    sonda.innerHTML = `<style>
      #sonda .bien { transition: color 200ms cubic-bezier(0.2, 0, 0, 1); }
      #sonda .lento { transition: color 150ms cubic-bezier(0.2, 0, 0, 1); }
      #sonda .blanda { transition: color 120ms ease; }
      #sonda .todo { transition: all 120ms cubic-bezier(0.2, 0, 0, 1); }
      #sonda .contorno { transition: outline-color 120ms cubic-bezier(0.2, 0, 0, 1); }
      #sonda .tarde { transition: color 120ms cubic-bezier(0.2, 0, 0, 1) 50ms; }
      #sonda .larga { animation: fade-in 400ms cubic-bezier(0.2, 0, 0, 1); }
      #sonda .sin-fin { animation: fade-in 300ms cubic-bezier(0.2, 0, 0, 1) infinite; }
      #sonda .detras::after { content: ''; transition: opacity 500ms linear; }
    </style>
    <span class="bien">bien</span><span class="lento">lento</span><span class="blanda">blanda</span><span class="todo">todo</span>
    <span class="contorno">contorno</span><span class="tarde">tarde</span><span class="larga">larga</span>
    <span class="sin-fin">sin fin</span><span class="detras">detrás</span>`;
    document.querySelector('main').prepend(sonda);
  });
  const { fuera } = await page.evaluate(LEER, [PASOS, CURVA, FAMILIAS, '#sonda *']);
  const dice = (clase) => fuera.filter((f) => f.startsWith(`span.${clase}`)).join('; ');
  ok(!dice('bien'), `la que gira en el paso medio con la curva va a su paso${dice('bien') ? ` (dice: ${dice('bien')})` : ''}`);
  ok(/dura 150 ms/.test(dice('lento')), `la que dura 150 ms, no (${dice('lento') || 'no la ve'})`);
  ok(/con ease/.test(dice('blanda')), `ni la que va con otra curva (${dice('blanda') || 'no la ve'})`);
  ok(/transición en `all`/.test(dice('todo')), `ni la que lleva transición en todo (${dice('todo') || 'no la ve'})`);
  ok(/transición en el contorno/.test(dice('contorno')), `ni la que la lleva en el contorno (${dice('contorno') || 'no la ve'})`);
  ok(/se demora 50 ms/.test(dice('tarde')), `ni la que se demora (${dice('tarde') || 'no la ve'})`);
  ok(/dura 400 ms/.test(dice('larga')), `ni la animación de 400 ms (${dice('larga') || 'no la ve'})`);
  ok(/se repite \(infinite\)/.test(dice('sin-fin')), `ni la que se repite sin fin (${dice('sin-fin') || 'no la ve'})`);
  ok(/::after \(opacity\): dura 500 ms, con linear/.test(dice('detras')), `ni la de un seudoelemento (${dice('detras') || 'no la ve'})`);
  await page.close();
}

console.log('\n— Todo lo que se mueve va a uno de los tres pasos, con la curva —');
{
  const vistas = new Map(), fuera = new Map();
  let pantallas = 0;
  const leer = async (page, donde) => {
    const r = await page.evaluate(LEER, [PASOS, CURVA, FAMILIAS, 'body *']);
    for (const m of r.mueven) {
      const v = vistas.get(m.quien) ?? { pasos: new Set(), familias: new Set() };
      v.pasos.add(m.d); m.familias.forEach((f) => v.familias.add(f));
      vistas.set(m.quien, v);
    }
    for (const f of r.fuera) if (!fuera.has(f)) fuera.set(f, donde);
  };
  // Las pantallas de `comun.mjs`; la sala de votación se mira más abajo, con su
  // barra.
  for (const [rol, fase, rutas, botones] of PANTALLAS) {
    const page = await nuevaSesion({ etiqueta: 'paso' });
    if (rol) await entrar(page, rol, fase);
    if (rol === 'Participante') { await page.goto(URL + '/#/panel'); await quieto(page); await activarCuenta(page); }
    for (const ruta of rutas) {
      await page.goto(URL + ruta); await quieto(page);
      const donde = ruta.slice(3) || 'portada';
      pantallas++;
      await leer(page, donde);
      if (botones) {
        for (const nombre of botones) { await page.getByRole('button', { name: nombre }).first().click(); await asentado(page, 300); }
        await leer(page, donde + ', abierto');
      }
      // Lo abierto se pinta en el fotograma siguiente, a veces sin cambiar la
      // firma: basta la quietud, que ya espera `abrirLoPlegado`.
      if (await abrirLoPlegado(page)) await leer(page, donde + ', con lo plegado abierto');
    }
    await page.close();
  }
  // La sala de votación, con la barra a la vista y su pulgar.
  {
    const page = await nuevaSesion({ etiqueta: 'paso en la sala' });
    await enLaSalaDeVotar(page);
    await page.locator('[data-duelo]').first().getByRole('button', { name: /^Votar/ }).click();
    await atrasarDuelo(page);
    await hasta(page, () => !!document.querySelector('[role="slider"]:not([aria-disabled="true"])')); await dosFotogramas(page);
    pantallas++;
    await leer(page, 'votar, con la barra');
    await page.close();
  }
  const todas = [...vistas.values()];
  const pasos = [...new Set(todas.flatMap((v) => [...v.pasos]))].sort((x, y) => x - y);
  ok(vistas.size >= 60 && fuera.size === 0,
     `en ${pantallas} pantallas, las ${vistas.size} clases de cosas que se mueven van a ${pasos.join(', ')} ms, con la curva de la casa, sin \`all\`, sin el contorno y sin demorarse`
     + (fuera.size ? `; no: ${[...fuera].map(([f, donde]) => `${f} en ${donde}`).join('; ')}` : ''));
  const faltan = FAMILIAS.map(([nombre]) => nombre).filter((nombre) => !todas.some((v) => v.familias.has(nombre)));
  ok(faltan.length === 0 && pasos.join() === PASOS.join(),
     `  y entre ellas están las ${FAMILIAS.length} familias, de «${FAMILIAS[0][0]}» (breve) a «${FAMILIAS.at(-1)[0]}» (largo)`
     + (faltan.length ? `; falta ${faltan.join(', ')}` : ''));
}

console.log('\n— Las barras del comicio de ejemplo de la portada crecen al paso largo, y solo cuando se pide —');
{
  // «Quién te lee» enseña un comicio de ejemplo en tres momentos, que elige
  // quien lee. Al cambiar de momento, sus diez barras van a su nuevo largo en
  // el paso largo, con la curva y sin demora, como todo lo que crece. Ninguna
  // se mueve antes: ni al abrir la portada ni al entrar la figura en la vista.
  // Con el movimiento reducido llegan de una vez.
  const page = await nuevaSesion({ etiqueta: 'barras del ejemplo' });
  await page.goto(URL + '/#/'); await quieto(page);
  const BARRAS = '[data-ejemplo] [data-proporcion] > *';
  // Las transiciones de largo en marcha en las barras, cada una como va.
  const enMarcha = (barras) => [...document.querySelectorAll(barras)].flatMap((b) => b.getAnimations())
    .filter((a) => a instanceof CSSTransition && a.transitionProperty === 'width')
    .map((a) => { const t = a.effect.getTiming(); return `${t.duration} ms, ${t.easing}, tras ${t.delay} ms`; });
  const elegido = (rotulo) => document.querySelector('[data-ejemplo] input:checked')?.closest('label')?.textContent.trim() === rotulo;
  await page.locator('[data-ejemplo]').scrollIntoViewIfNeeded(); await dosFotogramas(page);
  const alLlegar = await page.evaluate(enMarcha, BARRAS);
  ok(await page.locator(BARRAS).count() === 10 && alLlegar.length === 0,
     'al llegar a la figura, sus diez barras están quietas: ninguna crece por entrar en la vista');
  // Se mira desde antes del clic, a cada fotograma: después llegaría tarde.
  // De «Al cierre» a «A mitad» cambian las diez, y ninguna cambia de sitio.
  const alCambiar = page.waitForFunction((barras) => {
    const t = [...document.querySelectorAll(barras)].flatMap((b) => b.getAnimations())
      .filter((a) => a instanceof CSSTransition && a.transitionProperty === 'width')
      .map((a) => { const x = a.effect.getTiming(); return `${x.duration} ms, ${x.easing}, tras ${x.delay} ms`; });
    return t.length ? t : false;
  }, BARRAS, { polling: 'raf', timeout: 5000 }).then((h) => h.jsonValue(), () => []);
  await page.locator('[data-ejemplo] label', { hasText: 'A mitad' }).click();
  const vistas = await alCambiar;
  ok(vistas.length === 10 && vistas.every((t) => t === `${PASO_LARGO} ms, ${CURVA}, tras 0 ms`),
     `al pasar a «A mitad», las ${vistas.length} van a su nuevo largo en el paso largo, con la curva y sin demora (${[...new Set(vistas)].join('; ') || 'ninguna se mueve'})`);
  await hasta(page, elegido, 'A mitad'); await transicionesAcabadas(page);
  // Con el movimiento reducido: el largo nuevo, en el mismo fotograma.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('[data-ejemplo] label', { hasText: 'Al cierre' }).click();
  await hasta(page, elegido, 'Al cierre');
  const reducido = await page.evaluate(enMarcha, BARRAS);
  ok(reducido.length === 0, `y con el movimiento reducido llegan de una vez: al volver a «Al cierre» no hay ninguna transición${reducido.length ? ` (${reducido.length})` : ''}`);
  await page.close();
}

console.log('\n— El anillo del foco llega entero, en el fotograma en que llega el foco —');
{
  // Cada pieza, en el estilo con que la deja el tabulador y en el que tendrá
  // al acabar lo que tenga en marcha: el mismo anillo.
  const ENFOCADA = () => {
    const a = document.activeElement;
    if (!a || a === document.body || !a.matches(':focus-visible')) return null;
    const anillo = (estilo) => `${estilo.outlineStyle} ${estilo.outlineWidth} ${estilo.outlineColor} ${estilo.outlineOffset}`;
    const ahora = anillo(getComputedStyle(a));
    const enMarcha = a.getAnimations().filter((x) => /^outline/.test(x.transitionProperty ?? '')).map((x) => x.transitionProperty);
    a.getAnimations().forEach((x) => x.finish());
    const luego = anillo(getComputedStyle(a));
    const c = [...a.classList].filter((x) => !/^(ng-|max-|min-|sm:|md:|lg:|xl:|print:|p[xytrblse]?-|m[xytrblse]?-|w-|h-|gap|flex|items|justify|-)/.test(x)).slice(0, 3).join('.');
    return { quien: a.tagName.toLowerCase() + (c ? '.' + c : '') + (a.getAttribute('role') ? `[${a.getAttribute('role')}]` : ''),
      clave: a.outerHTML.slice(0, 160), ahora, luego, enMarcha };
  };
  const SITIOS = [
    [null, null, ['/#/', '/#/login']],
    ['Participante', 'Votación', ['/#/panel', '/#/mi-perfil', '/#/ayuda', '/#/manual/participante', '/#/comunicacion', '/#/votar']],
    ['Anfitrión', 'Votación', ['/#/espacio']],
    ['Propietario', null, ['/#/servicio']]
  ];
  const piezas = new Map(), tarde = [];
  let pantallas = 0, enfocadas = 0;
  for (const [rol, fase, rutas] of SITIOS) {
    const page = await nuevaSesion({ etiqueta: 'foco' });
    if (rol) await entrar(page, rol, fase);
    if (rol === 'Participante') { await page.goto(URL + '/#/panel'); await quieto(page); await activarCuenta(page); }
    for (const ruta of rutas) {
      await page.goto(URL + ruta); await quieto(page);
      if (ruta === '/#/votar') {
        // Con una elegida y la espera cumplida: la barra, enfocable.
        await hasta(page, () => document.querySelectorAll('[data-duelo]').length === 2);
        await page.locator('[data-duelo]').first().getByRole('button', { name: /^Votar/ }).click();
        await atrasarDuelo(page);
        await hasta(page, () => !!document.querySelector('[role="slider"]:not([aria-disabled="true"])'));
      }
      await page.mouse.move(0, 0);
      await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
      await transicionesAcabadas(page);
      pantallas++;
      const vistas = new Set();
      for (let i = 0; i < 90; i++) {
        await page.keyboard.press('Tab');
        const r = await page.evaluate(ENFOCADA);
        if (!r) continue;
        if (vistas.has(r.clave)) break;
        vistas.add(r.clave); enfocadas++;
        piezas.set(r.quien, (piezas.get(r.quien) ?? 0) + 1);
        if (r.ahora !== r.luego || r.enMarcha.length) tarde.push(`${r.quien} en ${ruta.slice(3) || 'portada'}: ${r.ahora} → ${r.luego}`);
      }
    }
    await page.close();
  }
  ok(enfocadas >= 150 && tarde.length === 0,
     `en ${pantallas} pantallas, las ${enfocadas} piezas que toma el tabulador (${piezas.size} clases) llevan su anillo entero y en su color desde que llega el foco`
     + (tarde.length ? `; no: ${tarde.slice(0, 12).join('; ')}${tarde.length > 12 ? ` y ${tarde.length - 12} más` : ''}` : ''));
  ok(['button.boton', 'a.boton', 'div[slider]'].every((x) => [...piezas.keys()].some((k) => k.startsWith(x.replace('[slider]', '')) && (x !== 'div[slider]' || k.endsWith('[slider]')))),
     '  entre ellas, el botón, el enlace con forma de botón y la barra de confirmar');
}

console.log('\n— El cambio de tema funde todo a la vez, en el paso largo —');
{
  // Antes del cambio, lo que se ve de cada elemento a la vista.
  const ANTES = () => {
    const PROPS = ['color', 'background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
      'text-decoration-color', 'fill', 'stroke', 'box-shadow'];
    const visto = (e, estilo, p) => {
      if (p.startsWith('border-')) return parseFloat(estilo.getPropertyValue(p.replace('-color', '-width'))) > 0;
      if (p === 'text-decoration-color') return estilo.textDecorationLine !== 'none';
      if (p === 'fill' || p === 'stroke') return e instanceof SVGElement && estilo.getPropertyValue(p) !== 'none';
      if (p === 'box-shadow') return estilo.boxShadow !== 'none';
      if (p === 'color') return [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || e instanceof SVGElement;
      return true;
    };
    window.__antes = new Map();
    window.__props = PROPS;
    for (const e of document.querySelectorAll('body *')) {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const estilo = getComputedStyle(e);
      const v = {};
      for (const p of PROPS) if (visto(e, estilo, p)) v[p] = estilo.getPropertyValue(p);
      window.__antes.set(e, v);
    }
    return window.__antes.size;
  };
  // En cuanto el tema ha cambiado, y sin soltar el hilo (la clase del fundido
  // se quita a los 300 ms): lo que se mueve a otro paso, y lo que se ve con
  // todo detenido a los 60 ms, la mitad de la curva. Luego sigue su curso.
  const A_MITAD = ([CURVA, PASO_LARGO]) => {
    if (!document.documentElement.classList.contains('dark')) return false;
    const anims = document.getAnimations();
    anims.forEach((a) => a.pause());
    const aOtroPaso = [];
    for (const a of anims) {
      const t = a.effect.getTiming();
      if (a instanceof CSSTransition && (t.duration !== PASO_LARGO || t.easing !== CURVA)) {
        const e = a.effect.target;
        aOtroPaso.push(`${e.tagName.toLowerCase()}${e.classList.length ? '.' + [...e.classList].slice(0, 3).join('.') : ''} (${a.transitionProperty}): ${t.duration} ms, ${t.easing}`);
      }
    }
    anims.forEach((a) => { a.currentTime = 60; });
    window.__mitad = new Map();
    for (const [e, v] of window.__antes) {
      const estilo = getComputedStyle(e);
      window.__mitad.set(e, Object.fromEntries(Object.keys(v).map((p) => [p, estilo.getPropertyValue(p)])));
    }
    anims.forEach((a) => a.play());
    return { aOtroPaso };
  };
  // Acabado el cambio, lo que se ve al final frente a lo de antes y lo de a
  // mitad. Los colores se comparan pintados, en sus cuatro canales, y no por
  // cómo se escriben: el mismo color sale en `oklch` quieto y en `oklab`
  // a media transición. Cuenta lo que cambia al menos seis puntos en un
  // canal; de golpe, lo que a mitad ya estaba a menos de un quinto de su final.
  const COMPARAR = conColores(({ rgb }) => {
    const pintados = new Map();
    const pintar = (c) => {
      if (!pintados.has(c)) pintados.set(c, rgb(c).split(',').map(Number));
      return pintados.get(c);
    };
    const COLOR = /(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)/g;
    const leido = (v) => ({ resto: v.replace(COLOR, '·'), colores: (v.match(COLOR) ?? []).map(pintar) });
    const distancia = (x, y) => x.resto !== y.resto || x.colores.length !== y.colores.length ? Infinity
      : Math.max(0, ...x.colores.flatMap((c, i) => c.map((n, j) => Math.abs(n - y.colores[i][j]))));
    const deGolpe = [];
    let cambian = 0;
    for (const [e, v] of window.__antes) {
      const estilo = getComputedStyle(e);
      for (const p of Object.keys(v)) {
        const antes = leido(v[p]), final = leido(estilo.getPropertyValue(p)), medio = leido(window.__mitad.get(e)[p]);
        const salto = distancia(antes, final);
        if (salto < 6) continue;
        cambian++;
        if (distancia(medio, final) <= (salto === Infinity ? 0 : salto / 5)) {
          const texto = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').slice(0, 24);
          deGolpe.push(`${e.tagName.toLowerCase()}${e.classList.length ? '.' + [...e.classList].slice(0, 3).join('.') : ''}${texto ? ` «${texto}»` : ''} (${p})`);
        }
      }
    }
    return { cambian, deGolpe };
  });
  // Se mira desde antes del cambio, a cada fotograma. Empezar a mirar cuando
  // vuelve el clic llega tarde con la máquina cargada (en la batería entera,
  // con cuatro navegadores a la vez): pasados los 300 ms, la clase del fundido
  // ya se ha quitado, y lo que no tiene transición propia ha saltado al final.
  const mirar = async (page, como, cambiar) => {
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.activeElement?.blur());
    await transicionesAcabadas(page);
    const n = await page.evaluate(ANTES);
    const mitad = page.waitForFunction(A_MITAD, [CURVA, PASO_LARGO], { polling: 'raf', timeout: 10_000 });
    await cambiar();
    const { aOtroPaso } = await (await mitad).jsonValue();
    await transicionesAcabadas(page);
    const { cambian, deGolpe } = await page.evaluate(COMPARAR);
    ok(cambian >= 100 && deGolpe.length === 0 && aOtroPaso.length === 0,
       `${como}: a mitad del cambio, los ${cambian} colores y sombras que cambian en los ${n} elementos a la vista están a mitad, todos en ${PASO_LARGO} ms`
       + (deGolpe.length ? `; de golpe: ${deGolpe.slice(0, 10).join(', ')}${deGolpe.length > 10 ? ` y ${deGolpe.length - 10} más` : ''}` : '')
       + (aOtroPaso.length ? `; a otro paso: ${[...new Set(aOtroPaso)].slice(0, 8).join(', ')}` : ''));
  };
  // El del sistema, con la página abierta y sin tema elegido.
  {
    const page = await nuevaSesion({ viewport: { width: 390, height: 844 }, etiqueta: 'tema del sistema' });
    await page.emulateMedia({ colorScheme: 'light' });
    await entrar(page, 'Participante', 'Votación');
    await page.goto(URL + '/#/panel'); await quieto(page); await activarCuenta(page);
    await page.goto(URL + '/#/panel'); await quieto(page);
    await mirar(page, 'el del sistema, con la página abierta', () => page.emulateMedia({ colorScheme: 'dark' }));
    await page.close();
  }
  // El elegido en el perfil.
  {
    const page = await nuevaSesion({ etiqueta: 'tema del perfil' });
    await page.emulateMedia({ colorScheme: 'light' });
    await entrar(page, 'Participante', 'Votación');
    await page.goto(URL + '/#/mi-perfil'); await quieto(page);
    const oscuro = page.locator('label:has(input[name="tema"])').filter({ hasText: /^\s*Oscuro\s*$/ });
    await oscuro.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await mirar(page, 'el elegido en el perfil', () => oscuro.click());
    await page.close();
  }
  // El elegido en otra pestaña: la que mira no guarda nada, solo se entera.
  {
    const contexto = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await nuevaSesion({ contexto, etiqueta: 'tema de otra pestaña' });
    const otra = await nuevaSesion({ contexto, etiqueta: 'la otra pestaña' });
    await page.emulateMedia({ colorScheme: 'light' });
    await entrar(page, 'Anfitrión', 'Votación');
    await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
    // Delante la que mira: en segundo plano no se pintan los fotogramas.
    await page.bringToFront();
    await mirar(page, 'el elegido en otra pestaña', () => otra.evaluate(() => localStorage.setItem('zovilop.tema', 'dark')));
    await contexto.close();
  }
}

await fin();
