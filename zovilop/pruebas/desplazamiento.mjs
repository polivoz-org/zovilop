// Entre una ruta y la siguiente, la pantalla se apaga y se vuelve a encender
// mirando adonde toca.
//
// El contenido se apaga en cada navegación (`opacity-0` sin transición) y se
// enciende con el destino montado y colocado; la barra de arriba se queda.
//
//   1. Adónde se mira al llegar: Inicio, a la altura en que se dejó; otra
//      ruta, arriba, salvo el documento que se abre por un número, que enseña
//      su fila (`documentos`); con «atrás» o «adelante», donde se estaba.
//
//   2. Que la pantalla se vuelva a encender. Si no, quedaría en blanco, y casi
//      ninguna otra comprobación lo vería: el DOM seguiría ahí, transparente.
//
//   3. Que la primera no se apague: no hay otra que ocultar, y apagada se
//      vería tarde y el navegador no contaría lo que nace transparente. Y que
//      no se vea antes que su barra, que al llegar la empujaría.
import { URL, AXE, infraccionesDeAxe, svc, conColores, abrirNavegador, quieto, asentado, hasta, provocarFallo, retirarProvocados, transicionesAcabadas, ventana, dosFotogramas, desplazamientoAcabado, ESPACIADO, alAncho, letraDeLaCasa, comp, reiniciarLaDemo, FICHERO_DE_TIPOGRAFIA } from './comun.mjs';

const { ok, ir, nuevaSesion, fallos, fin } = await abrirNavegador({ width: 1200, height: 800 });

// `[data-pantalla]` lleva las clases del apagado. Se lee la opacidad calculada,
// no la clase.
const opacidad = (page) => page.evaluate(() =>
  parseFloat(getComputedStyle(document.querySelector('[data-pantalla]')).opacity));

// Espera a que se encienda del todo y devuelve si lo hizo, para que el fallo
// diga la opacidad en que se quedó y no un «Timeout 10000ms exceeded».
const encendida = async (page) => {
  try {
    await page.waitForFunction(() =>
      parseFloat(getComputedStyle(document.querySelector('[data-pantalla]')).opacity) === 1,
      null, { timeout: 10_000 });
    return true;
  } catch {
    return false;
  }
};

// Cuánto se ha bajado la ventana.
const posicion = (page) => page.evaluate(() => Math.round(window.scrollY));

// Irse a Comunicación por la barra, sin desplazar la página, y volver con
// «atrás».
const salirYVolver = async (page) => {
  await page.locator('app-barra-aplicacion, app-navegacion-inferior').getByRole('link', { name: 'Comunicación', exact: true }).first()
    .evaluate((a) => a.click());
  await quieto(page);
  await page.goBack(); await quieto(page);
};

// El manual del Participante en el teléfono, sin movimiento, bajado 1500 px
// desde su séptima sección: un sitio que no es ni el título ni una sección.
const enElManualDelTelefono = async () => {
  const page = await ir('Participante', 'Votación');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(URL + '/#/manual/participante'); await quieto(page);
  await page.locator('nav.indice-manual').getByRole('button').nth(6).click();
  await desplazamientoAcabado(page);
  await page.evaluate(() => window.scrollBy(0, 1500));
  return page;
};

const alturaMaxima = (page) => page.evaluate(() =>
  document.documentElement.scrollHeight - window.innerHeight);

// Lo enfocado, la sección en que está, si asoma a la vista (su principio entre
// lo clavado arriba y abajo, que la página descuenta con su `scroll-padding`) y
// si va clavado, que se ve a cualquier altura.
const loEnfocado = (page) => page.evaluate(() => {
  const a = document.activeElement;
  const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(document.documentElement);
  const r = a.getBoundingClientRect();
  let clavado = false;
  for (let e = a; e; e = e.parentElement) clavado ||= ['sticky', 'fixed'].includes(getComputedStyle(e).position);
  return { etiqueta: a.tagName.toLowerCase(), id: a.id, seccion: a.closest('section[id]')?.id ?? '', clavado,
           texto: a.textContent.trim().replace(/\s+/g, ' ').slice(0, 40),
           seVe: r.height > 0 && r.top >= (parseFloat(scrollPaddingTop) || 0) - 1 && r.top < innerHeight - (parseFloat(scrollPaddingBottom) || 0) };
});

console.log('\n— La primera pantalla nace encendida; las siguientes se apagan —');
{
  // Cada fotograma con la pantalla por debajo de la opacidad entera, desde
  // antes de arrancar, con la dirección en que estaba. Recargar estrena
  // documento, y con él lo que se mira.
  const page = await nuevaSesion();
  await page.addInitScript(() => {
    window.__apagados = [];
    const mirar = () => {
      const c = document.querySelector('[data-pantalla]');
      if (c && parseFloat(getComputedStyle(c).opacity) < 1) window.__apagados.push(location.hash);
      requestAnimationFrame(mirar);
    };
    requestAnimationFrame(mirar);
  });
  await page.goto(URL + '/#/');
  await page.reload(); await quieto(page);
  await ventana(page, 400, 'que la portada, ya pintada, no se apague en ningún fotograma');
  const alAbrir = await page.evaluate(() => window.__apagados.length);
  await page.getByRole('link', { name: 'Manifiesto' }).first().click(); await quieto(page);
  ok(await encendida(page), `el manifiesto se enciende (opacidad ${await opacidad(page)})`);
  const alNavegar = await page.evaluate((antes) => window.__apagados.length - antes, alAbrir);
  ok(alAbrir === 0 && alNavegar > 0,
     `al abrir la portada, la pantalla no se apaga en ningún fotograma (${alAbrir}); al ir de ella al manifiesto, sí, en ${alNavegar}`);
  await page.close();
}

console.log('\n— Y llega entera: al recargar con sesión, la barra no la empuja —');
{
  // Lo que el navegador cuenta como salto de maquetación (CLS), desde antes de
  // arrancar. Al activarse la ruta, el HTML de la pantalla entra antes de que
  // Angular lo complete y pinte la barra: si se viera, bajaría el alto de la
  // barra al llegar esta (94 px en el escritorio, 57 en el teléfono).
  //
  // Solo la barra: las tipografías propias se retienen mientras se mide, como
  // en `respaldo`. Con `font-display: swap`, su llegada también mueve la
  // pantalla, y cuánto depende de la letra del sistema que hace de respaldo:
  // sin retenerlas, el resultado dependería de la máquina. `page.route` desactiva
  // además la caché, así que cada recarga las vuelve a pedir. Y se navega sin
  // esperar a la carga, que esperaría a las retenidas.
  const saltos = [];
  for (const ancho of [1280, 390]) {
    const page = await ir('Participante', 'Publicación');
    await page.setViewportSize({ width: ancho, height: 900 });
    const retenidas = [];
    await page.route(FICHERO_DE_TIPOGRAFIA, (r) => { retenidas.push(r); });
    await page.addInitScript(() => {
      window.__saltos = [];
      // Con lo que se movió en cada uno, para decir qué fue.
      const nombre = (n) => !n ? '?' : n.nodeType === 1 ? n.localName + (n.id ? '#' + n.id : '') : n.parentElement?.localName ?? '#texto';
      new PerformanceObserver((lista) => {
        for (const e of lista.getEntries()) {
          if (e.hadRecentInput) continue;
          window.__saltos.push({ valor: e.value, que: (e.sources ?? []).map((s) =>
            `${nombre(s.node)} ${Math.round(s.currentRect.top - s.previousRect.top)} px`).join(', ') });
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    for (const ruta of ['#/panel', '#/publicar', '#/auditoria']) {
      await page.goto(URL + '/' + ruta, { waitUntil: 'commit' }); await quieto(page);
      await page.reload({ waitUntil: 'commit' }); await quieto(page);
      await ventana(page, 400, 'que, ya pintada, la pantalla recargada no salte cuando llega la barra');
      const { suma, que } = await page.evaluate(() => ({ suma: window.__saltos.reduce((n, s) => n + s.valor, 0),
        que: window.__saltos.map((s) => s.que).filter(Boolean).join('; ') }));
      saltos.push(`${ancho} px ${ruta}: ${suma.toFixed(3)}${que ? ` (${que})` : ''}`);
    }
    ok(retenidas.length > 0, `a ${ancho} px, las tipografías de la casa se retienen mientras se mide (${retenidas.length} peticiones)`);
    await page.close();
  }
  ok(saltos.every((salto) => /: 0\.000$/.test(salto)), `ninguna salta al recargar: ${saltos.join(', ')}`);
}

console.log('\n— Inicio te devuelve donde estabas —');
{
  const page = await ir('Anfitrión', 'Clasificación');
  await quieto(page);
  const panel = page.url().replace(URL, '');
  ok(panel.startsWith('/#/panel'), `se entra en Inicio: ${panel}`);

  // Una altura dentro del recorrido: si no, se mediría el recorte del navegador.
  const tope = await alturaMaxima(page);
  const donde = Math.min(300, Math.max(0, tope - 20));
  ok(donde > 50, `Inicio da para desplazarse (${tope} px de recorrido)`);

  await page.evaluate((y) => window.scrollTo(0, y), donde);
  await dosFotogramas(page);
  ok(await posicion(page) === donde, `se baja a ${donde} px`);

  // Salir a otra ruta y volver.
  await page.goto(URL + '/#/manual/anfitrion'); await quieto(page);
  ok(await encendida(page), `el manual se enciende (opacidad ${await opacidad(page)})`);
  ok(await posicion(page) === 0, 'a un manual se llega arriba del todo, no a la altura que traías');

  await page.goto(URL + panel); await quieto(page);
  ok(await encendida(page), `Inicio se enciende (opacidad ${await opacidad(page)})`);
  const vuelta = await posicion(page);
  ok(Math.abs(vuelta - donde) <= 2, `y al volver a Inicio, otra vez a ${donde} px (está en ${vuelta})`);
  // El foco, en lo primero que se ve: el título queda arriba, fuera de la
  // vista, y el tabulador saltaría desde él.
  const foco = await loEnfocado(page);
  ok(foco.seVe && foco.etiqueta !== 'h1', `con el foco en lo primero que se ve, no en el título de arriba (${foco.etiqueta} «${foco.texto}»)`);
  await page.keyboard.press('Tab');
  await dosFotogramas(page);
  const siguiente = await loEnfocado(page), tras = await posicion(page);
  ok(siguiente.seVe && tras >= donde - 2, `y el tabulador sigue desde ahí, sin subir (${siguiente.etiqueta} «${siguiente.texto}», a ${tras} px)`);

  // El apagado se dispara en cada navegación, y en cada una se enciende.
  for (const ruta of ['/#/auditoria', '/#/manual']) {
    await page.goto(URL + ruta); await quieto(page);
    ok(await encendida(page), `tras ir a ${ruta}, también se enciende (opacidad ${await opacidad(page)})`);
  }
  await page.close();
}

// Con el movimiento reducido, la pantalla llega entera. Si lo que cambia de
// estilo se animara un instante, el Inicio se colocaría a medias (el título
// con la letra heredada, el pie sin la reserva de la navegación de abajo) y
// crecería después bajo el foco, ya puesto en lo que se veía. En el teléfono,
// de vuelta de la sala de publicación, que va sin esa navegación.
console.log('\n— Y con el movimiento reducido, «atrás» deja el foco a la vista —');
{
  const page = await ir('Participante', 'Registro');
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await dosFotogramas(page); await quieto(page);
  const abajo = await alturaMaxima(page);
  await page.evaluate((y) => window.scrollTo(0, y), abajo);
  await dosFotogramas(page);
  await page.locator('nav[aria-label="Principal"] a[href$="/publicar"]').evaluate((a) => a.click());
  await quieto(page);
  const sala = await page.evaluate(() => location.hash);
  await page.goBack(); await quieto(page); await dosFotogramas(page);
  const vuelta = await posicion(page), foco = await loEnfocado(page);
  ok(sala === '#/publicar' && abajo > 300 && Math.abs(vuelta - abajo) <= 2 && foco.seVe && !foco.clavado,
     `de ${sala} al Inicio, otra vez abajo (${vuelta} de ${abajo} px), con el foco a la vista y no bajo la barra (${foco.etiqueta} «${foco.texto}»)`);
  await page.close();
}

// Lo primero que se ve, con un renglón entero: con la letra muy grande y el
// espaciado, a 320 × 640, un párrafo llena la vista y el enlace siguiente asoma
// 3 px sobre la navegación de abajo; el foco no va a él, que está tapado, sino
// a lo que se lee.
console.log('\n— Al volver, el foco no va a lo que apenas asoma sobre la navegación —');
{
  const page = await ir('Anfitrión', 'Registro', '/#/panel-anfitrion');
  await page.setViewportSize({ width: 320, height: 640 });
  await letraDeLaCasa(page, 'muy-grande');
  await page.addStyleTag({ content: ESPACIADO });
  await dosFotogramas(page);
  const enlace = page.getByRole('link', { name: 'Configurar el comicio' });
  const sobreLaNavegacion = (a) => innerHeight - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0) - a.getBoundingClientRect().top;
  const y = Math.round(await page.evaluate(() => scrollY) - await enlace.evaluate(sobreLaNavegacion) + 3);
  await page.evaluate((y) => window.scrollTo(0, y), y); await dosFotogramas(page);
  const asoma = Math.round(await enlace.evaluate(sobreLaNavegacion));
  await page.goto(URL + '/#/manual/anfitrion'); await quieto(page);
  await page.goBack(); await quieto(page); await dosFotogramas(page);
  const vuelta = await posicion(page);
  const foco = await page.evaluate(() => {
    const a = document.activeElement, r = a.getBoundingClientRect();
    const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(document.documentElement);
    const arriba = parseFloat(scrollPaddingTop) || 0, abajo = innerHeight - (parseFloat(scrollPaddingBottom) || 0);
    return { etiqueta: a.tagName.toLowerCase(), texto: a.textContent.trim().replace(/\s+/g, ' ').slice(0, 40),
             aLaVista: Math.round(Math.min(r.bottom, abajo) - Math.max(r.top, arriba)),
             renglon: Math.round(Math.min(r.height, parseFloat(getComputedStyle(a).lineHeight) || 20)) };
  });
  ok(asoma === 3 && Math.abs(vuelta - y) <= 2 && foco.texto !== 'Configurar el comicio' && foco.aLaVista >= foco.renglon,
     `de vuelta a ${vuelta} px (de ${y}), con «Configurar el comicio» asomando ${asoma} px, el foco va a lo que se ve: ${foco.etiqueta} «${foco.texto}», con ${foco.aLaVista} px a la vista`);
  await page.close();
}

// El modo participación y el del puesto son dos Inicios: cada uno vuelve a su
// altura, y el otro no hereda la que se traía. Los clics van sin desplazar la
// página, que es lo que se mide.
console.log('\n— Cambiar de modo no pasa la altura de un Inicio al otro —');
{
  const page = await ir('Anfitrión', 'Clasificación');
  await quieto(page);
  const elegir = async (nombre) => {
    await page.locator('app-menu > button').evaluate((b) => b.click()); await quieto(page);
    await page.locator('app-menu > button + [id]').getByRole('button', { name: nombre }).evaluate((b) => b.click());
    await quieto(page);
    return page.evaluate(() => ({ hash: location.hash, y: Math.round(window.scrollY) }));
  };
  const bajar = async (hasta) => {
    const y = Math.min(hasta, Math.max(0, await alturaMaxima(page) - 20));
    await page.evaluate((y) => window.scrollTo(0, y), y); await dosFotogramas(page);
    return posicion(page);
  };
  const delRol = await bajar(300);
  const participando = await elegir('Cambiar al modo participación');
  ok(delRol > 50 && participando.hash === '#/panel' && participando.y === 0,
     `desde ${delRol} px en el Inicio del Anfitrión, el de quien participa abre arriba (está en ${participando.y})`);
  const enModo = await bajar(120);
  const deVuelta = await elegir('Volver al modo Anfitrión');
  ok(enModo > 50 && deVuelta.hash === '#/panel-anfitrion' && Math.abs(deVuelta.y - delRol) <= 2,
     `y al volver, el del Anfitrión recupera la suya, ${delRol} px, no los ${enModo} del otro (está en ${deVuelta.y})`);
  await page.close();
}

// Con «atrás» y «adelante», cada pantalla vuelve a donde se estaba, no al título
// ni a la sección de la dirección. El manual llega después de entrar: la
// comprobación espera a que exista su sitio.
//
// Los enlaces se pulsan sin desplazar la página (el clic de Playwright lo
// haría) y sin animaciones, para que el salto sea instantáneo.
console.log('\n— «Atrás» y «adelante» devuelven a donde se estaba —');
{
  const pulsar = (enlace) => enlace.evaluate((a) => a.click());
  for (const viewport of [{ width: 390, height: 844 }, { width: 1400, height: 900 }]) {
    const page = await ir('Participante', 'Votación');
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(URL + '/#/manual/participante'); await quieto(page);
    await page.locator('nav.indice-manual').getByRole('button').nth(6).click();
    await hasta(page, () => location.hash.includes('?seccion='));
    const direccion = await page.evaluate(() => location.hash);
    await page.evaluate(() => window.scrollBy(0, 1500));
    const sitio = await posicion(page);
    ok(direccion.includes('?seccion=') && sitio > 3000,
       `${viewport.width} px: se lee el manual a ${sitio} px, más abajo de la sección que nombra la dirección (${direccion})`);

    await pulsar(page.locator('.pie-manual').getByRole('link', { name: 'Centro de ayuda' }));
    await quieto(page);
    ok(await page.evaluate(() => location.hash) === '#/ayuda' && await posicion(page) === 0,
       `${viewport.width} px: un enlace lleva a la ayuda, y se llega arriba del todo`);
    const enLaAyuda = Math.min(600, await alturaMaxima(page) - 20);
    await page.evaluate((y) => window.scrollTo(0, y), enLaAyuda);

    await page.goBack();
    await quieto(page);
    const vuelta = await posicion(page);
    ok(await encendida(page) && Math.abs(vuelta - sitio) <= 2 && await page.evaluate(() => location.hash) === direccion,
       `${viewport.width} px: con «atrás», el manual vuelve a ${sitio} px, y no al título ni a su sección (está en ${vuelta})`);
    // El foco, sin moverla, en lo primero que se ve: ni en la sección de la
    // dirección ni en el título del manual, arriba, fuera de la vista.
    const foco = await loEnfocado(page);
    const seccion = new URLSearchParams(direccion.split('?')[1]).get('seccion');
    ok(foco.seVe && foco.etiqueta !== 'h1' && foco.id !== seccion,
       `${viewport.width} px: y el foco, en lo primero que se ve (${foco.etiqueta} «${foco.texto}»)`);

    await page.goForward();
    await quieto(page);
    const otraVez = await posicion(page);
    ok(await encendida(page) && Math.abs(otraVez - enLaAyuda) <= 2,
       `${viewport.width} px: y con «adelante», la ayuda vuelve a ${enLaAyuda} px (está en ${otraVez})`);
    await page.close();
  }

  // Con la red lenta, el manual llega después de volver. Mientras se espera,
  // la página no baja: su relleno no llega a la altura que se dejó, y bajar lo
  // que da dejaría fuera de la vista el texto de la espera, y con él el foco.
  // Al llegar, a su sitio, con el foco en lo primero que se ve. El documento
  // se retiene hasta mirar; la espera no se da por quieta.
  {
    const page = await ir('Participante', 'Votación');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(URL + '/#/manual/participante'); await quieto(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await dosFotogramas(page);
    const sitio = await posicion(page);
    await pulsar(page.locator('.pie-manual').getByRole('link', { name: 'Centro de ayuda' }));
    await quieto(page);
    let soltar;
    await page.route(/manuales\/participante\.md$/, (ruta) => { soltar = () => ruta.continue(); });
    await page.goBack();
    await hasta(page, () => document.querySelector('main[aria-busy="true"]'));
    await ventana(page, 300, 'mientras vuelve el manual, la página no baja');
    const espera = await page.evaluate(() => {
      const p = [...document.querySelectorAll('main p')].find((e) => /Abriendo el manual/.test(e.textContent));
      const r = p?.getBoundingClientRect(), f = document.activeElement;
      return { y: Math.round(scrollY), seVe: !!r && r.top >= 0 && r.bottom <= innerHeight,
               foco: f?.tagName.toLowerCase(), arriba: Math.round(f?.getBoundingClientRect().top ?? -1) };
    });
    ok(sitio > 3000 && espera.y === 0 && espera.seVe && espera.foco === 'h1' && espera.arriba >= 0,
       `con la red lenta, mientras vuelve el manual dejado a ${sitio} px la página no baja (está en ${espera.y}) y se ve la espera, con el foco en su título (${espera.foco}, a ${espera.arriba} px)`);
    soltar?.();
    await quieto(page);
    const vuelta = await posicion(page);
    const foco = await loEnfocado(page);
    ok(Math.abs(vuelta - sitio) <= 2 && foco.seVe && foco.etiqueta !== 'h1',
       `  y al llegar, a su sitio (${vuelta} px), con el foco en lo primero que se ve (${foco.etiqueta} «${foco.texto}»)`);
    await page.unroute(/manuales\/participante\.md$/);
    await page.close();
  }

  // También usan fragmento la configuración del comicio, el marco del servicio,
  // al que el Inicio de la Dirección lleva por el suyo, la ayuda, donde
  // Transparencia manda a «A quién acudir», y el perfil, donde la sala de
  // publicación cerrada manda al derecho al olvido: al volver, no se salta a
  // él.
  for (const [rol, fase, ruta, seccion, pantalla, tramo] of [['Anfitrión', 'Registro', '/#/espacio#ambito', 'Ámbito', 'la configuración', 200],
    ['Propietario', null, '/#/servicio#precio', 'Precio', 'el marco', 100],
    ['Anfitrión', 'Clasificación', '/#/ayuda#recurso', 'A quién acudir', 'la ayuda', 200],
    ['Participante', 'Clasificación', '/#/mi-perfil#derecho-al-olvido', 'Derecho al olvido', 'el perfil', 100]]) {
    const page = await ir(rol, fase);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(URL + ruta); await quieto(page);
    // La sección del fragmento queda abajo: se espera a haber bajado.
    await hasta(page, () => scrollY > 200);
    const enLaSeccion = await posicion(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const sitio = await posicion(page);
    ok(enLaSeccion > 200 && sitio > enLaSeccion + tramo, `se llega a «${seccion}» (${enLaSeccion} px) y se baja más, a ${sitio} px`);
    await salirYVolver(page);
    const vuelta = await posicion(page), foco = await loEnfocado(page);
    ok(Math.abs(vuelta - sitio) <= 2 && foco.seVe && foco.seccion !== ruta.split('#').at(-1),
       `con «atrás», ${pantalla} vuelve a ${sitio} px, no a «${seccion}», con el foco en lo primero que se ve (está en ${vuelta}; foco: ${foco.etiqueta} «${foco.texto}»)`);
    await page.close();
  }
}

// También al recargar (el teléfono descarta y recarga pestañas): la entrada
// conserva su estado y la pestaña guarda los sitios al ocultarse. Reiniciar la
// DEMO empieza arriba.
console.log('\n— Y al recargar, también —');
{
  const page = await enElManualDelTelefono();
  const sitio = await posicion(page);
  await page.reload(); await quieto(page);
  const tras = await posicion(page);
  ok(Math.abs(tras - sitio) <= 2, `recargar el manual lo deja a ${sitio} px, y no en el título ni en su sección (está en ${tras})`);

  // Seguir un enlace y volver con la pestaña recargada: «atrás» también acierta.
  await page.locator('.pie-manual').getByRole('link', { name: 'Centro de ayuda' }).evaluate((a) => a.click());
  await quieto(page);
  const enLaAyuda = Math.min(400, await alturaMaxima(page) - 20);
  await page.evaluate((y) => window.scrollTo(0, y), enLaAyuda);
  await page.reload(); await quieto(page);
  const ayuda = await posicion(page);
  await page.goBack();
  await quieto(page);
  const vuelta = await posicion(page);
  ok(Math.abs(ayuda - enLaAyuda) <= 2 && Math.abs(vuelta - sitio) <= 2,
     `la ayuda, recargada, sigue a ${enLaAyuda} px (${ayuda}), y con «atrás», el manual a ${sitio} px (${vuelta})`);

  await page.goto(URL + '/#/login'); await quieto(page);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const abajo = await posicion(page);
  // Con el acceso, que recarga tras borrar la sesión.
  await reiniciarLaDemo(page);
  const reiniciada = await posicion(page);
  ok(abajo > 100 && reiniciada === 0, `reiniciar la DEMO, que recarga, empieza arriba (se estaba a ${abajo} px; está en ${reiniciada})`);
  await page.close();
}

// Con el sitio vuelve lo que la pantalla mostraba (`retratarse`, en
// historial.ts): sin ello, cada lista volvería entera o en su primer tramo, de
// otro alto, y el sitio caería donde no era.
console.log('\n— Y vuelve lo que la pantalla mostraba: su búsqueda, su filtro y su tramo —');
{
  const filas = (page, tabla) => page.locator(`${tabla} tbody tr.fila-cuerpo`).count();
  const page = await ir('Anfitrión', 'Clasificación');
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // El censo, buscado.
  await page.goto(URL + '/#/auditoria#participantes'); await quieto(page);
  const total = await page.locator('app-participantes tbody tr').count();
  await page.locator('#buscar-participantes').fill('Bravo'); await asentado(page, 300);
  const buscadas = await page.locator('app-participantes tbody tr').count();
  await salirYVolver(page);
  ok(buscadas < total && await page.locator('#buscar-participantes').inputValue() === 'Bravo'
     && await page.locator('app-participantes tbody tr').count() === buscadas,
     `con «atrás», el censo vuelve con su búsqueda («Bravo»: ${buscadas} de ${total} filas)`);

  // Comparaciones: con el segundo tramo, al mismo sitio.
  await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
  await page.locator('app-comparaciones button:has(app-mostrar-mas)').click(); await asentado(page, 500);
  const tramo = await filas(page, 'app-comparaciones');
  // En medio de la tabla: sin título a la vista y con su cabecera clavada.
  // Medido desde la tabla, no desde el pie: lo que va debajo (el método, el
  // verificador) crece con lo que se le añade.
  await page.evaluate(() => {
    const r = document.querySelector('app-comparaciones tbody tr.fila-cuerpo').closest('table').getBoundingClientRect();
    window.scrollTo(0, Math.round(scrollY + r.top + r.height / 2 - innerHeight / 2));
  });
  const sitio = await posicion(page);
  await salirYVolver(page);
  const vuelta = { filas: await filas(page, 'app-comparaciones'), y: await posicion(page) };
  ok(tramo > 60 && vuelta.filas === tramo && Math.abs(vuelta.y - sitio) <= 2,
     `Comparaciones vuelve con sus ${tramo} filas y a ${sitio} px (${vuelta.filas} filas, a ${vuelta.y})`);
  const foco = await loEnfocado(page);
  ok(foco.seVe && !foco.clavado && foco.etiqueta === 'tr',
     `con el foco en la primera fila que se ve, no en la cabecera clavada (${foco.etiqueta} «${foco.texto}»)`);

  // Filtrado por un votante: vuelve filtrado, aunque la dirección no lo diga.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('app-comparaciones').getByRole('button', { name: /: ver sus votos$/ }).first().click();
  await asentado(page, 400);
  const filtradas = await filas(page, 'app-comparaciones');
  const rotulo = (await page.locator('app-comparaciones [data-vista]').innerText()).replace(/\s+/g, ' ');
  await salirYVolver(page);
  ok(filtradas < tramo && await filas(page, 'app-comparaciones') === filtradas
     && (await page.locator('app-comparaciones [data-vista]').innerText()).replace(/\s+/g, ' ') === rotulo,
     `y filtrado, vuelve filtrado: ${filtradas} filas (${rotulo.slice(0, 60)}…)`);
  await page.close();

  // La cola de Verificación y Permisos, buscadas.
  for (const [rol, fase, ruta, campo] of [['Gestor', 'Verificación', '/#/verificacion', '#buscar-cola'], ['Anfitrión', 'Votación', '/#/permisos', '#buscar-permisos']]) {
    const otra = await ir(rol, fase);
    await otra.goto(URL + ruta); await quieto(otra);
    const nombre = await svc(otra, (s) => s.censoDeLaCasa().map(u => u.nombre).find(n => n !== s.miNombre() && !/^Identidad/.test(n)));
    const apellido = nombre.split(' ').at(-1);
    await otra.locator(campo).fill(apellido); await asentado(otra, 300);
    const antes = (await otra.locator('main').innerText()).replace(/\s+/g, ' ');
    await salirYVolver(otra);
    const despues = (await otra.locator('main').innerText()).replace(/\s+/g, ' ');
    ok(await otra.locator(campo).inputValue() === apellido && despues === antes,
       `${ruta.slice(3)} vuelve con su búsqueda («${apellido}») y lo que enseñaba`);
    await otra.close();
  }
}

console.log('\n— Mientras se descarga una sala, la pantalla de antes sigue a la vista —');
{
  // Las salas con guardián se descargan al entrar; aquí su trozo se retiene
  // hasta soltarlo (red lenta a voluntad).
  const page = await ir('Participante', 'Votación');
  await quieto(page);
  let soltar;
  const retenida = new Promise((r) => { soltar = r; });
  await page.route(/chunk-[^/]*\.js$/, async (route) => { await retenida; await route.continue(); });
  const estado = () => page.evaluate(() => [...document.querySelectorAll('app-root > [role="status"]')].map(e => e.textContent.trim()).join(''));

  await page.locator('a[href^="#/auditoria"]').first().click();
  await page.locator('[data-cargando]').waitFor();
  ok(await opacidad(page) === 1 && await page.locator('app-inicio-participacion').count() === 1,
     'mientras llega, Inicio sigue a la vista, encendido');
  ok(await estado() === 'Abriendo la pantalla…', 'y se ve una raya que corre, y se oye que se está abriendo');
  // En colores forzados también, con los dos esquemas: el tramo que corre es un
  // fondo, y el modo los quita. Se miden los colores, compuestos uno sobre otro,
  // y no los píxeles, porque el tramo no para de correr. Con el cambio de
  // esquema acabado: el del sistema funde la página en 300 ms (`paso`), y a
  // mitad los colores no son ni de uno ni de otro.
  const contraste = [];
  for (const esquema of ['dark', 'light']) {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: esquema });
    await hasta(page, (oscuro) => document.documentElement.classList.contains('dark') === oscuro, esquema === 'dark');
    await transicionesAcabadas(page);
    contraste.push(await page.evaluate(conColores(({ rgba, sobre, razon }) => {
      const fondo = (s) => rgba(getComputedStyle(document.querySelector(s)).backgroundColor);
      // De abajo arriba: el cuerpo, el carril y el tramo.
      const carril = sobre(fondo('[data-cargando]'), sobre(fondo('body'), [255, 255, 255, 1]));
      return +razon(sobre(fondo('[data-cargando] > *'), carril), carril).toFixed(2);
    })));
  }
  await page.emulateMedia({ forcedColors: 'none', colorScheme: null });
  ok(contraste.every((c) => c >= 3), `y en colores forzados el tramo que corre se ve: a ${contraste.map((c) => `${c}:1`).join(' en oscuro y ')} en claro, de su carril`);

  soltar();
  await quieto(page);
  ok(await encendida(page) && await page.locator('app-transparencia').count() === 1, 'llegada, se enciende la sala');
  ok(await page.locator('[data-cargando]').count() === 0 && await estado() === '', 'y el aviso se va');
  await page.unroute(/chunk-[^/]*\.js$/);
  await page.close();
}

console.log('\n— Y si la descarga falla, se dice y se puede reintentar —');
{
  const page = await ir('Participante', 'Votación');
  await quieto(page);
  // Inicio se enciende con una transición que la quietud no espera: sin esto,
  // el «encendido» de abajo la mediría a ella y no lo que hace el fallo.
  await encendida(page);
  // Inicio, bajado: el aviso no puede ir arriba, donde no se vería, y la sala
  // pedida (Transparencia, larga) no se abrirá a esa altura. Se pide con el
  // teclado, sin desplazar la página: foco en su enlace e Intro.
  const bajado = Math.min(400, await alturaMaxima(page) - 20);
  await page.evaluate((y) => window.scrollTo(0, y), bajado);
  const desde = fallos.length;
  await provocarFallo(page, /chunk-[^/]*\.js$/);
  const enlace = page.locator('a[href="#/auditoria"]').first();
  const pedir = async () => {
    await enlace.evaluate((a) => a.focus({ preventScroll: true }));
    await page.keyboard.press('Enter');
  };
  await pedir();
  const aviso = page.locator('[data-sala-fallida]');
  await aviso.waitFor();
  ok(await page.getByRole('region', { name: /^No se ha podido abrir esa pantalla\.\s*Puede que se haya cortado la conexión/ }).count() === 1,
     'una sala que no llega se anuncia, en vez de quedarse en nada');
  // Y axe no encuentra nada con el aviso a la vista: fuera de «main», solo una
  // región con nombre lo deja dentro de un punto de referencia.
  await transicionesAcabadas(page);
  await page.addScriptTag({ content: AXE });
  const conElAviso = (await page.evaluate(infraccionesDeAxe)).map(v => `${v.id} (${v.nodos.length}): ${v.nodos[0].donde}`);
  ok(conElAviso.length === 0, 'y axe no encuentra nada con el aviso abierto' + (conElAviso.length ? ': ' + conElAviso.join(' | ') : ''));
  const trasElFallo = await opacidad(page);
  ok(page.url().endsWith('#/panel') && await page.locator('app-inicio-participacion').count() === 1 && trasElFallo === 1,
     `y se sigue en Inicio, encendido (${page.url().replace(URL, '')}, opacidad ${trasElFallo})`);
  const caja = await aviso.boundingBox();
  const alto = page.viewportSize().height;
  const sitio = await posicion(page);
  ok(caja.y >= 0 && caja.y + caja.height <= alto && sitio === bajado,
     `a la vista sin subir a buscarlo, y sin empujar la página (de ${Math.round(caja.y)} a ${Math.round(caja.y + caja.height)} px de ${alto}; Inicio a ${sitio} px de ${bajado})`);
  ok(await page.evaluate(() => document.activeElement?.textContent.trim()) === 'Seguir aquí',
     'con el foco en «Seguir aquí», que no se lleva nada por delante');
  // Sin interrumpirse si no se cierra: el fallo dice qué se esperaba.
  await page.keyboard.press('Escape');
  await aviso.waitFor({ state: 'detached', timeout: 2000 }).catch(() => {});
  ok(await aviso.count() === 0 && await enlace.evaluate((a) => a === document.activeElement) && await posicion(page) === bajado,
     'Escape lo cierra y devuelve el foco al enlace pulsado, sin mover la página');

  // Otra vez falla igual: el navegador no repite un trozo fallido en la misma
  // página. Reintentar recarga en la dirección pedida; se pulsa sin subir hasta
  // el aviso, con Inicio aún bajado.
  await pedir();
  await aviso.waitFor();
  // Los fallos de consola se provocaron aquí: no cuentan como fallos de la DEMO.
  retirarProvocados(fallos, desde, /No se ha podido abrir \/auditoria/);
  await page.unroute(/chunk-[^/]*\.js$/);
  const enInicio = await posicion(page);
  await Promise.all([page.waitForEvent('load'), aviso.getByRole('button', { name: 'Reintentar' }).evaluate((b) => b.click())]);
  await quieto(page);
  ok(page.url().endsWith('#/auditoria') && await page.locator('app-transparencia').count() === 1,
     'y reintentar la abre, con la red de vuelta');
  const arriba = await posicion(page);
  ok(enInicio > 100 && arriba === 0, `arriba del todo, y no a la altura de Inicio (${enInicio} px; está en ${arriba})`);
  ok(await svc(page, (s) => s.miNombre()) !== '' && await page.locator('[data-sala-fallida]').count() === 0,
     'sin perder la sesión, y sin el aviso');
  await page.close();
}

// En el teléfono, el aviso flota sobre la navegación de abajo, sin taparla ni
// transparentar, y la pantalla conserva su sitio. Al deshacer la ida el
// enrutador reescribe la entrada: sin devolverle la clave, «atrás» iría a la
// sección de la dirección. En el manual, porque Inicio vuelve a su altura igual.
console.log('\n— En el teléfono, el aviso flota encima de la navegación, y la pantalla no pierde su sitio —');
{
  const page = await enElManualDelTelefono();
  const sitio = await posicion(page);
  const desde = fallos.length;
  await provocarFallo(page, /chunk-[^/]*\.js$/);
  await page.locator('a[href="#/auditoria"]').first().evaluate((a) => a.click());
  const aviso = page.locator('[data-sala-fallida]');
  await aviso.waitFor();
  retirarProvocados(fallos, desde, /No se ha podido abrir \/auditoria/);
  const caja = await aviso.boundingBox();
  const abajo = await page.locator('app-navegacion-inferior nav').boundingBox();
  ok(caja.y >= 0 && caja.y + caja.height <= abajo.y && await posicion(page) === sitio,
     `el aviso, encima de la navegación de abajo (acaba a ${Math.round(caja.y + caja.height)} px y ella empieza a ${Math.round(abajo.y)}), y el manual quieto`);
  // En oscuro, el ámbar del aviso es translúcido: flotando, va sobre la
  // superficie. El oscuro llega con la clase de la raíz, que pone el guion de
  // `index.html` al oír el cambio, y su color, al fotograma siguiente: antes,
  // el fondo aún sería el del claro, opaco con la regla o sin ella.
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.documentElement.classList.contains('dark'));
  await dosFotogramas(page);
  await transicionesAcabadas(page);
  const fondo = await aviso.evaluate((e) => getComputedStyle(e).backgroundColor);
  ok(!/transparent|\/\s*0?\.\d+\s*\)$|^rgba\(.*,\s*0?\.\d+\)$/.test(fondo), `opaco también en oscuro (${fondo})`);
  // WCAG 2.4.11: un enlace detrás del aviso sale de debajo al recibir el foco.
  const reservado = await page.evaluate((arriba) => {
    const enlace = [...document.querySelectorAll('main a[href], main button')].find((e) => e.getBoundingClientRect().top > innerHeight + 50);
    window.scrollBy(0, enlace.getBoundingClientRect().top - (arriba + 10));
    enlace.focus();
    return Math.round(enlace.getBoundingClientRect().bottom);
  }, caja.y);
  ok(reservado <= caja.y, `y lo que tapa se reserva: el foco que llega detrás de él sale de debajo (acaba a ${reservado} px; el aviso empieza a ${Math.round(caja.y)})`);

  // A Inicio, ya descargado: los trozos compartidos con la sala fallida no se
  // abrirían hasta recargar.
  const dejado = await posicion(page);
  await page.unroute(/chunk-[^/]*\.js$/);
  await page.locator('a[href="#/panel"]').first().evaluate((a) => a.click());
  await quieto(page);
  await page.goBack();
  await quieto(page);
  const vuelta = await posicion(page);
  ok(page.url().includes('#/manual/participante') && Math.abs(vuelta - dejado) <= 2,
     `tras una sala que no llega, Inicio y «atrás», el manual vuelve a ${dejado} px (está en ${vuelta})`);
  await page.close();
}

// El foco: `app.component.ts` lo lleva al título del destino. No es un control
// y Chrome lo da por visible sin ratón: no debe llevar recuadro.
console.log('\n— El foco llega al título sin recuadro, y el siguiente tabulador sí lo lleva —');
{
  const page = await ir('Participante', 'Votación');
  await quieto(page);
  // El anillo, con las transiciones del elemento acabadas (`transition-all`
  // anima el contorno). Las del documento no: un punto que late no acaba.
  const foco = () => page.evaluate(async () => {
    const a = document.activeElement;
    await Promise.all(a.getAnimations().map((x) => x.finished.catch(() => {})));
    const s = getComputedStyle(a);
    return { etiqueta: a.tagName.toLowerCase(), texto: a.textContent.trim().replace(/\s+/g, ' ').slice(0, 30),
             anillo: `${s.outlineStyle} ${s.outlineWidth}` };
  });
  // La ayuda, Inicio (su título es el comicio) y un manual, cuyo título llega
  // con el documento: mientras, el foco no puede quedarse en el `main`.
  for (const [ruta, titulo] of [['/#/ayuda', 'Centro de ayuda'], ['/#/manual/anfitrion', 'Manual del Anfitrión'],
                                ['/#/panel', 'Asamblea general']]) {
    await page.goto(URL + ruta); await quieto(page);
    // Sin interrumpirse: el fallo dice dónde se quedó el foco.
    await page.waitForFunction(() => document.activeElement?.tagName === 'H1', null, { timeout: 5000 }).catch(() => {});
    const r = await foco();
    ok(r.etiqueta === 'h1' && r.texto === titulo, `en ${ruta} el foco cae en el título de la pantalla (${r.etiqueta} «${r.texto}»)`);
    ok(!/solid/.test(r.anillo), `y sin recuadro azul, porque no es un control (${r.anillo})`);
  }
  await page.keyboard.press('Tab');
  const siguiente = await foco();
  ok(siguiente.anillo === 'solid 2px', `el siguiente tabulador llega a un control, y ese sí lleva su anillo (${siguiente.etiqueta}: ${siguiente.anillo})`);
  await page.close();
}

console.log('\n— «Inicio» vuelve a Inicio, se llegue por donde se llegue —');
{
  // Un enlace con `history.back()` acertaría en Inicio → sala → salir y fallaría
  // en lo demás. Por eso se entra en cada sala desde otra pantalla, escribiendo
  // en `location.hash` y no con `page.goto`, que reescribe el historial.
  //
  // La salida a «Inicio»: barra de arriba en escritorio, de abajo en teléfono y,
  // en las salas de publicación y de votación (sin barra de abajo), la flecha
  // en lugar de la marca. Ninguna sala se queda sin ella.
  const CASOS = [
    { rol: 'Participante', fase: 'Publicación', desde: '/ayuda',
      salas: ['/comunicacion', '/auditoria', '/votar', '/publicar'] },
    { rol: 'Propietario', fase: null, desde: '/mi-perfil',
      salas: ['/comunicacion', '/servicio', '/permisos'] }
  ];
  const ANCHOS = [
    { nombre: 'escritorio', viewport: { width: 1200, height: 800 } },
    { nombre: 'teléfono', viewport: { width: 390, height: 844 } }
  ];

  for (const { nombre, viewport } of ANCHOS) {
    for (const { rol, fase, desde, salas } of CASOS) {
      const page = await ir(rol, fase);
      await alAncho(page, viewport.width, viewport.height);
      const inicio = await comp(page, (c) => c.armazon.inicio(), 'app-root');
      const hash = () => page.evaluate(() => location.hash);
      const navegar = async (ruta) => {
        await page.evaluate((r) => { location.hash = r; }, ruta);
        await quieto(page);
      };

      for (const sala of salas) {
        await navegar(inicio);
        await navegar(desde);
        await navegar(sala);
        if (await hash() !== '#' + sala) {
          ok(false, `${rol}, ${nombre}: se entra en ${sala} viniendo de ${desde} (acabó en ${await hash()})`);
          continue;
        }
        // Por su nombre, en las barras y no en la página, donde un cartel de
        // sala cerrada ofrece la suya.
        const salida = page.locator('app-barra-aplicacion, app-navegacion-inferior')
          .getByRole('link', { name: 'Inicio', exact: true }).filter({ visible: true });
        if (await salida.count() !== 1) {
          ok(false, `${rol}, ${nombre}: ${sala} ofrece una salida a Inicio, y una sola (hay ${await salida.count()})`);
          continue;
        }
        await salida.click();
        await asentado(page, 700);
        const donde = await hash();
        ok(donde === '#' + inicio,
           `${rol}, ${nombre}: saliendo de ${sala}, al que se llegó desde ${desde}, se cae en ${inicio} (cayó en ${donde})`);
      }
      await page.close();
    }
  }
}

// Los dos desplegables del armazón (menú de la cuenta y «Más» en el teléfono)
// se cierran con Escape y no dejan el foco en el `body`.
console.log('\n— El menú de la cuenta se abre, se cierra y devuelve el foco —');
{
  const page = await ir('Anfitrión', 'Registro');
  await quieto(page);
  const boton = page.locator('app-menu > button');
  // La lista solo existe abierta, y el botón la nombra solo entonces.
  const lista = page.locator('app-menu > button + [id]');
  const abierto = async () => await boton.getAttribute('aria-expanded') === 'true' && await lista.count() === 1
    && await boton.getAttribute('aria-controls') === await lista.getAttribute('id');
  const enElBoton = () => page.evaluate(() => document.activeElement === document.querySelector('app-menu > button'));
  ok(await boton.getAttribute('aria-expanded') === 'false' && await lista.count() === 0 && await boton.getAttribute('aria-controls') === null,
     'nace cerrado, y lo dice, sin nombrar una lista que no está en la página');
  // El rol con que se actúa, a la vista junto a las iniciales y en el nombre,
  // que contiene todo lo que se ve (WCAG 2.5.3).
  const cuenta = async () => {
    const nombre = await boton.getAttribute('aria-label') ?? '';
    const visto = (await boton.innerText()).split(/\s+/).filter(Boolean);
    return { nombre, visto, dentro: visto.length > 0 && visto.every((p) => nombre.includes(p)) };
  };
  const delRol = await cuenta();
  ok(/^\p{Lu}{1,2}, Anfitrión: tu cuenta$/u.test(delRol.nombre) && delRol.visto.includes('Anfitrión') && delRol.dentro,
     `se llama por la cuenta y el rol con que se actúa, y contiene lo que se ve («${delRol.nombre}»; se ve «${delRol.visto.join(' ')}»)`);

  await boton.focus(); await page.keyboard.press('Enter'); await quieto(page);
  ok(await abierto(), 'Intro lo abre');
  ok(/Mi perfil/.test(await lista.innerText()) && /Cerrar sesión/.test(await lista.innerText()),
     'con lo que es de la cuenta: del perfil a cerrar la sesión');
  await page.keyboard.press('Escape'); await quieto(page);
  ok(!await abierto() && await enElBoton(), 'Escape lo cierra y deja el foco en el botón');
  // También con el foco dentro, en una de sus entradas.
  await page.keyboard.press('Enter'); await quieto(page);
  await lista.getByRole('link', { name: 'Mi perfil' }).focus();
  await page.keyboard.press('Escape'); await quieto(page);
  ok(!await abierto() && await enElBoton(), 'y con el foco en «Mi perfil», Escape lo cierra y lo devuelve al botón');

  await boton.click(); await quieto(page);
  await page.locator('main').click({ position: { x: 5, y: 5 } }); await quieto(page);
  ok(!await abierto() && await enElBoton(), 'un clic fuera, en nada, lo cierra y devuelve el foco al botón');

  // Con la página bajada, el foco en la barra no la mueve, vuelva a ella o la
  // recorra: va clavada, y lo suyo ya se ve. Se mide lo que se está leyendo, y
  // no la altura de la página, que cambia al plegar la banda del día. El ratón
  // va a mano porque `click()` desplaza antes de pulsar.
  await page.goto(URL + '/#/ayuda'); await quieto(page);
  const pulsar = async (e) => { const r = await e.boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await quieto(page); };
  const leido = () => page.evaluate(() => Math.round(document.querySelector('main').getBoundingClientRect().top));
  const chapa = page.locator('[data-desplegar-dia]');
  const movidas = [];
  for (const [que, hacer] of [
    ['un clic fuera del menú', async () => { await pulsar(boton); await page.mouse.click(5, 700); }],
    ['Escape desde una de sus entradas', async () => { await pulsar(boton); await page.keyboard.press('Tab'); await page.keyboard.press('Escape'); }],
    ['el tabulador, de la chapa del día a la cuenta', async () => { await chapa.evaluate((e) => e.focus({ preventScroll: true })); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); }],
    ['plegar la banda del día', () => pulsar(page.locator('#dia-demo [aria-label="Plegar el día de la DEMO"]'))]
  ]) {
    await page.evaluate(() => window.scrollTo(0, 1500)); await dosFotogramas(page);
    const antes = await leido();
    await hacer(); await desplazamientoAcabado(page);
    const dentro = await page.evaluate(() => !!document.activeElement?.closest('app-barra-aplicacion'));
    movidas.push({ que, dentro, px: await leido() - antes });
  }
  ok(movidas.every((m) => m.dentro && Math.abs(m.px) <= 1),
     `y con la página bajada, el foco en la barra no mueve lo que se lee: ${movidas.map((m) => `${m.que}, ${m.px} px${m.dentro ? '' : ' (el foco no está en ella)'}`).join('; ')}`);
  await chapa.click(); await quieto(page);
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);

  await boton.click(); await quieto(page);
  await page.keyboard.press('Shift+Tab'); await quieto(page);
  ok(!await abierto() && !await enElBoton(), 'y salir de él con el tabulador lo cierra, sin quitarle el foco a donde va');

  await boton.click(); await quieto(page);
  await lista.getByRole('button', { name: 'Cambiar al modo participación' }).click(); await quieto(page);
  ok(await page.evaluate(() => location.hash) === '#/panel' && !await abierto(),
     'elegir el modo participación lleva a su Inicio y lo cierra');
  ok(await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Votar', exact: true }).count() === 1,
     'con los destinos de quien participa');
  const enModo = await cuenta();
  ok(/^\p{Lu}{1,2}, Anfitrión, modo participación: tu cuenta$/u.test(enModo.nombre) && /modo participación/.test(enModo.visto.join(' ')) && enModo.dentro,
     `  y la cuenta dice, a la vista y en su nombre, que se actúa en ese modo («${enModo.nombre}»; se ve «${enModo.visto.join(' ')}»)`);
  await boton.click(); await quieto(page);
  await lista.getByRole('button', { name: 'Volver al modo Anfitrión' }).click(); await quieto(page);
  ok(await page.evaluate(() => location.hash) === '#/panel-anfitrion', 'y volver al modo del rol, al suyo');

  await boton.click(); await quieto(page);
  await lista.getByRole('link', { name: 'Mi perfil' }).click(); await quieto(page);
  ok(await page.evaluate(() => location.hash) === '#/mi-perfil' && !await abierto(), 'una entrada lleva a su pantalla y lo cierra');

  // Ir atrás con él abierto, también, como «Más» y la hoja del día. Pulsado
  // como en Safari, donde un botón no toma el foco: llevarlo al título de la
  // otra pantalla no saca de él ningún foco que lo cierre.
  await boton.evaluate((b) => { document.querySelector('h1').focus(); b.click(); }); await quieto(page);
  const sinFoco = await abierto() && !await enElBoton();
  await page.goBack(); await quieto(page);
  ok(sinFoco && await page.evaluate(() => location.hash) === '#/panel-anfitrion' && !await abierto(),
     'ir atrás con él abierto lo cierra, aunque el foco no estuviera en él');
  await page.goForward(); await quieto(page);

  // Un clic fuera que da en un campo se queda en él: lo que se teclea después
  // es para el campo, no para el botón.
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const umbral = page.locator('#umbral-de-participacion');
  const antes = await umbral.inputValue();
  await boton.click(); await quieto(page);
  await umbral.click(); await quieto(page);
  await page.keyboard.press('End'); await page.keyboard.type('7');
  ok(!await abierto() && await umbral.evaluate((e) => e === document.activeElement) && await umbral.inputValue() === antes + '7',
     `y un clic fuera que da en el umbral lo cierra con el foco en el campo: el «7» tecleado llega (${antes} → ${await umbral.inputValue()})`);
  await page.close();
}
{
  // El selector de comicios es el mismo menú, pero va en la página: con ella
  // bajada, su botón queda fuera de la vista, y el foco vuelve a él sin
  // devolverla arriba.
  const page = await ir('Participante', 'Votación');
  await alAncho(page, 390, 664);
  const selector = page.locator('main app-menu > button');
  await selector.click(); await quieto(page);
  const abierto = await selector.getAttribute('aria-expanded');
  await page.evaluate(() => window.scrollTo(0, 500)); await dosFotogramas(page);
  const antes = await posicion(page), fuera = (await selector.boundingBox()).y < 0;
  await page.mouse.click(5, 330); await quieto(page); await desplazamientoAcabado(page);
  ok(abierto === 'true' && antes > 0 && fuera && await selector.getAttribute('aria-expanded') === 'false'
     && await selector.evaluate((e) => e === document.activeElement) && await posicion(page) === antes,
     `y pulsar en la página cierra el selector de comicios sin devolverla arriba (${antes} → ${await posicion(page)} px)`);
  await page.close();
}

console.log('\n— Y «Más», en el teléfono del Anfitrión, igual —');
{
  const page = await ir('Anfitrión', 'Registro');
  await alAncho(page, 390, 844);
  const mas = page.getByRole('navigation', { name: 'Principal' }).getByRole('button', { name: 'Más', exact: true });
  const lista = page.locator('#destinos-mas');
  ok(await mas.count() === 1 && await mas.getAttribute('aria-expanded') === 'false' && await mas.getAttribute('aria-controls') === null,
     'el sexto destino no cabe, y va en «Más», cerrado y sin nombrar una lista que no está');
  await mas.click(); await quieto(page);
  ok(await mas.getAttribute('aria-expanded') === 'true' && await mas.getAttribute('aria-controls') === 'destinos-mas'
     && JSON.stringify(await lista.getByRole('link').allInnerTexts()) === JSON.stringify(['Permisos', 'Transparencia']),
     `abierto, nombra su lista y ofrece Permisos y Transparencia (${JSON.stringify(await lista.getByRole('link').allInnerTexts())})`);
  await page.keyboard.press('Escape'); await quieto(page);
  ok(await lista.count() === 0 && await mas.evaluate((b) => b === document.activeElement) && await mas.getAttribute('aria-controls') === null,
     'Escape lo cierra y deja el foco en «Más», que deja de nombrar la lista');
  // También con el foco dentro, en uno de sus destinos.
  await mas.click(); await quieto(page);
  await lista.getByRole('link', { name: 'Permisos' }).focus();
  await page.keyboard.press('Escape'); await quieto(page);
  ok(await lista.count() === 0 && await mas.evaluate((b) => b === document.activeElement),
     'y con el foco en «Permisos», Escape la cierra y lo devuelve a «Más»');
  // Con el tabulador fuera, se cierra: si no, taparía lo que se enfoca después.
  await mas.focus(); await page.keyboard.press('Enter'); await quieto(page);
  ok(await lista.count() === 1, 'Intro sobre «Más» la abre');
  await page.keyboard.press('Shift+Tab'); await quieto(page);
  ok(await lista.count() === 0 && await mas.getAttribute('aria-expanded') === 'false',
     'y salir de ella con el tabulador la cierra, como el menú de la cuenta');
  await mas.focus(); await page.keyboard.press('Enter'); await quieto(page);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  await quieto(page);
  ok(await lista.count() === 0, 'también tabulando hacia delante hasta salir de la lista');
  await mas.click(); await quieto(page);
  await lista.getByRole('link', { name: 'Permisos' }).click(); await quieto(page);
  ok(await page.evaluate(() => location.hash) === '#/permisos' && await lista.count() === 0, 'elegir lleva a la sala y lo cierra');
  ok(await mas.getAttribute('data-actual') === '', 'y «Más» queda marcado, porque lo que se mira está dentro');
  // Elegir la sala en la que ya se está no navega, y nada llevaría el foco al
  // título: vuelve a «Más», como en el menú de la cuenta.
  await mas.click(); await quieto(page);
  await lista.getByRole('link', { name: 'Permisos' }).click(); await quieto(page);
  ok(await lista.count() === 0 && await mas.evaluate((b) => b === document.activeElement),
     'y elegir la sala en curso la cierra con el foco en «Más», no en el body');

  // El aviso de lo que se acaba de hacer flota donde se abre la lista, y la
  // taparía entera, como si no se hubiera abierto: no se ve mientras lo está, y
  // al cerrarla vuelve. En pantalla baja, lo mismo con el menú de la cuenta.
  const LO_DICHO = 'Lo que dice un acto de la casa: qué se ha hecho, a quién, dónde queda anotado y cómo se deshace, que tarda unos segundos en irse.';
  for (const [ancho, alto, abre, que] of [[390, 844, mas, '#destinos-mas'], [740, 360, page.locator('app-menu > button'), 'app-menu > button + [id]']]) {
    await alAncho(page, ancho, alto);
    await comp(page, (c, dicho) => c.avisoDeNavegacion.texto.set(dicho), 'app-root', LO_DICHO); await quieto(page);
    const mira = () => page.evaluate((s) => {
      const [aviso, abierto] = ['[data-aviso-navegacion]', s].map((x) => document.querySelector(x)), [a, b] = [aviso, abierto].map((e) => e?.getBoundingClientRect());
      return { seVe: aviso.checkVisibility({ visibilityProperty: true }), sePisan: !!b && a.top < b.bottom && b.top < a.bottom && a.left < b.right && b.left < a.right };
    }, que);
    const antes = await mira();
    await abre.click(); await quieto(page);
    const abierto = await mira();
    await page.keyboard.press('Escape'); await quieto(page);
    const despues = await mira();
    ok(antes.seVe && abierto.sePisan && !abierto.seVe && despues.seVe,
       `a ${ancho} × ${alto}, el aviso que lo taparía cede a lo que se abre y vuelve al cerrarlo (${[antes, abierto, despues].map((m) => m.seVe ? 'se ve' : 'no se ve').join(', ')})`);
    await comp(page, (c) => c.avisoDeNavegacion.calla(), 'app-root');
  }
  await page.close();
}

// El título de la pestaña cambia con la pantalla: lo anuncia el lector de
// pantalla, lo lista el historial y distingue pestañas con roles distintos.
console.log('\n— La pestaña del navegador dice en qué pantalla se está —');
{
  const page = await ir('Participante', 'Votación');
  await quieto(page);
  const titulo = () => page.title();
  ok(await titulo() === 'Inicio de participación — Zovilop', `Inicio se llama así: «${await titulo()}»`);

  const vistos = new Map();
  for (const [ruta, esperado] of [
    ['/#/votar', 'Sala de votación — Zovilop'],
    ['/#/publicar', 'Sala de publicación — Zovilop'],
    ['/#/auditoria', 'Participantes · Transparencia — Zovilop'],
    ['/#/ayuda', 'Centro de ayuda — Zovilop'],
    ['/#/manual/participante', 'Manual del Participante — Zovilop'],
    ['/#/manual/gestor', 'Manual del Gestor — Zovilop'],
    ['/#/comunicacion', 'Buzón · Comunicación — Zovilop'],
    ['/#/mi-perfil', 'Mi perfil — Zovilop'],
    ['/#/', 'Zovilop: DEMO de Polivoz — Diálogo democratizador']
  ]) {
    await page.goto(URL + ruta); await quieto(page);
    const t = await titulo();
    vistos.set(ruta, t);
    ok(t === esperado, `${ruta} se llama «${t}»`);
  }
  ok(new Set(vistos.values()).size === vistos.size, `y ninguna de las ${vistos.size} se llama como otra`);

  // Las pestañas de Transparencia son fragmentos; el título también las sigue.
  await page.goto(URL + '/#/auditoria'); await quieto(page);
  await page.getByRole('link', { name: 'Referentes', exact: true }).first().click();
  await asentado(page, 400);
  ok(await titulo() === 'Referentes · Transparencia — Zovilop',
     `y pulsar una pestaña de Transparencia lo cambia sin cambiar de pantalla: «${await titulo()}»`);

  // Un fragmento desconocido abre el último documento publicado, como la sala
  // sin fragmento, y el título dice cuál: en la Votación, el censo.
  await page.goto(URL + '/#/auditoria#no-existe'); await quieto(page);
  ok(await page.locator('app-participantes').count() === 1,
     'y un fragmento desconocido abre el último documento publicado, en la Votación Participantes, en vez de una sala vacía');
  ok(await titulo() === 'Participantes · Transparencia — Zovilop', `con su título: «${await titulo()}»`);

  // Las tres vistas de Comunicación también: cada pestaña es una página, y la
  // del navegador dice cuál, también al llegar por el grupo que enlaza la ayuda.
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  for (const [vista, rotulo] of [['directorio', 'Directorio'], ['avisos', 'Avisos de la casa'], ['buzon', 'Buzón']]) {
    await page.locator(`[data-vista="${vista}"]`).click();
    await asentado(page, 400);
    ok(await titulo() === `${rotulo} · Comunicación — Zovilop`, `pulsar «${rotulo}» lo cambia sin cambiar de pantalla: «${await titulo()}»`);
  }
  await page.goto(URL + '/#/comunicacion#gestores'); await quieto(page);
  ok(await page.locator('[data-directorio]').count() === 1 && await titulo() === 'Directorio · Comunicación — Zovilop',
     `y el enlace a un grupo abre el directorio con su título: «${await titulo()}»`);
  await page.close();

  // El Inicio dice de qué rol es: Gestor y su modo participación se distinguen.
  const gestor = await ir('Gestor', 'Verificación');
  await quieto(gestor);
  ok(await gestor.title() === 'Inicio del Gestor — Zovilop', `el del Gestor se llama «${await gestor.title()}»`);
  await gestor.close();

  // Sin un documento pedido, Transparencia abre por el último publicado, y su
  // título lo dice: tras el cierre, la clasificación; antes de la Votación,
  // cuando el comicio aún no ha publicado nada, el registro de la casa.
  for (const [fase, documento, etiqueta] of [['Clasificación', 'Referentes', 'app-referentes'],
    ['Publicación', 'Registro administrativo', 'app-administracion']]) {
    const sala = await ir('Participante', fase, '/#/auditoria');
    await quieto(sala);
    ok(await sala.locator(etiqueta).count() === 1 && await sala.title() === `${documento} · Transparencia — Zovilop`,
       `en ${fase}, la sala sin fragmento abre ${documento}, con su título: «${await sala.title()}»`);
    await sala.close();
  }
}

await fin();
