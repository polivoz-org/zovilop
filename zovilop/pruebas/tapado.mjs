// Lo clavado no tapa el control que recibe el foco (WCAG 2.4.11), ni en parte
// (2.4.12).
//
// Se recorren con el tabulador, en los dos sentidos, Configuración y Servicio
// con un cambio sin guardar (la barra de guardar, clavada), la sala de
// votación (la de confirmar), el perfil (las opciones) y dos tablas largas bajo
// la navegación del teléfono. Con cada control enfocado se mira, en nueve
// puntos de su caja con su anillo de foco, qué se pinta encima: si es algo
// fijo o pegajoso que no lo contiene, lo tapa.
//
// Lo clavado reserva su alto en `scroll-padding` y el navegador deja el foco
// fuera de él; una barra que no lo reserve tapa el control enfocado. Se mira
// también la del manifiesto y la metodología, con lo enfocado bajo ella.
//
// También el pie, al fondo de una ventana más alta que la pantalla; el título
// que recibe el foco al cambiar de pantalla, que se trae a la vista si queda
// bajo la navegación, y el índice clavado del manual, que acaba sobre la
// navegación de abajo.
//
// Y en la ventana que deja el navegador de un teléfono con sus barras puestas:
// lo que se abre o se dice al pulsar algo en su borde, que se trae entero, como
// lo que se elige allí si la barra de guardar nace o crece encima; y lo que cae
// de la barra clavada, que se recorre dentro si no cabe.
import { URL, conColores, quieto, asentado, entrar, activarCuenta, hasta, comp, abrirNavegador, letraDelNavegador, dosFotogramas, desplazamientoAcabado, ESPACIADO, letraDeLaCasa, CONTRIBUCION_LARGA, sinCuota, svc, COMO_SAFARI } from './comun.mjs';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador();

// El control enfocado y lo que lo tapa, con su anillo: cortado bajo una barra
// tampoco se ve. Un control transparente que pinta su rótulo (las opciones) se
// mira en lo que lleva el anillo. Cada control se marca la primera vez, para
// saber cuándo se ha dado la vuelta.
const mirar = () => {
  const f = document.activeElement;
  if (!f || f === document.body) return { id: null };
  f.dataset.tapado ??= String(Math.random());
  const pinta = f.matches('input[type=radio], input[type=checkbox]') && getComputedStyle(f).opacity === '0' && f.nextElementSibling
    ? f.nextElementSibling : f;
  const caja = pinta.getBoundingClientRect(), s = getComputedStyle(pinta);
  const sale = s.outlineStyle === 'none' ? 0 : Math.max(0, parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth));
  let r = DOMRect.fromRect({ x: caja.left - sale, y: caja.top - sale, width: caja.width + 2 * sale, height: caja.height + 2 * sale });
  if ((caja.width < 4 || caja.height < 4) && f.labels?.length) r = f.labels[0].getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return { id: f.dataset.tapado, puntos: 0, tapados: 0 };
  const clavado = (e) => {
    for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
      const s = getComputedStyle(x);
      if (s.position === 'fixed' || (s.position === 'sticky' && (s.top !== 'auto' || s.bottom !== 'auto'))) return x;
    }
    return null;
  };
  let puntos = 0, tapados = 0;
  const encima = new Set();
  // Arriba y abajo, en el borde del anillo; en medio, el control.
  for (const fx of [0.1, 0.5, 0.9]) for (const y of [r.top + 0.5, r.top + r.height / 2, r.bottom - 0.5]) {
    const x = r.left + r.width * fx;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
    puntos++;
    const t = document.elementFromPoint(x, y);
    if (!t || f.contains(t) || t.contains(f) || f.labels?.[0]?.contains(t)) continue;
    const c = clavado(t);
    if (c && !c.contains(f)) {
      tapados++;
      encima.add(c.dataset.barra ? `[data-barra=${c.dataset.barra}]` : c.tagName.toLowerCase());
    }
  }
  const nombre = (f.getAttribute('aria-label') || f.textContent || f.id || f.tagName).replace(/\s+/g, ' ').trim().slice(0, 40);
  return { id: f.dataset.tapado, nombre, puntos, tapados, encima: [...encima] };
};

// Recorre la página entera en un sentido y devuelve los tapados.
const recorrer = async (page, atras) => {
  await page.evaluate((atras) => {
    document.activeElement?.blur?.();
    scrollTo(0, atras ? document.documentElement.scrollHeight : 0);
  }, atras);
  const vistos = new Set();
  const malos = [];
  for (let pasos = 0, sinFoco = 0; pasos < 400; pasos++) {
    await page.keyboard.press(atras ? 'Shift+Tab' : 'Tab');
    const m = await page.evaluate(mirar);
    if (m.id === null) { if (++sinFoco > 3) break; continue; }
    sinFoco = 0;
    if (vistos.has(m.id)) break;
    vistos.add(m.id);
    if (m.tapados) malos.push(`«${m.nombre}» ${m.tapados === m.puntos ? 'entero' : `en ${m.tapados} de ${m.puntos} puntos`} bajo ${m.encima.join(', ')}`);
  }
  return { malos, recorridos: vistos.size };
};

// Las ventanas: de 320 a 1400 px, con la letra muy grande en el teléfono, y
// las bajas de un teléfono tumbado o una página ampliada.
const VENTANAS = [
  [320, 700, false], [320, 700, true], [390, 844, true], [390, 844, false], [1400, 900, false],
  [667, 375, false], [844, 390, false], [640, 360, false], [563, 260, false]
];
const duelo = async (page, largos) => {
  await activarCuenta(page);
  await hasta(page, () => document.querySelectorAll('[data-duelo]').length === 2);
  if (largos) await comp(page, new Function('c', `const [a, b] = c.pareja();
    c.pareja.set([{ ...a, texto: ${JSON.stringify(CONTRIBUCION_LARGA)} }, { ...b, texto: ${JSON.stringify(CONTRIBUCION_LARGA)} }]);`), 'app-votacion');
};
// Un cambio sin guardar: lo tecleado se conserva al volver, y se cambia otra vez.
const cambiar = (campo, otro) => async (page) => {
  const c = page.locator(campo);
  await c.fill(otro(await c.inputValue()));
};

const CASOS = [
  { que: 'Configuración, con un cambio sin guardar', rol: 'Anfitrión', fase: 'Registro', ruta: '/#/espacio', ventanas: VENTANAS,
    preparar: cambiar('#nombre-del-comicio', (v) => v + ' de otoño') },
  { que: 'Servicio, con un cambio sin guardar', rol: 'Propietario', fase: null, ruta: '/#/servicio', ventanas: VENTANAS,
    preparar: cambiar('#umbral-minimo', (v) => String((Number(v) + 1) % 100)) },
  { que: 'la sala de votación', rol: 'Participante', fase: 'Votación', ruta: '/#/votar',
    ventanas: [[320, 568, true], [390, 844, false], [1400, 900, false], [667, 375, false], [844, 390, false], [640, 360, false], [563, 260, false]],
    preparar: (page) => duelo(page, false) },
  { que: 'la sala de votación, con dos textos de 500 caracteres', rol: 'Participante', fase: 'Votación', ruta: '/#/votar',
    ventanas: [[390, 844, false], [768, 1024, false], [1024, 768, false], [1400, 900, false], [667, 375, false]],
    preparar: (page) => duelo(page, true) },
  // Sin barra de guardar: la navegación del teléfono abajo y la barra de la
  // aplicación arriba. Las opciones del perfil son radios transparentes que
  // pintan su rótulo; las tablas, filas y filas de enlaces y botones.
  { que: 'el perfil, con sus opciones', rol: 'Participante', fase: 'Votación', ruta: '/#/mi-perfil',
    ventanas: [[844, 390, false], [390, 844, false]], preparar: async () => {} },
  { que: 'la cola de Verificación', rol: 'Gestor', fase: 'Registro', ruta: '/#/verificacion',
    ventanas: [[390, 844, false]], preparar: async () => {} },
  { que: 'el censo publicado', rol: 'Participante', fase: 'Clasificación', ruta: '/#/auditoria#participantes',
    ventanas: [[390, 844, false]], preparar: async () => {} }
];

// Una pestaña por caso, que va cambiando de ventana. La letra se cambia en el
// perfil y se recarga.
for (const caso of CASOS) {
  console.log(`\n— ${caso.que}: el foco no queda bajo nada clavado —`);
  const page = await ir(caso.rol, caso.fase, null, { viewport: { width: caso.ventanas[0][0], height: caso.ventanas[0][1] }, etiqueta: 'tapado' });
  let grandeAhora = false;
  for (const [ancho, alto, grande] of caso.ventanas) {
    await page.setViewportSize({ width: ancho, height: alto });
    if (grande !== grandeAhora) {
      await letraDeLaCasa(page, grande ? 'muy-grande' : 'normal');
      grandeAhora = grande;
    }
    await page.goto(URL + caso.ruta); await quieto(page);
    await caso.preparar(page); await quieto(page);
    const adelante = await recorrer(page, false);
    const atras = await recorrer(page, true);
    const malos = [...new Set([...adelante.malos, ...atras.malos])];
    ok(!malos.length, `a ${ancho} × ${alto}${grande ? ', con la letra muy grande' : ''}, ${adelante.recorridos} controles hacia delante y ${atras.recorridos} hacia atrás, ninguno tapado`
      + (malos.length ? `; tapados: ${malos.join(' · ')}` : ''));
    // Fuera de la sala, para que la siguiente ventana la monte de nuevo.
    await page.goto(URL + '/#/ayuda'); await quieto(page);
  }
  await page.close();
}

// Lo que se reserva, medido: una reserva de más no tapa nada, y las vueltas de
// arriba no la verían. En pantalla baja, la barra de guardar va en el sitio de
// la navegación y el foco reserva el mayor de los dos altos, no la suma; al
// salir de la pantalla, la reserva se va con ella.
console.log('\n— La barra de guardar reserva su alto o el de la navegación, y al irse, nada —');
{
  const page = await ir('Anfitrión', 'Registro', '/#/espacio', { viewport: { width: 800, height: 420 }, etiqueta: 'tapado' });
  await cambiar('#nombre-del-comicio', (v) => v + ' de otoño')(page); await quieto(page);
  const medir = () => page.evaluate(conColores(({ px }) => {
    const barra = document.querySelector('[data-barra="comicio"]');
    return { pegada: barra?.hasAttribute('data-pegada') ?? null, alto: barra ? Math.round(barra.getBoundingClientRect().height) : 0,
             abajo: Math.round(px('var(--reserva-abajo, 0px)')), avisos: Math.round(px('var(--reserva-avisos, 0px)')),
             propia: document.documentElement.style.getPropertyValue('--reserva-barra'),
             relleno: Math.round(parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom)) };
  }));
  const clavada = await medir();
  ok(clavada.pegada && clavada.abajo > 0 && Math.abs(clavada.relleno - clavada.avisos - Math.max(clavada.abajo, clavada.alto)) <= 1,
     `a 800 × 420, clavada en el sitio de la navegación, el foco reserva ${clavada.relleno} px: el mayor de ${clavada.alto} (la barra) y ${clavada.abajo} (la navegación), no la suma`);
  await page.goto(URL + '/#/ayuda'); await quieto(page);
  const fuera = await medir();
  ok(fuera.propia === '' && Math.abs(fuera.relleno - fuera.abajo - fuera.avisos) <= 1,
     `y en la ayuda, sin barra, no queda nada suyo: ${fuera.relleno} px, los de la navegación (${fuera.abajo})`);
  await page.close();
}

// La que pasa de media ventana no se clava (`data-alta`): a 320 × 256, con la
// letra del navegador a 28 px, el espaciado de quien lee y los dos avisos de lo
// que falta para guardar, abultaría más que la ventana entera, y el foco
// quedaría debajo a cada tecla. Se queda al pie del formulario, sin reservar su
// alto ni apartar la navegación, y el tabulador no deja nada tapado. Con la
// letra de fábrica y sin espaciado, a la misma ventana, sigue clavada.
console.log('\n— La barra de guardar que pasa de media ventana se queda en su sitio —');
for (const letra of [28, 16]) {
  const page = await nuevaSesion({ viewport: { width: 320, height: 256 }, etiqueta: 'tapado' });
  if (letra !== 16) await letraDelNavegador(page, letra);
  await entrar(page, 'Anfitrión', 'Registro');
  if (letra !== 16) await page.addStyleTag({ content: ESPACIADO });
  await page.goto(URL + '/#/espacio'); await quieto(page);
  await page.getByLabel(/Extensión de cada contribución/).first().fill('5');
  await page.getByLabel(/Umbral de participación/).first().fill('150');
  await page.getByLabel(/Umbral de participación/).first().blur(); await dosFotogramas(page); await asentado(page, 300);
  const barra = () => page.evaluate(() => {
    const b = document.querySelector('[data-barra="comicio"]');
    return { clavada: b.hasAttribute('data-clavada'), alta: b.hasAttribute('data-alta'), posicion: getComputedStyle(b).position,
             alto: Math.round(b.getBoundingClientRect().height), reserva: document.documentElement.style.getPropertyValue('--reserva-barra'),
             apartada: !!document.querySelector('nav.invisible[inert]') };
  });
  const b = await barra();
  if (letra === 28) {
    const adelante = await recorrer(page, false);
    const atras = await recorrer(page, true);
    const malos = [...new Set([...adelante.malos, ...atras.malos])];
    ok(b.clavada && b.alta && b.posicion === 'static' && b.alto > 128 && b.reserva === '0px' && !b.apartada && !malos.length,
       `con la letra del navegador a 28 px y el espaciado, la barra de ${b.alto} px de 256 va ${b.posicion}, sin reservar nada (${b.reserva}) ni apartar la navegación, y de ${adelante.recorridos} controles hacia delante y ${atras.recorridos} hacia atrás, ninguno tapado`
       + (malos.length ? `; tapados: ${malos.slice(0, 4).join(' · ')}` : ''));
  } else {
    ok(b.clavada && !b.alta && b.posicion === 'sticky' && b.alto < 128,
       `y con la letra de fábrica y sin espaciado, de ${b.alto} px, sigue clavada (${b.posicion})`);
  }
  await page.close();
}

// La pantalla en curso ocupa el alto que queda (styles.css), para que su pie
// quede abajo aunque sea corta: en una ventana más alta que ella, el pie
// acaba al fondo.
console.log('\n— Y el pie, al fondo de una ventana más alta que la pantalla —');
{
  const page = await ir('Participante', 'Votación', null, { viewport: { width: 1280, height: 1600 } });
  const sitios = [];
  for (const ruta of ['/#/panel', '/#/comunicacion', '/#/votar']) {
    await page.goto(URL + ruta); await quieto(page);
    sitios.push({ ruta, ...await page.evaluate(() => {
      const pie = document.querySelector('app-pie footer, footer').getBoundingClientRect();
      return { abajo: Math.round(pie.bottom + scrollY), documento: document.documentElement.scrollHeight, ventana: innerHeight };
    }) });
  }
  const altos = sitios.filter((s) => s.abajo !== Math.max(s.documento, s.ventana));
  ok(sitios.some((s) => s.documento <= s.ventana) && altos.length === 0,
     `a 1280 × 1600, el pie de ${sitios.map((s) => `${s.ruta.slice(3)} acaba a ${s.abajo} px`).join(', ')}: al fondo`
     + (altos.length ? `; no: ${altos.map((s) => `${s.ruta.slice(3)}, de ${Math.max(s.documento, s.ventana)}`).join(', ')}` : ''));
  await page.close();
}

// En el manifiesto y la metodología la barra se clava arriba, y la página
// reserva su alto (`scroll-padding-top`): lo que recibe el foco bajo ella sale
// de debajo. Se baja la página hasta dejar el control bajo la barra.
console.log('\n— Y en el manifiesto y la metodología, lo enfocado sale de debajo de la barra —');
{
  const page = await nuevaSesion({ viewport: { width: 1280, height: 900 } });
  // El manifiesto no tiene controles a media página: se hace enfocable un
  // párrafo de en medio, que hace de control.
  const parrafoDeEnMedio = async (p) => {
    await p.evaluate(() => {
      const alto = document.documentElement.scrollHeight;
      const e = [...document.querySelectorAll('main p')].find((x) => { const y = x.getBoundingClientRect().top + scrollY; return y > 400 && y < alto - innerHeight; });
      e.setAttribute('tabindex', '0'); e.setAttribute('data-de-en-medio', '');
    });
    return p.locator('[data-de-en-medio]');
  };
  for (const [ruta, buscar] of [['/#/metodologia', async (p) => p.getByRole('button', { name: 'Un voto menos en contra' })],
    ['/#/manifiesto', parrafoDeEnMedio]]) {
    await page.goto(URL + ruta); await quieto(page);
    const control = await buscar(page);
    const barra = await page.evaluate(() => Math.max(...[...document.querySelectorAll('app-barra-publica *')]
      .filter((e) => ['sticky', 'fixed'].includes(getComputedStyle(e).position)).map((e) => e.getBoundingClientRect().bottom)));
    await control.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 20)); await dosFotogramas(page);
    const antes = await control.evaluate((e) => e.getBoundingClientRect().top);
    // Una tecla antes, para que el foco sea de teclado.
    await page.keyboard.press('Shift'); await control.focus(); await desplazamientoAcabado(page);
    const tras = await control.evaluate((e) => e.getBoundingClientRect().top);
    const nombre = await control.evaluate((e) => (e.getAttribute('aria-label') || e.textContent).trim().replace(/\s+/g, ' ').slice(0, 40));
    ok(barra > 0 && antes < barra && tras >= barra,
       `en ${ruta.slice(3)}, «${nombre}», bajo la barra (a ${Math.round(antes)} px; la barra acaba en ${Math.round(barra)}), sale de debajo al recibir el foco: a ${Math.round(tras)}`);
  }
  await page.close();

  // Y con la barra en dos renglones: a 390 px con la letra del navegador a
  // 28 px y el espaciado de quien lee, la marca y «Ver los Referentes» no caben
  // juntas, y la salida baja. Si la página reservara el alto de uno, lo
  // enfocado quedaría bajo el segundo. También al pasar del manifiesto a la
  // metodología, que estrena barra.
  const telefono = await nuevaSesion({ viewport: { width: 390, height: 844 } });
  await letraDelNavegador(telefono, 28);
  await entrar(telefono, 'Gestor', 'Clasificación');
  await telefono.addStyleTag({ content: ESPACIADO });
  for (const [ruta, llegar] of [['/#/manifiesto', () => telefono.goto(URL + '/#/manifiesto')],
    ['/#/metodologia', () => telefono.evaluate(() => { location.hash = '#/metodologia'; })]]) {
    await llegar(); await quieto(telefono); await dosFotogramas(telefono);
    const control = await parrafoDeEnMedio(telefono);
    const barra = await telefono.evaluate(() => {
      const nav = document.querySelector('app-barra-publica header'), salida = nav.querySelector('[data-salida]');
      return { abajo: Math.round(nav.getBoundingClientRect().bottom), alto: Math.round(nav.getBoundingClientRect().height),
               salida: salida.textContent.trim(), cabe: salida.getBoundingClientRect().right <= document.documentElement.clientWidth,
               pagina: document.documentElement.scrollWidth, ventana: document.documentElement.clientWidth };
    });
    await control.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 20)); await dosFotogramas(telefono);
    await telefono.keyboard.press('Shift'); await control.focus(); await desplazamientoAcabado(telefono);
    const tras = await control.evaluate((e) => e.getBoundingClientRect().top);
    ok(barra.salida === 'Ver los Referentes' && barra.cabe && barra.pagina <= barra.ventana && barra.alto > 100 && tras >= barra.abajo,
       `en ${ruta.slice(3)}, a 390 px con la letra del navegador a 28 px y el espaciado, «${barra.salida}» baja a otro renglón de la barra (de ${barra.alto} px), sin desplazar la página (${barra.pagina} px), y lo enfocado sale de debajo de los dos: a ${Math.round(tras)} px; la barra acaba en ${barra.abajo}`);
    await control.evaluate((e) => { e.removeAttribute('tabindex'); e.removeAttribute('data-de-en-medio'); });
  }
  await telefono.close();
}

// En un teléfono tumbado, con la letra muy grande, la banda del día, desplegada
// a mano con su porqué (en pantalla baja nace plegada), solo deja ver el
// epígrafe de la pantalla siguiente: el título, al que va el foco, quedaría
// entero bajo la navegación. Se trae a la vista, lo justo para que asome.
console.log('\n— Y el título al que llega el foco no se queda bajo la navegación del teléfono tumbado —');
{
  const page = await nuevaSesion({ viewport: { width: 844, height: 390 } });
  await letraDeLaCasa(page, 'muy-grande');
  await entrar(page, 'Anfitrión', 'Votación');
  await page.locator('[data-desplegar-dia]').click(); await quieto(page);
  await page.locator('button[aria-label^="+1"]').first().click(); await quieto(page);
  await page.locator('[data-por-que]').first().click(); await quieto(page);
  const llegar = async (enlace) => {
    await enlace.focus(); await page.keyboard.press('Enter'); await quieto(page); await desplazamientoAcabado(page);
    // Lo que queda del título a lo que la navegación tapa abajo.
    return { ...await page.evaluate(mirar), titulo: await page.evaluate(() => document.activeElement?.tagName === 'H1'),
      hueco: await page.evaluate(() => Math.round(innerHeight - parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom)
        - document.activeElement.getBoundingClientRect().bottom)) };
  };
  const vistos = [['el Inicio', await llegar(page.locator('main a').filter({ hasText: /^\s*Participantes/ }).first())]];
  for (const pestana of ['Referentes', 'Contribuciones']) {
    vistos.push([`«${vistos.at(-1)[1].nombre}»`, await llegar(page.getByRole('link', { name: new RegExp('^' + pestana) }).filter({ visible: true }).first())]);
  }
  for (const [desde, m] of vistos) {
    ok(m.titulo && m.puntos > 0 && m.tapados === 0 && m.hueco >= 0 && m.hueco < 20,
       `desde ${desde}, el foco va al título «${m.nombre}», a la vista y sin nada encima (${m.tapados} de ${m.puntos} puntos tapados), justo sobre la navegación, a ${m.hueco} px`);
  }
  await page.close();
}

// Y al volver atrás, a la altura en que se dejó la pantalla: a 320 × 256 (una
// de 1280 × 1024 ampliada al 400 %) con la letra del navegador a 24 px, la
// cabecera llena lo que se ve y el título queda bajo la navegación. Se trae a
// la vista, y se queda: la recolocación no lo devuelve debajo.
console.log('\n— Ni al volver atrás a la altura guardada, que lo deja bajo la navegación —');
{
  const page = await nuevaSesion({ viewport: { width: 1400, height: 1000 } });
  const letra = await letraDelNavegador(page, 24);
  await entrar(page, 'Gestor', 'Verificación'); await quieto(page);
  const inicio = await page.evaluate(() => location.hash);
  await page.getByRole('button', { name: /^Cambiar al modo participación/ }).click();
  await hasta(page, () => location.hash === '#/panel'); await quieto(page);
  await page.setViewportSize({ width: 320, height: 256 }); await letra(); await quieto(page);
  await page.goBack(); await quieto(page); await desplazamientoAcabado(page);
  const m = await page.evaluate(mirar);
  const { donde, titulo } = await page.evaluate(() => ({ donde: location.hash, titulo: document.activeElement?.tagName === 'H1' }));
  ok(donde === inicio && titulo && m.puntos > 0 && m.tapados === 0,
     `de vuelta en ${donde} (era ${inicio}), el foco va al título «${m.nombre}», a la vista y sin nada encima (${m.tapados} de ${m.puntos} puntos tapados${m.encima?.length ? `, bajo ${m.encima.join(', ')}` : ''})`);
  await page.close();
}

// Con la letra grande, la navegación de abajo sigue más allá de 1024 px, y
// convive con el índice clavado del manual. Su caja acaba sobre ella: debajo,
// las últimas entradas quedarían tapadas al enfocarlas, y desplazar la página
// no las sacaría.
console.log('\n— Y el índice clavado del manual acaba sobre la navegación de abajo —');
{
  const page = await nuevaSesion({ viewport: { width: 1024, height: 700 } });
  await letraDeLaCasa(page, 'grande');
  await entrar(page, 'Participante', 'Registro');
  await page.goto(URL + '/#/manual/gestor'); await quieto(page);
  const entradas = page.locator('.lateral-manual nav.indice-manual [data-seccion]');
  const cuantas = await entradas.count();
  // De la primera a la última con el tabulador, con la página ya bajada.
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight / 2));
  await page.keyboard.press('Shift'); await entradas.first().focus(); await desplazamientoAcabado(page);
  const malos = [];
  for (let i = 0; i < cuantas; i++) {
    const m = await page.evaluate(mirar);
    if (!m.puntos || m.tapados) malos.push(`«${m.nombre}»${m.puntos ? ` bajo ${m.encima.join(', ')}` : ', fuera de la vista'}`);
    if (i < cuantas - 1) await page.keyboard.press('Tab');
  }
  const { clavado, abajo, navegacion } = await page.evaluate(() => {
    const caja = document.querySelector('.lateral-manual'), nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
    return { clavado: getComputedStyle(caja).position === 'sticky', abajo: Math.round(caja.getBoundingClientRect().bottom),
      navegacion: nav ? Math.round(nav.getBoundingClientRect().top) : null };
  });
  ok(clavado && navegacion !== null && abajo <= navegacion && cuantas > 8 && !malos.length,
     `a 1024 × 700 con la letra grande, el índice clavado acaba en ${abajo} px, sobre la navegación (${navegacion}), y sus ${cuantas} entradas se ven al enfocarlas${malos.length ? `; tapadas: ${malos.join(' · ')}` : ''}`);
  await page.close();
}

// Un botón se pulsa en cuanto asoma, y lo que abre o dice nace debajo de él, o
// lo empuja: el «No» de una pregunta, lo que conviene saber antes de escribir
// un motivo o el resultado del acto quedarían bajo la navegación, y pulsarlo
// parecería no hacer nada. El navegador trae solo lo enfocado; lo demás lo trae
// la aplicación (`enfocarEntero`, `OtraVezDirective`, `seguirAlBoton`), y lo
// que ya tiene el foco, o se acaba de pulsar, si la barra de guardar nace o
// crece encima, `reservarAlto`.
const entreLoClavado = (loc) => loc.evaluate((e) => {
  const { top, bottom, height } = e.getBoundingClientRect();
  const barra = document.querySelector('app-barra-aplicacion')?.getBoundingClientRect().bottom ?? 0;
  const navegacion = Math.min(innerHeight, ...[...document.querySelectorAll('nav.fixed.inset-x-0.bottom-0, [data-barra][data-clavada]')].map((b) => b.getBoundingClientRect().top));
  return { entero: height > 0 && top >= barra - 1 && bottom <= navegacion + 1, de: Math.round(top), a: Math.round(bottom), barra: Math.round(Math.max(0, barra)), navegacion: Math.round(navegacion) };
});
const dicho = (m) => `de ${m.de} a ${m.a} px, entre la barra (${m.barra}) y ${m.navegacion}`;
console.log('\n— Y lo que se abre o se dice al pulsar algo en el borde de la ventana se ve entero —');
{
  const enElPerfil = async (page) => {
    await svc(page, (s) => { s.activarConCodigo(s.miCuenta().codigo); s.guardarBorradorPropio('Que la biblioteca abra los domingos.', null); });
    await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  };
  const conUnVoto = async (page) => {
    await svc(page, (s, atrasar) => { s.activarConCodigo(s.miCuenta().codigo); const [a, b] = s.proponerComparacion(); atrasar(s); s.votar(a.id, b.id); });
    await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
  };
  const enSusVinculos = async (page) => {
    await page.locator('[data-ambito] .opcion:text("Solo estos vínculos")').click(); await quieto(page);
    await page.evaluate(COMO_SAFARI);
  };
  const SESIONES = [
    { rol: 'Gestor', fase: 'Verificación', ruta: '/#/verificacion', casos: [
      { que: 'el motivo de declinar un alta, con lo que conviene saber y sus dos botones', pulsar: '[data-paso="declinar"]', sale: '.campo-con-acto' },
      { que: 'la pregunta del código, con su «No»', ventana: [412, 785], pulsar: '[data-paso="generar"]', sale: 'td:has(#pregunta-del-codigo) > div' }
    ] },
    { rol: 'Participante', fase: 'Publicación', ir: enElPerfil, casos: [
      { que: 'la pregunta del olvido, con su «No»', pulsar: '[data-olvidar]', sale: '[data-olvido]' },
      { que: '«Cerrar sesión igualmente», bajo lo que se descartaría', pulsar: 'main [data-descartes] + button', sale: 'main [data-descartes] + button' }
    ] },
    { rol: 'Anfitrión', fase: 'Registro', ruta: '/#/espacio', casos: [
      { que: 'el resultado de «Renombrar»', pulsar: 'form:has(#nombre-de-la-casa) button[type="submit"]', sale: '[data-resultado="casa"] p' },
      { que: 'la opción que se elige, al clavarse la barra de guardar', pulsar: '[data-ambito] .opcion:text("Solo estos vínculos")', sale: '[data-ambito] .opcion:text("Solo estos vínculos")' },
      { que: 'el vínculo que se escoge, al crecer la barra', pulsar: '[data-vinculos] button', sale: '[data-vinculos] button' }
    ] },
    { rol: 'Anfitrión', fase: 'Registro', ruta: '/#/espacio', ir: enSusVinculos, casos: [
      { que: 'el vínculo que se escoge, aunque no tome el foco, como en Safari', pulsar: '[data-vinculos] button', sale: '[data-vinculos] button' }
    ] },
    { rol: 'Anfitrión', fase: 'Votación', ruta: '/#/comunicacion#avisos', casos: [
      { que: 'por qué no se publica un aviso vacío, encima de su botón', arriba: true, pulsar: '[data-redactor-de-avisos] [type="submit"]', sale: '#aviso-error' }
    ] },
    { rol: 'Participante', fase: 'Votación', ruta: '/#/ayuda', casos: [
      { que: 'la respuesta de una pregunta de la ayuda', pulsar: '[aria-labelledby="preguntas-frecuentes"] button[aria-expanded]', sale: '[data-respuesta]' },
      { que: 'la respuesta sobre lo que le falta a la DEMO', pulsar: '[data-falta] button', sale: '[data-falta] p' }
    ] },
    { rol: 'Participante', fase: 'Votación', ir: conUnVoto, casos: [
      { que: 'el principio de «Tus comprobantes», y su botón, con su anillo', tecla: true, pulsar: 'app-mis-comprobantes button', sale: 'app-mis-comprobantes [data-desplegable] p' },
      { que: 'el principio del ejemplo de un documento sin publicar', pulsar: 'app-muestra summary', sale: 'app-muestra app-recuadro' }
    ] },
    { letra: 'muy-grande', ruta: '/#/login', casos: [
      { que: 'la pregunta del reinicio, con la letra muy grande', pulsar: 'button:text("Reiniciar la DEMO")', sale: '[data-confirmar-reinicio]' }
    ] }
  ];
  for (const { rol, fase, ruta, ir: llegar, letra, casos } of SESIONES) {
    const telefono = { viewport: { width: 375, height: 553 }, tactil: true, etiqueta: 'tapado' };
    const page = rol ? await ir(rol, fase, ruta ?? null, telefono) : await nuevaSesion(telefono);
    if (letra) { await letraDeLaCasa(page, letra); await page.goto(URL + ruta); await quieto(page); }
    if (llegar) await llegar(page);
    for (const { que, ventana: [width, height] = [375, 553], arriba = false, tecla = false, pulsar, sale } of casos) {
      await page.setViewportSize({ width, height }); await quieto(page);
      const boton = page.locator(pulsar).first();
      await boton.evaluate((e, arriba) => {
        const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(document.documentElement), { top, bottom } = e.getBoundingClientRect();
        scrollBy(0, arriba ? top - 5 - (parseFloat(scrollPaddingTop) || 0) : bottom + 5 - (innerHeight - (parseFloat(scrollPaddingBottom) || 0)));
      }, arriba);
      await dosFotogramas(page);
      const antes = await entreLoClavado(boton);
      if (tecla) { await boton.focus(); await page.keyboard.press('Enter'); } else await boton.click();
      await asentado(page, 400);
      const tras = await entreLoClavado(page.locator(sale).first()), foco = await page.evaluate(mirar);
      ok(antes.entero && tras.entero && !foco.tapados, `a ${width} × ${height}, con lo pulsado ${arriba ? 'bajo la barra' : 'al pie'}, se ve ${que} (${dicho(tras)})`
         + (foco.tapados ? `, pero «${foco.nombre}», enfocado, queda en parte bajo ${foco.encima.join(', ')}` : ''));
      await page.keyboard.press('Escape'); await asentado(page, 300);
    }
    await page.close();
  }

  // Y con el ratón en la flecha de una cifra, la página no se mueve bajo él al
  // clavarse la barra: el clic siguiente daría en la flecha contraria.
  const page = await ir('Anfitrión', 'Registro', '/#/espacio', { viewport: { width: 1366, height: 657 }, etiqueta: 'tapado' });
  const umbral = page.locator('#umbral-de-participacion'), dice = async () => Number(await umbral.inputValue());
  const subirlo = async (pie, veces) => {
    await umbral.evaluate((e, pie) => scrollBy(0, e.getBoundingClientRect().bottom - pie), pie); await dosFotogramas(page);
    const { x, y, width, height } = await page.locator('app-cifra:has(#umbral-de-participacion) [data-paso="subir"]').boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    for (let i = 0; i < veces; i++) { await page.mouse.down(); await page.mouse.up(); await dosFotogramas(page); }
  };
  await subirlo(300, 1);
  const borde = await page.locator('.barra-guardar').evaluate((e) => e.getBoundingClientRect().top);
  await page.getByRole('button', { name: 'Volver a lo guardado' }).click(); await quieto(page);
  const antes = await dice(); await subirlo(borde + 15, 3); const tras = await dice();
  ok(tras === antes + 3, `y con el ratón, tres clics en la flecha de subir una cifra la suben de ${antes} a ${tras}, aunque con el primero se clave la barra`);
  await page.close();
}

// Lo que cae de la barra clavada no sube al bajar la página: si no cabe sobre
// la navegación de abajo, lo del final (volver a hoy, cerrar la sesión) no se
// alcanzaría de ningún modo.
console.log('\n— Y lo que cae de la barra clavada, si no cabe, se recorre dentro —');
{
  const page = await ir('Participante', 'Publicación', '/#/panel', { viewport: { width: 375, height: 553 }, tactil: true, etiqueta: 'tapado' });
  const caja = (loc) => loc.evaluate((e) => ({ alto: e.clientHeight, contenido: e.scrollHeight }));
  await page.locator('[data-desplegar-dia]').click(); await quieto(page);
  await page.locator('[data-mover="1"]').click(); await quieto(page);
  await page.locator('#dia-demo [data-por-que]').click(); await quieto(page);
  const hoja = page.locator('#dia-demo');
  const cabe = await caja(hoja), volver = await entreLoClavado(page.locator('[data-volver-a-hoy]'));
  ok(cabe.contenido > cabe.alto && volver.entero, `a 375 × 553, la hoja del día con su porqué pide ${cabe.contenido} px y tiene ${cabe.alto}, y «Volver a hoy» se ve (${dicho(volver)})`);
  await hoja.evaluate((e) => e.scrollTo(0, 0)); await dosFotogramas(page);
  const primero = await entreLoClavado(page.locator('[data-mover="-7"]'));
  ok(primero.entero, `  y su primer control sigue a un gesto (${dicho(primero)})`);
  await page.keyboard.press('Escape'); await quieto(page);

  await letraDeLaCasa(page, 'muy-grande');
  await svc(page, (s) => { s.activarConCodigo(s.miCuenta().codigo); s.guardarBorradorPropio('Que la biblioteca abra los domingos.', null); });
  await page.getByRole('button', { name: /: tu cuenta$/ }).click(); await quieto(page);
  const cerrar = page.locator('app-barra-aplicacion [data-descartes] + button');
  await cerrar.click(); await quieto(page);
  const igualmente = await entreLoClavado(cerrar);
  ok(igualmente.entero && (await cerrar.innerText()).trim() === 'Cerrar sesión igualmente',
     `y con la letra muy grande y algo a medias, «Cerrar sesión igualmente» se ve en el menú de la cuenta (${dicho(igualmente)})`);
  await page.close();

  // En una ventana ancha, el menú cae sobre la banda del día, que va debajo de
  // la barra: por alta que sea, no le quita sitio.
  const ancha = await ir('Gestor', 'Votación', '/#/panel-gestor', { viewport: { width: 1280, height: 577 }, etiqueta: 'tapado' });
  await ancha.locator('[data-mover="1"]').click(); await quieto(ancha);
  await ancha.locator('#dia-demo [data-por-que]').click(); await quieto(ancha);
  await ancha.getByRole('button', { name: /: tu cuenta$/ }).click(); await quieto(ancha);
  const menu = await caja(ancha.locator('app-barra-aplicacion app-menu > [id]')), banda = await caja(ancha.locator('#dia-demo'));
  ok(banda.alto > 150 && menu.contenido === menu.alto,
     `a 1280 × 577, con la banda del día y su porqué abiertos (${banda.alto} px), el menú de la cuenta sale entero, hasta «Cerrar sesión» (pide ${menu.contenido} px y tiene ${menu.alto})`);
  await ancha.close();
}

console.log('\n— Un globo abierto al cambiar la ventana no hace recortar a su tabla —');
{
  // El globo puede asomar del marco de una tabla que cabe, que no recorta. Si
  // la ventana cambia con él abierto, el carril vuelve a medir: ha de medir la
  // tabla, no el globo, o pasaría a recortar y lo cortaría.
  const page = await ir('Anfitrión', 'Publicación', '/#/permisos', { viewport: { width: 1400, height: 1000 } });
  await letraDelNavegador(page, 24); await quieto(page);
  const pista = page.locator('.pista[data-pista*="Cuenta sin cotejar"]').first();
  const hay = await pista.count() === 1;
  if (hay) {
    await pista.evaluate((e) => e.focus({ focusVisible: true }));
    await dosFotogramas(page);
    await page.setViewportSize({ width: 320, height: 256 });
    await asentado(page, 800);
  }
  const d = hay ? await pista.evaluate((p) => {
    const m = p.closest('.marco-tabla');
    const t = m.firstElementChild.getBoundingClientRect().width, c = m.clientWidth;
    return { cabe: m.hasAttribute('data-cabe'), recorta: getComputedStyle(m).overflowX !== 'visible', tabla: Math.round(t), marco: c };
  }) : null;
  ok(!!d && d.tabla <= d.marco && d.cabe && !d.recorta,
     `en Permisos, con la letra a 24 px y de 1400 a 320 px con el globo abierto, la tabla cabe (${d?.tabla} de ${d?.marco} px) y su marco no lo recorta`);
  await page.close();
}

console.log('\n— El aviso de que no se guarda no pasa de media ventana —');
{
  // 320 × 256: lo que deja una ventana de 1280 × 1024 con la página al 400 %.
  const page = await ir('Participante', 'Publicación', '/#/panel', { viewport: { width: 320, height: 256 }, etiqueta: 'tapado' });
  await sinCuota(page);
  await svc(page, (s) => s.guardarBorradorPropio('Una propuesta.', null));
  const aviso = page.locator('[data-guardado-fallido]'); await aviso.waitFor(); await quieto(page);
  const caja = await aviso.boundingBox(), frase = await aviso.locator('p').first().boundingBox();
  ok(caja.height <= 129 && frase.y >= 0, `a 320 × 256 mide ${Math.round(caja.height)} px de alto, y su primera frase queda a la vista (a ${Math.round(frase.y)} px)`);
  await page.close();
}

await fin();
