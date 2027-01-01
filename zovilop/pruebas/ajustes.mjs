// Los ajustes del aparato se aplican al elegirlos y siguen puestos al volver.
//
// Los tres ajustes del Apéndice F.7: tema (con vuelta al del sistema), tamaño
// de la letra y corrector ortográfico; y los atajos de una tecla. Se aplican al
// elegirlos, en el perfil o en la lista de atajos; al cargar, los aplica el
// guion de arranque de `index.html`, y por eso cada sección elige y después
// recarga. Se aplican también en las demás pestañas abiertas, sin recargar.
//
// Con la letra crece todo el texto en la misma proporción, y también iconos y
// casilla. Lo que dibuja el navegador (la casilla, las flechas de un
// desplegable o de una cifra, la cruz de un buscador) lleva la forma y el color
// de la aplicación.
//
// Y lo que tiene que aguantar cualquier ajuste: cada rótulo encima de su
// campo, la fila de un interruptor que se pulsa entera y la barra entera para
// quien la oye (la chapa del día, la miga, los menús y el buzón).
//
// Tarda varios minutos, repartidos entre sus secciones, muchas con su recarga.
// La más larga impone el espaciado de texto de quien lee en las pantallas de los
// cinco roles.
import { URL, svc, entrar, activarCuenta, abrirNavegador, quieto, asentado, transicionesAcabadas, hasta, letraDelNavegador, letraDeLaCasa, textoQuePisa, fueraDeSuRecuadro, anillosRecortados, conColores, enLaCaptura, volverAEntrar, dosFotogramas, alAncho, ventana, ESPACIADO, tabularDesdeAntes, desplegarCasa, conLetra, MUY_GRANDE, GRANDE, visitarConMotivo, llegaUnMensaje, elegirOpcion, PANTALLAS } from './comun.mjs';
import { COLOR_BARRA } from '../src/components/ui/aparato.ts';

const { b, ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1400, height: 1200 });

const alPerfil = async (page) => {
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
};
const recargar = async (page) => {
  await page.reload(); await quieto(page);
};
const elegida = (page, grupo) => page.evaluate((g) =>
  document.querySelector(`input[name="${g}"]:checked`)?.value ?? null, grupo);
// Se pulsa el rótulo: el radio está escondido y no se puede apuntar. Lo que
// cambia al elegir (una clase en la raíz, la letra, lo guardado) no mueve la
// firma de la pantalla: se espera a que el radio quede marcado y a que se pinte
// lo que lo sigue.
const elegir = async (page, grupo, rotulo) => {
  const opcion = page.locator(`label:has(input[name="${grupo}"])`).filter({ hasText: new RegExp(`^\\s*${rotulo}\\s*$`) });
  const valor = await opcion.locator('input').evaluate((i) => i.value);
  await opcion.click();
  await hasta(page, ([g, v]) => document.querySelector(`input[name="${g}"]:checked`)?.value === v, [grupo, valor]);
  await dosFotogramas(page);
};
const oscuro = (page) => page.evaluate(() => document.documentElement.classList.contains('dark'));
const barra = (page) => page.evaluate(() => document.querySelector('meta[name="theme-color"]')?.getAttribute('content'));
const guardado = (page, clave) => page.evaluate((k) => localStorage.getItem(k), clave);

// ---------------------------------------------------------------------------
console.log('\n— El tema: el del sistema, uno fijo, y de vuelta al del sistema —');
{
  const page = await nuevaSesion();
  await page.emulateMedia({ colorScheme: 'dark' });
  await entrar(page, 'Participante', 'Votación');
  await alPerfil(page);
  ok(await elegida(page, 'tema') === 'sistema' && await oscuro(page),
     'sin nada guardado sigue al sistema, que aquí está en oscuro');
  ok(await barra(page) === COLOR_BARRA.oscuro, 'con la barra del navegador en oscuro, como la cabecera');

  await elegir(page, 'tema', 'Claro');
  ok(!(await oscuro(page)) && await guardado(page, 'zovilop.tema') === 'light',
     'elegir «Claro» lo pone en claro aunque el sistema diga oscuro, y lo guarda');
  await recargar(page);
  ok(!(await oscuro(page)) && await elegida(page, 'tema') === 'claro',
     'y al recargar el arranque lo respeta, y el perfil lo enseña marcado');
  ok(await barra(page) === COLOR_BARRA.claro, 'y la barra del navegador, en claro desde el arranque');

  await elegir(page, 'tema', 'Sistema');
  ok(await oscuro(page) && await guardado(page, 'zovilop.tema') === null,
     'volver a «Sistema» deja de guardar el tema y vuelve al oscuro del sistema');

  // Con la página abierta también sigue al sistema, sin recargar.
  await page.emulateMedia({ colorScheme: 'light' });
  await hasta(page, (claro) => !document.documentElement.classList.contains('dark')
    && document.querySelector('meta[name="theme-color"]')?.getAttribute('content') === claro, COLOR_BARRA.claro);
  ok(!(await oscuro(page)) && await barra(page) === COLOR_BARRA.claro, 'y si el sistema cambia con la página abierta, cambia con él, barra incluida');
  await page.close();
}

// ---------------------------------------------------------------------------
// Las preferencias se guardan con el prefijo de la aplicación: el almacén es de
// todo el origen, y con `theme` a secas la DEMO, publicada junto a otras
// aplicaciones, cambiaría el tema de la otra, y la otra, el suyo. Lo que otra
// escriba sin el prefijo no cuenta, ni se toca.
console.log('\n— Las preferencias llevan el prefijo de la aplicación, y las de otra no cuentan —');
{
  const page = await nuevaSesion();
  await page.emulateMedia({ colorScheme: 'light' });
  await entrar(page, 'Participante', 'Votación');
  const almacen = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).sort()));
  const raiz = () => page.evaluate(() => ({ oscuro: document.documentElement.classList.contains('dark'), escala: document.documentElement.style.fontSize }));
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('theme', 'dark'); localStorage.setItem('letra', 'muy-grande'); });
  await recargar(page);
  const ajenas = { ...await raiz(), guardado: await almacen() };
  ok(!ajenas.oscuro && ajenas.escala === '' && !('zovilop.tema' in ajenas.guardado) && !('zovilop.letra' in ajenas.guardado)
     && ajenas.guardado.theme === 'dark' && ajenas.guardado.letra === 'muy-grande',
     `las de otra aplicación, sin prefijo, no cambian el tema ni la letra, ni pasan a las propias: ${JSON.stringify(ajenas)}`);
  await alPerfil(page);
  await elegir(page, 'tema', 'Oscuro');
  await recargar(page);
  const propias = { ...await raiz(), guardado: await almacen() };
  ok(propias.oscuro && propias.guardado['zovilop.tema'] === 'dark' && propias.guardado.theme === 'dark' && propias.guardado.letra === 'muy-grande',
     `y la propia se guarda con el prefijo y manda al arrancar, sin tocar las de la otra: ${JSON.stringify(propias)}`);
  await page.close();
}

// ---------------------------------------------------------------------------
console.log('\n— La barra del navegador, del color de lo que tiene debajo: en la puerta, su escenario —');
{
  // En la puerta no hay cabecera: arriba está su escenario, oscuro en los dos
  // temas. La barra del navegador del teléfono se pinta de él mientras se está
  // en ella, también si el sistema cambia de tema, y al entrar vuelve a la de la
  // cabecera.
  const arriba = (page) => page.evaluate(conColores(({ rgba }) => {
    let e = document.elementFromPoint(innerWidth / 2, 4);
    while (e && getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)') e = e.parentElement;
    return '#' + rgba(e ? getComputedStyle(e).backgroundColor : '#fff').slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('');
  }));
  for (const [esquema, cabecera] of [['light', COLOR_BARRA.claro], ['dark', COLOR_BARRA.oscuro]]) {
    const page = await nuevaSesion();
    await page.emulateMedia({ colorScheme: esquema });
    await page.goto(URL + '/#/login'); await quieto(page);
    const [enLaPuerta, pintado] = [await barra(page), await arriba(page)];
    ok(enLaPuerta === pintado && pintado === COLOR_BARRA.escenario,
       `en ${esquema === 'dark' ? 'oscuro' : 'claro'}, en la puerta la barra va del color de su escenario: ${enLaPuerta}, sobre ${pintado}`);
    await page.emulateMedia({ colorScheme: esquema === 'dark' ? 'light' : 'dark' });
    await ventana(page, 300, 'que la barra de la puerta siga del color de su escenario aunque el sistema cambie de tema');
    ok(await barra(page) === COLOR_BARRA.escenario, '  y sigue así aunque el sistema cambie de tema');
    await page.emulateMedia({ colorScheme: esquema }); await dosFotogramas(page);
    await entrar(page, 'Participante', 'Votación');
    ok(await barra(page) === cabecera && await arriba(page) === cabecera,
       `  y al entrar vuelve a la de la cabecera: ${await barra(page)}`);
    await page.close();
  }
}

// ---------------------------------------------------------------------------
console.log('\n— La pestaña lleva icono y la página, descripción —');
{
  const page = await nuevaSesion();
  const pedidas = [];
  page.on('request', (r) => { if (/favicon/.test(r.url())) pedidas.push(r.url()); });
  await page.goto(URL + '/'); await quieto(page);
  // Lo que se comprueba es que todos los iconos de la pestaña van incrustados
  // y que no se pide ninguno aparte. Chromium sin interfaz no sale por su
  // cuenta a por /favicon.ico; el oyente sí ve un icono enlazado a un fichero,
  // y eso se comprueba al lado, con una página de control.
  const iconos = await page.evaluate(() => [...document.querySelectorAll('link[rel~="icon"]')].map((l) => l.getAttribute('href') ?? ''));
  ok(iconos.length > 0 && iconos.every((h) => h.startsWith('data:image/svg+xml')), `los ${iconos.length} iconos de la pestaña van incrustados`);
  ok(pedidas.length === 0, `y no se pide ningún /favicon aparte (${pedidas.join(', ')})`);
  const control = await nuevaSesion();
  const vistas = [];
  control.on('request', (r) => { if (/favicon/.test(r.url())) vistas.push(r.url()); });
  await control.route(URL + '/control-del-icono.html', (r) => r.fulfill({ contentType: 'text/html',
    body: '<!doctype html><link rel="icon" href="/favicon-de-control.svg"><p>Una página con su icono en un fichero.</p>' }));
  await control.route(URL + '/favicon-de-control.svg', (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }));
  await control.goto(URL + '/control-del-icono.html', { waitUntil: 'networkidle' });
  ok(vistas.some((u) => u.endsWith('/favicon-de-control.svg')), '  y el mismo oyente sí ve el icono de una página que lo enlaza a un fichero');
  await control.close();
  const descripcion = await page.evaluate(() => document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '');
  ok(descripcion.length > 50 && descripcion.length <= 160, `con una descripción de las que caben en un resultado (${descripcion.length} caracteres)`);
  // Instalable: el propio navegador lee el manifiesto y dice qué le falta.
  const cdp = await page.context().newCDPSession(page);
  const { url: dir, errors } = await cdp.send('Page.getAppManifest');
  ok(dir.endsWith('/manifest.webmanifest') && errors.length === 0, `el manifiesto se encuentra y se lee sin errores${errors.length ? ' — ' + errors.map(e => e.message).join('; ') : ''}`);
  // «in-incognito» es del navegador de las pruebas, no de la página.
  const installabilityErrors = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.filter(e => e.errorId !== 'in-incognito');
  ok(installabilityErrors.length === 0, `y el navegador la da por instalable${installabilityErrors.length ? ' — ' + installabilityErrors.map(e => e.errorId).join(', ') : ''}`);
  const m = await page.evaluate(async (d) => (await fetch(d)).json(), dir);
  ok(m.start_url === './' && m.scope === './', 'empieza en la portada, con direcciones relativas por si se sirve desde una subcarpeta');
  ok(await page.evaluate(async (d) => (await fetch(new URL('icono.svg', d))).ok, dir), 'y su icono existe');
  // Y el de la pantalla de inicio de iOS: el dibujo del SVG en PNG, a 180 px y
  // opaco, porque iOS rellena de negro lo transparente. Si cambia el SVG, lo
  // rehace `node herramientas/icono.mjs`.
  const ios = await page.evaluate(async () => {
    const enlace = document.querySelector('link[rel="apple-touch-icon"]');
    if (!enlace) return null;
    const pinta = async (src) => {
      const img = new Image(); img.src = src; await img.decode();
      const cv = document.createElement('canvas'); cv.width = cv.height = 180;
      const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, 180, 180);
      return { ancho: img.naturalWidth, alto: img.naturalHeight, px: cx.getImageData(0, 0, 180, 180).data };
    };
    const png = await pinta(enlace.href), svg = await pinta(new URL('icono.svg', document.baseURI).href);
    let transparentes = 0, distintos = 0;
    for (let i = 0; i < png.px.length; i += 4) {
      if (png.px[i + 3] < 255) transparentes++;
      if ([0, 1, 2, 3].some((k) => Math.abs(png.px[i + k] - svg.px[i + k]) > 32)) distintos++;
    }
    return { href: enlace.getAttribute('href'), ancho: png.ancho, alto: png.alto, transparentes, distintos };
  });
  ok(ios?.ancho === 180 && ios?.alto === 180,
     `la pantalla de inicio de iOS tiene su PNG de 180 px (${ios ? `${ios.href}, ${ios.ancho}×${ios.alto}` : 'no hay apple-touch-icon'})`);
  ok(ios?.transparentes === 0, `opaco, que iOS rellena de negro lo transparente (${ios?.transparentes} píxeles con transparencia)`);
  ok(ios !== null && ios.distintos <= 32,
     `y con el dibujo del SVG: ${ios?.distintos} de sus ${180 * 180} píxeles se apartan más de 32/255 (se rehace con \`node herramientas/icono.mjs\`)`);
  const nombre = await page.evaluate(() => document.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute('content') ?? null);
  ok(nombre === m.short_name, `y debajo, el nombre corto del manifiesto, «${m.short_name}» (${nombre === null ? 'sin nombre' : `«${nombre}»`})`);
  await page.close();
}

// ---------------------------------------------------------------------------
console.log('\n— La letra crece entera, también la de los epígrafes —');
{
  const page = await ir('Participante', 'Votación');

  // Tamaño de cada elemento con texto propio visible, por su posición en el
  // árbol, para compararlo consigo mismo.
  const tamanos = () => page.evaluate(() => {
    const out = [];
    const todos = document.querySelectorAll('body *');
    todos.forEach((e, i) => {
      const propio = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (!propio || !e.getClientRects().length) return;
      out.push([i, parseFloat(getComputedStyle(e).fontSize), e.tagName.toLowerCase() + ' «' + e.textContent.trim().slice(0, 30) + '»']);
    });
    return { raiz: parseFloat(getComputedStyle(document.documentElement).fontSize), tamanos: out };
  });
  const comparar = (antes, despues, factor) => {
    const porIndice = new Map(despues.tamanos.map(([i, t]) => [i, t]));
    const fijos = antes.tamanos.filter(([i, t]) => porIndice.has(i) && Math.abs(porIndice.get(i) - t * factor) > 0.26);
    return { vistos: antes.tamanos.filter(([i]) => porIndice.has(i)).length, fijos };
  };

  for (const ruta of ['/#/panel', '/#/mi-perfil']) {
    await page.goto(URL + ruta); await quieto(page);
    const normal = await tamanos();
    await page.evaluate((l) => { document.documentElement.style.fontSize = l; }, MUY_GRANDE);
    await quieto(page);
    const grande = await tamanos();
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    const { vistos, fijos } = comparar(normal, grande, 1.25);
    ok(vistos > 30 && fijos.length === 0,
       `en ${ruta}, los ${vistos} textos crecen un 25 % con la raíz${fijos.length ? '; no crecen: ' + fijos.slice(0, 6).map(([, t, d]) => `${d} (${t} px)`).join(', ') : ''}`);
  }

  await alPerfil(page);
  ok(await elegida(page, 'letra') === 'normal', 'de fábrica, «Normal»');
  await elegir(page, 'letra', 'Grande');
  ok((await tamanos()).raiz === 18 && await guardado(page, 'zovilop.letra') === 'grande',
     '«Grande» pone la raíz en 18 px (un 112,5 %) y lo guarda');
  // Cada escala la repite el guion del arranque: se recargan las dos.
  await recargar(page);
  ok((await tamanos()).raiz === 18 && await elegida(page, 'letra') === 'grande',
     'y al recargar el arranque la deja en 18, con la opción marcada');
  await elegir(page, 'letra', 'Muy grande');
  ok((await tamanos()).raiz === 20, '«Muy grande», en 20 (un 125 %)');
  await recargar(page);
  ok((await tamanos()).raiz === 20 && await elegida(page, 'letra') === 'muy-grande',
     'y al recargar el arranque la deja en 20, con la opción marcada');
  await elegir(page, 'letra', 'Normal');
  ok((await tamanos()).raiz === 16 && await guardado(page, 'zovilop.letra') === null,
     'y «Normal» la devuelve a 16 sin dejar nada guardado');
  await page.close();
}

console.log('\n— A 320 px, cada opción del perfil cabe en un renglón; y con la letra muy grande, el texto de un recuadro o de una nota de la DEMO baja —');
{
  // En el teléfono cada opción mide su rótulo: en tercios exactos, «Muy grande»
  // se partiría en dos renglones.
  const page = await ir('Participante', 'Votación', null, { viewport: { width: 320, height: 800 } });
  await alPerfil(page);
  const partidas = await page.evaluate(() => [...document.querySelectorAll('label:has(input[type=radio])')].flatMap((l) => {
    const renglones = new Set();
    const caminante = document.createTreeWalker(l, NodeFilter.SHOW_TEXT);
    for (let n = caminante.nextNode(); n; n = caminante.nextNode()) {
      if (!n.textContent.trim()) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const c of r.getClientRects()) if (c.width > 0) renglones.add(Math.round(c.top / 4));
    }
    return renglones.size > 1 ? [`«${l.textContent.trim().replace(/\s+/g, ' ')}» (${renglones.size})`] : [];
  }));
  ok(partidas.length === 0, 'ninguna opción del perfil parte su rótulo en dos renglones' + (partidas.length ? `: ${partidas.join(', ')}` : ''));

  // El texto de un recuadro pide 10rem junto a su icono; si no los tiene, pasa
  // debajo, a lo ancho de la caja: el «Ejemplo ilustrativo» de las
  // comparaciones.
  await page.goto(URL + '/#/auditoria#comparaciones');
  await letraDeLaCasa(page, 'muy-grande');
  await page.locator('app-muestra summary').click(); await asentado(page, 400);
  for (const ancho of [320, 360]) {
    await page.setViewportSize({ width: ancho, height: 800 }); await asentado(page, 300);
    const m = await page.evaluate(() => {
      const caja = document.querySelector('app-muestra app-recuadro .recuadro');
      const icono = caja.querySelector(':scope > app-icono svg, :scope > svg').getBoundingClientRect();
      const texto = caja.querySelector(':scope > div.min-w-0').getBoundingClientRect();
      return { debajo: texto.top >= icono.bottom - 1, ancho: Math.round(texto.width), caja: Math.round(caja.getBoundingClientRect().width) };
    });
    ok(m.debajo, `a ${ancho} px, el texto del «Ejemplo ilustrativo» pasa bajo su icono y ocupa ${m.ancho} de los ${m.caja} px de la caja`);
  }
  await page.close();

  // Y el de una nota de la DEMO, que junto a su marca iría a una palabra por
  // renglón, toma el ancho entero (`nota-demo`): la del alta por cotejar, en el
  // Inicio de una cuenta nueva.
  const nueva = await ir('Participante', 'Registro', null, { viewport: { width: 320, height: 800 } });
  await letraDeLaCasa(nueva, 'muy-grande');
  const m = await nueva.evaluate(() => {
    const nota = [...document.querySelectorAll('main .nota-demo')].find((p) => /Puedes ponerte en su lugar/.test(p.textContent));
    if (!nota) return null;
    const marca = nota.querySelector(':scope > .recuadro-marca').getBoundingClientRect();
    const texto = nota.querySelector(':scope > :not(.recuadro-marca)').getBoundingClientRect();
    return { debajo: texto.top >= marca.bottom - 1, ancho: Math.round(texto.width), nota: Math.round(nota.getBoundingClientRect().width) };
  });
  ok(m?.debajo && Math.abs(m.ancho - m.nota) <= 1,
     `a 320 px, el texto de «Puedes ponerte en su lugar…» pasa bajo la marca de la DEMO y ocupa ${m?.ancho} de los ${m?.nota} px`);
  await nueva.close();
}

// El armazón decide con la letra de la raíz si los destinos caben en la barra:
// elegirla en el perfil, sin recargar, ya los lleva abajo, o de vuelta.
console.log('\n— La letra elegida en el perfil decide, sin recargar, dónde van los destinos —');
{
  const page = await ir('Participante', 'Votación', null, { viewport: { width: 1100, height: 900 } });
  await alPerfil(page);
  const donde = () => page.evaluate(() => ['app-barra-aplicacion', 'app-navegacion-inferior'].filter((e) => document.querySelector(`${e} nav[aria-label="Principal"]`)).join(' y '));
  const normal = await donde();
  ok(normal === 'app-barra-aplicacion', `a 1100 px y con la letra de fábrica, los destinos van en la barra (${normal})`);
  await elegir(page, 'letra', 'Muy grande');
  const grande = await donde();
  ok(grande === 'app-navegacion-inferior', `con «Muy grande» elegida en el perfil, sin recargar, van abajo (${grande})`);
  await page.goto(URL + '/#/panel'); await quieto(page);
  ok(await donde() === 'app-navegacion-inferior', '  también de vuelta al Inicio');
  await alPerfil(page);
  await elegir(page, 'letra', 'Normal');
  ok(await donde() === 'app-barra-aplicacion', '  y «Normal» los devuelve a la barra');
  await page.close();
}

// ---------------------------------------------------------------------------
console.log('\n— Y con la letra, lo que la acompaña: los iconos y la casilla —');
{
  // Los iconos van en rem; la casilla (la que confirma el calendario de un
  // comicio que nace) la dibuja el navegador de 13 px y en su azul si no se le
  // dice otra cosa.
  const page = await ir('Anfitrión', 'Registro', '/#/espacio');
  await page.getByRole('button', { name: /^Preparar una convocatoria$/ }).click(); await asentado(page, 400);

  const cajas = () => page.evaluate(() => [...document.querySelectorAll('body svg, body input[type=checkbox]')]
    .map((e, i) => [i, e])
    .filter(([, e]) => e.checkVisibility({ visibilityProperty: true }))
    .map(([i, e]) => {
      const r = e.getBoundingClientRect();
      const junto = (e.closest('label, button, a, p, li, h2, h3')?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30);
      return [i, r.width, r.height, `${e.tagName.toLowerCase()} «${junto}»`];
    })
    .filter(([, w, h]) => w >= 2 || h >= 2));
  const normal = await cajas();
  await page.evaluate((l) => { document.documentElement.style.fontSize = l; }, MUY_GRANDE); await asentado(page, 200);
  const grande = new Map((await cajas()).map(([i, w, h]) => [i, [w, h]]));
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; }); await asentado(page, 200);
  const fijos = normal.filter(([i, w, h]) => grande.has(i)
    && (Math.abs(grande.get(i)[0] - w * 1.25) > 0.6 || Math.abs(grande.get(i)[1] - h * 1.25) > 0.6));
  ok(normal.length > 5 && normal.some(([, , , d]) => d.startsWith('input')) && fijos.length === 0,
     `en la convocatoria, los ${normal.length - 1} iconos y la casilla crecen un 25 % con la raíz${fijos.length ? '; no crecen: ' + fijos.slice(0, 6).map(([i, w, h, d]) => `${d} (${w}×${h} → ${grande.get(i).join('×')})`).join(', ') : ''}`);

  // La casilla, cuadrada, no menor que la letra del rótulo y centrada en su
  // primer renglón, en un teléfono (el rótulo se parte), con letra normal y muy
  // grande. Su color se compara con una muestra de `--color-acento` en cada tema.
  await page.setViewportSize({ width: 390, height: 844 }); await asentado(page, 300);
  const casilla = () => page.locator('input[type=checkbox]').first().evaluate((e) => {
    const rotulo = e.closest('label');
    const r = e.getBoundingClientRect(), q = rotulo.getBoundingClientRect();
    const s = getComputedStyle(rotulo);
    const muestra = document.createElement('span');
    muestra.style.color = 'var(--color-acento)';
    rotulo.append(muestra);
    const acento = getComputedStyle(muestra).color;
    muestra.remove();
    return {
      lado: [r.width, r.height], letra: parseFloat(s.fontSize),
      desvio: (r.top + r.height / 2) - (q.top + parseFloat(s.lineHeight) / 2),
      color: getComputedStyle(e).accentColor, acento
    };
  });
  for (const [letra, escala] of [['normal', ''], ['muy grande', MUY_GRANDE]]) {
    await conLetra(page, escala);
    const c = await casilla();
    ok(Math.abs(c.lado[0] - c.lado[1]) < 0.1 && c.lado[1] >= c.letra && Math.abs(c.desvio) <= 0.5,
       `con la letra ${letra}, la casilla mide ${c.lado.map(x => +x.toFixed(2)).join('×')} junto a una letra de ${c.letra} px, centrada en su primer renglón (${c.desvio.toFixed(2)} px)`);
  }
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  for (const tema of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: tema }); await dosFotogramas(page); await transicionesAcabadas(page);
    const c = await casilla();
    ok(c.color === c.acento, `${tema === 'light' ? 'en claro' : 'y en la tinta'}, marcada en el acento (${c.color}; el acento, ${c.acento})`);
  }
  await page.close();
}

// ---------------------------------------------------------------------------
// Lo que el navegador dibuja a su manera, con el dibujo de la aplicación:
//   - los desplegables (`app-lista`), con la flecha del menú de la cuenta: al
//     final de la caja, centrada, sin texto debajo y sin atrapar el clic;
//   - la zona horaria, que es una caja con sugerencias (`list`), igual. La
//     flecha de Chrome queda debajo sin verse, y es la que abre la lista; la
//     pinta en la sombra del campo, así que se mira por CDP;
//   - las cifras (`app-cifra`), con dos ángulos como el de los desplegables, uno
//     sobre otro al final de la caja, y la cifra a la misma distancia de ellos
//     que del borde. Las flechas de Chrome ocupan sitio aun sin verse: también
//     por CDP, que no tengan caja. Con el dedo, ninguna;
//   - los buscadores, con una sola cruz, dentro del campo, donde va la tecla «/»
//     con él vacío: el ancho no cambia al escribir, la cruz tiene nombre, lo
//     escrito no pasa por debajo y no asoma la del navegador.
// Con ratón y con el dedo, en claro y en la tinta.
console.log('\n— Los desplegables, la zona horaria, las cifras y los buscadores, con sus flechas y su cruz propias —');
{
  // La flecha de los campos de `app-lista`, que ha de ser la del menú. Se toma
  // la de uno cerrado, porque la de la chapa de la DEMO, con la banda abierta,
  // apunta arriba.
  const FLECHAS = conColores(({ rgb, token }, campos) => {
    const dibujo = (svg) => svg && `${[...svg.querySelectorAll('path')].map((p) => p.getAttribute('d')).join(' ')} a ${svg.getAttribute('stroke-width')}, ${svg.getBoundingClientRect().width}×${svg.getBoundingClientRect().height}`;
    const delMenu = [...document.querySelectorAll('app-menu button[aria-expanded="false"] svg, [data-desplegar-dia][aria-expanded="false"] svg')].find((svg) => svg.checkVisibility());
    return campos.filter((e) => e.checkVisibility()).map((e) => {
      e.scrollIntoView({ block: 'center' });
      const svgs = e.parentElement.matches('app-lista') ? [...e.parentElement.querySelectorAll('svg')] : [];
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e), v = svgs[0]?.getBoundingClientRect() ?? r, estilo = svgs[0] && getComputedStyle(svgs[0]);
      const centro = [v.left + v.width / 2, v.top + v.height / 2];
      return { nombre: e.getAttribute('aria-label') ?? e.labels?.[0]?.textContent.trim() ?? e.id, apariencia: cs.appearance, flechas: svgs.length, dibujo: dibujo(svgs[0]), delMenu: dibujo(delMenu),
        desvio: centro[1] - (r.top + r.height / 2), margen: r.right - v.right, aire: v.left - (r.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight)),
        centro, lados: [v.left, v.right], clic: document.elementFromPoint(...centro) === e, color: estilo && rgb(estilo.color), opacidad: estilo?.opacity,
        suave: token('--color-texto-suave'), texto: token('--color-texto'), propio: rgb(cs.color), foco: document.activeElement === e, apagado: e.disabled };
    });
  });
  const flechaDe = async (campo) => (await campo.evaluateAll(FLECHAS))[0];
  const malaFlecha = (d) => d.flechas !== 1 ? [`${d.flechas} flechas propias`] : [
    d.dibujo !== d.delMenu && `otra flecha que la del menú: ${d.dibujo}, y la del menú, ${d.delMenu}`,
    Math.abs(d.desvio) > 0.5 && `descentrada ${d.desvio.toFixed(1)} px`,
    !(d.margen >= 8 && d.margen <= 16) && `a ${d.margen} px del borde`,
    d.aire < 4 && `con lo escrito debajo (${d.aire.toFixed(1)} px de aire)`,
    d.color !== d.suave && `en ${d.color}, y no en el de las flechas que despliegan (${d.suave})`
  ];
  // Lo que pinta el navegador en la sombra de sus campos, por el nombre de su
  // seudoelemento.
  const delNavegador = async (cdp, nombre) => {
    await cdp.send('DOM.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true }), suyos = [];
    const recorrer = (n) => {
      const at = n.attributes ?? [];
      for (let i = 0; i < at.length; i += 2) if (at[i] === 'pseudo' && nombre.test(at[i + 1])) suyos.push(n.nodeId);
      for (const k of [...(n.children ?? []), ...(n.shadowRoots ?? [])]) recorrer(k);
    };
    recorrer(root);
    return suyos;
  };
  const malaZona = async (page, tactil) => {
    const zona = page.getByLabel('Zona horaria'), dia = await flechaDe(page.getByLabel('Día de inicio y cierre'));
    await zona.scrollIntoViewIfNeeded(); await page.mouse.move(2, 2); await dosFotogramas(page); await transicionesAcabadas(page);
    const z = await flechaDe(zona);
    if (tactil) await zona.focus(); else await zona.hover();
    await dosFotogramas(page); await transicionesAcabadas(page);
    const encima = await flechaDe(zona);
    // La de Chrome: su opacidad, su caja y qué hay donde se pulsa la propia.
    const cdp = await page.context().newCDPSession(page), INDICADOR = '-webkit-calendar-picker-indicator';
    const suyas = await delNavegador(cdp, new RegExp(`^${INDICADOR}$`)), [nodeId] = suyas;
    await cdp.send('CSS.enable');
    const opacidad = nodeId && (await cdp.send('CSS.getComputedStyleForNode', { nodeId })).computedStyle.find((p) => p.name === 'opacity')?.value;
    const caja = nodeId ? (await cdp.send('DOM.getBoxModel', { nodeId })).model.border : [0, 0, 0];
    const [x, y] = await page.evaluate(([x, y]) => [Math.round(x + scrollX), Math.round(y + scrollY)], encima.centro);
    const { backendNodeId } = await cdp.send('DOM.getNodeForLocation', { x, y, includeUserAgentShadowDOM: true });
    const debajo = (await cdp.send('DOM.describeNode', { backendNodeId })).node.attributes ?? [];
    await cdp.detach();
    return [...malaFlecha(z),
      z.margen !== dia.margen && `a ${z.margen} px del borde, y la del día a ${dia.margen}`,
      !tactil && encima.color !== encima.texto && `no se oscurece al pasar (${encima.color})`,
      suyas.length !== 1 && `${suyas.length} flechas del navegador`,
      opacidad !== '0' && `la del navegador se ve (opacidad ${opacidad})`,
      !(caja[0] <= encima.lados[0] - 4 && caja[2] >= encima.lados[1]) && `la del navegador no queda debajo de la propia: ${caja[0].toFixed(0)}–${caja[2].toFixed(0)}, y la propia ${encima.lados.map((l) => l.toFixed(0)).join('–')}`,
      !debajo.includes(INDICADOR) && `donde se pulsa la propia no está la del navegador, sino <${debajo.join(' ')}>`].filter(Boolean);
  };

  const ARRIBA = 'm4.5 15.75 7.5-7.5 7.5 7.5', ABAJO = 'm19.5 8.25-7.5 7.5-7.5-7.5';
  const CIFRAS = conColores(({ rgb, token }, campos) => {
    const deLista = [...document.querySelectorAll('app-lista svg')].find((svg) => svg.checkVisibility());
    const trazo = (svg) => svg && `${[...svg.querySelectorAll('path')].map((p) => p.getAttribute('d')).join(' ')} a ${svg.getAttribute('stroke-width')}, ${svg.getBoundingClientRect().width}×${svg.getBoundingClientRect().height}`;
    return campos.filter((c) => c.checkVisibility()).map((campo) => {
      const r = campo.getBoundingClientRect(), cs = getComputedStyle(campo);
      const envoltorio = campo.parentElement.matches('app-cifra') ? campo.parentElement : null;
      const pasos = envoltorio ? [...envoltorio.querySelectorAll('[data-paso]')].filter((p) => p.checkVisibility()) : [];
      const dentro = { izq: r.left + parseFloat(cs.borderLeftWidth), der: r.right - parseFloat(cs.borderRightWidth),
        arr: r.top + parseFloat(cs.borderTopWidth), aba: r.bottom - parseFloat(cs.borderBottomWidth) };
      return {
        nombre: campo.getAttribute('aria-label') ?? campo.id, envuelto: !!envoltorio, apariencia: cs.appearance, rellenos: [parseFloat(cs.paddingLeft), parseFloat(cs.paddingRight)],
        callada: envoltorio?.querySelector('[data-pasos]')?.getAttribute('aria-hidden') === 'true',
        dentro, finDelTexto: dentro.der - parseFloat(cs.paddingRight), alineada: cs.textAlign,
        pasos: pasos.map((p) => {
          const c = p.getBoundingClientRect(), svg = p.querySelector('svg'), v = svg.getBoundingClientRect();
          return { izq: c.left, der: c.right, arr: c.top, aba: c.bottom, x: c.left + c.width / 2, y: c.top + c.height / 2,
            desvio: [(v.left + v.width / 2) - (c.left + c.width / 2), (v.top + v.height / 2) - (c.top + c.height / 2)],
            trazo: trazo(svg), color: rgb(getComputedStyle(svg).color), fondo: rgb(getComputedStyle(p).backgroundColor) };
        }),
        deLista: trazo(deLista), suave: token('--color-texto-suave'), texto: token('--color-texto'), hundida: token('--color-superficie-hundida'), propio: rgb(cs.color)
      };
    });
  });
  const malaCifra = (d, tactil) => {
    const [sube, baja] = d.pasos, aire = d.rellenos[0];
    return [
      !d.envuelto && 'sin `app-cifra`',
      !['start', 'left'].includes(d.alineada) && `la cifra, alineada «${d.alineada}», y no donde empieza el campo, como en los demás`,
      d.apariencia !== 'textfield' && `con el aspecto del navegador (${d.apariencia})`,
      d.envuelto && !d.callada && 'las flechas se le anuncian al lector',
      ...(tactil ? [
        d.pasos.length && `${d.pasos.length} flechas con el dedo`,
        Math.abs(d.rellenos[0] - d.rellenos[1]) > 0.1 && `sitio para unas flechas que no salen (${d.rellenos.join(' y ')} px de relleno)`
      ] : d.pasos.length !== 2 ? [`${d.pasos.length} flechas`] : [
        baja.trazo !== d.deLista && `la de bajar, otra que la de los desplegables: ${baja.trazo}, y la de los desplegables, ${d.deLista}`,
        d.deLista && sube.trazo !== d.deLista.replace(ABAJO, ARRIBA) && `la de subir, ${sube.trazo}`,
        (Math.abs(sube.arr - d.dentro.arr) > 0.5 || Math.abs(baja.aba - d.dentro.aba) > 0.5 || Math.abs(sube.aba - baja.arr) > 0.5)
          && `no llenan el alto del campo por dentro (${sube.arr.toFixed(1)}–${sube.aba.toFixed(1)} y ${baja.arr.toFixed(1)}–${baja.aba.toFixed(1)}, y el campo ${d.dentro.arr.toFixed(1)}–${d.dentro.aba.toFixed(1)})`,
        (Math.abs(sube.der - d.dentro.der) > 0.5 || Math.abs(baja.der - d.dentro.der) > 0.5) && `no van al final de la caja, por dentro del borde (${sube.der.toFixed(1)}, y el borde ${d.dentro.der.toFixed(1)})`,
        Math.min(sube.der - sube.izq, sube.aba - sube.arr, baja.aba - baja.arr) < 24 && `de menos de 24 px (${(sube.der - sube.izq).toFixed(1)} × ${(sube.aba - sube.arr).toFixed(1)})`,
        [...sube.desvio, ...baja.desvio].some((x) => Math.abs(x) > 0.5) && `los ángulos, descentrados en su mitad (${[...sube.desvio, ...baja.desvio].map((x) => x.toFixed(1)).join(', ')})`,
        Math.abs((sube.izq - d.finDelTexto) - aire) > 0.5 && `la cifra, a ${(sube.izq - d.finDelTexto).toFixed(1)} px de las flechas y a ${aire.toFixed(1)} del borde`,
        (sube.color !== d.suave || baja.color !== d.suave) && `en ${sube.color}, y no en el de las flechas que despliegan (${d.suave})`,
        !(sube.fondo.endsWith(',0') && baja.fondo.endsWith(',0')) && `con fondo sin nada encima (${sube.fondo})`
      ])
    ].filter(Boolean);
  };

  // Colores pintados entre la mitad del campo y su relleno final; uno si no
  // hay nada.
  const coloresPintados = async (page, campo) => {
    const g = await campo.evaluate((e) => {
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return { x: r.left + r.width / 2, fin: r.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight),
               y: r.top + parseFloat(cs.borderTopWidth) + 2, alto: r.height - parseFloat(cs.borderTopWidth) - parseFloat(cs.borderBottomWidth) - 4 };
    });
    const clip = { x: Math.ceil(g.x), y: Math.ceil(g.y), width: Math.floor(g.fin - Math.ceil(g.x)), height: Math.floor(g.alto) };
    return enLaCaptura(page, clip, (k, { data: px }) => {
      const vistos = new Set();
      for (let i = 0; i < px.length; i += 4) vistos.add(`${px[i]},${px[i + 1]},${px[i + 2]}`);
      return vistos.size;
    });
  };
  const malaCruz = async (page, campo, tactil) => {
    const medir = () => campo.evaluate((e) => {
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      const cruces = [...e.parentElement.querySelectorAll('button')], c = cruces[0]?.getBoundingClientRect() ?? r;
      return { ancho: r.width, cruces: cruces.length, nombre: cruces[0]?.getAttribute('aria-label'), tecla: !!e.parentElement.querySelector('kbd'),
        dentro: c.left >= r.left + 4 && c.right <= r.right - 4 && c.top >= r.top + 4 && c.bottom <= r.bottom - 4,
        desvio: (c.top + c.height / 2) - (r.top + r.height / 2), aire: c.left - (r.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight)), alto: c.height };
    });
    const vacio = await medir();
    await campo.click(); await page.keyboard.type('Ana');
    if (!tactil) await campo.hover();
    await asentado(page, 300);
    const lleno = await medir(), pintados = await coloresPintados(page, campo);
    return [
      vacio.cruces !== 0 && `con el campo vacío, ${vacio.cruces} cruces`,
      Math.abs(lleno.ancho - vacio.ancho) > 0.5 && `el campo pasa de ${vacio.ancho.toFixed(0)} a ${lleno.ancho.toFixed(0)} px con la primera letra`,
      lleno.tecla && 'la tecla «/» sigue con lo escrito',
      ...(lleno.cruces !== 1 ? [`${lleno.cruces} cruces con lo escrito`] : [
        lleno.nombre !== 'Limpiar búsqueda' && `la cruz se llama «${lleno.nombre}»`,
        !lleno.dentro && 'la cruz no cae dentro del campo',
        Math.abs(lleno.desvio) > 0.5 && `la cruz, descentrada ${lleno.desvio.toFixed(1)} px`,
        lleno.aire < 4 && `lo escrito pasa por debajo de la cruz (${lleno.aire.toFixed(1)} px de aire)`,
        lleno.alto < 24 && `una cruz de ${lleno.alto} px de alto`
      ]),
      pintados !== 1 && `entre lo escrito y la cruz hay algo pintado (${pintados} colores)`
    ].filter(Boolean);
  };

  const LUGARES = [['Anfitrión', 'Registro', ['espacio', 'permisos']], ['Propietario', null, ['servicio']],
    ['Gestor', 'Registro', ['verificacion']], ['Participante', 'Votación', ['ayuda']]];
  const BUSCADORES = { permisos: '#buscar-permisos', verificacion: '#buscar-cola', ayuda: '#buscar-preguntas' };
  for (const [ancho, tactil] of [[1400, false], [390, true]]) for (const tema of ['light', 'dark']) {
    // Lo que tiene de malo cada uno, por su nombre.
    const listas = new Map(), cifras = new Map(), cruces = new Map();
    const apuntar = (vistos, nombre, mal) => { if (!vistos.get(nombre)?.length) vistos.set(nombre, mal); };
    let zona = ['no se ha mirado'], suyas = 0, conCaja = 0;
    for (const [rol, fase, rutas] of LUGARES) {
      const page = await nuevaSesion({ viewport: { width: ancho, height: 900 }, tactil });
      await page.emulateMedia({ colorScheme: tema });
      await entrar(page, rol, fase);
      for (const ruta of rutas) {
        await page.goto(URL + '/#/' + ruta); await quieto(page);
        await page.mouse.move(2, 2); await dosFotogramas(page); await transicionesAcabadas(page);
        for (const d of await page.locator('input[type=number]').evaluateAll(CIFRAS)) apuntar(cifras, `${d.nombre}, en ${ruta}`, malaCifra(d, tactil));
        // Las flechas de Chrome que conservan caja: sin ella no ocupan sitio.
        const cdp = await page.context().newCDPSession(page);
        for (const nodeId of await delNavegador(cdp, /spin-button$/)) { suyas++; conCaja += await cdp.send('DOM.getBoxModel', { nodeId }).then(() => 1, () => 0); }
        await cdp.detach();
        if (ruta === 'espacio') { await page.getByRole('button', { name: 'Preparar una convocatoria' }).click(); await asentado(page, 400); await transicionesAcabadas(page); }
        for (const d of await page.locator('select').evaluateAll(FLECHAS)) {
          apuntar(listas, d.nombre, [...malaFlecha(d), d.apariencia !== 'none' && `la flecha del navegador (${d.apariencia})`, !d.clic && 'atrapa el clic'].filter(Boolean));
        }
        if (ruta === 'espacio') zona = await malaZona(page, tactil);
        if (BUSCADORES[ruta]) cruces.set(ruta, await malaCruz(page, page.locator(BUSCADORES[ruta]), tactil));
      }
      await page.close();
    }
    const como = `${ancho} px, ${tema === 'light' ? 'en claro' : 'en la tinta'}`;
    const no = (vistos) => { const mal = [...vistos].filter(([, m]) => m.length); return mal.length ? '; no: ' + mal.map(([n, m]) => `«${n}»: ${m.join('; ')}`).join(' · ') : ''; };
    ok(listas.size >= 5 && !no(listas),
       `${como}: los ${listas.size} desplegables llevan la flecha del menú, centrada al final de su caja, sin texto debajo y sin atrapar el clic${no(listas)}`);
    ok(zona.length === 0, `  la zona horaria, la misma, en su sitio y su color, y la del navegador, que abre la lista, debajo y sin verse${zona.length ? '; no: ' + zona.join(' · ') : ''}`);
    ok(cifras.size === 9 && !no(cifras) && conCaja === 0,
       `  los ${cifras.size} campos de cifras van sin las flechas del navegador (${conCaja} de ${suyas} con caja) y ${tactil ? 'sin ninguna, que con el dedo no salen' : 'con las propias, una sobre otra al final de la caja, a la distancia del borde y en su color'}${no(cifras)}`);
    ok(cruces.size === 3 && !no(cruces),
       `  y en los ${cruces.size} buscadores, el campo no estrecha al escribir, y la cruz es una, la propia, dentro de él, centrada y sin nada escrito debajo${no(cruces)}`);
  }

  // La flecha se oscurece al pasar el ratón, el clic la atraviesa, se apaga con
  // el desplegable apagado (inicio del Registro sin zona horaria válida) y en
  // colores forzados toma el color del sistema.
  {
    const page = await ir('Anfitrión', 'Registro', '/#/espacio');
    await page.getByRole('button', { name: /^Preparar una convocatoria$/ }).click(); await asentado(page, 400);
    const dia = page.getByLabel('Día de inicio y cierre'), inicio = page.getByLabel('Inicio del Registro');
    const flecha = async (campo) => { await dosFotogramas(page); await transicionesAcabadas(page); return flechaDe(campo); };
    await page.mouse.move(5, 5);
    const quieta = await flecha(dia);
    await dia.hover();
    const encima = await flecha(dia);
    ok(quieta.color === quieta.suave && encima.color === encima.texto,
       `al pasar el ratón por el desplegable, su flecha se oscurece: de ${quieta.color} a ${encima.color}`);
    await page.mouse.click(...encima.centro);
    ok((await flecha(dia)).foco, 'y pulsar la flecha abre el desplegable: el clic la atraviesa');
    await page.keyboard.press('Escape'); await asentado(page, 200);

    await page.getByLabel('Zona horaria').fill('Marte/Olimpo'); await asentado(page, 400);
    await inicio.hover();
    const apagada = await flecha(inicio);
    ok(apagada.apagado && apagada.opacidad === '0.6' && apagada.color === apagada.suave,
       `con el desplegable apagado, la flecha se apaga con él (${apagada.opacidad}) y no se oscurece al pasar`);

    await page.emulateMedia({ forcedColors: 'active' }); await page.mouse.move(5, 5);
    const forzada = await flecha(dia);
    ok(forzada.color === forzada.propio,
       `y en colores forzados, la flecha va en el color del sistema, el del texto del desplegable (${forzada.color})`);
    await page.close();
  }

  // Las flechas de una cifra se comportan como las del navegador: se hunden al
  // pasar, mueven la cifra un paso con el foco en el campo y el formulario
  // enterado, siguen mientras se mantienen, respetan el tope y el tabulador no
  // se para en ellas.
  const page = await ir('Propietario', null, '/#/servicio');
  const campo = (id) => page.evaluate((id) => {
    const e = document.getElementById(id);
    return { valor: e.value, foco: document.activeElement === e, borrador: !!document.querySelector('[data-borrador="marco"]') };
  }, id);
  const umbral = page.locator('#umbral-minimo');
  await umbral.scrollIntoViewIfNeeded(); await dosFotogramas(page); await transicionesAcabadas(page);
  let [d] = await umbral.evaluateAll(CIFRAS);
  await page.mouse.move(d.pasos[0].x, d.pasos[0].y); await dosFotogramas(page); await transicionesAcabadas(page);
  [d] = await umbral.evaluateAll(CIFRAS);
  ok(d.pasos[0].color === d.texto && d.pasos[0].fondo === d.hundida && d.pasos[1].color === d.suave,
     `al pasar el ratón por la de subir, se hunde y se oscurece (${d.pasos[0].fondo}, ${d.pasos[0].color}), y la de bajar sigue como estaba`);
  const antes = await campo('umbral-minimo');
  await page.mouse.down(); await page.mouse.up(); await asentado(page, 200);
  const subido = await campo('umbral-minimo');
  await page.mouse.click(d.pasos[1].x, d.pasos[1].y); await asentado(page, 200);
  const bajado = await campo('umbral-minimo');
  ok(Number(subido.valor) === Number(antes.valor) + 1 && subido.foco && subido.borrador && !antes.borrador,
     `pulsar la de subir sube la cifra un paso (de ${antes.valor} a ${subido.valor}), deja el foco en el campo y el formulario cuenta el cambio`);
  ok(bajado.valor === antes.valor && bajado.foco && !bajado.borrador,
     `y la de bajar la devuelve (${bajado.valor}), y con ella lo guardado`);

  await umbral.fill('100'); await asentado(page, 200);
  await page.mouse.click(d.pasos[0].x, d.pasos[0].y); await asentado(page, 200);
  ok((await campo('umbral-minimo')).valor === '100', 'en el tope, la de subir no pasa de él (100 %)');
  await page.keyboard.press('ArrowDown'); await asentado(page, 200);
  ok((await campo('umbral-minimo')).valor === '99', 'y las flechas del teclado siguen moviendo la cifra');

  const maximo = page.locator('#caracteres-maximo');
  await maximo.scrollIntoViewIfNeeded(); await dosFotogramas(page);
  await page.evaluate(() => { window.__cambios = 0; document.getElementById('caracteres-maximo').addEventListener('change', () => window.__cambios++); });
  const [c] = await maximo.evaluateAll(CIFRAS);
  const cifra = async () => Number((await campo('caracteres-maximo')).valor);
  const desde = await cifra();
  await page.mouse.move(c.pasos[0].x, c.pasos[0].y);
  await page.mouse.down();
  const llego = await hasta(page, (n) => Number(document.getElementById('caracteres-maximo').value) >= n, desde + 5 * 50, 5000);
  await page.mouse.up();
  const alSoltar = await cifra();
  await ventana(page, 400, 'al soltar, la cifra no sigue subiendo');
  const despues = await cifra(), cambios = await page.evaluate(() => window.__cambios);
  ok(llego && alSoltar === despues && (despues - desde) % 50 === 0 && cambios === 1,
     `mantenerla pulsada la sigue subiendo, de 50 en 50, su paso (de ${desde} a ${alSoltar}), al soltarla se para (${despues}) y la cifra se da por cambiada una vez (${cambios})`);
  // También se para si el ratón sale sin soltar o el navegador cancela la
  // pulsación (el dedo que pasa a desplazar).
  for (const [como, cortar] of [
    ['si el ratón se sale de ella sin soltarla', () => page.mouse.move(c.pasos[1].x - 60, c.pasos[1].y)],
    ['si el navegador cancela la pulsación', () => page.evaluate(() => dispatchEvent(new PointerEvent('pointercancel')))],
  ]) {
    await page.mouse.move(c.pasos[1].x, c.pasos[1].y);
    const arriba = await cifra();
    await page.mouse.down();
    const bajo = await hasta(page, (n) => Number(document.getElementById('caracteres-maximo').value) <= n, arriba - 3 * 50, 5000);
    await cortar();
    const alCortar = await cifra();
    await ventana(page, 400, 'cortada la pulsación, la cifra no sigue bajando');
    const luego = await cifra();
    await page.mouse.up(); await dosFotogramas(page);
    ok(bajo && alCortar === luego, `y se para también ${como} (de ${arriba} a ${alCortar}, y luego ${luego})`);
  }

  await page.locator('#votos-minimo').focus();
  await page.keyboard.press('Tab'); await asentado(page, 200);
  ok(await page.evaluate(() => document.activeElement?.id) === 'votos-maximo',
     'y el tabulador va del mínimo de votos al máximo sin pararse en las flechas');

  await page.emulateMedia({ forcedColors: 'active' }); await dosFotogramas(page);
  await page.mouse.move(2, 2); await asentado(page, 200);
  const [f] = await maximo.evaluateAll(CIFRAS);
  ok(f.pasos.length === 2 && f.pasos.every(p => p.color === f.propio),
     `y en colores forzados, las flechas van en el color del sistema, el de la cifra (${f.pasos[0]?.color})`);
  await page.close();

  // Con la Votación abierta, el campo de votos por participante y sus flechas
  // se apagan.
  const anfitrion = await ir('Anfitrión', 'Votación', '/#/espacio');
  const votos = anfitrion.locator('#votos-por-participante');
  await votos.scrollIntoViewIfNeeded(); await dosFotogramas(anfitrion);
  const [v] = await votos.evaluateAll(CIFRAS);
  const opacidad = await anfitrion.evaluate(() => getComputedStyle(document.querySelector('#votos-por-participante + [data-pasos]')).opacity);
  const quieto0 = await votos.inputValue();
  await anfitrion.mouse.click(v.pasos[0].x, v.pasos[0].y); await asentado(anfitrion, 200);
  ok(await votos.isDisabled() && opacidad === '0.6' && await votos.inputValue() === quieto0,
     `con la Votación abierta, el campo de los votos se apaga, y sus flechas con él (${opacidad}), sin subirlo`);
  await anfitrion.close();

  // La cruz vacía el campo, le devuelve el foco y se va. Su globo va en dos
  // renglones para no asomar por el borde de la ventana.
  const cola = await ir('Gestor', 'Registro', '/#/verificacion', { viewport: { width: 640, height: 900 } });
  const buscado = cola.locator('#buscar-cola');
  await buscado.fill('Ana'); await asentado(cola, 300);
  const cruz = cola.getByRole('button', { name: 'Limpiar búsqueda' });
  await cruz.hover();
  const globo = await hasta(cola, () => {
    const s = getComputedStyle(document.querySelector('#buscar-cola ~ button'), '::after');
    return s.display === 'block' && s.opacity === '1';
  });
  const lado = await cola.evaluate(() => ({ pagina: document.documentElement.scrollWidth, ventana: innerWidth,
    dice: getComputedStyle(document.querySelector('#buscar-cola ~ button'), '::after').content }));
  ok(globo && lado.dice === '"Limpiar\\a búsqueda"' && lado.pagina <= lado.ventana,
     `a 640 px, con el ratón encima, el globo de la cruz dice «Limpiar búsqueda», en dos renglones, y la página no se desplaza a lo ancho (${lado.pagina} px de ${lado.ventana})`);
  await cruz.click(); await asentado(cola, 300);
  ok(await buscado.inputValue() === '' && await buscado.evaluate(e => e === document.activeElement) && await cruz.count() === 0,
     'y pulsarla vacía el campo, deja el foco en él, a escribir otra cosa, y se va');
  await cola.close();
}

// ---------------------------------------------------------------------------
console.log('\n— Y cada campo de cifra cabe en su celda, sin meterse bajo lo de al lado —');
{
  // Si la celda de la cifra encoge, el campo, de ancho fijo, se mete bajo lo de
  // al lado. La cifra no encoge: el máximo baja de renglón si no cabe junto al
  // mínimo, y la moneda va al lado o debajo, con lo elegido entero. De 320 a
  // 1400 px, también con la letra muy grande.
  const mirar = (page) => page.evaluate(() => {
    const raiz = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const campos = [...document.querySelectorAll('app-cifra')].filter((c) => c.checkVisibility()).map((c) => {
      const campo = c.querySelector('input');
      campo.scrollIntoView({ block: 'center' });
      const r = campo.getBoundingClientRect(), caja = c.getBoundingClientRect();
      const celda = c.closest('.grid > div, .max-w-formulario').getBoundingClientRect();
      const encima = document.elementFromPoint(r.right - 1.5, r.top + r.height / 2);
      return { nombre: campo.getAttribute('aria-label'), mete: Math.round(Math.max(r.right - caja.right, caja.left - r.left)),
               fuera: Math.round(Math.max(r.right - celda.right, celda.left - r.left)),
               tapado: !!encima && !c.contains(encima) ? (encima.getAttribute('aria-label') || encima.tagName.toLowerCase()) : null };
    });
    const lista = document.querySelector('#moneda-del-servicio');
    let moneda = null;
    if (lista) {
      const suya = lista.closest('app-lista').getBoundingClientRect(), cifra = document.querySelector('#precio-maximo').closest('app-cifra').getBoundingClientRect();
      const e = getComputedStyle(lista), lienzo = document.createElement('canvas').getContext('2d');
      lienzo.font = e.font;
      const pide = lienzo.measureText(lista.selectedOptions[0].text).width + parseFloat(e.paddingLeft) + parseFloat(e.paddingRight) + 2;
      const tiene = lista.getBoundingClientRect().width;
      moneda = { entera: tiene >= pide - 0.5, alLado: Math.abs(suya.top - cifra.top) < 1, sitio: +(tiene / raiz).toFixed(1) };
    }
    return { campos, moneda, deLado: document.documentElement.scrollWidth > innerWidth };
  });
  const lugares = [['Propietario', null, 'servicio'], ['Anfitrión', 'Registro', 'espacio']];
  for (const [rol, fase, ruta] of lugares) {
    const page = await ir(rol, fase, null, { viewport: { width: 1400, height: 900 } });
    for (const [letra, anchos] of [['muy-grande', [320, 640, 1024, 1280]], [null, [320, 390, 1024, 1400]]]) {
      await page.goto(URL + '/#/' + ruta); await letraDeLaCasa(page, letra || 'normal');
      for (const ancho of anchos) {
        await page.setViewportSize({ width: ancho, height: 900 }); await asentado(page, 200);
        const m = await mirar(page);
        const mal = [
          ...m.campos.filter((c) => c.mete > 0 || c.fuera > 0 || c.tapado).map((c) => `«${c.nombre}»${c.mete > 0 ? ` sale ${c.mete} px de su caja` : ''}${c.fuera > 0 ? ` y ${c.fuera} de su celda` : ''}${c.tapado ? ` bajo ${c.tapado}` : ''}`),
          (ruta === 'servicio') !== !!m.moneda && 'no está la moneda',
          m.moneda && !m.moneda.entera && `la moneda, recortada en ${m.moneda.sitio}rem`,
          m.moneda && m.moneda.alLado && m.moneda.sitio < 10 && `la moneda, al lado con ${m.moneda.sitio}rem`,
          m.deLado && 'la página se desplaza de lado'
        ].filter(Boolean);
        ok(!mal.length, `${ruta === 'servicio' ? 'Servicio' : 'Configuración'}, a ${ancho} px con la letra ${letra ? 'muy grande' : 'de fábrica'}: los ${m.campos.length} campos de cifra caben en su celda`
          + (m.moneda ? `, y la moneda va entera, ${m.moneda.alLado ? 'al lado' : 'debajo'}` : '') + (mal.length ? `; no: ${mal.join(' · ')}` : ''));
      }
    }
    await page.close();
  }
}

// ---------------------------------------------------------------------------
// Los formularios: el despliegue del Técnico, la Configuración con la
// convocatoria abierta y el marco del servicio.
//
// En los dos primeros, todos los campos llevan la misma talla y sus rótulos, la
// misma letra. Con el ratón: con el dedo, todos van ya en la del cuerpo. Lo que
// va en una fila de tabla, como el papel de cada persona en los permisos, sigue
// en la suya. Y en los tres, a 1400 y a 390 px, cada rótulo encima de su campo
// (`rotulo-campo`, styles.css), en su renglón y a 6 px: en línea quedaría a 3, y
// algún campo se le pondría al lado.
console.log('\n— Un formulario, una talla: cada campo como los demás, con su rótulo encima, y el botón de al lado, a su altura —');
{
  const TALLAS = () => {
    const campos = [...document.querySelectorAll('main :is(input, select, textarea)')]
      .filter((e) => !['checkbox', 'radio', 'file', 'hidden'].includes(e.type) && e.checkVisibility() && !e.closest('td'));
    const nombre = (e) => (e.labels?.[0]?.textContent || e.getAttribute('aria-label') || e.id).trim().replace(/\s+/g, ' ');
    const talla = (e) => `${getComputedStyle(e).fontSize} y ${Math.round(e.getBoundingClientRect().height)} px`;
    const tallas = new Map();
    for (const e of campos) tallas.set(talla(e), [...(tallas.get(talla(e)) ?? []), nombre(e)]);
    const rotulos = new Map();
    for (const l of campos.map((e) => e.labels?.[0]).filter((l) => l?.checkVisibility())) {
      const t = getComputedStyle(l).fontSize;
      rotulos.set(t, [...(rotulos.get(t) ?? []), l.textContent.trim()]);
    }
    // El botón que acompaña a un campo en su renglón, a su altura.
    const desparejos = campos.flatMap((e) => {
      const r = e.getBoundingClientRect();
      return [...(e.closest('app-lista') ?? e).parentElement.children]
        .filter((b) => b.matches('button') && b.checkVisibility())
        .filter((b) => { const q = b.getBoundingClientRect(); return q.top < r.bottom && q.bottom > r.top; })
        .filter((b) => Math.abs(b.getBoundingClientRect().height - r.height) > 0.5)
        .map((b) => `«${b.textContent.trim()}» (${Math.round(b.getBoundingClientRect().height)} px) junto a «${nombre(e)}» (${Math.round(r.height)})`);
    });
    const casilla = document.querySelector('main label:has(input[type=checkbox])');
    return { cuantos: campos.length, tallas: [...tallas], rotulos: [...rotulos], desparejos,
      casilla: casilla ? getComputedStyle(casilla).fontSize : null };
  };
  const decir = (pares) => pares.map(([t, quienes]) => `${t}: ${quienes.slice(0, 3).join(', ')}${quienes.length > 3 ? ` y ${quienes.length - 3} más` : ''}`).join(' · ');
  const ENCIMA = () => [...document.querySelectorAll('main label.rotulo-campo')]
    .filter((l) => l.checkVisibility() && l.control?.checkVisibility()).map((l) => {
      const r = l.getBoundingClientRect(), c = l.control.getBoundingClientRect();
      return { rotulo: l.textContent.trim().replace(/\s+/g, ' '), bloque: getComputedStyle(l).display === 'block',
               aire: Math.round((c.top - r.bottom) * 10) / 10 };
    });
  const medidos = { 1400: 0, 390: 0 }, malos = [];
  const losRotulos = async (page, donde) => {
    for (const ancho of [1400, 390]) {
      await alAncho(page, ancho, 900);
      for (const m of await page.evaluate(ENCIMA)) {
        medidos[ancho]++;
        if (!m.bloque || Math.abs(m.aire - 6) > 1) malos.push(`«${m.rotulo}», ${donde}, a ${ancho} px, ${m.bloque ? '' : 'en línea, '}a ${m.aire} px de su campo`);
      }
    }
    await page.close();
  };

  const tecnico = await ir('Técnico', null, '/#/espacios');
  const t = await tecnico.evaluate(TALLAS);
  ok(t.cuantos >= 5 && t.tallas.length === 1 && t.rotulos.length === 1,
     `al desplegar un espacio, los ${t.cuantos} campos van en una talla y sus rótulos en una letra: ${decir(t.tallas)}; rótulos en ${decir(t.rotulos)}`);
  ok(t.casilla === t.rotulos[0]?.[0],
     `  y la casilla que confirma el calendario se lee en la letra de los rótulos (${t.casilla})`);
  await losRotulos(tecnico, 'al desplegar un espacio');

  const casa = await ir('Anfitrión', 'Registro', '/#/espacio');
  await casa.getByRole('button', { name: /^Preparar una convocatoria$/ }).click(); await asentado(casa, 400);
  // Con un ámbito de ciertos vínculos y alguien elegido en las excepciones,
  // para que salgan «Meter» y «Sacar»: con toda la casa dentro, solo se saca.
  await elegirOpcion(casa, 'Ámbito', 'Solo estos vínculos'); await asentado(casa, 300);
  await casa.getByLabel('Persona a la que meter o sacar del ámbito').selectOption({ index: 1 }); await asentado(casa, 300);
  const c = await casa.evaluate(TALLAS), meter = await casa.getByRole('button', { name: /^Meter a / }).count();
  ok(c.cuantos >= 9 && c.tallas.length === 1 && c.rotulos.length === 1,
     `en la Configuración, con la convocatoria abierta, los ${c.cuantos} campos van en una talla y sus rótulos en una letra: ${decir(c.tallas)}; rótulos en ${decir(c.rotulos)}`);
  ok(meter === 1 && c.desparejos.length === 0,
     '  y cada botón que acompaña a un campo en su renglón («Renombrar», «Meter» y «Sacar») tiene su alto' +
     (c.desparejos.length ? ': ' + c.desparejos.join(', ') : ''));
  // Los sueltos, a 44 px, el objetivo táctil de fábrica. Los que van junto a un
  // campo toman su altura, así que no sirven para medirlo.
  const sueltos = [];
  for (const nombre of ['Guardar este comicio', 'Cancelar', 'Convocar']) {
    const caja = await casa.getByRole('button', { name: nombre, exact: true }).first().boundingBox();
    sueltos.push([nombre, caja ? Math.round(caja.height * 10) / 10 : null]);
  }
  ok(sueltos.every(([, alto]) => alto >= 44), `  y los botones sueltos, a 44 px: ${sueltos.map(([n, a]) => `«${n}», ${a ?? 'sin caja'}`).join(', ')}`);
  await losRotulos(casa, 'al convocar');

  await losRotulos(await ir('Propietario', null, '/#/servicio'), 'en el marco del servicio');
  ok(Math.min(...Object.values(medidos)) >= 15 && malos.length === 0,
     `y a 1400 y a 390 px, los ${medidos[1400]} y los ${medidos[390]} rótulos de campo de los tres formularios van encima del suyo, en su propio renglón y a 6 px`
     + (malos.length ? `; no: ${malos.join('; ')}` : ''));
}

// ---------------------------------------------------------------------------
console.log('\n— El corrector: lo obedecen todas las cajas de escribir —');
{
  const page = await ir('Anfitrión', 'Publicación');
  // Si una caja corrige lo decide el `spellcheck` más cercano, el suyo o el de
  // un antepasado, y sin ninguno, corrige. Se lee ese atributo, que es lo que
  // obedece el navegador, y no la propiedad de la caja, que en Chromium 161 no
  // mira a los antepasados: con el corrector apagado en el `html`, dice `true`
  // aunque el navegador ya no subraye nada.
  const corrige = (t) => t.closest('[spellcheck]')?.getAttribute('spellcheck') !== 'false';
  // La de la contribución y la del mensaje, que se abre escribiendo a alguien.
  const cajas = async () => {
    await page.goto(URL + '/#/publicar'); await quieto(page);
    const contribucion = await page.locator('app-publicacion textarea').evaluate(corrige);
    await page.goto(URL + '/#/comunicacion#tecnicos'); await quieto(page);
    await page.getByRole('button', { name: /^Escribir a / }).first().click();
    const caja = page.getByRole('textbox', { name: 'Texto del mensaje' });
    await caja.waitFor();
    const mensaje = await caja.evaluate(corrige);
    await page.keyboard.press('Escape'); await hasta(page, () => !document.querySelector('app-redaccion'));
    return [contribucion, mensaje];
  };
  ok((await cajas()).every(Boolean), 'de fábrica, la caja de la contribución y la del mensaje corrigen');

  await alPerfil(page);
  const interruptor = page.getByRole('switch', { name: 'Corrector ortográfico' });
  ok(await interruptor.getAttribute('aria-checked') === 'true', 'y el interruptor lo dice encendido');
  await interruptor.click(); await dosFotogramas(page);
  ok(await interruptor.getAttribute('aria-checked') === 'false' && await guardado(page, 'zovilop.corrector') === 'no',
     'apagarlo lo dice y lo guarda');
  ok((await cajas()).every((c) => c === false), 'y las dos cajas dejan de corregir, sin que ninguna lo pida');
  await recargar(page);
  ok((await cajas()).every((c) => c === false), 'también después de recargar, que es el arranque quien lo pone');

  await alPerfil(page);
  await page.getByRole('switch', { name: 'Corrector ortográfico' }).click(); await dosFotogramas(page);
  ok(await guardado(page, 'zovilop.corrector') === null && (await cajas()).every(Boolean),
     'y encenderlo devuelve al navegador su criterio sin dejar nada guardado');
  await page.close();
}

// ---------------------------------------------------------------------------
// «/» y «?» van sin Control ni Alt y pueden saltar sin querer, al dictar o con
// un teclado que repite: se apagan en la lista de atajos (WCAG 2.1.4).
console.log('\n— Los atajos de una tecla se apagan en su lista, y siguen apagados al volver —');
{
  const page = await ir('Participante', 'Votación');
  const lista = page.locator('dialog[data-atajos]');
  const interruptor = lista.getByRole('switch', { name: 'Atajos de una tecla' });
  const abrirLista = async () => { await page.locator('footer [data-ver-atajos]').click(); await asentado(page, 200); };
  const cerrarLista = async () => { await lista.getByRole('button', { name: 'Cerrar' }).click(); await asentado(page, 200); };
  const mover = async (sw) => { await sw.click(); await asentado(page, 300); };
  const enLaLista = async () => { await abrirLista(); await mover(interruptor); await cerrarLista(); };
  // Una tecla fuera de un campo.
  const pulsar = async (tecla) => { await page.locator('h1').first().click(); await page.keyboard.press(tecla); await asentado(page, 200); };
  // Si «?» abre la lista, que se vuelve a cerrar.
  const laAbre = async () => {
    await pulsar('?');
    const abre = await lista.evaluate((d) => d.open);
    if (abre) { await page.keyboard.press('Escape'); await asentado(page, 200); }
    return abre;
  };
  // En la ayuda, que tiene buscador: lo que hacen «/» y «?», lo que anuncian el
  // campo y el botón del pie, si la tecla se pinta y si el campo le guarda
  // sitio.
  const enLaAyuda = async () => {
    await page.goto(URL + '/#/ayuda'); await quieto(page);
    await pulsar('/');
    const busca = await page.evaluate(() => document.activeElement?.id === 'buscar-preguntas'), abre = await laAbre();
    return { busca, abre, ...await page.evaluate(() => {
      const campo = document.querySelector('#buscar-preguntas'), estilo = getComputedStyle(campo);
      return { campo: campo.getAttribute('aria-keyshortcuts'),
               pie: document.querySelector('footer [data-ver-atajos]').getAttribute('aria-keyshortcuts'),
               tecla: !!document.querySelector('app-buscador .atajo')?.checkVisibility(),
               sitio: parseFloat(estilo.paddingInlineEnd) / parseFloat(estilo.fontSize) >= 2 };
    }) };
  };
  const ENCENDIDOS = JSON.stringify({ busca: true, abre: true, campo: '/', pie: '?', tecla: true, sitio: true });
  const APAGADOS = JSON.stringify({ busca: false, abre: false, campo: null, pie: null, tecla: false, sitio: false });
  ok(JSON.stringify(await enLaAyuda()) === ENCENDIDOS,
     'de fábrica, «/» lleva al buscador y «?» abre la lista, y el campo, la tecla pintada y el pie los anuncian');

  await abrirLista();
  const entrada = await page.evaluate(() => document.activeElement?.textContent.trim());
  ok(await interruptor.getAttribute('aria-checked') === 'true' && entrada === 'Atajos de teclado',
     `la lista lleva su interruptor, encendido, y el foco entra en su título, no en él (${entrada})`);
  await mover(interruptor);
  ok(await interruptor.getAttribute('aria-checked') === 'false' && await guardado(page, 'zovilop.atajos') === 'no',
     'apagarlo lo dice y lo guarda');
  ok(await lista.locator('[data-apagado]').count() === 2, 'y las filas de «/» y «?» dicen que están apagados');
  await cerrarLista();
  const apagados = await enLaAyuda();
  ok(JSON.stringify(apagados) === APAGADOS,
     `y ya no hacen nada, ni nadie los anuncia ni los pinta: ${JSON.stringify(apagados)}`);
  await recargar(page);
  const alVolver = await enLaAyuda();
  await abrirLista();
  ok(JSON.stringify(alVolver) === APAGADOS && await interruptor.getAttribute('aria-checked') === 'false',
     'también después de recargar, que es el arranque quien lo pone, y la lista los da por apagados');
  await cerrarLista();

  // En el manual, el campo lo hace el propio manual al cargarse, fuera de la
  // plantilla: tampoco lo anuncia, y lo vuelve a anunciar sin recargar.
  await page.goto(URL + '/#/manual/participante'); await quieto(page);
  const enElManual = () => page.evaluate(() => {
    const campo = document.querySelector('#buscar-en-manual'), estilo = getComputedStyle(campo), sitio = parseFloat(estilo.paddingInlineEnd) / parseFloat(estilo.fontSize);
    return `campo ${campo.getAttribute('aria-keyshortcuts')}, tecla ${!!campo.nextElementSibling?.checkVisibility()}, ${sitio >= 2 ? 'con sitio' : sitio < 1 ? 'sin sitio' : `a ${sitio}`}`;
  });
  const CON = 'campo /, tecla true, con sitio', SIN = 'campo null, tecla false, sin sitio';
  await pulsar('/');
  const sinIr = await page.evaluate(() => document.activeElement?.id !== 'buscar-en-manual'), apagado = await enElManual();
  ok(sinIr && apagado === SIN, `en el manual, «/» no lleva a su buscador, que no lo anuncia ni le guarda sitio a la tecla: ${apagado}`);
  await enLaLista();
  const encendido = await enElManual();
  ok(encendido === CON, `y encenderlos con el manual abierto se lo devuelve todo sin recargar: ${encendido}`);
  // Y apagarlos con él abierto, que no pasa por el arranque.
  await enLaLista();
  const otraVez = await enElManual();
  ok(otraVez === SIN, `y apagarlos con él abierto se lo vuelve a quitar: ${otraVez}`);
  await enLaLista();
  ok(await guardado(page, 'zovilop.atajos') === null && JSON.stringify(await enLaAyuda()) === ENCENDIDOS,
     'y encendidos de nuevo no queda nada guardado, y en la ayuda vuelven a hacer lo suyo');

  // Y en el perfil, con los demás ajustes del aparato, que es donde los busca
  // quien no ha abierto la lista: el mismo ajuste.
  await alPerfil(page);
  const enElPerfil = page.getByRole('switch', { name: 'Atajos de una tecla' });
  ok(await enElPerfil.getAttribute('aria-checked') === 'true', 'el perfil lo lleva también, encendido, con los demás ajustes del aparato');
  await mover(enElPerfil);
  const dicho = await enElPerfil.getAttribute('aria-checked'), sinLista = !await laAbre();
  await abrirLista();
  ok(dicho === 'false' && await guardado(page, 'zovilop.atajos') === 'no' && sinLista && await interruptor.getAttribute('aria-checked') === 'false',
     'apagarlo allí lo dice y lo guarda, «?» deja de abrir la lista y la lista lo da por apagado');
  await mover(interruptor);
  await cerrarLista();
  ok(await enElPerfil.getAttribute('aria-checked') === 'true' && await guardado(page, 'zovilop.atajos') === null,
     'y encenderlo en la lista lo enciende en el perfil, sin recargar');
  await page.close();

  // En pantalla táctil la fila no sale, salvo para volver a encenderlos: si se
  // apagaron con el teclado de una tableta, ni «?» ni el pie llevarían ya a la
  // lista.
  const tactil = await ir('Participante', 'Votación', null, { viewport: { width: 390, height: 900 }, tactil: true });
  await alPerfil(tactil);
  const enElTelefono = tactil.getByRole('switch', { name: 'Atajos de una tecla' });
  const rayas = await tactil.locator('section[aria-labelledby="en-este-dispositivo"] .filas-separadas > *')
    .evaluateAll((filas) => filas.filter((f) => f.checkVisibility()).map((f) => getComputedStyle(f).borderBottomWidth));
  ok(await tactil.getByRole('switch', { name: 'Corrector ortográfico' }).isVisible()
     && await enElTelefono.count() === 0 && rayas.at(-1) === '0px',
     `en un teléfono, encendidos, el perfil no lleva la fila de los atajos, ni deja una raya de más al pie (${rayas.join(', ')})`);
  const listaTactil = tactil.locator('dialog[data-atajos]');
  const conInterrogacion = async () => {
    await tactil.locator('h1').first().click();
    await tactil.keyboard.press('?'); await asentado(tactil, 200);
    return listaTactil.evaluate((d) => d.open);
  };
  const abierta = await conInterrogacion();
  if (abierta) {
    await listaTactil.getByRole('switch', { name: 'Atajos de una tecla' }).click(); await asentado(tactil, 300);
    await listaTactil.getByRole('button', { name: 'Cerrar' }).click(); await asentado(tactil, 200);
  }
  await recargar(tactil);
  const vista = await enElTelefono.isVisible() && await enElTelefono.getAttribute('aria-checked') === 'false';
  if (vista) { await enElTelefono.click(); await asentado(tactil, 300); }
  const sigue = await enElTelefono.isVisible();
  ok(abierta && vista && sigue && await guardado(tactil, 'zovilop.atajos') === null && await conInterrogacion(),
     'con su teclado, «?» abre la lista y allí se apagan; al volver, el perfil lleva la fila, que los enciende sin desaparecer, y «?» vuelve a abrir la lista');
  await tactil.close();
}

// La fila de un interruptor se pulsa entera (styles.css: su `::after` la
// cubre): el título también lo mueve. Se pulsa con el ratón donde está el
// título, que es lo que hace quien lo usa; el interruptor queda como estaba.
console.log('\n— En el perfil, la fila de un interruptor se pulsa entera: también su título —');
{
  const page = await ir('Participante', 'Votación', '/#/mi-perfil');
  const interruptores = page.getByRole('switch');
  const movidos = [];
  for (let i = 0; i < await interruptores.count(); i++) {
    const sw = interruptores.nth(i);
    await sw.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const antes = await sw.getAttribute('aria-checked');
    const c = await sw.evaluate((e) => { const r = e.parentElement.querySelector('h3').getBoundingClientRect(); return { x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 }; });
    await page.mouse.click(c.x, c.y); await asentado(page, 300);
    const tras = await sw.getAttribute('aria-checked');
    movidos.push({ nombre: await sw.getAttribute('aria-label'), cambia: antes !== tras });
    if (antes !== tras) { await sw.click(); await asentado(page, 300); }
  }
  ok(movidos.length === 3 && movidos.every((m) => m.cambia),
     `pulsar el título de cada fila del perfil mueve su interruptor: ${movidos.map((m) => `«${m.nombre}»${m.cambia ? '' : ' no'}`).join(', ')}`);
  await page.close();
}

// ---------------------------------------------------------------------------
console.log('\n— Sin almacenamiento, lo elegido vale mientras dure la página —');
{
  // Sin almacenamiento (privado estricto, cookies bloqueadas) no se recuerda
  // nada entre visitas, pero sí mientras la página siga abierta.
  const page = await nuevaSesion();
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('bloqueado', 'SecurityError'); } });
  });
  await recargar(page);
  await entrar(page, 'Participante', 'Votación');
  await alPerfil(page);
  await elegir(page, 'tema', 'Oscuro');
  await elegir(page, 'letra', 'Grande');
  ok(await oscuro(page), 'el tema se aplica aunque no se pueda guardar');
  // Tras imprimir, el arranque repone el tema elegido en la página, no el de
  // fábrica.
  await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); dispatchEvent(new Event('afterprint')); });
  ok(await oscuro(page), 'y sigue en oscuro después de imprimir');
  await page.goto(URL + '/#/panel'); await quieto(page);
  await alPerfil(page);
  ok(await elegida(page, 'tema') === 'oscuro' && await elegida(page, 'letra') === 'grande',
     'y al volver al perfil sin recargar, siguen marcadas las elegidas');
  // Con «Claro» elegido, un cambio del sistema no lo altera.
  await elegir(page, 'tema', 'Claro');
  await page.emulateMedia({ colorScheme: 'dark' }); await ventana(page, 400, 'elegido «Claro», el sistema en oscuro no lo cambia');
  ok(!(await oscuro(page)), 'elegido «Claro», el sistema en oscuro no lo cambia');
  await elegir(page, 'tema', 'Sistema');
  ok(await oscuro(page), 'y de vuelta a «Sistema», lo sigue');
  await page.close();
}

// ---------------------------------------------------------------------------
// `localStorage` es común a las pestañas, y las preferencias son del aparato:
// lo que se elige en una se aplica en las demás abiertas, sin recargar, y su
// perfil lo marca. El navegador avisa a las otras, nunca a la que guarda: lo
// guardado sin elegirlo en esta página no la cambia, y su perfil no lo marca
// como puesto.
console.log('\n— Con dos pestañas, lo que una elige se aplica en la otra, y cada perfil marca lo puesto —');
{
  const contexto = await b.newContext({ viewport: { width: 1400, height: 1200 } });
  const page = await ir('Participante', 'Votación', null, { contexto });
  const puesto = async (p) => ({ tema: await elegida(p, 'tema'), letra: await elegida(p, 'letra'),
    corrector: await p.getByRole('switch', { name: 'Corrector ortográfico' }).getAttribute('aria-checked'),
    atajos: await p.getByRole('switch', { name: 'Atajos de una tecla' }).getAttribute('aria-checked'),
    ...await p.evaluate(() => {
      const raiz = document.documentElement;
      return { oscuro: raiz.classList.contains('dark'), raiz: parseFloat(getComputedStyle(raiz).fontSize),
               corrige: document.body.spellcheck, tecla: !('sinAtajos' in raiz.dataset),
               barra: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') };
    }) });
  // Se escribe en el almacén como lo haría otra pestaña, sin avisar a esta.
  await page.evaluate(() => { localStorage.setItem('zovilop.tema', 'dark'); localStorage.setItem('zovilop.letra', 'muy-grande'); localStorage.setItem('zovilop.corrector', 'no'); localStorage.setItem('zovilop.atajos', 'no'); });
  await alPerfil(page);
  const aqui = await puesto(page);
  ok(aqui.tema !== 'oscuro' && !aqui.oscuro && aqui.letra === 'normal' && aqui.corrector === 'true' && aqui.atajos === 'true',
     `lo guardado sin elegirlo aquí no cambia esta página, y su perfil marca lo que tiene puesto: ${JSON.stringify(aqui)}`);
  await elegir(page, 'tema', 'Oscuro');
  ok(await oscuro(page) && await elegida(page, 'tema') === 'oscuro', 'y pulsar «Oscuro» aquí lo aplica, en vez de no hacer nada');
  await page.evaluate(() => localStorage.clear());
  await elegir(page, 'tema', 'Sistema');

  // Otra pestaña del mismo navegador, con su propia sesión y en su perfil.
  const otra = await ir('Gestor', 'Verificación', null, { contexto, etiqueta: 'otra pestaña' });
  await alPerfil(otra);
  const antes = await puesto(otra);
  ok(antes.tema === 'sistema' && !antes.oscuro && antes.letra === 'normal' && antes.raiz === 16 && antes.corrector === 'true' && antes.atajos === 'true',
     `la otra pestaña empieza con lo de fábrica: ${JSON.stringify(antes)}`);
  const conInterrogacion = async () => {
    await otra.keyboard.press('?'); await asentado(otra, 300);
    const abierta = await otra.locator('dialog[data-atajos][open]').count() === 1;
    if (abierta) { await otra.keyboard.press('Escape'); await asentado(otra, 300); }
    return abierta;
  };
  ok(await conInterrogacion(), 'y en ella «?» abre la lista de atajos');

  // Se elige en la primera y se pasa a la otra, como quien cambia de pestaña:
  // la que queda detrás no pinta cuadros, y las esperas los cuentan.
  await page.bringToFront();
  await elegir(page, 'tema', 'Oscuro');
  await elegir(page, 'letra', 'Muy grande');
  await page.getByRole('switch', { name: 'Corrector ortográfico' }).click();
  await page.getByRole('switch', { name: 'Atajos de una tecla' }).click();
  await otra.bringToFront();
  await asentado(otra, 400);
  const alli = await puesto(otra);
  ok(alli.oscuro && alli.barra === COLOR_BARRA.oscuro && alli.raiz === 20 && alli.corrige === false && alli.tecla === false,
     `lo elegido en una pestaña se aplica en la otra sin recargar (oscuro, con su barra; letra muy grande; sin corrector ni atajos): ${JSON.stringify(alli)}`);
  ok(alli.tema === 'oscuro' && alli.letra === 'muy-grande' && alli.corrector === 'false' && alli.atajos === 'false',
     `y su perfil lo marca como puesto: ${JSON.stringify(alli)}`);
  ok(!await conInterrogacion(), 'y «?» ya no abre allí la lista de atajos');

  // Y de vuelta, desde la otra: cada pestaña elige, y las dos lo siguen.
  await elegir(otra, 'tema', 'Sistema');
  await elegir(otra, 'letra', 'Normal');
  await otra.getByRole('switch', { name: 'Corrector ortográfico' }).click();
  await otra.getByRole('switch', { name: 'Atajos de una tecla' }).click();
  await page.bringToFront();
  // Lo que la otra eligió llega por el almacén, sin cambiar la firma de la
  // pantalla: se espera a la raíz como la dejó, y a que se pinte el perfil.
  await hasta(page, () => { const r = document.documentElement; return !r.classList.contains('dark') && !('sinAtajos' in r.dataset) && document.body.spellcheck && parseFloat(getComputedStyle(r).fontSize) === 16; });
  await dosFotogramas(page);
  const vuelta = await puesto(page);
  ok(!vuelta.oscuro && vuelta.barra === COLOR_BARRA.claro && vuelta.raiz === 16 && vuelta.corrige === true && vuelta.tecla === true
     && vuelta.tema === 'sistema' && vuelta.letra === 'normal' && vuelta.corrector === 'true' && vuelta.atajos === 'true',
     `y lo que vuelve a elegir la otra vuelve a esta, con su perfil: ${JSON.stringify(vuelta)}`);
  await contexto.close();
}

// ---------------------------------------------------------------------------
console.log('\n— Con la letra muy grande, el teléfono más estrecho no se desborda —');
{
  // Se compara cada renglón con la caja de su botón, enlace, chapa o rótulo,
  // salvo lo recortado con puntos suspensivos y lo que solo se oye (`.sr-only`,
  // o «Saltar al contenido» sin el foco).
  const casos = [
    // Sin sesión.
    [null, null, ['', 'login', 'manifiesto', 'metodologia']],
    ['Participante', 'Votación', ['panel', 'votar', 'mi-perfil', 'comunicacion', 'auditoria', 'ayuda']],
    ['Participante', 'Publicación', ['panel', 'publicar']],
    ['Participante', 'Clasificación', ['publicar', 'auditoria', 'auditoria#administracion']],
    ['Gestor', 'Registro', ['panel-gestor', 'verificacion']],
    ['Anfitrión', 'Registro', ['panel-anfitrion', 'espacio', 'permisos']],
    ['Técnico', null, ['panel-tecnico', 'espacios', 'servicio']],
    ['Propietario', null, ['panel-propietario', 'servicio']]
  ];
  for (const [rol, fase, rutas] of casos) {
    const page = await nuevaSesion({ viewport: { width: 320, height: 800 } });
    await letraDeLaCasa(page, 'muy-grande');
    if (rol) await entrar(page, rol, fase);
    // Una casa con una palabra más larga que su ficha en Espacios, y una
    // visita abierta, cuya celda lleva «Visitada» y «Finalizar visita».
    if (rol === 'Técnico') {
      await page.goto(URL + '/#/espacios'); await quieto(page);
      await desplegarCasa(page, 'Asociación de Radiotelecomunicaciones Brezalta', 'Inmaculada Fernández-Villaverde');
      await visitarConMotivo(page, page.locator('[data-acceder]').first()); await asentado(page, 700);
    }
    for (const ruta of rutas) {
      await page.goto(URL + '/#/' + ruta); await quieto(page);
      const { raiz, ancho, largo, visita, ...m } = await page.evaluate(() => {
        const salidos = [];
        for (const el of document.querySelectorAll('button, a, label, [role=tab], [data-chapa], [data-ficha]')) {
          const caja = el.getBoundingClientRect();
          if (caja.width <= 1 || el.closest('.sr-only, [aria-hidden=true]')) continue;
          let izq = Infinity, der = -Infinity;
          const paso = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          // Lo puesto aparte dentro del control (posición absoluta, como lo
          // que se aparta de la vista en el teléfono), con lo que lleva
          // dentro, no cuenta: no ocupa el renglón del control.
          const aparte = (padre) => {
            for (let p = padre; p && p !== el; p = p.parentElement) if (getComputedStyle(p).position === 'absolute') return true;
            return false;
          };
          for (let n; (n = paso.nextNode());) {
            const padre = n.parentElement;
            if (!n.textContent.trim() || padre.closest('.sr-only, [aria-hidden=true]')) continue;
            const estilo = getComputedStyle(padre);
            if (estilo.textOverflow === 'ellipsis' || aparte(padre)) continue;
            const r = document.createRange(); r.selectNodeContents(n);
            for (const q of r.getClientRects()) if (q.width) { izq = Math.min(izq, q.left); der = Math.max(der, q.right); }
          }
          if (izq === Infinity) continue;
          const e = getComputedStyle(el);
          if (izq < caja.left + parseFloat(e.borderLeftWidth) - 1 || der > caja.right - parseFloat(e.borderRightWidth) + 1)
            salidos.push(`${el.tagName.toLowerCase()} «${el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)}»`);
        }
        // Lo clavado (la navegación de abajo) no ensancha la página aunque se
        // salga: se compara aparte con el borde de la ventana.
        const borde = document.documentElement.clientWidth;
        const clavados = [...document.querySelectorAll('body *')].filter((e) => getComputedStyle(e).position === 'fixed');
        const fuera = clavados.flatMap((c) => [c, ...c.querySelectorAll('*')]).filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 1 && r.right > borde + 0.5 && !e.closest('.sr-only, [aria-hidden=true]');
        }).map((e) => `${e.tagName.toLowerCase()} «${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)}»`);
        // En una tabla en fichas, nada se sale de su celda ni la celda de su
        // ficha (rótulos, chapas, el «Tú», palabras largas). La ficha recorta
        // lo que sobra, así que la página no lo nota.
        const celdas = [...document.querySelectorAll(':is(.tabla-en-fichas, .precios-en-fichas) tbody td')]
          .filter((td) => {
            if (!td.checkVisibility() || getComputedStyle(td.parentElement).display === 'table-row') return false;
            const r = td.getBoundingClientRect(), ficha = td.parentElement.getBoundingClientRect();
            return td.scrollWidth > td.clientWidth + 1 || r.left < ficha.left - 0.5 || r.right > ficha.right + 0.5;
          })
          .map((td) => `«${((td.dataset.rotulo ?? '') + ' ' + td.textContent).trim().replace(/\s+/g, ' ').slice(0, 30)}» (${td.scrollWidth} en ${td.clientWidth} px)`);
        const largo = [...document.querySelectorAll(':is(.tabla-en-fichas, .precios-en-fichas) tbody td')].some((td) => td.textContent.includes('Radiotelecomunicaciones'));
        const visita = !!document.querySelector('.tabla-en-fichas tbody [data-finalizar]');
        // Ni un texto corrido de treinta letras o más va en una columna de
        // menos de siete veces su letra, que lo pondría a una palabra por
        // renglón.
        const columnas = [...document.querySelectorAll('main :is(p, li, dd, span)')].filter((e) => {
          if (!e.checkVisibility() || e.closest('.sr-only, [aria-hidden=true], .pista, button, a, label, td')) return false;
          const propio = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('').trim();
          if (propio.length < 30) return false;
          return e.getBoundingClientRect().width < 7 * parseFloat(getComputedStyle(e).fontSize);
        }).map((e) => `«${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)}» en ${Math.round(e.getBoundingClientRect().width)} px`);
        // En una ficha, lo de un rótulo empieza a su lado o, si no cabe, debajo
        // y entero: un texto que arranca en el renglón del rótulo no sigue en
        // el siguiente, bajo él («Casa Ateneo / de Valdebruma»). Lo que se pulsa o
        // una chapa van aparte.
        const mezclados = [...document.querySelectorAll('.tabla-en-fichas tbody td[data-rotulo]:not([data-cifra])')].flatMap((td) => {
          if (!td.checkVisibility() || getComputedStyle(td.parentElement).display === 'table-row') return [];
          const arriba = td.getBoundingClientRect().top, letra = parseFloat(getComputedStyle(td).fontSize), malos = [];
          const paso = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
          for (let n; (n = paso.nextNode());) {
            if (!n.data.trim() || n.parentElement.closest('button, a, [data-chapa]')) continue;
            const r = document.createRange(); r.selectNodeContents(n);
            const trozos = [...r.getClientRects()].filter((q) => q.width > 0);
            if (trozos.length > 1 && trozos[0].top - arriba < 0.75 * letra && trozos.some((q) => q.top > trozos[0].top + letra / 2))
              malos.push(`«${td.dataset.rotulo} ${n.data.trim().slice(0, 30)}»`);
          }
          return malos;
        });
        // El campo cuyo texto no cabe acaba en puntos suspensivos, no a media
        // palabra («Nombre, vínculo o ide»).
        const lienzo = document.createElement('canvas').getContext('2d');
        const cortados = [...document.querySelectorAll('main :is(input:not([type=checkbox], [type=radio], [type=range]), select)')].filter((e) => {
          if (!e.checkVisibility()) return false;
          const s = getComputedStyle(e);
          lienzo.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
          const texto = e.tagName === 'SELECT' ? e.selectedOptions[0]?.text ?? '' : e.value || e.placeholder;
          return lienzo.measureText(texto).width > e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + 1 && s.textOverflow !== 'ellipsis';
        }).map((e) => `«${(e.value || e.placeholder || e.selectedOptions?.[0]?.text || '').slice(0, 30)}»`);
        // Lo que baja de renglón deja su hueco con lo que tenía al lado: el rol
        // de una cuenta, 8 px bajo la chapa de su estado, y el rótulo del botón
        // del calendario, cuya caja asoma de su renglón, sin pisar su epígrafe.
        const dentro = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
        const pegados = [...document.querySelectorAll('.tabla-en-fichas td[data-en-linea="estado"], #calendario-del-comicio')].flatMap((e) => {
          const otro = e.nextElementSibling;
          if (!otro?.checkVisibility()) return [];
          const a = dentro(e), z = dentro(otro);
          return z.top > a.top && z.top - a.bottom < (e.matches('td') ? 7.5 : -0.5)
            ? [`«${otro.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)}», a ${Math.round(z.top - a.bottom)} px de «${e.textContent.trim()}»`] : [];
        });
        return { raiz: parseFloat(getComputedStyle(document.documentElement).fontSize), ancho: document.documentElement.scrollWidth, largo, visita,
                 'asoma de su control': salidos, 'se sale de la ventana': fuera, 'de su celda': celdas, 'en columna estrecha': columnas,
                 'bajo su rótulo': mezclados, 'cortado en su campo': cortados, 'pegado a lo de encima': pegados };
      });
      // Ni un texto que se sale de una caja de alto fijo cae sobre otro, ni un
      // control o una chapa asoma de la caja que lo enmarca
      // (`fueraDeSuRecuadro`, como la sonda).
      m['pisa a otro'] = await page.evaluate(textoQuePisa);
      m['de su caja'] = await page.evaluate(fueraDeSuRecuadro, { dentro: 'main' });
      const mal = Object.entries(m).filter(([, l]) => l.length).map(([que, l]) => `${que}: ${l.slice(0, 5).join(', ')}`);
      const conLaVisita = rol === 'Técnico' && ruta === 'espacios';
      ok(raiz === 20 && ancho <= 320 && mal.length === 0 && (!conLaVisita || (largo && visita)),
         `${rol ?? 'Sin sesión'}${fase ? ' en ' + fase : ''}, /${ruta}: a 320 px y 20 px de letra, ni la página se desplaza (${ancho} px), ni asoma texto de su control, ni lo clavado se sale de la ventana, ni nada de su celda en una ficha, ni un control o una chapa de su caja, ni un texto va en una columna de una palabra, ni lo de un rótulo sigue debajo de él, ni un campo corta su texto a media palabra, ni un texto pisa a otro, ni lo que baja de renglón se pega a lo de encima`
         + (conLaVisita ? `, tampoco el nombre largo de una casa${largo ? '' : ' (que no está)'} ni la visita abierta${visita ? '' : ' (que no está)'}` : '')
         + (mal.length ? `; no: ${mal.join('; ')}` : ''));
    }
    await page.close();
  }

  // «Saltar al contenido», con el foco: el rótulo cabe en el botón y el botón
  // en la ventana.
  const page = await nuevaSesion({ viewport: { width: 320, height: 800 } });
  await letraDeLaCasa(page, 'muy-grande');
  await tabularDesdeAntes(page);
  const saltar = await page.evaluate(() => {
    const b = document.activeElement, caja = b.getBoundingClientRect();
    const r = document.createRange(); r.selectNodeContents(b);
    const texto = r.getBoundingClientRect();
    return { rotulo: b.textContent.trim(), dentro: texto.left >= caja.left && texto.right <= caja.right,
             derecha: Math.round(caja.right), borde: document.documentElement.clientWidth };
  });
  ok(saltar.rotulo === 'Saltar al contenido' && saltar.dentro && saltar.derecha <= saltar.borde,
     `con el foco, «${saltar.rotulo}» cabe en su botón y el botón en la ventana (llega a ${saltar.derecha} de ${saltar.borde} px)`);
  await page.close();
}

console.log('\n— En el teléfono, quien actúa se ve junto a las iniciales, también en modo participación —');
{
  // Cada acto se firma con el rol: en el teléfono va a la vista si cabe, y
  // antes que quitarlo, la chapa calla el día y la barra se aprieta. Si aun así
  // no cabe, queda en el nombre del botón, que contiene lo que se ve.
  const cuenta = (page) => page.evaluate(() => {
    const barra = document.querySelector('[data-barra]');
    const rol = barra?.querySelector('[data-rol-en-la-barra]');
    const boton = barra?.querySelector('app-menu > button');
    const ventana = document.documentElement.clientWidth;
    return {
      visto: rol && rol.getBoundingClientRect().width > 1 ? rol.textContent.trim().replace(/\s+/g, ' ') : '',
      nombre: boton?.getAttribute('aria-label') ?? '',
      dentro: !!boton && boton.getBoundingClientRect().right <= ventana,
      alto: Math.round(barra?.getBoundingClientRect().height ?? 0),
      pagina: document.documentElement.scrollWidth <= ventana
    };
  });
  for (const [ancho, rol, ruta, participa, esperado] of [
    [320, 'Participante', '/#/panel', false, 'Participante'],
    [375, 'Participante', '/#/votar', false, 'Participante'],
    [375, 'Gestor', '/#/votar', true, 'Gestor modo participación'],
    [360, 'Gestor', '/#/votar', true, 'Gestor modo participación'],
    [320, 'Gestor', '/#/votar', true, '']
  ]) {
    const page = await ir(rol, 'Votación', null, { viewport: { width: ancho, height: 800 } });
    if (participa) await svc(page, (s) => { s.cambiarModoParticipacion(true); return null; });
    await page.goto(URL + ruta); await quieto(page);
    const c = await cuenta(page);
    const enElNombre = c.visto.split(' ').filter(Boolean).every((p) => c.nombre.includes(p));
    ok(c.visto === esperado && enElNombre && c.dentro && c.alto <= 57 && c.pagina
       && c.nombre.endsWith(participa ? `${rol}, modo participación: tu cuenta` : `${rol}: tu cuenta`),
       esperado
         ? `a ${ancho} px, en ${ruta.slice(3)}, ${participa ? 'el ' + rol + ' en modo participación' : 'quien participa'} lo ve junto a sus iniciales («${c.visto}»), en una barra de un renglón (${c.alto} px)`
         : `a ${ancho} px, en ${ruta.slice(3)}, donde ni apretada cabe, el rol se queda en el nombre del botón: «${c.nombre}»`);
    await page.close();
  }
}

// La barra se oye entera aunque no se vea entera (styles.css):
//   - la chapa del día dice el día aunque a la vista solo diga «DEMO»;
//   - la miga de la casa se oye mientras la barra lleva la casa, y en papel,
//     donde no va la barra, se imprime;
//   - las entradas de los menús miden 44 px;
//   - la cuenta del buzón deja pasar el clic a su enlace, con un aro del fondo
//     de la barra que la separa del sobre.
console.log('\n— La barra, entera para quien la oye: la chapa del día, la miga, los menús y el buzón —');
{
  // La chapa del día, estrecha: «DEMO» a la vista, y el día, al oído.
  for (const [ancho, alto, letra] of [[320, 800, null], [390, 844, 'muy-grande']]) {
    const page = await nuevaSesion();
    await page.setViewportSize({ width: ancho, height: alto });
    if (letra) await letraDeLaCasa(page, letra);
    await entrar(page, 'Participante', 'Votación');
    await page.goto(URL + '/#/panel'); await quieto(page);
    const chapa = page.locator('[data-desplegar-dia]');
    const oculto = await chapa.evaluate((e) => e.querySelector('.chapa-dia')?.getBoundingClientRect().width ?? null);
    const nombre = ((await chapa.ariaSnapshot()).match(/button "([^"]+)"/) ?? [])[1] ?? '';
    ok(oculto !== null && oculto <= 1 && /\d{2}\/\d{2}/.test(nombre),
       `a ${ancho} px${letra ? ' con la letra muy grande' : ''}, la chapa del día enseña «DEMO» y se oye con el día: «${nombre}»`);
    await page.close();
  }

  // La miga de la casa, con la casa en la barra: no se ve, pero se oye antes
  // del título; y en papel, se imprime.
  for (const [rol, inicio] of [['Participante', '/#/panel'], ['Anfitrión', '/#/panel-anfitrion']]) {
    const page = await nuevaSesion();
    await page.setViewportSize({ width: 1280, height: 900 });
    await entrar(page, rol, 'Votación');
    await page.goto(URL + inicio); await quieto(page);
    const m = await page.evaluate(() => ({ enLaBarra: document.documentElement.hasAttribute('data-casa-en-la-barra'),
      ancho: document.querySelector('.miga-de-la-casa')?.getBoundingClientRect().width, casa: document.querySelector('.miga-de-la-casa')?.textContent.trim() }));
    const oido = (await page.locator('main').ariaSnapshot()).split('\n');
    const laMiga = oido.findIndex((l) => l.includes(m.casa)), elTitulo = oido.findIndex((l) => /heading .*\[level=1\]/.test(l));
    ok(m.enLaBarra && m.ancho <= 1 && laMiga >= 0 && laMiga < elTitulo,
       `en el Inicio del ${rol}, con «${m.casa}» en la barra, la miga no se ve y se oye antes del título`);
    // En papel la barra no va: aunque la raíz siguiera diciendo que la lleva,
    // la miga sale.
    await page.emulateMedia({ media: 'print' });
    const enPapel = await page.evaluate(() => { document.documentElement.setAttribute('data-casa-en-la-barra', ''); return document.querySelector('.miga-de-la-casa').getBoundingClientRect().width; });
    await page.emulateMedia({ media: 'screen' });
    ok(enPapel > 1, `  y en papel, donde no va la barra, se imprime (${Math.round(enPapel)} px de ancho)`);
    await page.close();
  }

  // Las entradas de los menús, de 44 px: el de la cuenta, en el escritorio y
  // en el teléfono, y «Más», en el teléfono. Abre uno y las da, con su sitio.
  const entradasDe = async (page, menu) => {
    await page.getByRole('button', { name: menu }).first().click(); await asentado(page, 300);
    const vistas = await page.evaluate(() => [...document.querySelectorAll('.entrada-menu')].filter((x) => x.checkVisibility())
      .map((x) => { const r = x.getBoundingClientRect(); return { nombre: `«${x.textContent.trim().replace(/\s+/g, ' ')}»`, alto: r.height, izquierda: r.left, derecha: innerWidth - r.right }; }));
    await page.keyboard.press('Escape'); await asentado(page, 200);
    return vistas;
  };
  const page = await ir('Anfitrión', 'Votación', '/#/panel-anfitrion');
  const medidas = [];
  for (const [ancho, menu] of [[1280, /: tu cuenta$/], [390, /: tu cuenta$/], [390, /^Más/]]) {
    await alAncho(page, ancho, 900);
    medidas.push(...(await entradasDe(page, menu)).map((e) => ({ ...e, ancho })));
  }
  const bajas = medidas.filter((e) => e.alto < 43.5);
  ok(medidas.length >= 8 && bajas.length === 0,
     `en el Inicio del Anfitrión, las ${medidas.length} entradas del menú de la cuenta, a 1280 y a 390, y las de «Más», miden 44 px`
     + (bajas.length ? `; no: ${bajas.map((e) => `${e.nombre}, a ${e.ancho} px, de ${Math.round(e.alto)}`).join('; ')}` : ''));

  // Y con la letra muy grande, a 320 px, los dos menús caben en la ventana,
  // con aire para el anillo de sus entradas, que sale hasta 5 px con más
  // contraste. Sin tope se saldrían: el de la cuenta, de 18rem, por la
  // izquierda, y «Más», de 14rem, 22 px con la letra del navegador a 24 px.
  await page.setViewportSize({ width: 320, height: 800 });
  for (const [letra, ponerLetra] of [['la letra muy grande', () => letraDeLaCasa(page, 'muy-grande')],
    ['la letra del navegador a 24 px', async () => { await letraDeLaCasa(page, 'normal', { recargar: false }); await letraDelNavegador(page, 24); await recargar(page); }]]) {
    await ponerLetra();
    const vistas = [...await entradasDe(page, /: tu cuenta$/), ...await entradasDe(page, /^Más/)], fuera = vistas.filter((e) => e.izquierda < 5 || e.derecha < 5);
    ok(vistas.length >= 6 && fuera.length === 0,
       `con ${letra}, a 320 px, las ${vistas.length} entradas del menú de la cuenta y de «Más» caben en la ventana con su anillo`
       + (fuera.length ? `; no: ${fuera.map((e) => `${e.nombre} (${Math.round(Math.min(e.izquierda, e.derecha) - 5)} px)`).join('; ')}` : ''));
  }
  await page.close();

  // Y el selector de comicios del Gestor, que va a la derecha de su cabecera
  // desde 640 px: con la letra muy grande, a 768 px, la cabecera parte su
  // renglón y lo deja a la izquierda, y su panel saldría 250 px por ese lado.
  // También si la ventana se estrecha con él abierto.
  {
    const page = await ir('Gestor', 'Publicación', null, { viewport: { width: 1400, height: 1024 } });
    await letraDeLaCasa(page, 'muy-grande');
    const selector = page.getByRole('button', { name: 'Comicios de la casa' });
    const panel = () => page.evaluate(() => {
      const r = document.querySelector('app-menu > button + [id]').getBoundingClientRect();
      return { de: Math.round(r.left), a: Math.round(r.right), ancho: document.documentElement.clientWidth };
    });
    const medidas = [];
    for (const ancho of [768, 390, 1400]) {
      await page.setViewportSize({ width: ancho, height: 1024 }); await asentado(page, 300);
      await selector.click(); await asentado(page, 300);
      medidas.push({ como: `a ${ancho} px`, ...await panel() });
      if (ancho === 1400) {
        await page.setViewportSize({ width: 768, height: 1024 }); await asentado(page, 300);
        medidas.push({ como: 'abierto a 1400 y estrechado a 768', ...await panel() });
      }
      await page.keyboard.press('Escape'); await asentado(page, 200);
    }
    const fuera = medidas.filter((m) => m.de < 0 || m.a > m.ancho);
    ok(medidas.length === 4 && !fuera.length,
       `con la letra muy grande, el panel del selector de comicios cabe en la ventana: ${medidas.map((m) => `${m.como}, de ${m.de} a ${m.a}`).join('; ')}`);
    await page.close();
  }

  // Y el botón del selector, con la marca de lo que espera otro comicio: quien
  // participa, con la cuenta activada, pasa a la comisión, y la asamblea le
  // deja duelos por juzgar («1 pendiente»). A 320 px, con la letra del
  // navegador a 24 y a 32 px, la marca y la flecha bajan de renglón y el botón
  // cabe en la ventana. En uno solo, se saldría 15 y 125 px.
  for (const px of [24, 32]) {
    const page = await ir('Participante', 'Votación', null, { viewport: { width: 320, height: 800 } });
    const activada = await activarCuenta(page);
    await letraDelNavegador(page, px);
    await svc(page, (s) => { s.entrarEnComicio('5'); return null; });
    await page.goto(URL + '/#/panel'); await recargar(page);
    const m = await page.evaluate(() => {
      const b = document.querySelector('app-comicios-casa app-menu > button');
      const r = b?.getBoundingClientRect();
      return { texto: b?.textContent.replace(/\s+/g, ' ').trim() ?? '', de: Math.round(r?.left ?? -1), a: Math.round(r?.right ?? Infinity),
               ancho: document.documentElement.clientWidth, pagina: document.documentElement.scrollWidth };
    });
    ok(activada && m.texto === 'Comicios de la casa 1 pendiente' && m.de >= 0 && m.a <= m.ancho && m.pagina <= m.ancho,
       `con la letra del navegador a ${px} px, a 320 px, el selector con «1 pendiente» cabe en la ventana: «${m.texto}», de ${m.de} a ${m.a}`
       + ` en ${m.ancho}, y la página no se desplaza de lado (${m.pagina})`);
    await page.close();
  }

  // La cuenta del buzón lleva a la Comunicación al pulsarla. Su aro tiene el
  // fondo de la barra que la lleva (la de arriba o, en el teléfono, la de
  // abajo), que es el de la página: la separa del icono sin añadir otro color.
  for (const ancho of [1280, 390]) {
    const gestor = await nuevaSesion();
    await gestor.setViewportSize({ width: ancho, height: 900 });
    await entrar(gestor, 'Gestor', 'Votación');
    await gestor.goto(URL + '/#/panel-gestor'); await quieto(gestor);
    await llegaUnMensaje(gestor);
    await quieto(gestor);
    const cuenta = gestor.locator('[data-insignia-nuevos]').filter({ visible: true }).first();
    const aro = await cuenta.evaluate(conColores(({ rgb, token }, e) => {
      const m = getComputedStyle(e).boxShadow.match(/^(.*?)\s+0px 0px 0px (\d+(?:\.\d+)?)px$/);
      // Lo que tiene debajo: el primer fondo pintado, de ella hacia arriba.
      let debajo = null;
      for (let x = e.parentElement; x && !debajo; x = x.parentElement) {
        const f = rgb(getComputedStyle(x).backgroundColor);
        if (!f.endsWith(',0')) debajo = f;
      }
      return { color: m && rgb(m[1]), ancho: m && parseFloat(m[2]), debajo, fondo: token('--color-fondo') };
    }));
    const c = await cuenta.boundingBox();
    await gestor.mouse.click(c.x + c.width / 2, c.y + c.height / 2); await quieto(gestor);
    const destino = await gestor.evaluate(() => location.hash);
    ok(destino.startsWith('#/comunicacion') && aro.ancho === 2 && aro.color === aro.debajo && aro.debajo === aro.fondo,
       `a ${ancho} px, pulsar la cuenta del buzón lleva a la Comunicación (${destino}), y la cuenta lleva un aro de 2 px del fondo de su barra (${aro.ancho} px en ${aro.color}, sobre ${aro.debajo})`);
    await gestor.close();
  }
}

// ---------------------------------------------------------------------------
// Con la letra del navegador a 24 px («Muy grande» en Chrome), a 320 px:
// arriba, la marca, la chapa y la cuenta piden 13,4rem y la barra deja 11,3;
// abajo, cinco casillas sin rótulo, de 2,75rem, piden 330 px. La barra se
// aprieta y las casillas se reparten la fila; también con la señal del día
// movido, en la sala de votación, donde la salida va en el sitio de la marca, y
// en pantalla baja, que con esa letra empieza en 720 px de alto.
console.log('\n— Con la letra del navegador a 24 px, a 320 px, las dos barras caben en la ventana, en un renglón —');
{
  const vistos = [], malos = [];
  for (const [rol, fase, ruta, alto, mover] of [['Anfitrión', 'Votación', 'panel-anfitrion', 800, true], ['Participante', 'Publicación', 'panel', 640, false],
    ['Participante', 'Votación', 'votar', 800, true]]) {
    const page = await nuevaSesion({ viewport: { width: 320, height: alto } });
    await letraDelNavegador(page, 24);
    await recargar(page);
    await entrar(page, rol, fase);
    if (mover) await svc(page, (s) => { s.viajarDias(1); return null; });
    await page.goto(URL + '/#/' + ruta); await quieto(page);
    const m = await page.evaluate(() => {
      const barra = document.querySelector('[data-barra]'), lista = document.querySelector('.navegacion-inferior');
      const caja = (e) => e.getBoundingClientRect();
      const piezas = [...barra.querySelectorAll('a, button')].filter((e) => caja(e).width > 1);
      return { raiz: parseFloat(getComputedStyle(document.documentElement).fontSize), pagina: document.documentElement.scrollWidth,
        derecha: Math.max(...piezas.map((e) => caja(e).right)), renglon: piezas.every((e) => Math.abs(caja(e).top + caja(e).height / 2 - (caja(barra).top + caja(barra).height / 2)) < 2),
        senal: !!barra.querySelector('[data-senal]'), demo: [...barra.querySelectorAll('[data-desplegar-dia] span')].some((e) => e.textContent.trim() === 'DEMO' && caja(e).width > 1),
        casillas: lista ? [...lista.children].map((li) => ({ de: caja(li).left, a: caja(li).right, ancho: caja(li).width })) : null };
    });
    const como = `${rol} en /${ruta}, a 320×${alto}${mover ? ', con el día movido' : ''}`;
    vistos.push(como);
    const fallas = [];
    if (m.raiz !== 24) fallas.push(`la raíz va a ${m.raiz} px`);
    if (m.pagina > 320) fallas.push(`la página mide ${m.pagina} px`);
    if (m.derecha > 320 - 8) fallas.push(`la barra llega a ${Math.round(m.derecha)} px`);
    if (!m.renglon) fallas.push('la barra parte en dos renglones');
    if (!m.demo || m.senal !== mover) fallas.push(`la chapa no dice «DEMO»${mover ? ' con su señal' : ''}`);
    if (m.casillas && m.casillas.some((c) => c.de < 0 || c.a > 320 || c.ancho < 44)) fallas.push(`las casillas de abajo van de ${Math.round(m.casillas[0].de)} a ${Math.round(m.casillas.at(-1).a)} px, la menor de ${Math.round(Math.min(...m.casillas.map((c) => c.ancho)))}`);
    if (fallas.length) malos.push(`${como}: ${fallas.join(', ')}`);
    await page.close();
  }
  ok(malos.length === 0, `con la letra del navegador a 24 px, a 320 px, la barra de arriba cabe en un renglón con su aire, y las casillas de abajo, de 44 px como poco, también: ${vistos.join('; ')}`
     + (malos.length ? `; no: ${malos.join('; ')}` : ''));
}

// ---------------------------------------------------------------------------
// En fichas, los campos de la cola de verificación (el vínculo al cotejar, el
// motivo al declinar) no pasan de la suya: a 390 px, con la letra del
// navegador a 24 px, a los 12 y 18rem que llevan en fila pasarían de la ficha,
// y el marco de la tabla cortaría el anillo del campo enfocado.
console.log('\n— Con la letra del navegador a 24 px, los campos de la verificación caben en su ficha —');
{
  const page = await nuevaSesion({ viewport: { width: 390, height: 844 } });
  await letraDelNavegador(page, 24);
  await recargar(page);
  await entrar(page, 'Gestor', 'Publicación');
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const medir = () => page.evaluate(() => {
    const e = document.activeElement, r = e.getBoundingClientRect(), celda = e.closest('td').getBoundingClientRect();
    return { campo: e.getAttribute('aria-label'), es: e.tagName === 'INPUT', dentro: r.left >= celda.left - 0.5 && r.right <= celda.right + 0.5, ancho: Math.round(r.width), celda: Math.round(celda.width) };
  });
  const vistos = [], malos = [];
  // Escape desiste de cada uno.
  for (const boton of [/^Cotejar el vínculo de /, /^Declinar el alta de /]) {
    await page.getByRole('button', { name: boton }).first().focus();
    await page.keyboard.press('Enter'); await asentado(page, 300);
    const m = await medir();
    const recortes = await page.evaluate(anillosRecortados, { todo: false });
    vistos.push(`«${m.campo}», de ${m.ancho} px en ${m.celda}`);
    if (!m.es || !m.dentro || recortes.length) malos.push(`«${m.campo}»${m.dentro ? '' : ' se sale de su celda'}${recortes.length ? ', ' + recortes.join(', ') : ''}`);
    await page.keyboard.press('Escape'); await quieto(page);
  }
  ok(vistos.length === 2 && malos.length === 0, `a 390 px con la letra del navegador a 24 px, los campos de la cola caben en su ficha, con su anillo entero: ${vistos.join('; ')}`
     + (malos.length ? `; no: ${malos.join('; ')}` : ''));
  await page.close();
}

// ---------------------------------------------------------------------------
// Los botones del mensaje, como los de toda la aplicación: primero el acto,
// «Enviar», macizo, y después su alternativa, cada uno de su ancho y a ras del
// campo. Van en un renglón si caben y, si no, uno bajo otro, como a 320 px con
// la letra del navegador a 24 px. Ninguno se sale de su ventana, que corta lo
// que desborda, ni queda cortado.
console.log('\n— Los botones del mensaje, el acto primero y cada uno de su ancho, en un renglón si caben y uno bajo otro si no, dentro de su ventana —');
{
  const renglones = [], malos = [];
  for (const letra of [16, 24]) {
    const page = await nuevaSesion({ viewport: { width: 320, height: 640 } });
    await letraDelNavegador(page, letra);
    await recargar(page);
    await entrar(page, 'Anfitrión', 'Publicación');
    await page.goto(URL + '/#/comunicacion#tecnicos'); await quieto(page);
    await page.getByRole('button', { name: /^Escribir a / }).first().click();
    const campo = page.getByRole('textbox', { name: 'Texto del mensaje' });
    await campo.waitFor(); await asentado(page, 300);
    // Con algo escrito, para que «Enviar» no vaya apagado, y con el ratón
    // fuera, para leer sus colores sin el de pasar por encima.
    await campo.fill('Una consulta.');
    await page.mouse.move(1, 1); await asentado(page, 200); await transicionesAcabadas(page);
    const botones = await page.evaluate(() => {
      const tarjeta = document.querySelector('dialog[open] .dialogo-tarjeta').getBoundingClientRect();
      const campo = document.querySelector('dialog[open] textarea').getBoundingClientRect();
      // Macizo es con el fondo en la tinta del acto, la de `--color-primario`.
      const sonda = document.createElement('span'); sonda.style.backgroundColor = 'var(--color-primario)';
      document.querySelector('dialog[open]').append(sonda);
      const tinta = getComputedStyle(sonda).backgroundColor; sonda.remove();
      return [...document.querySelectorAll('dialog[open] button')].filter((e) => ['Cancelar', 'Enviar'].includes(e.textContent.trim())).map((e) => {
        const r = e.getBoundingClientRect(), s = getComputedStyle(e);
        const rango = document.createRange(); rango.selectNodeContents(e);
        // Su ancho propio: el del rótulo, más su relleno y sus bordes.
        const propio = rango.getBoundingClientRect().width + ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((n, p) => n + parseFloat(s[p]), 0);
        return { nombre: e.textContent.trim(), izquierda: r.left - tarjeta.left, derecha: tarjeta.right - r.right, aRas: Math.abs(r.left - campo.left) < 1,
                 arriba: r.top, ancho: r.width, propio, macizo: s.backgroundColor === tinta, cortado: e.scrollWidth > e.clientWidth };
      });
    });
    const [enviar, cancelar] = botones;
    const juntos = botones.length === 2 && Math.abs(cancelar.arriba - enviar.arriba) < 1;
    renglones.push(`a ${letra} px, ${juntos ? 'en un renglón' : 'uno bajo otro'}`);
    const fallas = [];
    if (botones.map((e) => e.nombre).join(' y ') !== 'Enviar y Cancelar') fallas.push(`van ${botones.map((e) => `«${e.nombre}»`).join(' y ')}`);
    else {
      if (!enviar.macizo || cancelar.macizo) fallas.push('el macizo no es «Enviar»');
      if (!enviar.aRas) fallas.push('«Enviar» no va a ras del campo');
      if (juntos ? cancelar.izquierda <= enviar.izquierda : !(cancelar.arriba > enviar.arriba && cancelar.aRas)) fallas.push('«Cancelar» no va después de «Enviar»');
    }
    for (const e of botones) {
      if (e.izquierda < 0 || e.derecha < 0) fallas.push(`«${e.nombre}» se sale ${Math.round(-Math.min(e.izquierda, e.derecha))} px de la ventana`);
      if (e.cortado) fallas.push(`«${e.nombre}» no cabe en su botón`);
      if (Math.abs(e.ancho - e.propio) > 1) fallas.push(`«${e.nombre}» mide ${Math.round(e.ancho)} px y no los ${Math.round(e.propio)} de su rótulo`);
    }
    if (fallas.length) malos.push(`a ${letra} px: ${fallas.join(', ')}`);
    await page.close();
  }
  ok(malos.length === 0 && renglones.join('; ') === 'a 16 px, en un renglón; a 24 px, uno bajo otro',
     `a 320 px, los botones del mensaje van el acto primero, «Enviar», y «Cancelar» después, cada uno de su ancho y a ras del campo, en un renglón si caben y uno bajo otro si no, dentro de su ventana: ${renglones.join('; ')}`
     + (malos.length ? `; no: ${malos.join('; ')}` : ''));
}

// ---------------------------------------------------------------------------
console.log('\n— La tabla de precios, en fichas: cada cifra con su rótulo, sin pisar la de al lado —');
{
  // Las cuatro cifras van en fila si cada una tiene el ancho de su rótulo, y si
  // no, de dos en dos; el precio, siempre a la derecha, comparte renglón con el
  // estado si cabe, sin montarse un rótulo en otro ni el estado bajo su
  // importe.
  //
  // A la primera casa se le pone por el servicio un nombre con una palabra más
  // larga que la ficha.
  const page = await ir('Propietario', null, null, { viewport: { width: 390, height: 800 } });
  await svc(page, (s) => s.enCasa(Object.keys(s._casas())[0], _c => ({ ..._c, nombre: 'Asociación de Radiotelecomunicaciones Brezalta' })));
  await page.goto(URL + '/#/servicio'); await quieto(page);
  ok(await page.locator('.precios-en-fichas tbody').getByText('Radiotelecomunicaciones').count() > 0, 'la tabla de precios lleva la casa del nombre largo');
  // El rótulo va en `::before` y no se puede medir: se mide su texto aparte, en
  // la misma letra y sin partir.
  const fichas = () => page.evaluate(() => [...document.querySelectorAll('.precios-en-fichas tbody tr')].map((tr) => {
    const celdas = [...tr.children].filter((td) => td.checkVisibility());
    const cifras = celdas.filter((td) => td.dataset.rotulo);
    const cajas = celdas.map((td) => td.getBoundingClientRect());
    let pisadas = 0;
    cajas.forEach((a, i) => cajas.slice(i + 1).forEach((b) => {
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5) pisadas++;
    }));
    const s = getComputedStyle(tr), caja = tr.getBoundingClientRect();
    const izquierda = caja.left + parseFloat(s.paddingLeft), derecha = caja.right - parseFloat(s.paddingRight);
    const estrechas = cifras.filter((td) => {
      const r = getComputedStyle(td, '::before');
      const vara = document.createElement('span');
      vara.textContent = td.dataset.rotulo;
      Object.assign(vara.style, { position: 'absolute', whiteSpace: 'nowrap', visibility: 'hidden', fontFamily: r.fontFamily, fontSize: r.fontSize, fontWeight: r.fontWeight, letterSpacing: r.letterSpacing });
      td.append(vara);
      const ancho = vara.getBoundingClientRect().width;
      vara.remove();
      return ancho > td.clientWidth + 0.5;
    }).map((td) => td.dataset.rotulo);
    const precio = document.createRange(); precio.selectNodeContents(celdas.at(-1));
    return {
      ficha: s.display !== 'table-row',
      renglones: new Set(cifras.map((td) => { const r = td.getBoundingClientRect(); return Math.round(r.top + r.height / 2); })).size,
      estrechas,
      salidas: celdas.filter((td) => td.scrollWidth > td.clientWidth + 1).length,
      fuera: cajas.filter((r) => r.left < izquierda - 0.5 || r.right > derecha + 0.5).length,
      pisadas,
      aLaDerecha: Math.abs(precio.getBoundingClientRect().right - derecha) <= 1
    };
  }));
  for (const [ancho, letra, renglones] of [[390, 'normal', 1], [320, 'normal', 2], [390, 'muy grande', 2], [320, 'muy grande', 2]]) {
    await page.setViewportSize({ width: ancho, height: 800 });
    await page.evaluate((l) => { document.documentElement.style.fontSize = l; }, letra === 'normal' ? '' : MUY_GRANDE);
    await dosFotogramas(page); await quieto(page);
    const f = await fichas();
    const mal = f.filter((x) => !x.ficha || x.renglones !== renglones || x.estrechas.length || x.salidas || x.fuera || x.pisadas || !x.aLaDerecha);
    ok(f.length >= 5 && mal.length === 0,
       `a ${ancho} px con la letra ${letra}, las ${f.length} fichas llevan sus cuatro cifras ${renglones === 1 ? 'en fila' : 'de dos en dos'}, cada una del ancho de su rótulo; nada se sale de su celda ni de la ficha, ni pisa la de al lado, y el precio va a la derecha` +
       (mal.length ? '; no: ' + JSON.stringify(mal[0]) : ''));
  }
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await page.close();
}

// ---------------------------------------------------------------------------
console.log('\n— Y en los anchos de en medio, la barra y las tablas tampoco —');
{
  // La barra se reparte el ancho en rem, y con la letra muy grande los cortes
  // pueden llegar tarde: algo se sale, un globo invisible ensancha la página o
  // la casa se queda sin sitio y no se ve en ninguna parte.
  const medir = (page) => page.evaluate(() => {
    const avatar = document.querySelector('[data-barra] app-menu button');
    const casa = document.querySelector('[data-barra] [data-casa][title]');
    const miga = document.querySelector('main [data-miga]');
    return {
      ventana: document.documentElement.clientWidth,
      pagina: document.documentElement.scrollWidth,
      avatar: avatar ? Math.round(avatar.getBoundingClientRect().right) : null,
      dia: document.querySelector('[data-barra] .chapa-dia')?.getBoundingClientRect().width > 1,
      casa: casa && getComputedStyle(casa).display !== 'none' ? Math.round(casa.getBoundingClientRect().width) : 0,
      // La miga de la casa, si se ve: más de un píxel de ancho.
      miga: miga && miga.getBoundingClientRect().width > 1 ? miga.textContent.trim() : '',
      // Los globos en reposo, sin caja: transparentes también ocupan sitio.
      globos: [...document.querySelectorAll('app-dia-demo [data-pista]')]
        .map((e) => ({ pista: e.getAttribute('data-pista'), caja: getComputedStyle(e, '::after').display,
                       por: [e.matches(':hover') && 'ratón', e.matches(':focus-visible') && 'foco'].filter(Boolean).join(' y ') }))
    };
  });

  const page = await nuevaSesion({ viewport: { width: 360, height: 800 } });
  await letraDeLaCasa(page, 'muy-grande');
  await entrar(page, 'Participante', 'Clasificación');
  for (const ancho of [360, 375, 414]) {
    await alAncho(page, ancho, 800);
    const m = await medir(page);
    ok(!m.dia && m.pagina <= m.ventana && m.avatar !== null && m.avatar <= m.ventana - 16,
       `a ${ancho} px, la chapa dice «DEMO» sin el día y el avatar queda dentro, con su margen (acaba en ${m.avatar} de ${m.ventana} px; la página mide ${m.pagina})`);
  }
  // El ratón, lejos de la banda: donde lo dejó `entrar`, al ensanchar la
  // ventana podría sacar un globo.
  await page.mouse.move(2, 400);
  await page.setViewportSize({ width: 640, height: 800 }); await asentado(page, 300);
  const banda = await medir(page);
  const conCaja = banda.globos.filter((g) => g.caja !== 'none');
  ok(banda.globos.length >= 4 && conCaja.length === 0 && banda.pagina <= banda.ventana,
     `a 640 px, con la banda del día abierta, sus ${banda.globos.length} globos no tienen caja mientras no se ven, y la página no se desplaza a lo ancho (${banda.pagina} px de ${banda.ventana})`
     + (conCaja.length ? ' — con caja: ' + conCaja.map((g) => `«${g.pista}» (${g.caja}${g.por ? ', por el ' + g.por : ''})`).join(', ') : ''));
  await page.close();

  // Con la chapa del día, el rol y los seis destinos del Anfitrión en la
  // barra, la casa va con sitio o no va, y si no va, la dice a la vista la miga
  // del Inicio. Con la banda plegada y abierta, que no cambian la barra.
  const anfitriona = await ir('Anfitrión', 'Votación', '/#/panel-anfitrion', { viewport: { width: 1024, height: 800 } });
  const nombreDeLaCasa = await svc(anfitriona, (s) => s.nombreDeLaCasa());
  const conSitio = (m) => (m.casa === 0 || m.casa >= 100) && (m.casa > 0) !== (m.miga === nombreDeLaCasa) && m.pagina <= m.ventana;
  const donde = (m) => m.casa ? `en la barra, con ${m.casa} px` : `fuera de la barra, y la miga dice «${m.miga}»`;
  for (const ancho of [1024, 1100, 1180, 1280]) {
    await alAncho(anfitriona, ancho, 800);
    const m = await medir(anfitriona);
    ok(conSitio(m), `con la letra de fábrica, a ${ancho} px, la casa va con sitio o no va, y se ve en un sitio: ${donde(m)}`);
  }
  await anfitriona.setViewportSize({ width: 1024, height: 800 });
  await anfitriona.getByRole('button', { name: 'Plegar el día de la DEMO' }).click(); await asentado(anfitriona, 300);
  const plegada = await medir(anfitriona);
  ok(conSitio(plegada), `  y con la banda plegada, a 1024 px, igual: ${donde(plegada)}`);
  await letraDeLaCasa(anfitriona, 'muy-grande');
  for (const ancho of [1024, 1100, 1180, 1280, 1400]) {
    await alAncho(anfitriona, ancho, 800);
    const m = await medir(anfitriona);
    ok(conSitio(m), `con la muy grande, a ${ancho} px, la casa va con sitio o no va, y se ve en un sitio: ${donde(m)}`);
  }
  await anfitriona.close();

  // Y va entera o no va: si se recortara en la barra («Asociación Vecinal
  // Puente…»), la miga, que la dice entera, callaría porque la barra la lleva.
  // Se recorre el ancho de 16 en 16 px.
  const vecinal = await ir('Anfitrión', 'Clasificación', '/#/panel-anfitrion', { viewport: { width: 1024, height: 800 } });
  const larga = await svc(vecinal, (s) => s.nombreDeLaCasa());
  const mal = [], enLaBarra = [];
  for (let ancho = 1024; ancho <= 1408; ancho += 16) {
    await alAncho(vecinal, ancho, 800);
    const m = await vecinal.evaluate(() => {
      const casa = document.querySelector('[data-barra] [data-casa][title]');
      const vista = !!casa && getComputedStyle(casa).display !== 'none';
      const miga = document.querySelector('main [data-miga]');
      return { vista, cortada: vista && casa.scrollHeight > casa.clientHeight + 1,
               miga: miga && miga.getBoundingClientRect().width > 1 ? miga.textContent.trim() : '' };
    });
    if (m.vista) enLaBarra.push(ancho);
    if (m.cortada || m.vista === (m.miga === larga)) mal.push(`${ancho} px: ${JSON.stringify(m)}`);
  }
  ok(mal.length === 0, `«${larga}», de 1024 a 1408 px, va entera en la barra o, si no, la dice la miga` + (mal.length ? ' — no: ' + mal.slice(0, 3).join('; ') : ''));
  ok(enLaBarra.includes(1280), `  y en la barra va desde ${enLaBarra[0]} px (a 1280, sí)`);
  await vecinal.close();

  // La navegación de abajo rotula lo que cabe, sin un corte fijo: a 360 px
  // caben los cinco del Participante y no los del Anfitrión.
  const abajo = (page) => page.evaluate(() => {
    const ul = document.querySelector('.navegacion-inferior');
    const rotulos = [...ul.querySelectorAll('.destino-rotulo')];
    return { ventana: document.documentElement.clientWidth,
             ultimo: Math.round(ul.lastElementChild.getBoundingClientRect().right),
             vistos: rotulos.filter((r) => r.getBoundingClientRect().width > 1).length, todos: rotulos.length };
  });
  for (const [rol, fase, ruta, anchos] of [['Participante', 'Votación', '/panel', [360]], ['Anfitrión', 'Votación', '/panel-anfitrion', [360, 375, 390]]]) {
    const p = await ir(rol, fase, '/#' + ruta, { viewport: { width: anchos[0], height: 800 } });
    for (const ancho of anchos) {
      await alAncho(p, ancho, 800);
      const n = await abajo(p);
      ok(n.ultimo <= n.ventana, `${rol}, a ${ancho} px y con la letra de fábrica: la navegación de abajo cabe (acaba en ${n.ultimo}) con ${n.vistos} de sus ${n.todos} rótulos a la vista`);
      if (rol === 'Participante') ok(n.vistos === n.todos, '  y los lleva todos');
      if (rol === 'Anfitrión' && ancho === 390) ok(n.vistos === n.todos, '  y a 390 ya los lleva todos');
    }
    await p.close();
  }
}

// ---------------------------------------------------------------------------
console.log('\n— Ninguna tabla se esconde de lado: en fila si cabe, y si no, en fichas —');
{
  // Con un ancho mínimo en píxeles, las tablas se desplazarían de lado con la
  // última columna fuera. Una tabla va en fichas si su marco no llega a
  // 44,5rem, como a 768 px con la letra muy grande: en fila, una columna
  // clavada taparía media tabla. En fila, solo se desplaza la de Espacios,
  // con su acción clavada, y solo con el espaciado de quien lee (WCAG
  // 1.4.12), que ensancha lo escrito y no el corte: con el de fábrica cabe. En
  // fichas no se clava nada, ni la acción ni la cabecera.
  const mirar = (page) => page.evaluate(() => [...document.querySelectorAll('.tabla-en-fichas, .precios-en-fichas')]
    .filter((m) => m.checkVisibility()).map((m) => {
      const tr = m.querySelector('tbody tr:not(:has(> td[colspan]))');
      const fichas = getComputedStyle(tr).display !== 'table-row';
      const caja = m.getBoundingClientRect(), u = tr.lastElementChild.getBoundingClientRect();
      return {
        fichas, sobra: m.scrollWidth - m.clientWidth,
        clavada: m.classList.contains('accion-fija') && getComputedStyle(tr.lastElementChild).position === 'sticky'
          && u.left >= caja.left - 1 && u.right <= caja.right + 1,
        pegadas: fichas && [...m.querySelectorAll('thead, tbody td')].some((e) => getComputedStyle(e).position === 'sticky')
      };
    }));
  const casos = [
    ['Participante', 'Clasificación', ['auditoria#participantes', 'auditoria#contribuciones', 'auditoria#comparaciones', 'auditoria#referentes', 'auditoria#administracion']],
    ['Gestor', 'Registro', ['verificacion']],
    // Con códigos emitidos y altas por cotejar: el nombre y el vínculo han de
    // partirse, y la verificación no quedar bajo la acción.
    ['Gestor', 'Verificación', ['verificacion']],
    ['Anfitrión', 'Registro', ['permisos']],
    // La casa grande, con vínculos largos, que han de partirse sin que la tabla
    // se salga bajo la columna del rol.
    ['Anfitrión', 'Votación', ['permisos']],
    ['Técnico', null, ['espacios']],
    ['Propietario', null, ['servicio']]
  ];
  for (const [rol, fase, rutas] of casos) {
    const page = await ir(rol, fase, null, { viewport: { width: 1280, height: 900 } });
    for (const ruta of rutas) {
      await page.goto(URL + '/#/' + ruta); await quieto(page);
      const malas = [], enFichas = [];
      let tablas = 0, clavadas = 0;
      for (const [letra, espaciado] of [[''], [GRANDE], [MUY_GRANDE], ...(ruta === 'espacios' ? [['', ESPACIADO]] : [])]) {
        const puesto = espaciado ? await page.addStyleTag({ content: espaciado }) : null;
        for (const ancho of [640, 700, 768, 834, 900, 1024, 1100, 1280]) {
          await page.setViewportSize({ width: ancho, height: 900 });
          await page.evaluate((l) => { document.documentElement.style.fontSize = l; }, letra);
          await dosFotogramas(page); await quieto(page);
          const donde = `${ancho} px${letra ? ' y ' + letra : ''}${espaciado ? ' con el espaciado de quien lee' : ''}`;
          for (const t of await mirar(page)) {
            tablas++;
            const enEspacios = ruta === 'espacios' && t.clavada;
            if (!t.fichas && t.sobra > 1 && enEspacios) clavadas++;
            if (!t.fichas && t.sobra > 1 && !enEspacios) malas.push(`${donde}: esconde ${t.sobra} px`);
            if (!t.fichas && letra === MUY_GRANDE && ancho === 768) malas.push(`${donde}: en fila`);
            if (t.pegadas) malas.push(`${donde}: en fichas, con algo clavado`);
            // En fila con la letra de fábrica a 1280 px, y a 768 salvo la de
            // precios, que tiene menos marco.
            if (!letra && !espaciado && (ancho === 1280 || (ancho === 768 && ruta !== 'servicio')) && t.fichas) enFichas.push(donde);
          }
        }
        // Cambiar de pantalla no recarga el documento: la hoja seguiría puesta.
        await puesto?.evaluate((e) => e.remove());
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
      ok(tablas >= 24 && malas.length === 0 && enFichas.length === 0 && (ruta !== 'espacios' || clavadas > 0),
         `${rol}, /${ruta}: de 640 a 1280 px y con las tres letras, ninguna tabla esconde nada de lado (en fila cabe, y si no, va en fichas` +
         (ruta === 'espacios' ? `, o, con el espaciado de quien lee, se desplaza con su acción clavada (${clavadas} veces)` : '') +
         `), y con la de fábrica va en fila a ${ruta === 'servicio' ? '' : '768 y a '}1280 px` +
         (malas.length ? '; no: ' + malas.slice(0, 4).join(', ') : '') + (enFichas.length ? '; en fichas a ' + enFichas.join(', ') : ''));
    }
    await page.close();
  }

  // En papel, en fila, aunque en un A4 el marco no llegue a 44,5rem: en fichas
  // el censo gastaría el doble de hojas.
  const papel = await ir('Participante', 'Clasificación', '/#/auditoria#participantes', { viewport: { width: 718, height: 1000 } });
  await papel.emulateMedia({ media: 'print' });
  const hoja = await papel.evaluate(() => {
    const m = [...document.querySelectorAll('.tabla-en-fichas')].find((e) => e.checkVisibility());
    return { marco: m.clientWidth / parseFloat(getComputedStyle(document.documentElement).fontSize),
             fila: getComputedStyle(m.querySelector('tbody tr')).display };
  });
  ok(hoja.marco < 44.5 && hoja.fila === 'table-row',
     `y en papel, en un A4, el censo va en fila aunque su marco se quede en ${hoja.marco.toFixed(1).replace('.', ',')}rem (${hoja.fila})`);
  await papel.close();
}

// ---------------------------------------------------------------------------
console.log('\n— Ni con el espaciado de texto que impone quien lee —');
{
  // WCAG 1.4.12: interlineado de 1,5, párrafos a 2em, letras a 0,12em y
  // palabras a 0,16em, impuestos con la página ya pintada. Lo que se reparte el
  // ancho debe volver a medir.
  const mirar = async (page) => ({ pisados: await page.evaluate(textoQuePisa), ...await page.evaluate(() => {
    const ul = document.querySelector('.navegacion-inferior');
    const cortados = [...document.querySelectorAll('body *')].filter((el) => {
      const s = getComputedStyle(el), r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1 || el.closest('[aria-hidden="true"], .sr-only') || !el.textContent.trim()) return false;
      return (['hidden', 'clip'].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1)
        || (['hidden', 'clip'].includes(s.overflowY) && el.scrollHeight > el.clientHeight + 1);
    }).map((el) => `${el.tagName.toLowerCase()} «${el.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)}»`);
    return { ventana: document.documentElement.clientWidth, pagina: document.documentElement.scrollWidth,
             abajo: ul ? Math.round(ul.lastElementChild.getBoundingClientRect().right) : 0,
             rotulos: ul ? [...ul.querySelectorAll('.destino-rotulo')].filter((r) => r.getBoundingClientRect().width > 1).length : 0,
             cortados };
  }) });
  const cabeAbajo = () => {
    const ul = document.querySelector('.navegacion-inferior');
    return !ul || ul.lastElementChild.getBoundingClientRect().right <= document.documentElement.clientWidth;
  };
  const rotulados = (n) => [...document.querySelectorAll('.navegacion-inferior .destino-rotulo')]
    .filter((r) => r.getBoundingClientRect().width > 1).length === n;
  // Impone el espaciado, y espera a que la navegación de abajo se recoloque.
  const espaciar = async (page) => {
    const hoja = await page.addStyleTag({ content: ESPACIADO });
    await hasta(page, cabeAbajo, undefined, 2000); await dosFotogramas(page);
    return hoja;
  };
  // Lo que se sale de su recuadro, y la página, si se desplaza de lado.
  const salen = async (page, dentro = 'main') => {
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    return [...await page.evaluate(fueraDeSuRecuadro, { dentro }), ...(sobra > 0 ? [`la página se desplaza ${sobra} px`] : [])];
  };

  // Las pantallas de un teléfono; y a 320 px con la letra muy grande, los cinco
  // documentos y Permisos, con las tablas en fichas (el autor de un acta, sin
  // partir, se sale; lo que va en línea, si no cabe ni solo en su renglón,
  // encoge y se parte), y los Inicios con los documentos públicos: el nombre,
  // la fecha y la flecha de una fila no caben juntos, y en un renglón la flecha
  // se saldría de la fila y ensancharía la página 92 px.
  const FUERA = () => {
    const fichas = [...document.querySelectorAll('.tabla-en-fichas tbody tr')].filter((tr) => tr.checkVisibility() && getComputedStyle(tr).display === 'flex');
    const documentos = [...document.querySelectorAll('[data-documentos] .fila-documento')];
    const salidas = fichas.flatMap((tr) => [...tr.children].filter((td) => {
      if (!td.checkVisibility()) return false;
      const r = td.getBoundingClientRect(), ficha = tr.getBoundingClientRect();
      return td.scrollWidth > td.clientWidth + 1 || r.left < ficha.left - 0.5 || r.right > ficha.right + 0.5;
    }));
    const cortas = documentos.filter((d) => [...d.querySelectorAll('*')].some((h) => h.getBoundingClientRect().right > d.getBoundingClientRect().right + 0.5));
    return { fichas: fichas.length, documentos: documentos.length,
             salen: [...salidas, ...cortas].map((e) => `«${((e.dataset.rotulo ?? '') + ' ' + e.textContent).trim().replace(/\s+/g, ' ').slice(0, 30)}»`) };
  };
  for (const [rol, fase, ancho, letra, rutas] of [
    ['Participante', 'Votación', 390, 'normal', ['panel', 'votar', 'auditoria']],
    ['Anfitrión', 'Registro', 414, 'normal', ['panel-anfitrion', 'permisos']],
    ['Gestor', 'Verificación', 360, 'normal', ['verificacion']],
    ['Participante', 'Clasificación', 320, 'muy-grande', ['auditoria#participantes', 'auditoria#contribuciones', 'auditoria#comparaciones', 'auditoria#referentes', 'auditoria#administracion', 'panel']],
    ['Anfitrión', 'Registro', 320, 'muy-grande', ['permisos']],
    ['Gestor', 'Clasificación', 320, 'muy-grande', ['panel-gestor']],
    ['Anfitrión', 'Clasificación', 320, 'muy-grande', ['panel-anfitrion']]
  ]) {
    const p = await nuevaSesion({ viewport: { width: ancho, height: 800 } });
    await letraDeLaCasa(p, letra);
    await entrar(p, rol, fase);
    for (const ruta of rutas) {
      await p.goto(URL + '/#/' + ruta); await quieto(p);
      const antes = await mirar(p), hoja = await espaciar(p), con = await mirar(p), f = await p.evaluate(FUERA);
      const nuevos = con.cortados.filter((c) => !antes.cortados.includes(c)), hay = letra === 'normal' || (/^panel/.test(ruta) ? f.documentos === 5 : f.fichas > 0);
      ok(con.pagina <= con.ventana && con.abajo <= con.ventana && nuevos.length === 0 && con.pisados.length === 0 && f.salen.length === 0 && hay,
         `${rol} en ${fase}, /${ruta} a ${ancho} px${letra === 'normal' ? '' : ' con la letra muy grande'} y el espaciado: ni la página se desplaza (${con.pagina} px), ni la navegación de abajo se sale (acaba en ${con.abajo}), ni nada de sus ${f.fichas} fichas ni de sus ${f.documentos} filas de documentos, ni se corta un texto, ni pisa a otro`
         + (nuevos.length ? '; cortados: ' + nuevos.slice(0, 4).join(', ') : '') + (con.pisados.length ? '; pisa: ' + con.pisados.slice(0, 3).join(', ') : '')
         + (f.salen.length ? '; se salen: ' + f.salen.slice(0, 4).join(', ') + (f.salen.length > 4 ? ` y ${f.salen.length - 4} más` : '') : ''));
      // Quitarlo devuelve lo que había. Se quita siempre: cambiar de pantalla
      // no recarga el documento, y la hoja seguiría puesta.
      await hoja.evaluate((e) => e.remove());
      if (antes.rotulos) {
        await hasta(p, rotulados, antes.rotulos, 2000);
        const sin = await mirar(p);
        ok(sin.rotulos === antes.rotulos, `  y al quitarlo, la navegación vuelve a sus ${antes.rotulos} rótulos a la vista (lleva ${sin.rotulos})`);
      }
    }
    await p.close();
  }

  // Y con la letra del navegador a 24 px, a 320 px, lo que no cabe ni partido
  // entre palabras: el acto de «Ahora», que con «Configurar» o «Referentes» se
  // saldría 5 px de la ventana, y la barra apretada, que partida en renglones
  // pegaría la marca al borde de arriba y le cortaría el anillo. Y las casillas
  // del buzón, que parten renglón si no caben: «Enviados» se saldría.
  const abrirConLetra = async (letra, viewport, rol, fase, contrast = 'more') => {
    const p = await nuevaSesion({ viewport });
    await p.emulateMedia({ contrast });
    await letraDelNavegador(p, letra);
    if (rol) await entrar(p, rol, fase);
    return p;
  };
  for (const [rol, fase, ruta] of [['Anfitrión', 'Registro', 'panel-anfitrion'], ['Gestor', 'Clasificación', 'panel']]) {
    const p = await abrirConLetra(24, { width: 320, height: 640 }, rol, fase, 'no-preference');
    if (rol === 'Gestor') { await p.getByRole('button', { name: /^Cambiar al modo participación/ }).first().click(); await quieto(p); }
    await p.goto(URL + '/#/' + ruta); await quieto(p);
    await espaciar(p);
    const con = await mirar(p);
    const acto = await p.locator('[data-siguiente-paso]').evaluate((e) => {
      const r = e.getBoundingClientRect(), caja = e.closest('[data-ahora]').getBoundingClientRect();
      return { texto: e.textContent.trim().replace(/\s+/g, ' '), dentro: r.left >= caja.left - 0.5 && r.right <= caja.right + 0.5, derecha: Math.round(r.right) };
    });
    await p.keyboard.press('Shift');
    await p.getByRole('button', { name: 'Saltar al contenido' }).focus();
    await p.keyboard.press('Tab');
    const marca = await p.evaluate(() => {
      const e = document.activeElement;
      return { es: !!e?.hasAttribute('data-logotipo'), arriba: Math.round(e.getBoundingClientRect().top), renglones: document.querySelector('[data-barra]').getBoundingClientRect().height > 100 };
    });
    const recortes = await p.evaluate(anillosRecortados, { todo: false });
    ok(con.pagina <= con.ventana && acto.dentro && marca.es && marca.renglones && recortes.length === 0,
       `${rol}, /${ruta} a 320 px con la letra del navegador a 24 px y el espaciado: «${acto.texto}» cabe en su tarjeta (hasta ${acto.derecha} px) sin desplazar la página (${con.pagina} px),`
       + ` y con la barra en renglones, la marca, enfocada, deja su anillo entero (a ${marca.arriba} px del borde)` + (recortes.length ? `; no: ${recortes.join(', ')}` : ''));
    if (rol === 'Anfitrión') {
      await p.goto(URL + '/#/comunicacion'); await quieto(p);
      const buzon = await mirar(p);
      const casillas = await p.locator('[aria-label="Qué mensajes ver"] button').evaluateAll((botones) => botones.map((e) => {
        const r = e.getBoundingClientRect();
        return { texto: e.textContent.trim().replace(/\s+/g, ' '), derecha: Math.round(r.right), arriba: Math.round(r.top) };
      }));
      ok(casillas.length === 2 && casillas.every((c) => c.derecha <= buzon.ventana) && casillas[1].arriba > casillas[0].arriba && buzon.pagina <= buzon.ventana,
         `  y las dos casillas del buzón caben, una bajo otra, sin desplazar la página (${buzon.pagina} px): ${casillas.map((c) => `«${c.texto}» hasta ${c.derecha} px`).join(', ')}`);
    }
    await p.close();
  }

  // Y con la letra del navegador a 28 px y más contraste. A 320 × 256: la
  // portada, cuyos enlaces ensancharían la página 81 px, y la cola de la
  // Verificación en fichas, donde «Esperando» y «Declinar» se saldrían de la
  // ficha con el número al lado, que por eso va encima. Con la letra a 36 px ni
  // eso basta, y lo que no cabe se parte dentro de su palabra. A 320 px con la
  // letra a 24 px, la pestaña «Registro administrativo», más ancha que su fila,
  // que parte renglón. Y a 1400 px, con más contraste y sin él, el anillo de la
  // cabecera «#», que perdería su esquina en la del marco.
  {
    const p = await abrirConLetra(28, { width: 320, height: 256 });
    await p.goto(URL + '/#/'); await quieto(p);
    await espaciar(p);
    const con = await mirar(p);
    // Los enlaces de la barra pública, que envuelve a su `nav`: los que se
    // pintan, en su orden. Sin ninguno, `Math.max()` daría -Infinity y la
    // comparación se cumpliría sin medir nada.
    const enlaces = await p.evaluate(() => [...document.querySelectorAll('[data-barra] a')].map((a) => a.getBoundingClientRect())
      .filter((r) => r.width > 0).map((r) => ({ arriba: Math.round(r.top), abajo: Math.round(r.bottom), derecha: Math.round(r.right) })));
    const acaba = Math.max(...enlaces.map((e) => e.derecha));
    const apilados = enlaces.every((e, i) => i === 0 || e.arriba >= enlaces[i - 1].abajo - 1);
    ok(enlaces.length >= 2 && apilados && con.pagina <= con.ventana && acaba <= con.ventana,
       `la portada, a 320 × 256 con la letra del navegador a 28 px y el espaciado: sus ${enlaces.length} enlaces caben, uno bajo otro${apilados ? '' : ' (no: se montan)'} (acaban en ${acaba} px), sin desplazar la página (${con.pagina} px)`);
    await p.close();
  }
  const enLaCola = async (letra) => {
    const p = await abrirConLetra(letra, { width: 320, height: 256 }, 'Anfitrión', 'Publicación');
    await p.goto(URL + '/#/verificacion'); await quieto(p);
    await espaciar(p);
    const malos = [];
    const enfocables = p.locator('.tabla-en-fichas tbody :is(button, [tabindex="0"])');
    const total = await enfocables.count();
    await p.keyboard.press('Shift');
    for (let i = 0; i < total; i++) {
      await enfocables.nth(i).focus();
      const m = await p.evaluate(() => {
        const e = document.activeElement, r = e.getBoundingClientRect(), ficha = e.closest('tr').getBoundingClientRect();
        return { nombre: e.getAttribute('aria-label') || e.textContent.trim(), dentro: r.left >= ficha.left - 0.5 && r.right <= ficha.right + 0.5 };
      });
      const recortes = await p.evaluate(anillosRecortados, { todo: false });
      if (!m.dentro || recortes.length) malos.push(`«${m.nombre}»${m.dentro ? '' : ' se sale de su ficha'}${recortes.length ? ', ' + recortes.join(', ') : ''}`);
    }
    const sitio = await p.evaluate(() => {
      const td = document.querySelector('.tabla-en-fichas tbody tr td:nth-child(2)');
      return Math.round(td.getBoundingClientRect().width / parseFloat(getComputedStyle(document.documentElement).fontSize) * 10) / 10;
    });
    await p.close();
    return { total, malos, sitio };
  };
  {
    const a28 = await enLaCola(28);
    ok(a28.total > 10 && a28.malos.length === 0 && a28.sitio >= 6,
       `la cola de la Verificación, a 320 × 256 con la letra del navegador a 28 px y el espaciado: con el número encima, a lo de cada ficha le quedan ${String(a28.sitio).replace('.', ',')}rem, y sus ${a28.total} botones y pistas caben en ella, con su anillo entero`
       + (a28.malos.length ? `; no: ${a28.malos.join('; ')}` : ''));
    const a36 = await enLaCola(36);
    ok(a36.total > 10 && a36.malos.length === 0,
       `  y con la letra a 36 px, lo que no cabe parte dentro de su palabra y no sale de su ficha` + (a36.malos.length ? `; no: ${a36.malos.join('; ')}` : ''));
  }
  {
    const p = await abrirConLetra(24, { width: 320, height: 640 }, 'Participante', 'Clasificación');
    await p.goto(URL + '/#/auditoria#comparaciones'); await quieto(p);
    await espaciar(p);
    const pestana = p.locator('app-pestanas a', { hasText: 'Registro administrativo' });
    await p.keyboard.press('Shift'); await pestana.focus(); await dosFotogramas(p);
    const m = await pestana.evaluate((e) => {
      const r = e.getBoundingClientRect(), fila = e.closest('[appbarrapestanas]'), f = fila.getBoundingClientRect(), s = getComputedStyle(fila);
      return { ancho: Math.round(r.width), fila: Math.round(f.width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)),
               dentro: r.left >= f.left + parseFloat(s.paddingLeft) - 0.5 && r.right <= f.right - parseFloat(s.paddingRight) + 0.5,
               renglones: (() => { const rango = document.createRange(); rango.selectNodeContents(e); return new Set([...rango.getClientRects()].map((q) => Math.round(q.top))).size; })() };
    });
    const recortes = await p.evaluate(anillosRecortados, { todo: false });
    ok(m.dentro && m.renglones >= 2 && recortes.length === 0,
       `en Transparencia, a 320 px con la letra del navegador a 24 px y el espaciado, «Registro administrativo» ${m.renglones >= 2 ? `parte en ${m.renglones} renglones` : 'no parte'} y cabe en su fila (${m.ancho} px de ${m.fila}), con su anillo entero` + (recortes.length ? `; no: ${recortes.join(', ')}` : ''));
    await p.close();
  }
  {
    const malos = [];
    let vistas = 0;
    for (const contrast of ['more', 'no-preference']) for (const [rol, fase, ruta] of [['Anfitrión', 'Votación', 'permisos'], ['Participante', 'Registro', 'comunicacion#tecnicos']]) {
      const p = await abrirConLetra(28, { width: 1400, height: 1000 }, rol, fase);
      await p.emulateMedia({ contrast });
      await p.goto(URL + '/#/' + ruta); await quieto(p);
      await p.keyboard.press('Shift');
      const cabeceras = p.locator('.marco-tabla[data-cabe] th.pista[aria-label="Número de fila"]');
      const n = await cabeceras.count();
      vistas += n;
      for (let i = 0; i < n; i++) {
        await cabeceras.nth(i).focus();
        const recortes = await p.evaluate(anillosRecortados, { todo: false });
        if (recortes.length) malos.push(`#/${ruta}${contrast === 'more' ? ' con más contraste' : ''}: ${recortes.join(', ')}`);
      }
      await p.close();
    }
    ok(vistas >= 6 && malos.length === 0, `a 1400 px con la letra del navegador a 28 px, con más contraste y sin él, el anillo de las ${vistas / 2} cabeceras «#» de Permisos y Comunicación cabe en la esquina de su marco` + (malos.length ? `; no: ${malos.join('; ')}` : ''));
  }
  // Y la metodología con la letra del navegador a 28 px y el espaciado: la
  // tabla del suavizado, que en fila pide 14,9rem, desplazaría la página de
  // lado a 390 px, y los botones de la calculadora se saldrían de su recuadro
  // (a 320 px, también de la página). La tabla va en fichas, y los botones se
  // estrechan sin bajar de los 24 px de WCAG 2.5.8. A 320 px con la letra a 16,
  // la tabla sigue en fila.
  {
    const metodologia = async (letra, viewport, espaciado) => {
      const p = await abrirConLetra(letra, viewport);
      await p.goto(URL + '/#/metodologia'); await quieto(p);
      if (espaciado) await espaciar(p);
      const m = await p.evaluate(() => {
        const tabla = document.querySelector('main figure[data-suavizado] table'), marco = tabla.parentElement.getBoundingClientRect();
        const fuera = [...tabla.querySelectorAll('tbody td')].filter((td) => {
          const r = td.getBoundingClientRect();
          return r.left < marco.left - 0.5 || r.right > marco.right + 0.5 || td.scrollWidth > td.clientWidth + 1;
        }).map((td) => td.textContent.trim());
        const enFila = [...tabla.querySelectorAll('tbody tr')].every((tr) => new Set([...tr.children].map((td) => Math.round(td.getBoundingClientRect().top))).size === 1);
        const botones = [...document.querySelectorAll('[data-calculadora] .rounded-control')].flatMap((caja) => {
          const c = caja.getBoundingClientRect();
          return [...caja.querySelectorAll('button, [data-contador]')].filter((b) => {
            const r = b.getBoundingClientRect();
            return r.left < c.left || r.right > c.right || r.width < 24;
          }).map((b) => `«${b.getAttribute('aria-label') || b.textContent.trim()}» (${Math.round(b.getBoundingClientRect().width)} px)`);
        });
        return { pagina: document.documentElement.scrollWidth, ventana: document.documentElement.clientWidth, fuera, enFila, botones };
      });
      await p.close();
      return m;
    };
    for (const ancho of [390, 320]) {
      const m = await metodologia(28, { width: ancho, height: 844 }, true);
      ok(m.pagina <= m.ventana && !m.enFila && !m.fuera.length && !m.botones.length,
         `la metodología, a ${ancho} px con la letra del navegador a 28 px y el espaciado: la tabla del suavizado ${m.enFila ? 'sigue en fila' : 'va en fichas'}`
         + `${m.fuera.length ? `, con ${m.fuera.join(', ')} fuera` : ''}, los botones de la calculadora caben en su recuadro${m.botones.length ? ` (no: ${m.botones.join(', ')})` : ''} y la página mide ${m.pagina} px`);
    }
    const m = await metodologia(16, { width: 320, height: 640 }, false);
    ok(m.pagina <= m.ventana && m.enFila && !m.fuera.length && !m.botones.length,
       `  y a 320 px con la letra a 16, la tabla ${m.enFila ? 'sigue' : 'no va'} en fila, con sus cuatro columnas`);
  }

  // Y a 320 px con la letra del navegador a 32 px, el doble de la de fábrica,
  // y el espaciado, se saldrían:
  //   - en la Transparencia, «Descargar .csv» de su tarjeta y «Mostrar más» de
  //     la página;
  //   - en el Inicio del Gestor, el cambio de modo, de la página, y las
  //     opciones del selector de comicios, de su menú;
  //   - en el servicio, la cifra de un término del precio, de su celda, que la
  //     cortaría.
  // Los botones se parten dentro de su palabra si no caben ni solos, y la cifra
  // encoge (con la letra de fábrica, mide lo que un título pequeño). Ni la fase
  // de una opción del selector asoma de ella: la chapa no encoge, y se saldría
  // sin ensancharla. Y el directorio de un grupo en que no hay nadie más, sin
  // sobres que pulsar, se deja enfocar mientras desborda; el de los Técnicos,
  // con los suyos, no.
  {
    const g = await abrirConLetra(32, { width: 320, height: 640 }, 'Gestor', 'Votación');
    const malos = [], vistos = [];
    const mirarAqui = async (donde) => {
      await asentado(g, 300);
      const mal = await salen(g);
      vistos.push(donde);
      if (mal.length) malos.push(`${donde}: ${mal.join('; ')}`);
    };
    await g.goto(URL + '/#/auditoria#participantes'); await quieto(g);
    await espaciar(g);
    await mirarAqui('el censo');
    await g.goto(URL + '/#/auditoria#administracion'); await quieto(g);
    const conMas = await g.getByRole('button', { name: /^Mostrar más/ }).count();
    await mirarAqui('el registro administrativo');
    await g.goto(URL + '/#/panel-gestor'); await quieto(g);
    await mirarAqui('el Inicio del Gestor');
    await g.getByRole('button', { name: 'Comicios de la casa' }).click();
    await mirarAqui('su selector de comicios, abierto');
    await g.close();
    ok(conMas === 1 && vistos.length === 4 && malos.length === 0,
       `a 320 px con la letra del navegador a 32 px y el espaciado, ningún control ni chapa se sale de su recuadro ni de la página en ${vistos.join(', ')}` + (malos.length ? `; no: ${malos.join(' — ')}` : ''));

    const terminos = async (letra) => {
      const p = await abrirConLetra(letra, { width: 320, height: 640 }, 'Propietario');
      await p.goto(URL + '/#/servicio'); await quieto(p);
      await p.getByRole('combobox', { name: 'Moneda en la que se factura el servicio' }).selectOption('VES');
      if (letra > 16) await espaciar(p);
      const vistas = [];
      for (const ancho of [320, 390, 1024]) {
        await p.setViewportSize({ width: ancho, height: 640 }); await asentado(p, 300);
        vistas.push({ ancho, ...await p.evaluate(() => {
          const rejilla = document.querySelector('[data-terminos]'), raiz = parseFloat(getComputedStyle(document.documentElement).fontSize);
          const celdas = [...rejilla.children].map((d) => {
            const v = d.querySelector('.cifra-de-termino'), r = v.getBoundingClientRect(), c = d.getBoundingClientRect(), s = getComputedStyle(d);
            return { cifra: v.textContent.trim(), letra: parseFloat(getComputedStyle(v).fontSize) / raiz,
                     fuera: r.left < c.left + parseFloat(s.paddingLeft) - 0.5 || r.right > c.right - parseFloat(s.paddingRight) + 0.5 };
          });
          return { cortada: rejilla.scrollWidth > rejilla.clientWidth + 1, celdas };
        }) });
      }
      await p.close();
      return vistas;
    };
    const a32 = await terminos(32);
    const mal32 = a32.filter((v) => v.cortada || v.celdas.some((c) => c.fuera));
    const precio = a32[0].celdas.find((c) => /VES/.test(c.cifra));
    ok(!!precio && mal32.length === 0,
       `  ni la cifra de un término del precio sale de su celda, a 320, 390 y 1024 px: «${precio?.cifra}», a 320, con ${String(Math.round((precio?.letra ?? 0) * 100) / 100).replace('.', ',')}rem de letra`
       + (mal32.length ? `; no, a ${mal32.map((v) => `${v.ancho} px: ${v.celdas.filter((c) => c.fuera).map((c) => `«${c.cifra}»`).join(', ') || 'la rejilla, cortada'}`).join('; ')}` : ''));
    const a16 = await terminos(16);
    const encogidas = a16.flatMap((v) => v.celdas.filter((c) => Math.abs(c.letra - 1.375) > 0.01).map((c) => `«${c.cifra}» a ${v.ancho} px`));
    ok(encogidas.length === 0 && a16.every((v) => !v.cortada && v.celdas.every((c) => !c.fuera)),
       '  y con la letra de fábrica, cada cifra lleva la de un título pequeño (1,375rem), entera en su celda' + (encogidas.length ? `; no: ${encogidas.join(', ')}` : ''));

    const d = await abrirConLetra(32, { width: 320, height: 640 }, 'Gestor', 'Verificación');
    await d.goto(URL + '/#/comunicacion#gestores'); await quieto(d);
    await espaciar(d);
    const carril = () => d.evaluate(() => {
      const m = document.querySelector('main .marco-tabla');
      return { desborda: m.scrollWidth > m.clientWidth + 1, sobres: m.querySelectorAll('button').length, tab: m.tabIndex, rol: m.getAttribute('role'), nombre: m.getAttribute('aria-label') };
    });
    const solo = await carril();
    await d.goto(URL + '/#/comunicacion#tecnicos'); await quieto(d);
    const tecnicos = await carril();
    await d.close();
    ok(solo.desborda && solo.sobres === 0 && solo.tab === 0 && solo.rol === 'region' && solo.nombre === 'Tabla del directorio'
       && tecnicos.desborda && tecnicos.sobres > 0 && tecnicos.tab === -1 && !tecnicos.rol,
       `  y el directorio de los Gestores, donde no hay nadie más, ${solo.desborda ? 'desborda' : 'no desborda'} sin sobres y ${solo.tab === 0 ? `se deja enfocar como «${solo.nombre}»` : 'no se deja enfocar'}; el de los Técnicos, ${tecnicos.desborda ? 'que desborda' : 'que no desborda'} con ${tecnicos.sobres} ${tecnicos.sobres === 1 ? 'sobre' : 'sobres'}, ${tecnicos.tab === 0 ? 'también' : 'no'}`);
  }

  // Y con la misma letra y el espaciado, a 320 px y en un comicio concluido,
  // se saldrían:
  //   - de su recuadro o de la página: la cruz del acceso, chapas, filtros, los
  //     datos de un sello, cifras, la flecha de una pregunta de la ayuda, y el
  //     buscador y el pie del manual;
  //   - de su fila: lo elegido en los pasos del acceso y la fase de un comicio
  //     en la lista del Inicio.
  // Y con la letra del navegador a 24 px y la muy grande, el «+7» del día de
  // la DEMO quedaría bajo el botón de cerrar. La cruz baja a la derecha, y la
  // tecla del buscador sigue dentro de su campo.
  {
    const malos = [], vistos = [];
    const apuntar = (donde, mal) => { vistos.push(donde); if (mal.length) malos.push(`${donde}: ${mal.join('; ')}`); };
    const v = await abrirConLetra(32, { width: 320, height: 640 });
    await v.goto(URL + '/#/login'); await quieto(v);
    await espaciar(v);
    const acceso = [];
    for (const [paso, boton] of [['al llegar', null], ['con el rol elegido', /^Participante/], ['con la fase elegida', /^Verificación/]]) {
      if (boton) { await v.getByRole('button', { name: boton }).first().click(); await asentado(v, 400); }
      const aLaDerecha = await v.evaluate(() => {
        const cruz = document.querySelector('a[aria-label="Volver a la portada"]');
        return cruz.getBoundingClientRect().right >= cruz.parentElement.getBoundingClientRect().right;
      });
      acceso.push(...[...await salen(v, 'body'), ...(aLaDerecha ? [] : ['la cruz no va a la derecha'])].map((m) => `${paso}, ${m}`));
    }
    apuntar('el acceso', acceso);
    const pasos = await v.locator('ol[aria-label="Pasos del acceso"] li').allInnerTexts();
    await v.close();

    // La lista del Inicio, en un comicio que aún coteja: el concluido es el
    // único de su casa.
    const q = await abrirConLetra(32, { width: 320, height: 256 }, 'Anfitrión', 'Verificación');
    await q.goto(URL + '/#/panel-anfitrion'); await quieto(q);
    await espaciar(q);
    const filas = await q.locator('button.fila-comicio .chapa').count();
    apuntar('el Inicio', await salen(q));
    await q.close();

    const p = await abrirConLetra(32, { width: 320, height: 640 }, 'Anfitrión', 'Clasificación');
    let hoja = null;
    const mirar = async (ruta, donde) => {
      await p.goto(URL + ruta); await quieto(p);
      hoja ??= await espaciar(p);
      if (ruta.startsWith('/#/manual/')) await p.locator('.pie-manual').waitFor();
      await dosFotogramas(p);
      apuntar(donde, await salen(p));
    };
    await mirar('/#/verificacion', 'la Verificación');
    const conChapa = await p.getByText('Despejada', { exact: true }).count();
    await mirar('/#/permisos', 'Permisos');
    const roles = await p.evaluate(() => [...document.querySelectorAll('.tabla-en-fichas td .lista')].map((l) => {
      const r = l.getBoundingClientRect(), c = l.closest('td').getBoundingClientRect();
      return r.left < c.left - 1 || r.right > c.right + 1 ? `«${l.querySelector('select').getAttribute('aria-label')}», ${Math.round(r.right - c.right)} px` : '';
    }));
    await mirar('/#/auditoria#referentes', 'los Referentes');
    await mirar('/#/auditoria?duelos=1#comparaciones', 'las Comparaciones');
    await mirar('/#/publicar', 'la contribución propia');
    await mirar('/#/ayuda', 'la ayuda');
    await mirar('/#/manual/participante', 'el manual');
    const tecla = await p.evaluate(() => {
      const t = document.querySelector('.buscar-manual .atajo').getBoundingClientRect(), c = document.querySelector('.buscar-manual input').getBoundingClientRect();
      return t.width > 0 && t.left >= c.left && t.right <= c.right && t.top >= c.top - 1 && t.bottom <= c.bottom + 1;
    });
    await p.locator('header button', { hasText: 'Día de la' }).first().click(); await asentado(p, 500);
    const tapados = await p.evaluate(() => [...document.querySelectorAll('[data-mover]')].filter((b) => {
      const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return e !== b && !b.contains(e);
    }).map((b) => `«${b.textContent.trim()}»`));
    const conDia = await p.locator('[data-mover]').count();
    await p.close();
    const fuera = roles.filter(Boolean);
    const elegido = pasos.join(' ').replace(/\s+/g, ' ');
    ok(conChapa === 1 && /Participante/.test(elegido) && /Verificación/.test(elegido) && filas > 1 && roles.length > 0 && !fuera.length && tecla && conDia === 4 && !tapados.length && vistos.length === 9 && !malos.length,
       `  y en un comicio concluido, ni la cruz del acceso o lo elegido en sus pasos («${elegido}»), ni la fase de un comicio en la lista del Inicio (${filas}, en Verificación), ni la chapa de la cola despejada, ni un filtro o el rol de Permisos (${roles.length} en ficha), ni los datos de un sello o una regla de su libro, ni las cifras o la chapa de la contribución propia, ni la flecha de una pregunta, ni el buscador o el pie del manual se salen de su recuadro ni de la página, en ${vistos.join(', ')}; la tecla del buscador ${tecla ? 'sigue' : 'no sigue'} dentro de su campo, y ningún botón del día de la DEMO queda bajo otro`
       + (fuera.length ? `; el rol se sale de su ficha: ${fuera.join(', ')}` : '') + (tapados.length ? `; tapados: ${tapados.join(', ')}` : '') + (malos.length ? `; no: ${malos.join(' — ')}` : ''));
  }

  // Y las pantallas que recorren las demás comprobaciones (`PANTALLAS`), con
  // lo que se abre en ellas, y la puerta de un comicio en Registro, que enseña
  // la clave de alta: a 320 px, con la letra del navegador a 24 px, la «Muy
  // grande» de Chrome, y a 28 px con el espaciado, ninguna se desplaza de lado
  // ni deja nada fuera de su recuadro. Si no se partieran, los botones de
  // escribir la clave y el código, con su punto, se saldrían de su recuadro, y
  // Comunicación, el redactor, la configuración del comicio y Servicio se
  // desplazarían de lado.
  {
    const CASOS = [...PANTALLAS, [null, null, ['/#/login'], [/^Participante/, /^Registro$/]]];
    const malas = [];
    let vistas = 0;
    for (const [letra, espaciado] of [[24, false], [28, true]]) {
      for (const [rol, fase, rutas, botones = []] of CASOS) {
        const p = await abrirConLetra(letra, { width: 320, height: 640 }, rol, fase);
        for (const ruta of rutas) {
          await p.goto(URL + ruta); await quieto(p);
          const hoja = espaciado ? await p.addStyleTag({ content: ESPACIADO }) : null;
          for (const boton of botones) { await p.getByRole('button', { name: boton }).first().click(); await asentado(p, 400); }
          await dosFotogramas(p);
          const mal = await salen(p, 'body');
          vistas++;
          if (mal.length) malas.push(`${rol ?? 'fuera'} ${ruta}${botones.length ? ' tras pulsar' : ''}, a ${letra} px${espaciado ? ' con el espaciado' : ''}: ${mal.join('; ')}`);
          await hoja?.evaluate((e) => e.remove());
        }
        await p.close();
      }
    }
    ok(vistas > 40 && !malas.length, `  y en las ${vistas} vistas de las pantallas compartidas y la puerta del Registro, a 320 px con la letra a 24 px y a 28 con el espaciado, nada se sale de su recuadro ni desplaza la página`
       + (malas.length ? `; no: ${malas.join(' — ')}` : ''));
  }

  // Y el calendario de un despliegue, en un teléfono en
  // Antarctica/DumontDUrville con la letra grande, la del navegador a 28 px y
  // el espaciado: el nombre del lugar no se parte entre palabras, y entero, la
  // casilla que confirma se saldría de su grupo y ensancharía la página 21 px.
  // No pasa del formulario: el lugar se parte dentro de su nombre.
  {
    const p = await nuevaSesion({ viewport: { width: 320, height: 844 }, huso: 'Antarctica/DumontDUrville' });
    await letraDelNavegador(p, 28);
    await entrar(p, 'Técnico');
    await letraDeLaCasa(p, 'grande');
    await p.goto(URL + '/#/espacios'); await quieto(p);
    await espaciar(p);
    const m = await p.evaluate(() => {
      const grupo = document.querySelector('app-calendario-convocatoria fieldset'), formulario = grupo.closest('form').getBoundingClientRect();
      const casilla = grupo.querySelector('label:has(input[type="checkbox"])'), rango = document.createRange();
      if (casilla) rango.selectNodeContents(casilla);
      return { zona: document.querySelector('app-calendario-convocatoria input[list]').value, raiz: getComputedStyle(document.documentElement).fontSize,
        grupo: Math.round(grupo.getBoundingClientRect().right), formulario: Math.round(formulario.right),
        casilla: casilla ? Math.round(Math.max(...[...rango.getClientRects()].map((q) => q.right))) : null };
    });
    const asoman = await salen(p);
    await p.close();
    ok(m.zona === 'Antarctica/DumontDUrville' && m.raiz === '31.5px' && m.casilla !== null && m.grupo <= m.formulario && m.casilla <= m.formulario && !asoman.length,
       `el calendario de un despliegue en Antarctica/DumontDUrville, a 320 px con la letra grande, la del navegador a 28 px y el espaciado, no pasa del formulario (acaba en ${m.grupo} px, la casilla de confirmar en ${m.casilla}, y el formulario en ${m.formulario}) ni desplaza la página`
       + (asoman.length ? `; asoman: ${asoman.join('; ')}` : ''));
  }

  // Y en el escritorio: a 1024 px, los destinos del Anfitrión, la chapa del
  // día y la cuenta piden 1146 px o más con el espaciado, según el día de la
  // semana, y la barra se saldría 90 px. Si no caben, van abajo hasta que la
  // ventana les dé lo que pidieron; sin el espaciado, vuelven arriba.
  {
    const p = await ir('Anfitrión', 'Registro', '/#/permisos', { viewport: { width: 1024, height: 700 } });
    const barra = () => p.evaluate(() => {
      const b = document.querySelector('[data-barra]');
      return { ventana: document.documentElement.clientWidth, pagina: document.documentElement.scrollWidth,
               acaba: Math.round(Math.max(...[...b.children].map((e) => e.getBoundingClientRect().right))),
               arriba: !!b.querySelector('nav'), abajo: !!document.querySelector('.navegacion-inferior') };
    });
    const enLaBarra = (si) => !!document.querySelector('[data-barra] nav') === si && !document.querySelector('.navegacion-inferior') === si;
    const dice = (b) => `${b.arriba ? 'arriba' : 'no arriba'}, ${b.abajo ? 'abajo' : 'no abajo'}; la página mide ${b.pagina} px y la barra acaba en ${b.acaba}`;
    const sin = await barra();
    const hoja = await p.addStyleTag({ content: ESPACIADO });
    await hasta(p, enLaBarra, false, 2000);
    const con = await barra();
    ok(sin.arriba && !con.arriba && con.abajo && con.pagina <= con.ventana && con.acaba <= con.ventana,
       `el Anfitrión, a 1024 px con el espaciado: los destinos dejan la barra y van abajo, y nada se sale (${dice(con)})`);
    await alAncho(p, 1100, 700);
    const corta = await barra();
    await p.setViewportSize({ width: 1200, height: 700 });
    await hasta(p, enLaBarra, true, 2000);
    const ancha = await barra();
    ok(!corta.arriba && corta.pagina <= corta.ventana && ancha.arriba && !ancha.abajo && ancha.pagina <= ancha.ventana && ancha.acaba <= ancha.ventana,
       `  a 1100 px siguen abajo (${dice(corta)}), y a 1200, donde caben, vuelven a la barra (${dice(ancha)})`);
    await p.setViewportSize({ width: 1024, height: 700 });
    await hasta(p, enLaBarra, false, 2000);
    await hoja.evaluate((e) => e.remove());
    await hasta(p, enLaBarra, true, 2000);
    const quitado = await barra();
    ok(quitado.arriba && !quitado.abajo && quitado.pagina <= quitado.ventana,
       `  y a 1024 px, al quitar el espaciado, vuelven a la barra (${dice(quitado)})`);
    await p.close();
  }

  // Y la portada, sin sesión, a 320 px y con la letra muy grande, en los tres
  // estados de su duelo: lo que dice cada uno cambia de largo.
  {
    const p = await nuevaSesion({ viewport: { width: 320, height: 800 }, reloj: true });
    await p.goto(URL + '/#/'); await letraDeLaCasa(p, 'muy-grande');
    await espaciar(p);
    for (const [estado, paso] of [['sin elegir', null],
                                  ['con una elegida', () => p.locator('main [data-texto-del-voto]').first().click()],
                                  ['destapada', () => p.clock.runFor(5000)]]) {
      if (paso) { await paso(); await asentado(p, 300); }
      const con = await mirar(p);
      ok(con.pagina <= con.ventana && con.cortados.length === 0 && con.pisados.length === 0,
         `la portada, ${estado}, a 320 px con la letra muy grande y el espaciado: ni la página se desplaza (${con.pagina} px), ni se corta un texto, ni pisa a otro` +
         (con.cortados.length ? ': ' + con.cortados.slice(0, 4).join(', ') : '') + (con.pisados.length ? '; pisa: ' + con.pisados.slice(0, 3).join(', ') : ''));
    }
    await p.close();
  }
}

// ---------------------------------------------------------------------------
console.log('\n— Los avisos por correo son de cada cuenta, no de la pestaña —');
{
  // El interruptor está bajo «En tu cuenta»: lo que elige una cuenta no lo
  // hereda la siguiente en la misma pestaña. Se cierra sesión y se entra con
  // otra, con una recarga en medio.
  const page = await nuevaSesion();
  const avisos = () => page.getByRole('switch', { name: 'Notificaciones por correo' });
  const encendidos = async () => (await avisos().getAttribute('aria-checked')) === 'true';
  // El interruptor cambia su `aria-checked`, que la firma de la pantalla no ve:
  // se espera a él.
  const alternar = async () => {
    const antes = await avisos().getAttribute('aria-checked');
    await avisos().click();
    await hasta(page, (a) => document.querySelector('button[aria-label="Notificaciones por correo"]')?.getAttribute('aria-checked') !== a, antes);
  };
  const como = async (rol, fase) => {
    await svc(page, (s) => s.cerrarSesion());
    await volverAEntrar(page, rol, fase);
    await alPerfil(page);
  };
  await entrar(page, 'Anfitrión', 'Votación'); await alPerfil(page);
  ok(await encendidos(), 'la Anfitriona los encuentra encendidos, como vienen');
  // Bajo el interruptor, cuáles, uno a uno: los de su puesto en la casa.
  const recordatorios = () => page.locator('[data-recordatorios] li').allInnerTexts();
  const suyos = await recordatorios();
  ok(suyos.length === 3 && /^Al abrirse el Registro, la Publicación y la Votación/.test(suyos[0]) && /altas que esperan cotejo/.test(suyos[1]),
     `y bajo él dice cuáles, uno a uno: ${suyos.join(' · ')}`);
  await alternar();
  ok(!(await encendidos()), 'y los apaga');
  await como('Gestor', 'Votación');
  ok(await encendidos(), 'la Gestora que entra después en la pestaña tiene los suyos encendidos');
  await como('Técnico');
  ok(await encendidos(), 'y el Técnico, que no es de ninguna casa, también');
  ok(JSON.stringify(await recordatorios()) === JSON.stringify(['Cuando tienes mensajes sin leer.']), '  y a él, solo sus mensajes');
  await alternar(); await recargar(page);
  ok(!(await encendidos()), 'el Técnico apaga los suyos, y siguen apagados tras recargar');
  await como('Anfitrión', 'Votación');
  ok(!(await encendidos()), 'la Anfitriona, de vuelta, encuentra los suyos como los dejó');
  await como('Gestor', 'Votación');
  ok(await encendidos(), 'y la Gestora sigue sin heredar nada de ninguno de los dos');

  // El derecho al olvido borra también la preferencia.
  await como('Participante', 'Registro');
  await alternar();
  const olvido = await svc(page, (s) => {
    const yo = s.miNombre(), casa = s.casaActiva();
    const suya = () => s._avisosApagados().some(c => c.casa === casa && c.nombre === yo);
    const antes = suya();
    return { antes, olvidada: s.ejercerElOlvido() === 'ok', despues: suya() };
  });
  ok(olvido.antes && olvido.olvidada && !olvido.despues,
     'quien ejerce el derecho al olvido no deja su preferencia guardada en la pestaña');
  await page.close();
}

await fin();
